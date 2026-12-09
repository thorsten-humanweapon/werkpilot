import { expect, test, devices, type Browser } from "@playwright/test";
import { login, seed } from "./helpers";

const ADMIN = "leitung@demo.werkpilot.local";
const TECHNICIAN = "mechaniker1@demo.werkpilot.local";
const run = Date.now().toString(36).toUpperCase();

// 1×1 PNG
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** Each anonymous visitor gets its own IP, so runs do not hit the per-IP rate limit. */
const randomIp = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

async function qrToken(browser: Browser, assetId: string): Promise<string> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await login(page, ADMIN);
  await page.goto(`/assets/${assetId}?tab=qr`);
  const url = await page.getByTestId("qr-url").textContent();
  await ctx.close();
  return url!.trim().split("/qr/")[1]!;
}

async function phoneContext(browser: Browser) {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["Pixel 7"];
  return browser.newContext({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, locale: "de-DE", extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
}

test("W5/W6: anonymous report by phone with photo → top of the list → approve creates a work order", async ({ browser }) => {
  const token = await qrToken(browser, seed.stretchwickler);
  const description = `Folie reißt ständig ab ${run}`;

  // --- Anonymous reporter on a phone, no login ---
  const phone = await phoneContext(browser);
  const p = await phone.newPage();
  await p.goto(`/qr/${token}`);
  await expect(p.getByTestId("public-asset-name")).toHaveText("Stretchwickler");
  await expect(p.getByText("In Betrieb")).toBeVisible();
  await p.getByTestId("create-request").click();

  await expect(p.getByRole("heading", { name: "Störung melden" })).toBeVisible();
  // Validation before sending
  await p.getByRole("button", { name: "Anfrage senden" }).click();
  await expect(p.getByText("Bitte den Anlagenstatus wählen.")).toBeVisible();

  await p.getByText("Steht", { exact: true }).click();
  await p.getByText("Mechanisch", { exact: true }).click();
  await p.getByText("Elektrisch", { exact: true }).click();
  await p.getByLabel("Beschreibung").fill(description);
  await expect(p.getByTestId("description-counter")).toHaveText(`${description.length}/1000`);
  await p.getByTestId("file-input").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: PNG });
  await expect(p.getByTestId("file-list")).toContainText("foto.png");
  await expect(p.getByText("Datenschutzhinweis")).toBeVisible();
  await p.getByRole("button", { name: "Anfrage senden" }).click();

  await expect(p.getByTestId("request-done")).toBeVisible();
  const number = (await p.getByTestId("request-number").textContent())!.trim();
  expect(number).toMatch(/^WR-\d{6}$/);
  await phone.close();

  // --- Planner/admin reviews ---
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await login(page, ADMIN);
  await expect(page.getByTestId("nav-badge-requests")).toBeVisible();
  await page.goto("/requests");
  await expect(page.getByText("Alle neuen Meldungen")).toBeVisible();
  const first = page.getByTestId("request-row").first();
  await expect(first).toContainText(number);
  await expect(first).toContainText(description);
  await expect(first).toContainText("Anonym (QR)");
  await expect(first).toHaveAttribute("data-stopped", "true");

  await first.getByRole("link", { name: number }).click();
  const panel = page.getByTestId("request-panel");
  await expect(panel.getByTestId("panel-number")).toHaveText(number);
  await expect(panel.getByTestId("panel-attachments").locator("img")).toHaveCount(1);
  await expect(panel.getByLabel("Betreff")).toHaveValue(/^Stretchwickler: Folie reißt ständig ab/);
  await expect(panel.getByLabel("Priorität")).toHaveValue("high"); // stopped + criticality 1
  await expect(panel.getByLabel("Gruppe")).toHaveValue("30000000-0000-4000-8000-000000000002"); // Elektrik
  await expect(panel.getByTestId("asset-status-hint")).toContainText("„In Betrieb“ auf „Angehalten“");
  await panel.getByLabel("Priorität").selectOption("urgent");
  await panel.getByRole("button", { name: "Genehmigen" }).click();

  await expect(panel.getByTestId("panel-work-order")).toBeVisible();
  const wo = (await panel.getByTestId("panel-work-order").locator("a").first().textContent())!.trim();
  expect(wo).toMatch(/^WO-\d{6}$/);

  // Work order exists, linked to the request; asset is now stopped.
  await page.goto("/work-orders");
  const row = page.getByTestId("work-order-row").filter({ hasText: wo });
  await expect(row).toContainText("Dringend");
  await expect(row).toContainText(`Meldung ${number}`);
  await page.goto(`/assets/${seed.stretchwickler}?tab=requests`);
  await expect(page.getByTestId("asset-requests")).toContainText(number);
  await expect(page.locator("header").getByText("Angehalten")).toBeVisible();

  // Reset the demo asset so the test can run again.
  await page.goto(`/assets/${seed.stretchwickler}/edit`);
  await page.getByLabel("Status").selectOption("in_operation");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.locator("header").getByText("In Betrieb")).toBeVisible();
  await ctx.close();
});

