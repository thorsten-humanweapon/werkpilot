import { expect, test, type Page } from "@playwright/test";
import { login, seed } from "./helpers";

const ADMIN = "leitung@demo.werkpilot.local";
const PLANNER = "mechaniker3@demo.werkpilot.local";
const TECHNICIAN = "mechaniker1@demo.werkpilot.local"; // Jonas Weber
const OTHER_TECHNICIAN = "mechaniker2@demo.werkpilot.local"; // Mechanik, order goes to Elektrik
const run = Date.now().toString(36).toUpperCase();

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function sign(page: Page) {
  const pad = page.getByTestId("signature-pad");
  await pad.scrollIntoViewIfNeeded();
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(box.x + 20 + i * 18, box.y + box.height / 2 + (i % 2 ? -20 : 20));
  await page.mouse.up();
  await page.getByTestId("sign").click();
}

async function check(step: ReturnType<Page["getByTestId"]>, value: "ok" | "not_ok" | "na" = "ok") {
  await step.getByTestId(`check-${value}`).click();
  await expect(step).toHaveAttribute("data-filled", "true");
}

test("M3: Meldung → Auftrag → Anweisung + Freigabe-Unterschrift → durchgeführt → PDF; Anlagenstatus wechselt", async ({ browser }) => {
  test.setTimeout(120_000);
  const description = `Homogenisator verliert Druck ${run}`;

  // --- Admin: report, approve, assign, attach procedures ---
  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  await login(admin, ADMIN);
  await admin.goto(`/requests/new?asset=${seed.homogenisator}`);
  await expect(admin.getByTestId("asset-select")).toHaveValue(seed.homogenisator);
  await admin.getByText("Steht", { exact: true }).click();
  await admin.getByText("Mechanisch", { exact: true }).click();
  await admin.getByLabel("Beschreibung").fill(description);
  await admin.getByRole("button", { name: "Meldung speichern" }).click();
  const panel = admin.getByTestId("request-panel");
  const requestNumber = (await panel.getByTestId("panel-number").textContent())!.trim();
  await panel.getByRole("button", { name: "Genehmigen" }).click();
  const woLink = panel.getByTestId("panel-work-order").locator("a").first();
  await expect(woLink).toHaveText(/^WO-\d{6}$/);
  const woNumber = (await woLink.textContent())!.trim();
  await woLink.click();
  await expect(admin.getByTestId("wo-number")).toHaveText(woNumber);
  const woUrl = admin.url();
  const woId = woUrl.split("/work-orders/")[1]!.split("?")[0]!;
  await expect(admin.locator("header").getByText("Angehalten")).toBeVisible(); // asset stopped by the request
  await expect(admin.getByTestId("wo-general")).toContainText(requestNumber);

  // Assign Jonas Weber, due tomorrow
  await admin.getByRole("link", { name: "Bearbeiten" }).click();
  await admin.getByLabel("Jonas Weber").check();
  await admin.getByRole("button", { name: "Speichern" }).click();
  await expect(admin.getByTestId("wo-people")).toHaveText("Jonas Weber");

  // Arbeit: attach the release checklist first, then the work procedure, then reorder
  await admin.goto(`/work-orders/${woId}?tab=work`);
  await admin.getByTestId("attach-template").click();
  const picker = admin.getByTestId("template-picker");
  await picker.getByRole("button", { name: /Freigabe nach Instandsetzung/ }).click();
  await expect(admin.getByTestId("template-preview")).toContainText("Freigabe durch verantwortliche Person");
  await admin.getByTestId("attach-confirm").click();
  await expect(picker).toHaveCount(0);
  await admin.getByTestId("attach-template").click();
  await picker.getByRole("button", { name: /Füllventile prüfen/ }).click();
  await admin.getByTestId("attach-confirm").click();
  const procedures = admin.getByTestId("procedure");
  await expect(procedures).toHaveCount(2);
  await procedures.first().getByRole("button", { name: "Nach unten" }).click();
  await expect(procedures.first()).toContainText("Füllventile prüfen");
  await expect(procedures.nth(1)).toHaveAttribute("data-status", "locked");
  await expect(admin.getByTestId("start-first")).toBeVisible();
  await adminCtx.close();

  // --- Technician Jonas: my orders → start → fill steps → sign → done ---
  const techCtx = await browser.newContext();
  const tech = await techCtx.newPage();
  await login(tech, TECHNICIAN);
  await tech.getByTestId("work-order-row").filter({ hasText: woNumber }).getByRole("link", { name: woNumber }).click();
  await tech.getByRole("link", { name: /^Arbeit/ }).click();
  await expect(tech.getByTestId("step").first().getByTestId("check-ok")).toBeDisabled();

  await tech.getByTestId("wo-start").click();
  await expect(tech.getByTestId("stopwatch")).toHaveAttribute("data-running", "true");
  const work = tech.getByTestId("procedure").first();
  const steps = work.getByTestId("step");
  await check(steps.nth(0));
  await check(steps.nth(1));
  await steps.nth(2).getByTestId("text-input").fill("Dichtungen an Ventil 3 und 8 getauscht");
  await steps.nth(2).getByTestId("save-text").click();
  await expect(steps.nth(2)).toHaveAttribute("data-filled", "true");
  await steps.nth(3).getByTestId("number-input").fill("2,5");
  await steps.nth(3).getByTestId("save-number").click();
  await expect(steps.nth(3)).toHaveAttribute("data-filled", "true");
  await steps.nth(4).getByTestId("photo-input").setInputFiles({ name: "ventile.png", mimeType: "image/png", buffer: PNG });
  await expect(steps.nth(4).getByTestId("photo-preview")).toBeVisible();
  await expect(work).toHaveAttribute("data-status", "done");

  const release = tech.getByTestId("procedure").nth(1);
  await expect(release).toHaveAttribute("data-status", "open");
  await expect(tech.getByTestId("wo-complete")).toBeDisabled();
  await expect(tech.getByTestId("wo-blockers")).toContainText("Freigabe ist noch nicht unterschrieben");

  await tech.getByPlaceholder("Notiz zum Auftrag …").fill(`Probelauf mit Wasser ok ${run}`);
  await tech.getByRole("button", { name: "Notiz hinzufügen" }).click();
  await expect(tech.getByTestId("wo-notes")).toContainText(`Probelauf mit Wasser ok ${run}`);

  const rsteps = release.getByTestId("step");
  await check(rsteps.nth(0));
  await check(rsteps.nth(1));
  await check(rsteps.nth(2));
  await sign(tech);

  // Signature completes the order automatically
  await expect(tech.getByTestId("report-link")).toBeVisible();
  await expect(tech.getByTestId("wo-header")).toContainText("Durchgeführt");
  await expect(tech.getByTestId("stopwatch")).toHaveAttribute("data-running", "false");
  await expect(tech.getByTestId("signature-done")).toContainText("Unterschrieben von Jonas Weber");

  const pdf = await tech.request.get(`/work-orders/${woId}/report`);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  expect((await pdf.body()).length).toBeGreaterThan(3000);
  await expect(tech.getByTestId("file-list")).toContainText(`Auftragsbericht-${woNumber}.pdf`);

  await tech.getByRole("link", { name: /^Zeiten/ }).click();
  await expect(tech.getByTestId("time-row").first()).toContainText("Stoppuhr");
  await expect(tech.getByTestId("time-row").first()).toContainText("Jonas Weber");
  await expect(tech.getByTestId("time-form")).toHaveCount(0); // finished: no more bookings

  // Asset back in operation, request done
  await tech.goto(`/assets/${seed.homogenisator}`);
  await expect(tech.locator("header").getByText("In Betrieb")).toBeVisible();
  await tech.goto(`/requests?status=done&q=${encodeURIComponent(run)}`);
  await expect(tech.getByTestId("request-row").filter({ hasText: requestNumber })).toContainText("Erledigt");
  await tech.goto("/work-orders?status=done");
  await expect(tech.getByTestId("work-order-row").filter({ hasText: woNumber })).toContainText("Durchgeführt");
  await techCtx.close();
});

