import type { AssetCategory, AssetStatus } from "@werkpilot/shared";

export const ASSET_LIST_COLUMNS =
  "id, number, name, parent_id, category, status, criticality, type_name, type_icon, group_name, manufacturer, model, serial_number, year_built, updated_at, child_count";

export type AssetListRow = {
  id: string;
  number: string;
  name: string;
  parent_id: string | null;
  category: AssetCategory;
  status: AssetStatus;
  criticality: number;
  type_name: string | null;
  type_icon: string | null;
  group_name: string | null;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  year_built: number | null;
  updated_at: string;
  child_count: number | null;
};

/** Optional columns of the asset list (number + name are always shown). */
export const optionalColumns = [
  "type",
  "status",
  "criticality",
  "group",
  "manufacturer",
  "model",
  "serial_number",
  "year_built",
  "updated_at",
] as const;
export type OptionalColumn = (typeof optionalColumns)[number];
export const defaultColumns: OptionalColumn[] = ["type", "status", "criticality", "group"];
