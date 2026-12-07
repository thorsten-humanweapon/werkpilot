import { z } from "zod";

/** SPEC 4.2 – asset enums, labels and validation shared by web (and later mobile). */
export const assetStatuses = ["in_operation", "restricted", "stopped"] as const;
export type AssetStatus = (typeof assetStatuses)[number];
export const assetStatusLabels: Record<AssetStatus, string> = {
  in_operation: "In Betrieb",
  restricted: "Eingeschränkt",
  stopped: "Angehalten",
};

export const assetCategories = ["location", "asset"] as const;
export type AssetCategory = (typeof assetCategories)[number];
export const assetCategoryLabels: Record<AssetCategory, string> = {
  location: "Standort / Bereich",
  asset: "Anlage",
};

export const criticalities = [1, 2, 3, 4] as const;
export type Criticality = (typeof criticalities)[number];
export const criticalityLabels: Record<Criticality, string> = {
  1: "Nicht kritisch",
  2: "Wichtig",
  3: "Kernprozess",
  4: "Sicherheit",
};

export function isCriticality(value: number): value is Criticality {
  return (criticalities as readonly number[]).includes(value);
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Höchstens ${max} Zeichen.` })
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const optionalUuid = z
  .union([z.uuid(), z.literal("")])
  .nullable()
  .optional()
  .transform((v) => (v ? v : null));

export const assetNumberSchema = z
  .string()
  .trim()
  .min(1, { error: "Bitte eine Nummer angeben." })
  .max(40, { error: "Höchstens 40 Zeichen." })
  .regex(/^\S+$/, { error: "Die Nummer darf keine Leerzeichen enthalten." });

/** Create/edit form (W1). Empty strings from HTML forms become null. */
export const assetFormSchema = z.object({
  number: assetNumberSchema,
  name: z.string().trim().min(1, { error: "Bitte einen Namen angeben." }).max(120, { error: "Höchstens 120 Zeichen." }),
  asset_type_id: optionalUuid,
  parent_id: optionalUuid,
  category: z.enum(assetCategories),
  status: z.enum(assetStatuses),
  criticality: z.coerce.number().int().min(1).max(4),
  responsible_group_id: optionalUuid,
  manufacturer: optionalText(120),
  model: optionalText(120),
  serial_number: optionalText(120),
  year_built: z
    .union([z.literal(""), z.coerce.number().int().min(1900, { error: "Baujahr ab 1900." }).max(2100, { error: "Baujahr bis 2100." })])
    .nullable()
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
});
export type AssetFormInput = z.input<typeof assetFormSchema>;
export type AssetFormValues = z.output<typeof assetFormSchema>;

/** Position on a floor plan in percent (0–100), rounded to 2 decimals like the DB column. */
export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.min(100, Math.max(0, value)) * 100) / 100;
}

export const QR_TOKEN_PATTERN = /^[A-Za-z0-9]{16}$/;

/** Public URL encoded in the QR label (page P1, live from M2). */
export function assetQrUrl(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/qr/${encodeURIComponent(token)}`;
}

// ---------------------------------------------------------------------------
// Hierarchy helpers
// ---------------------------------------------------------------------------
export type TreeNode<T> = T & { children: TreeNode<T>[] };

/** Builds a forest from flat rows. Rows whose parent is not in the list become roots. */
export function buildTree<T extends { id: string; parent_id: string | null }>(
  rows: readonly T[],
  compare?: (a: T, b: T) => number,
): TreeNode<T>[] {
  const nodes = new Map<string, TreeNode<T>>();
  for (const row of rows) nodes.set(row.id, { ...row, children: [] });
  const roots: TreeNode<T>[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent_id ? nodes.get(node.parent_id) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  if (compare) {
    const sortRec = (list: TreeNode<T>[]) => {
      list.sort(compare);
      list.forEach((n) => sortRec(n.children));
    };
    sortRec(roots);
  }
  return roots;
}

/** Ids of an asset and all of its descendants (to exclude them as possible parents). */
export function descendantIds<T extends { id: string; parent_id: string | null }>(rows: readonly T[], rootId: string): Set<string> {
  const byParent = new Map<string, string[]>();
  for (const r of rows) {
    if (!r.parent_id) continue;
    const list = byParent.get(r.parent_id) ?? [];
    list.push(r.id);
    byParent.set(r.parent_id, list);
  }
  const result = new Set<string>([rootId]);
  const stack = [rootId];
  while (stack.length) {
    const id = stack.pop()!;
    for (const child of byParent.get(id) ?? []) {
      if (!result.has(child)) {
        result.add(child);
        stack.push(child);
      }
    }
  }
  return result;
}

export const assetSortKeys = ["number", "name", "status", "criticality", "updated_at"] as const;
export type AssetSortKey = (typeof assetSortKeys)[number];

const statusOrder: Record<AssetStatus, number> = { stopped: 0, restricted: 1, in_operation: 2 };

export function compareAssets<T extends { number: string; name: string; status: AssetStatus; criticality: number; updated_at?: string }>(
  key: AssetSortKey,
  dir: "asc" | "desc" = "asc",
) {
  const sign = dir === "asc" ? 1 : -1;
  const collator = new Intl.Collator("de", { numeric: true, sensitivity: "base" });
  return (a: T, b: T): number => {
    let r = 0;
    switch (key) {
      case "number":
        r = collator.compare(a.number, b.number);
        break;
      case "name":
        r = collator.compare(a.name, b.name);
        break;
      case "status":
        r = statusOrder[a.status] - statusOrder[b.status];
        break;
      case "criticality":
        r = a.criticality - b.criticality;
        break;
      case "updated_at":
        r = (a.updated_at ?? "").localeCompare(b.updated_at ?? "");
        break;
    }
    return r * sign || collator.compare(a.number, b.number);
  };
}