test("Vorlagen-Editor: Freigabe braucht Unterschrift, Schritte mit Typ, Einheit und Pflicht", async ({ page }) => {
  await login(page, PLANNER);
  await page.goto("/templates");
  await expect(page.getByTestId("template-row").filter({ hasText: "PR-003" })).toContainText("Freigabe");
  await page.getByRole("link", { name: "Neue Vorlage" }).click();
  const name = `Getriebe prüfen ${run}`;
  await page.getByLabel("Name").fill(name);
  await page.getByTestId("tpl-release").check();
  const step = page.getByTestId("tpl-step");
  await step.first().getByLabel("Was ist zu tun oder zu prüfen?").fill("Ölstand im Schauglas");
  await page.getByTestId("tpl-add-step").click();
  await step.nth(1).getByLabel("Was ist zu tun oder zu prüfen?").fill("Temperatur Getriebe");
  await step.nth(1).getByLabel("Feldtyp").selectOption("number");
  await step.nth(1).getByLabel("Einheit").fill("°C");
  await page.getByTestId("tpl-save").click();
  await expect(page.getByText("Eine Freigabe-Checkliste braucht einen Unterschrift-Schritt.")).toBeVisible();
  await page.getByRole("button", { name: "Unterschrift hinzufügen" }).click();
  await expect(step).toHaveCount(3);
  await step.nth(1).getByRole("button", { name: "Nach oben" }).click();
  await expect(step.first().getByLabel("Was ist zu tun oder zu prüfen?")).toHaveValue("Temperatur Getriebe");
  await page.getByTestId("tpl-save").click();
  await expect(page.getByTestId("tpl-saved")).toBeVisible();
  await expect(page.locator("h1")).toContainText(name);
  await expect(step.first().getByLabel("Einheit")).toHaveValue("°C");
  await expect(step.nth(2).getByLabel("Feldtyp")).toHaveValue("signature");

  // Technicians only read templates
  const ctx = await page.context().browser()!.newContext();
  const tp = await ctx.newPage();
  await login(tp, TECHNICIAN);
  await tp.goto("/templates");
  await expect(tp.getByRole("link", { name: "Neue Vorlage" })).toHaveCount(0);
  await ctx.close();
});