test("internal report by a technician; only planners review; reject with reason", async ({ browser }) => {
  const description = `Ölfleck unter dem Kompressor ${run}`;
  const tech = await browser.newContext();
  const t = await tech.newPage();
  await login(t, TECHNICIAN);
  await t.goto(`/assets/${seed.druckluft}?tab=requests`);
  await t.getByRole("link", { name: "Meldung erstellen" }).click();
  await expect(t.getByTestId("asset-select")).toHaveValue(seed.druckluft);
  await t.getByText("Eingeschränkt", { exact: true }).click();
  await t.getByText("Mechanisch", { exact: true }).click();
  await t.getByLabel("Beschreibung").fill(description);
  await t.getByRole("button", { name: "Meldung speichern" }).click();

  const panel = t.getByTestId("request-panel");
  await expect(panel.getByTestId("panel-description")).toHaveText(description);
  await expect(panel).toContainText("Jonas Weber");
  await expect(panel.getByTestId("approve-form")).toHaveCount(0);
  await expect(panel).toContainText("Planer und Admins prüfen neue Meldungen.");
  const url = t.url();
  await tech.close();

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await login(page, ADMIN);
  await page.goto(url);
  const p2 = page.getByTestId("request-panel");
  await p2.getByRole("tab", { name: "Ablehnen" }).click();
  await p2.getByRole("button", { name: "Ablehnen" }).click();
  await expect(p2.getByText("Bitte einen Grund wählen oder angeben.")).toBeVisible();
  await p2.getByLabel("Grund").selectOption("Duplikat");
  await p2.getByLabel("Erläuterung").fill("bereits gemeldet");
  await p2.getByRole("button", { name: "Ablehnen" }).click();
  await expect(p2.getByTestId("panel-rejected")).toContainText("Duplikat: bereits gemeldet");

  await page.goto("/requests?status=rejected");
  await expect(page.getByTestId("request-row").filter({ hasText: description })).toBeVisible();
  await ctx.close();
});

test("public pages: unknown QR token, honeypot and no access to internal pages", async ({ browser, request }) => {
  const phone = await phoneContext(browser);
  const p = await phone.newPage();
  await p.goto("/qr/AAAAAAAAAAAAAAAA");
  await expect(p.getByTestId("public-not-found")).toBeVisible();
  await p.goto("/requests");
  await expect(p).toHaveURL(/\/login/);
  await phone.close();

  // Honeypot filled → answers like success, but stores nothing (no number).
  const token = await qrToken(browser, seed.druckluft);
  const res = await request.post("/public/work-requests", {
    headers: { "x-forwarded-for": randomIp() },
    multipart: {
      token,
      reported_asset_status: "running",
      failure_types: "other",
      description: `Bot ${run}`,
      website: "https://spam.example",
    },
  });
  expect(res.ok()).toBe(true);
  expect(await res.json()).toMatchObject({ ok: true, number: null });
});
