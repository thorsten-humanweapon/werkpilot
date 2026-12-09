import { getTranslations } from "next-intl/server";
import { Trash2 } from "lucide-react";
import { formatDateTime, formatMinutes, labourCost, timeEntrySourceLabels, todayInBerlin } from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { deleteTimeEntry } from "../actions";
import { TimeForm } from "./time-form";

const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

/** Tab „Zeiten“: bookings from the stopwatch and manual ones, totals per person and labour cost. */
export async function TimeEntries({ workOrderId, userId, canPlan, canExecute, finished }: {
  workOrderId: string; userId: string; canPlan: boolean; canExecute: boolean; finished: boolean;
}) {
  const t = await getTranslations("workOrders.time");
  const { workspace } = await getSession();
  const supabase = await createClient();
  const [{ data: entries }, { data: people }] = await Promise.all([
    supabase.from("time_entries").select("id, user_id, started_at, ended_at, minutes, source").eq("work_order_id", workOrderId).order("started_at"),
    supabase.from("profiles").select("id, full_name, job_title, hourly_rate").order("full_name"),
  ]);
  const byId = new Map((people ?? []).map((p) => [p.id, p]));
  const rate = (u: string) => (byId.get(u)?.hourly_rate != null ? Number(byId.get(u)!.hourly_rate) : workspace.default_hourly_rate);
  const list = entries ?? [];
  const total = list.reduce((s, e) => s + e.minutes, 0);
  const cost = list.reduce((s, e) => s + labourCost(e.minutes, rate(e.user_id)), 0);

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap gap-4 text-sm">
        <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3">
          <div className="text-xs text-neutral-600">{t("total")}</div>
          <div className="text-lg font-semibold" data-testid="time-total">{formatMinutes(total)}</div>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3">
          <div className="text-xs text-neutral-600">{t("cost")}</div>
          <div className="text-lg font-semibold">{euro.format(cost)}</div>
        </div>
      </div>
      {list.length === 0 ? <p className="text-sm text-neutral-600">{t("empty")}</p> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="time-table">
            <thead className="text-xs uppercase tracking-wide text-neutral-600">
              <tr>
                <th className="px-4 py-2 font-medium">{t("person")}</th>
                <th className="py-2 pr-3 font-medium">{t("from")}</th>
                <th className="py-2 pr-3 font-medium">{t("to")}</th>
                <th className="py-2 pr-3 font-medium">{t("source")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("duration")}</th>
                <th className="py-2 pr-4" />
              </tr>
            </thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id} className="border-t border-neutral-100" data-testid="time-row">
                  <td className="px-4 py-2">{byId.get(e.user_id)?.full_name ?? "–"}</td>
                  <td className="whitespace-nowrap py-2 pr-3">{formatDateTime(e.started_at)}</td>
                  <td className="whitespace-nowrap py-2 pr-3">{formatDateTime(e.ended_at)}</td>
                  <td className="py-2 pr-3 text-xs">{timeEntrySourceLabels[e.source]}</td>
                  <td className="whitespace-nowrap py-2 pr-3 text-right">{formatMinutes(e.minutes)}</td>
                  <td className="py-2 pr-4 text-right">
                    {!finished && (e.user_id === userId || canPlan) ? (
                      <form action={deleteTimeEntry}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="work_order_id" value={workOrderId} />
                        <Button type="submit" variant="ghost" size="icon" className="h-7 w-7" aria-label={t("delete")}>
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </Button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {!finished && (canExecute || canPlan) ? (
        <TimeForm
          workOrderId={workOrderId}
          today={todayInBerlin()}
          people={(canPlan ? (people ?? []) : (people ?? []).filter((p) => p.id === userId)).map((p) => ({ id: p.id, label: p.full_name }))}
          defaultUser={userId}
        />
      ) : null}
    </div>
  );
}
