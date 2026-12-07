import { describe, expect, it } from "vitest";
import { assetImportTemplate, mapHeader, prepareAssetImport } from "./assetImport";

describe("mapHeader", () => {
  it("accepts German and English column names", () => {
    expect(mapHeader(" Nummer ")).toBe("number");
    expect(mapHeader("Übergeordnete Nummer")).toBe("parent_number");
    expect(mapHeader("serial_number")).toBe("serial_number");
    expect(mapHeader("Kommentar")).toBeNull();
  });
});

describe("prepareAssetImport", () => {
  it("orders parents before children and normalises values", () => {
    const csv = [
      "Nummer;Name;Übergeordnete Nummer;Status;Kategorie;Kritikalität;Kommentar",
      "M-1;Presse;H-9;Angehalten;Anlage;Sicherheit;x",
      "H-9;Halle 9;WERK;In Betrieb;Standort;2;",
    ].join("\n");
    const p = prepareAssetImport(csv, ["WERK"]);
    expect(p.issues).toEqual([]);
    expect(p.ignoredColumns).toEqual(["Kommentar"]);
    expect(p.rows.map((r) => r.number)).toEqual(["H-9", "M-1"]);
    expect(p.rows[1]).toMatchObject({ line: 2, status: "stopped", category: "asset", criticality: "4" });
    expect(p.updates).toEqual([]);
  });

  it("reports existing numbers as updates", () => {
    const p = prepareAssetImport("Nummer;Name\nwerk;Werk neu", ["WERK"]);
    expect(p.updates).toEqual(["werk"]);
  });

  it("reports missing columns", () => {
    const p = prepareAssetImport("Nummer;Typ\nA;Maschine");
    expect(p.issues.map((i) => i.message)).toEqual(["Spalte „Name“ fehlt."]);
  });

  it("validates rows with line numbers", () => {
    const csv = [
      "Nummer,Name,Status,Baujahr,Kritikalität,Übergeordnete Nummer",
      "A 1,Mit Leerzeichen,,,,",
      "B,,kaputt,1800,7,",
      "C,Kind,,,,UNBEKANNT",
      "C,Doppelt,,,,",
    ].join("\n");
    const messages = prepareAssetImport(csv).issues.map((i) => `${i.line}: ${i.message}`);
    expect(messages).toEqual([
      "2: Die Nummer darf keine Leerzeichen enthalten.",
      "3: Name fehlt.",
      "3: Status „kaputt“ ist unbekannt (erlaubt: In Betrieb, Eingeschränkt, Angehalten).",
      "3: Kritikalität „7“ ist ungültig (1–4).",
      "3: Baujahr „1800“ ist ungültig.",
      "4: Übergeordnete Anlage „UNBEKANNT“ gibt es weder in der Datei noch im System.",
      "5: Nummer „C“ kommt mehrfach vor (auch in Zeile 4).",
    ]);
  });

  it("detects cycles inside the file", () => {
    const p = prepareAssetImport("Nummer;Name;Übergeordnete Nummer\nA;A;B\nB;B;A");
    expect(p.issues.some((i) => i.message.startsWith("Zirkuläre Hierarchie"))).toBe(true);
  });

  it("accepts its own template", () => {
    const p = prepareAssetImport(assetImportTemplate());
    expect(p.issues).toEqual([]);
    expect(p.rows.map((r) => r.number)).toEqual(["HALLE-4", "H4-PRESSE"]);
    expect(p.rows[1]).toMatchObject({ responsible_group: "Mechanik", year_built: "2022", category: "asset" });
  });

  it("reports an empty file", () => {
    expect(prepareAssetImport("").issues[0]!.message).toBe("Die Datei ist leer.");
  });
});
