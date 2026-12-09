import { expect, type Page } from "@playwright/test";

export const PASSWORD = "werkpilot123";

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByRole("heading", { name: /Willkommen zurück/ })).toBeVisible();
}

/** Seed ids (supabase/seed.sql). */
export const seed = {
  werk: "40000000-0000-4000-8000-000000000001",
  halle1: "40000000-0000-4000-8000-000000000010",
  halle3: "40000000-0000-4000-8000-000000000030",
  abfuellGlas: "40000000-0000-4000-8000-000000000101",
  foreignPress: "40000000-0000-4000-8000-000000009002",
  stretchwickler: "40000000-0000-4000-8000-000000000403",
  druckluft: "40000000-0000-4000-8000-000000000502",
  homogenisator: "40000000-0000-4000-8000-000000000303",
};
