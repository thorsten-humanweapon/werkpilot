import { getTranslations } from "next-intl/server";
import { assetCategoryLabels, assetStatusLabels, criticalityLabels, formatDateTime, isCriticality, type AssetCategory, type AssetStatus } from "@werkpilot/shared";
import { createClient } from "@/lib/supabase/server";

/** Fields shown in the change history; technical columns are skipped. */
const fieldKeys: Record<string, string> = {
  number: "number", name: "name", asset_type_id: "type", parent_id: "parent", category: "category", status: "status",
  criticality: "criticality", responsible_group_id: "group", manufacturer: "manufacturer", model: "model",
  serial_number: "serial_number", year_built: "year_built", image_url: "image",
};

type Diff = Record<string, { old: unknown; new: unknown }> & { new?: Record<string, unknown>; old?: Record<string, unknown> };

export async function ActivityList({ assetId }: { assetId: string }) {
  const t = await getTranslations("assets");
  const supabase = await createClient();
  const [{ data: assetLog }, { data: noteLog }, { data: members }, { data: types }, { data: groups }, { data: assets }] = await Promise.all([
    supabase.from("activity_log").select("id, action, diff, user_id, created_at").eq("entity_type", "assets").eq("entity_id", assetId)
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("activity_log").select("id, action, diff, user_id, created_at").eq("entity_type", "asset_notes")
      .or(`diff->new->>asset_id.eq.${assetId},diff->old->>asset_id.eq.${assetId}`)
      .in("action", ["insert", "delete"]).order("created_at", { ascending: false }).limit(100),
    supabase.from("profiles").select("id, full_name"),
    supabase.from("asset_types").select("id, name"),
    supabase.from("user_groups").select("id, name"),
    supabase.from("assets").select("id, name"),
  ]);
  const names = new Map((members ?? []).map((m) => [m.id, m.full_name]));
  const lookup = new Map<string, string>([
    ...(types ?? []).map((x) => [x.id, x.name] as [string, string]),
    ...(groups ?? []).map((x) => [x.id, x.name] as [string, string]),
    ...(assets ?? []).map((x) => [x.id, x.name] as [string, string]),
  ]);
  const show = (field: string, v: unknown): string => {
    if (v === null || v === undefined || v === "") return "–";
    if (field === "status") return assetStatusLabels[v as AssetStatus] ?? String(v);
    if (field === "category") return assetCategoryLabels[v as AssetCategory] ?? String(v);
    if (field === "criticality") return isCriticality(Number(v)) ? `${v} · ${criticalityLabels[Number(v) as 1]}` : String(v);
    if (field === "image_url") return "Bild";
    if (typeof v === "string" && lookup.has(v)) return lookup.get(v)!;
    return String(v);
  };

  const entries = [...(assetLog ?? []).map((e) => ({ ...e, kind: "asset" as const })), ...(noteLog ?? []).map((e) => ({ ...e, kind: "note" as const }))]
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  if (entries.length === 0) return <p className="text-sm text-neutral-600">{t("activity.empty")}</p>;

  return (
    <ol className="flex max-w-3xl flex-col gap-3" data-testid="activity">
      {entries.map((e) => {
        const who = e.user_id ? (names.get(e.user_id) ?? "–") : t("activity.system");
        const diff = (e.diff ?? {}) as Diff;
        let text: string;
        let changes: [string, string, string][] = [];
        if (e.kind === "note") text = e.action === "insert" ? t("activity.noteAdded") : t("activity.noteDeleted");
        else if (e.action === "insert") text = t("activity.created");
        else if (e.action === "delete") text = t("activity.deleted");
        else {
          text = t("activity.updated");
          changes = Object.entries(diff)
            .filter(([k]) => k in fieldKeys)
            .map(([k, v]) => [t(`col.${fieldKeys[k]}` as "col.name"), show(k, v.old), show(k, v.new)]);
          if (changes.length === 0) return null;
        }
        return (
          <li key={e.id} className="rounded-lg border border-neutral-200 bg-white p-3 text-sm">
            <div className="text-xs text-neutral-600">{formatDateTime(e.created_at)}</div>
            <div>
              <span className="font-medium">{who}</span> {text}
            </div>
            {changes.length ? (
              <ul className="mt-1 text-neutral-800">
                {changes.map(([label, from, to]) => (
                  <li key={label}>
                    {label}: <span className="text-neutral-600 line-through">{from}</span> → <span className="font-medium">{to}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
