import { expect, test, type Page } from "@playwright/test";
import { PASSWORD } from "./helpers";

async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
}

test("redirects anonymous visitors to the login page", async ({ page }) => {
  await page.goto("/assets");
  await expect(page).toHaveURL(/\/login\?next=%2Fassets/);
  await expect(page.getByRole("heading", { name: "Anmelden" })).toBeVisible();
});

test("rejects wrong credentials", async ({ page }) => {
  await login(page, "leitung@demo.werkpilot.local", "falsch-falsch");
  await expect(page.getByText("E-Mail oder Passwort ist falsch.")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("admin logs in, sees navigation and own workspace only", async ({ page }) => {
  await login(page, "leitung@demo.werkpilot.local");
  await expect(page.getByRole("heading", { name: "Willkommen zurück, Sabine" })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
  for (const label of [
    "Berichte", "Meldungen", "Aufträge", "Wartungspläne", "Planungsansicht",
    "Anlagen", "Ersatzteile", "Dateien", "Dashboard", "Vorlagen", "Einstellungen",
  ]) {
    await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
  }

  await nav.getByRole("link", { name: "Anlagen" }).click();
  await expect(page).toHaveURL(/\/assets$/);
  await expect(nav.getByRole("link", { name: "Anlagen" })).toHaveAttribute("aria-current", "page");

  await nav.getByRole("link", { name: "Einstellungen" }).click();
  await expect(page.getByTestId("workspace-name")).toHaveText("Demo Getränke GmbH");
  const members = page.getByTestId("members-table");
  await expect(members.getByRole("row")).toHaveCount(7); // header + 6 users
  await expect(members).not.toContainText("Klaus Fremd");
  await expect(page.getByTestId("group")).toHaveCount(2);
  await expect(page.getByText("Werkstatt")).toHaveCount(0);

  // KI panel opens and closes
  await page.getByRole("button", { name: "KI-Assistent" }).click();
  await expect(page.getByRole("complementary", { name: "KI-Assistent" })).toBeVisible();

  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("user of another workspace sees only their own data", async ({ page }) => {
  await login(page, "admin@fremdfirma.werkpilot.local");
  await expect(page.getByRole("heading", { name: "Willkommen zurück, Klaus" })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByTestId("workspace-name")).toHaveText("Fremdfirma AG");
  await expect(page.getByTestId("members-table")).not.toContainText("Sabine Krüger");
  await expect(page.getByTestId("group")).toHaveCount(1);
});
