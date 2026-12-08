import {
  assetNumberSchema,
  assetStatusLabels,
  criticalityLabels,
  type AssetCategory,
  type AssetStatus,
} from "./assets";
import { csvCell, parseCsv } from "./csv";

/** Columns understood by the asset CSV import (SPEC 11). */
export const assetImportFields = [
  "number",
  "name",
  "type",
  "parent_number",
  "category",
  "status",
  "criticality",
  "responsible_group",
  "manufacturer",
  "model",
  "serial_number",
  "year_built",
] as const;
export type AssetImportField = (typeof assetImportFields)[number];

/** German column titles used in the template; other spellings are accepted as aliases. */
export const assetImportHeaders: Record<AssetImportField, string> = {
  number: "Nummer",
  name: "Name",
  type: "Typ",
  parent_number: "Übergeordnete Nummer",
  category: "Kategorie",
  status: "Status",
  criticality: "Kritikalität",
  responsible_group: "Gruppe",
  manufacturer: "Hersteller",
  model: "Modell",
  serial_number: "Seriennummer",
  year_built: "Baujahr",
};

const aliases: Record<AssetImportField, string[]> = {
  number: ["nummer", "id", "anlagennummer", "number", "nr", "nr."],
  name: ["name", "bezeichnung", "anlagenname"],
  type: ["typ", "anlagentyp", "type", "asset_type"],
  parent_number: ["übergeordnete nummer", "übergeordnet", "übergeordnete anlage", "parent", "parent_number", "eltern"],
  category: ["kategorie", "category"],
  status: ["status", "anlagenstatus"],
  criticality: ["kritikalität", "kritikalitaet", "criticality"],
  responsible_group: ["gruppe", "verantwortliche gruppe", "responsible_group", "team"],
  manufacturer: ["hersteller", "manufacturer"],
  model: ["modell", "model", "typbezeichnung"],
  serial_number: ["seriennummer", "seriennr.", "seriennr", "serial_number", "serial"],
  year_built: ["baujahr", "year_built", "year"],
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export function mapHeader(header: string): AssetImportField | null {
  const h = norm(header);
  for (const field of assetImportFields) if (aliases[field].includes(h)) return field;
  return null;
}

function parseStatus(v: string): AssetStatus | null {
  const s = norm(v);
  if (["in_operation", "in betrieb", "läuft", "laeuft", "ok", norm(assetStatusLabels.in_operation)].includes(s)) return "in_operation";
  if (["restricted", "eingeschränkt", "eingeschraenkt"].includes(s)) return "restricted";
  if (["stopped", "angehalten", "steht", "gestoppt"].includes(s)) return "stopped";
  return null;
}

function parseCategory(v: string): AssetCategory | null {
  const s = norm(v);
  if (["location", "standort", "bereich", "standort / bereich", "ort"].includes(s)) return "location";
  if (["asset", "anlage", "maschine"].includes(s)) return "asset";
  return null;
}

function parseCriticality(v: string): number | null {
  const s = norm(v);
  if (/^[1-4]$/.test(s)) return Number(s);
  for (const [k, label] of Object.entries(criticalityLabels)) if (norm(label) === s) return Number(k);
  return null;
}

/** Row as sent to `import_assets()`; only columns present in the file are included. */
export type AssetImportRow = { line: number } & Partial<Record<AssetImportField, string>>;

export type AssetImportIssue = { line: number | null; message: string };

export type AssetImportPreview = {
  columns: AssetImportField[];
  ignoredColumns: string[];
  rows: AssetImportRow[];
  issues: AssetImportIssue[];
  /** Numbers that already exist in the workspace and will be updated. */
  updates: string[];
};

/**
 * Parses and validates a CSV file for the asset import and orders rows so that parents
 * come before their children. `existingNumbers` are the asset numbers already in the workspace.
 */
export function prepareAssetImport(text: string, existingNumbers: readonly string[] = []): AssetImportPreview {
  const issues: AssetImportIssue[] = [];
  const table = parseCsv(text);
  if (table.length === 0) {
    return { columns: [], ignoredColumns: [], rows: [], issues: [{ line: null, message: "Die Datei ist leer." }], updates: [] };
  }
  const [header, ...body] = table as [string[], ...string[][]];
  const columns: (AssetImportField | null)[] = header.map(mapHeader);
  const ignoredColumns = header.filter((_, i) => columns[i] === null).map((h) => h.trim()).filter(Boolean);
  const present = columns.filter((c): c is AssetImportField => c !== null);
  for (const required of ["number", "name"] as const) {
    if (!present.includes(required)) {
      issues.push({ line: null, message: `Spalte „${assetImportHeaders[required]}“ fehlt.` });
    }
  }
  if (issues.length) return { columns: present, ignoredColumns, rows: [], issues, updates: [] };

  const existing = new Set(existingNumbers.map((n) => n.toLowerCase()));
  const rows: AssetImportRow[] = [];
  const seen = new Map<string, number>();

  body.forEach((cells, index) => {
    const line = index + 2; // header is line 1
    const row: AssetImportRow = { line };
    columns.forEach((field, i) => {
      if (field) row[field] = (cells[i] ?? "").trim();
    });
    const err = (message: string) => issues.push({ line, message });

    const num = assetNumberSchema.safeParse(row.number ?? "");
    if (!num.success) err(num.error.issues[0]?.message ?? "Ungültige Nummer.");
    if (!row.name) err("Name fehlt.");
    else if (row.name.length > 120) err("Name ist länger als 120 Zeichen.");
    if (row.number) {
      const key = row.number.toLowerCase();
      if (seen.has(key)) err(`Nummer „${row.number}“ kommt mehrfach vor (auch in Zeile ${seen.get(key)}).`);
      else seen.set(key, line);
    }
    if (row.status) {
      const s = parseStatus(row.status);
      if (s) row.status = s;
      else err(`Status „${row.status}“ ist unbekannt (erlaubt: In Betrieb, Eingeschränkt, Angehalten).`);
    }
    if (row.category) {
      const c = parseCategory(row.category);
      if (c) row.category = c;
      else err(`Kategorie „${row.category}“ ist unbekannt (erlaubt: Standort, Anlage).`);
    }
    if (row.criticality) {
      const c = parseCriticality(row.criticality);
      if (c) row.criticality = String(c);
      else err(`Kritikalität „${row.criticality}“ ist ungültig (1–4).`);
    }
    if (row.year_built) {
      const y = Number(row.year_built);
      if (!Number.isInteger(y) || y < 1900 || y > 2100) err(`Baujahr „${row.year_built}“ ist ungültig.`);
    }
    for (const f of ["manufacturer", "model", "serial_number", "type", "responsible_group"] as const) {
      if ((row[f]?.length ?? 0) > 120) err(`${assetImportHeaders[f]} ist zu lang.`);
    }
    if (row.parent_number && row.number && row.parent_number.toLowerCase() === row.number.toLowerCase()) {
      err("Eine Anlage kann nicht sich selbst übergeordnet sein.");
    }
    rows.push(row);
  });

  // Parents must exist in the file or in the workspace.
  for (const row of rows) {
    const p = row.parent_number?.toLowerCase();
    if (p && !seen.has(p) && !existing.has(p)) {
      issues.push({ line: row.line, message: `Übergeordnete Anlage „${row.parent_number}“ gibt es weder in der Datei noch im System.` });
    }
  }

  const ordered = orderParentsFirst(rows, issues);
  const updates = rows.filter((r) => r.number && existing.has(r.number.toLowerCase())).map((r) => r.number!);
  issues.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  return { columns: present, ignoredColumns, rows: ordered, issues, updates };
}

/** Topological order inside the file; reports cycles. */
function orderParentsFirst(rows: AssetImportRow[], issues: AssetImportIssue[]): AssetImportRow[] {
  const byNumber = new Map(rows.filter((r) => r.number).map((r) => [r.number!.toLowerCase(), r]));
  const result: AssetImportRow[] = [];
  const state = new Map<AssetImportRow, "visiting" | "done">();
  const visit = (row: AssetImportRow, path: AssetImportRow[]) => {
    const s = state.get(row);
    if (s === "done") return;
    if (s === "visiting") {
      issues.push({ line: row.line, message: `Zirkuläre Hierarchie: ${[...path, row].map((r) => r.number).join(" → ")}.` });
      return;
    }
    state.set(row, "visiting");
    const parent = row.parent_number ? byNumber.get(row.parent_number.toLowerCase()) : undefined;
    if (parent && parent !== row) visit(parent, [...path, row]);
    state.set(row, "done");
    result.push(row);
  };
  rows.forEach((r) => visit(r, []));
  return result;
}

/** CSV template with header and two example rows (semicolon, opens directly in German Excel). */
export function assetImportTemplate(): string {
  const header = assetImportFields.map((f) => assetImportHeaders[f]);
  const examples = [
    ["HALLE-4", "Halle 4 – Neubau", "Halle", "", "Standort", "In Betrieb", "2", "", "", "", "", ""],
    ["H4-PRESSE", "Hydraulikpresse", "Maschine", "HALLE-4", "Anlage", "In Betrieb", "3", "Mechanik", "Beispiel GmbH", "HP 200", "SN-12345", "2022"],
  ];
  return "﻿" + [header, ...examples].map((r) => r.map((c) => csvCell(c)).join(";")).join("\r\n") + "\r\n";
}
