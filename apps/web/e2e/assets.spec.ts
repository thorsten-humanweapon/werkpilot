import { expect, test } from "@playwright/test";
import { login, seed } from "./helpers";

const ADMIN = "leitung@demo.werkpilot.local";
const run = Date.now().toString(36).toUpperCase();

test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => d.accept());
});

test("hierarchy expands level by level (Standort > Halle > Linie > Maschine)", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto("/assets");
  const table = page.getByTestId("asset-table");
  await expect(table.locator('[data-number="WERK-NH"]')).toBeVisible();
  await expect(table.locator('[data-number="H1"]')).toHaveCount(0);

  await page.getByRole("button", { name: "Aufklappen: Werk Nordheim" }).click();
  await page.getByRole("button", { name: "Aufklappen: Halle 1 – Abfüllung" }).click();
  await page.getByRole("button", { name: "Aufklappen: Linie 1 – Glas" }).click();
  const machine = table.locator('[data-number="ABF-L1-FUE"]');
  await expect(machine).toBeVisible();
  await expect(machine).toHaveAttribute("data-depth", "3");
  await expect(machine.getByText("Eingeschränkt")).toBeVisible();

  await page.getByRole("button", { name: "Zuklappen: Werk Nordheim" }).click();
  await expect(machine).toHaveCount(0);

  // Search switches to a flat list
  await page.getByLabel("Name oder Nummer …").fill("Förderband");
  await page.getByRole("button", { name: "Filtern" }).click();
  await expect(page.getByTestId("result-count")).toHaveText("3 Anlagen");
});

test("create, edit and delete an asset; pin color follows status", async ({ page }) => {
  await login(page, ADMIN);
  const number = `E2E-${run}`;

  // W1: create below Halle 3
  await page.goto(`/assets/new?parent=${seed.halle3}`);
  await page.getByLabel("Name", { exact: true }).fill(`Testpresse ${run}`);
  await page.getByLabel("Nummer", { exact: true }).fill(number);
  await page.getByLabel("Typ").selectOption({ label: "Maschine" });
  await page.getByLabel("Kritikalität").selectOption("3");
  await page.getByLabel("Verantwortliche Gruppe").selectOption({ label: "Mechanik" });
  await page.getByLabel("Hersteller").fill("Testwerk GmbH");
  await page.getByLabel("Baujahr").fill("2023");
  await page.getByRole("button", { name: "Speichern" }).click();

  await expect(page.getByRole("heading", { name: `Testpresse ${run}` })).toBeVisible();
  await expect(page.getByTestId("asset-number")).toHaveText(number);
  await expect(page.getByRole("navigation", { name: "Pfad" })).toContainText("Halle 3 – Logistik");
  await expect(page.getByTestId("asset-overview")).toContainText("Testwerk GmbH");
  const assetUrl = page.url();

  // Duplicate number is rejected with a message
  await page.goto(`/assets/new`);
  await page.getByLabel("Name", { exact: true }).fill("Doppelt");
  await page.getByLabel("Nummer", { exact: true }).fill(number.toLowerCase());
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Diese Nummer ist bereits vergeben.")).toBeVisible();

  // Place the new asset on the hall plan
  await page.goto(`/assets/${seed.halle3}?tab=floorplan`);
  await page.getByRole("button", { name: "Pins bearbeiten" }).click();
  await page.getByTestId("unplaced").getByRole("listitem").filter({ hasText: `Testpresse ${run}` })
    .getByRole("button", { name: "Platzieren" }).click();
  const plan = page.getByTestId("floorplan");
  const box = (await plan.boundingBox())!;
  await plan.click({ position: { x: box.width * 0.45, y: box.height * 0.8 } });
  const pin = page.locator(`[data-testid="floorplan-pin"][data-number="${number}"]`);
  await expect(pin).toHaveAttribute("data-status", "in_operation");
  // Seed pins: the stopped palletizer is red
  await expect(page.locator('[data-testid="floorplan-pin"][data-number="LOG-PAL"]')).toHaveAttribute("data-status", "stopped");

  // Edit: set status to "Angehalten" → pin turns red after reload
  await page.goto(`${assetUrl}/edit`);
  await page.getByLabel("Status").selectOption("stopped");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.locator("header").getByText("Angehalten")).toBeVisible();

  await page.goto(`/assets/${seed.halle3}?tab=floorplan`);
  await expect(pin).toHaveAttribute("data-status", "stopped");
  await expect(pin).toHaveAttribute("aria-label", `Testpresse ${run}, Angehalten`);
  await pin.click();
  await expect(page.getByTestId("pin-card")).toContainText(number);
  await page.getByTestId("pin-card").getByRole("link", { name: "Anlage öffnen" }).click();
  await expect(page).toHaveURL(assetUrl);

  // Activity log shows the status change, notes can be written
  await page.goto(`${assetUrl}?tab=activity`);
  await expect(page.getByTestId("activity")).toContainText("Status: In Betrieb → Angehalten");
  await page.goto(`${assetUrl}?tab=notes`);
  await page.getByLabel(/Notiz schreiben/).fill("Hydraulikschlauch prüfen @Jonas Weber");
  await page.getByRole("button", { name: "Notiz speichern" }).click();
  await expect(page.getByTestId("notes")).toContainText("Hydraulikschlauch prüfen");
  await expect(page.getByTestId("notes").locator("mark")).toHaveText("@Jonas Weber");

  // Empty tabs for later milestones
  await page.goto(`${assetUrl}?tab=workOrders`);
  await expect(page.getByTestId("empty-tab")).toContainText("M3");

  // Delete
  await page.goto(assetUrl);
  await page.getByRole("button", { name: "Löschen" }).click();
  await expect(page).toHaveURL(new RegExp(`/assets/${seed.halle3}\\?tab=children`));
  await expect(page.getByTestId("children-table")).not.toContainText(number);
});