test("Manueller Auftrag: anlegen, Zeit buchen, nicht zugewiesene Techniker sehen nur, Abbrechen", async ({ browser }) => {
  const subject = `Kettenspannung prüfen ${run}`;
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await login(page, PLANNER);
  await page.goto(`/assets/${seed.druckluft}?tab=workOrders`);
  await page.getByRole("link", { name: "Neuer Auftrag" }).click();
  await expect(page.getByLabel("Anlage")).toHaveValue(seed.druckluft);
  await expect(page.getByLabel("Gruppe")).toHaveValue("30000000-0000-4000-8000-000000000002"); // Elektrik from the asset
  await page.getByLabel("Betreff").fill(subject);
  await page.getByLabel("Typ").selectOption("inspection");
  await page.getByLabel("Start").fill("2026-12-01");
  await page.getByLabel("Fällig", { exact: true }).fill("2026-11-30");
  await page.getByLabel("Jonas Weber").check();
  await page.getByRole("button", { name: "Auftrag anlegen" }).click();
  await expect(page.getByText("Fällig darf nicht vor dem Start liegen.")).toBeVisible();
  await page.getByLabel("Fällig", { exact: true }).fill("2026-12-02");
  await page.getByRole("button", { name: "Auftrag anlegen" }).click();
  await expect(page.locator("h1")).toHaveText(subject);
  const woUrl = page.url();

  // Overdue in the list (due date in the past)
  await page.goto(`/work-orders?status=overdue&q=${encodeURIComponent(run)}`);
  await expect(page.getByTestId("work-order-row").filter({ hasText: subject }).locator("[data-overdue]")).toBeVisible();

  // Manual time booking for Jonas by the planner
  await page.goto(`${woUrl}?tab=time`);
  await page.getByLabel("Person").selectOption({ label: "Jonas Weber" });
  await page.getByLabel("Dauer (Minuten)").fill("45");
  await page.getByTestId("time-submit").click();
  await expect(page.getByTestId("time-total")).toHaveText("45 min");
  await expect(page.getByTestId("time-row")).toContainText("Manuell");

  // A technician of another group is not assigned
  const other = await browser.newContext();
  const op = await other.newPage();
  await login(op, OTHER_TECHNICIAN);
  await op.goto(woUrl);
  await expect(op.getByText("Du bist diesem Auftrag nicht zugewiesen")).toBeVisible();
  await expect(op.getByTestId("wo-start")).toHaveCount(0);
  await other.close();

  // Cancel
  await page.goto(woUrl);
  await page.getByTestId("wo-cancel").click();
  await page.getByTestId("wo-cancel-confirm").click();
  await expect(page.getByTestId("wo-header")).toContainText("Abgebrochen");
  await expect(page.getByRole("link", { name: "Bearbeiten" })).toHaveCount(0);
  await ctx.close();
});
