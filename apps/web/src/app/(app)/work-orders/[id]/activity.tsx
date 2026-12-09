import { getTranslations } from "next-intl/server";
import {
  checkResultLabels,
  formatDate,
  formatDateTime,
  formatMinutes,
  workOrderPriorityLabels,
  workOrderStatusLabels,
  workOrderTypeLabels,
  type CheckResult,
  type WorkOrderPriority,
  type WorkOrderStatus,
  type WorkOrderType,
} from "@werkpilot/shared";
import { createClient } from "@/lib/supabase/server";

const FIELDS = ["subject", "description", "type", "priority", "status", "asset_id", "assigned_group_id", "assigned_user_ids", "start_date", "due_date", "estimated_minutes"] as const;
type Diff = Record<string, { old: unknown; new: unknown }> & { new?: Record<string, unknown>; old?: Record<string, unknown> };

/** Tab „Aktivitäten“: history of the order, its procedures, steps, notes and times (activity_log). */
export async function WorkOrderActivity({ workOrderId }: { workOrderId: string }) {
  const t = await getTranslations("workOrders.activity");
  const tf = await getTranslations("workOrders.field");
  const supabase = await createClient();
  const childFilter = `diff->new->>work_order_id.eq.${workOrderId},diff->old->>work_order_id.eq.${workOrderId}`;
  const [{ data: own }, { data: children }, { data: stepRows }, { data: people }, { data: assets }, { data: groups }] = await Promise.all([
    supabase.from("activity_log").select("id, entity_type, action, diff, user_id, created_at").eq("entity_type", "work_orders").eq("entity_id", workOrderId)
      .order("created_at", { ascending: false }).limit(200),
    supabase.from("activity_log").select("id, entity_type, action, diff, user_id, created_at")
      .in("entity_type", ["work_order_notes", "time_entries", "work_order_procedures"]).or(childFilter)
      .order("created_at", { ascending: false }).limit(200),
    supabase.from("work_order_procedure_steps").select("id, title").eq("work_order_id", workOrderId),
    supabase.from("profiles").select("id, full_name"),
    supabase.from("assets").select("id, name"),
    supabase.from("user_groups").select("id, name"),
  ]);
  const titles = new Map((stepRows ?? []).map((s) => [s.id, s.title]));
  const { data: stepLog } = titles.size
    ? await supabase.from("activity_log").select("id, entity_id, action, diff, user_id, created_at")
        .eq("entity_type", "work_order_procedure_steps").in("entity_id", [...titles.keys()])
        .order("created_at", { ascending: false }).limit(300)
    : { data: [] };
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  const lookup = new Map<string, string>([...(assets ?? []), ...(groups ?? [])].map((x) => [x.id, x.name]));

  const show = (field: string, v: unknown): string => {
    if (v === null || v === undefined || v === "") return "–";
    if (field === "status") return workOrderStatusLabels[v as WorkOrderStatus] ?? String(v);
    if (field === "type") return workOrderTypeLabels[v as WorkOrderType] ?? String(v);
    if (field === "priority") return workOrderPriorityLabels[v as WorkOrderPriority] ?? String(v);
    if (field === "assigned_user_ids") return (v as string[]).map((u) => names.get(u) ?? "–").join(", ") || "–";
    if (field === "start_date" || field === "due_date") return formatDate(String(v));
    if (field === "estimated_minutes") return formatMinutes(Number(v));
    if (typeof v === "string" && lookup.has(v)) return lookup.get(v)!;
    return String(v);
  };

  type Entry = { id: string; at: string; who: string; text: string; changes: [string, string, string][] };
  const entries: Entry[] = [];
  const who = (u: string | null) => (u ? (names.get(u) ?? "–") : t("system"));

  for (const e of own ?? []) {
    const diff = (e.diff ?? {}) as Diff;
    if (e.action === "insert") entries.push({ id: e.id, at: e.created_at, who: who(e.user_id), text: t("created"), changes: [] });
    else if (e.action === "update") {
      const changes = Object.entries(diff).filter(([k]) => (FIELDS as readonly string[]).includes(k))
        .map(([k, v]) => [tf(k === "asset_id" ? "asset" : k === "assigned_group_id" ? "group" : k === "assigned_user_ids" ? "people"
          : k === "start_date" ? "startDate" : k === "due_date" ? "dueDate" : k === "estimated_minutes" ? "estimate" : k), show(k, v.old), show(k, v.new)] as [string, string, string]);
      const report = "report_pdf_url" in diff && diff.report_pdf_url?.new;
      if (report) entries.push({ id: `${e.id}-r`, at: e.created_at, who: who(e.user_id), text: t("report"), changes: [] });
      if (changes.length) entries.push({ id: e.id, at: e.created_at, who: who(e.user_id), text: t("updated"), changes });
      else if ("timer_running_since" in diff && !changes.length && !report) {
        entries.push({ id: e.id, at: e.created_at, who: who(e.user_id), text: diff.timer_running_since!.new ? t("timerStarted") : t("timerStopped"), changes: [] });
      }
    }
  }
  for (const e of children ?? []) {
    const row = ((e.diff as Diff)?.new ?? (e.diff as Diff)?.old ?? {}) as Record<string, unknown>;
    let text: string | null = null;
    if (e.entity_type === "work_order_notes") text = e.action === "insert" ? t("noteAdded") : e.action === "delete" ? t("noteDeleted") : null;
    if (e.entity_type === "time_entries") {
      const label = `${formatMinutes(Number(row.minutes))} · ${names.get(String(row.user_id)) ?? "–"}`;
      text = e.action === "insert" ? t("timeAdded", { label }) : e.action === "delete" ? t("timeDeleted", { label }) : null;
    }
    if (e.entity_type === "work_order_procedures") {
      if (e.action === "insert") text = t("procedureAdded", { name: String(row.name) });
      else if (e.action === "delete") text = t("procedureRemoved", { name: String(row.name) });
      else {
        const st = (e.diff as Diff).status;
        if (st) text = t("procedureStatus", { status: t(`procStatus.${String(st.new)}`) });
      }
    }
    if (text) entries.push({ id: e.id, at: e.created_at, who: who(e.user_id), text, changes: [] });
  }
  for (const e of stepLog ?? []) {
    const diff = (e.diff ?? {}) as Diff;
    const title = titles.get(e.entity_id) ?? "";
    let value: string | null = null;
    if (diff.check_result) value = diff.check_result.new ? checkResultLabels[diff.check_result.new as CheckResult] : null;
    else if (diff.number_value) value = diff.number_value.new != null ? String(diff.number_value.new).replace(".", ",") : null;
    else if (diff.text_value) value = (diff.text_value.new as string | null) ?? null;
    else if (diff.photo_url) value = diff.photo_url.new ? t("photo") : null;
    else if (diff.signature_url) value = diff.signature_url.new ? t("signed") : null;
    else continue;
    entries.push({ id: e.id, at: e.created_at, who: who(e.user_id), text: value ? t("stepSaved", { title, value }) : t("stepCleared", { title }), changes: [] });
  }
  entries.sort((a, b) => b.at.localeCompare(a.at));

  if (entries.length === 0) return <p className="text-sm text-neutral-600">{t("empty")}</p>;
  return (
    <ol className="flex max-w-3xl flex-col gap-2" data-testid="wo-activity">
      {entries.map((e) => (
        <li key={e.id} className="rounded-lg border border-neutral-200 bg-white p-3 text-sm">
          <div className="text-xs text-neutral-600">{formatDateTime(e.at)}</div>
          <div><span className="font-medium">{e.who}</span> {e.text}</div>
          {e.changes.length ? (
            <ul className="mt-1 text-neutral-800">
              {e.changes.map(([label, from, to]) => (
                <li key={label}>{label}: <span className="text-neutral-600 line-through">{from}</span> → <span className="font-medium">{to}</span></li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