test("an asset with children cannot be deleted", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto(`/assets/${seed.halle1}`);
  await page.getByRole("button", { name: "Löschen" }).click();
  await expect(page.getByText("Diese Anlage hat untergeordnete Anlagen")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Halle 1 – Abfüllung" })).toBeVisible();
});

test("QR tab shows the code and prints a PDF label", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto(`/assets/${seed.abfuellGlas}?tab=qr`);
  await expect(page.getByTestId("qr-code").locator("svg")).toBeVisible();
  await expect(page.getByTestId("qr-url")).toHaveText(/\/qr\/[A-Za-z0-9]{16}$/);

  const single = await page.request.get(`/assets/${seed.abfuellGlas}/qr-label`);
  expect(single.status()).toBe(200);
  expect(single.headers()["content-type"]).toBe("application/pdf");
  expect((await single.body()).subarray(0, 5).toString()).toBe("%PDF-");

  const all = await page.request.get(`/assets/${seed.halle1}/qr-label?scope=subtree`);
  expect(all.status()).toBe(200);
  // Halle 1 + 2 lines + 7 machines = 10 labels (one page each)
  expect((await all.body()).toString("latin1").match(/\/Type \/Page\b/g)?.length).toBe(10);
});

test("global search (⌘K) finds assets and opens them", async ({ page }) => {
  await login(page, ADMIN);
  await page.keyboard.press("ControlOrMeta+k");
  const dialog = page.getByRole("dialog", { name: "Suche" });
  await dialog.getByRole("searchbox").fill("kälte");
  await expect(dialog.getByRole("option")).toHaveCount(1);
  await expect(dialog.getByRole("option")).toContainText("Kälteanlage");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Kälteanlage" })).toBeVisible();

  await page.getByRole("button", { name: "Suche öffnen" }).click();
  await dialog.getByRole("searchbox").fill("krones");
  await expect(dialog.getByRole("option")).toHaveCount(4);
});

test("CSV import creates a hierarchy and reports errors", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto("/assets/import");

  const bad = "Nummer;Name;Status\nX 1;Kaputt;irgendwas\n";
  await page.getByLabel("CSV-Datei").setInputFiles({ name: "bad.csv", mimeType: "text/csv", buffer: Buffer.from(bad) });
  await expect(page.getByTestId("import-errors")).toContainText("Zeile 2");
  await expect(page.getByRole("button", { name: "Import starten" })).toBeDisabled();

  const csv = [
    "Nummer;Name;Typ;Übergeordnete Nummer;Kategorie;Status;Kritikalität;Gruppe;Hersteller",
    `IMP-${run}-M;Importierte Pumpe;Pumpe;IMP-${run};Anlage;Eingeschränkt;3;Elektrik;Grundfos`,
    `IMP-${run};Importhalle ${run};Halle;WERK-NH;Standort;In Betrieb;2;;`,
  ].join("\r\n");
  await page.getByLabel("CSV-Datei").setInputFiles({ name: "ok.csv", mimeType: "text/csv", buffer: Buffer.from("﻿" + csv) });
  await expect(page.getByTestId("import-summary")).toContainText("2 Zeilen · 2 neu");
  await page.getByRole("button", { name: "Import starten" }).click();
  await expect(page.getByRole("status")).toContainText("2 angelegt, 0 aktualisiert");

  await page.goto(`/assets?q=IMP-${run}`);
  await expect(page.getByTestId("result-count")).toHaveText("2 Anlagen");
  await page.getByRole("link", { name: "Importierte Pumpe" }).click();
  await expect(page.getByRole("navigation", { name: "Pfad" })).toContainText(`Importhalle ${run}`);
  await expect(page.getByTestId("asset-overview")).toContainText("Pumpe");
  await expect(page.getByTestId("asset-overview")).toContainText("Elektrik");
});

test("technicians read assets but cannot change them", async ({ page }) => {
  await login(page, "mechaniker1@demo.werkpilot.local");
  await page.goto("/assets");
  await expect(page.getByTestId("asset-table").locator('[data-number="WERK-NH"]')).toBeVisible();
  await expect(page.getByRole("link", { name: "Anlage anlegen" })).toHaveCount(0);
  await page.goto(`/assets/${seed.abfuellGlas}`);
  await expect(page.getByRole("link", { name: "Bearbeiten" })).toHaveCount(0);
  await page.goto("/assets/new");
  await expect(page).toHaveURL(/\/assets$/);
});

test("assets of another workspace stay invisible", async ({ page }) => {
  await login(page, "admin@fremdfirma.werkpilot.local");
  await page.goto("/assets");
  const table = page.getByTestId("asset-table");
  await expect(table.locator('[data-number="FF-WERK"]')).toBeVisible();
  await expect(table).not.toContainText("Werk Nordheim");
  await page.goto(`/assets/${seed.abfuellGlas}`);
  await expect(page.getByText("This page could not be found.")).toBeVisible();
  const pdf = await page.request.get(`/assets/${seed.abfuellGlas}/qr-label`);
  expect(pdf.status()).toBe(404);
});
