import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Timer } from "lucide-react";
import { formatDate, formatDateTime, isOverdue, todayInBerlin, workOrderTypeLabels, type Database } from "@werkpilot/shared";
import { PriorityBadge, WorkOrderStatusBadge } from "@/components/requests/badges";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type WorkOrderRow = Pick<
  Database["public"]["Views"]["work_order_list"]["Row"],
  | "id" | "number" | "subject" | "type" | "priority" | "status" | "asset_id" | "asset_name" | "asset_number" | "group_name"
  | "work_request_id" | "work_request_number" | "created_at" | "due_date" | "assignee_names" | "timer_running_since" | "source"
>;

export const WORK_ORDER_COLUMNS =
  "id, number, subject, type, priority, status, asset_id, asset_name, asset_number, group_name, work_request_id, work_request_number, created_at, due_date, assignee_names, timer_running_since, source";

/** Work order table (S3, asset tab „Aufträge“, home „Meine ausstehenden Aufträge“). */
export async function WorkOrderTable({
  rows,
  hideAsset,
  compact,
  emptyText,
}: {
  rows: WorkOrderRow[];
  hideAsset?: boolean;
  compact?: boolean;
  emptyText?: string;
}) {
  const t = await getTranslations("workOrders");
  if (rows.length === 0) return <p className="text-sm text-neutral-600">{emptyText ?? t("empty")}</p>;
  const today = todayInBerlin();
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left text-sm" data-testid="work-orders-table">
        <thead className="text-xs uppercase tracking-wide text-neutral-600">
          <tr>
            <th className="px-4 py-2 font-medium">{t("col.number")}</th>
            <th className="py-2 pr-3 font-medium">{t("col.subject")}</th>
            <th className="py-2 pr-3 font-medium">{t("col.status")}</th>
            <th className="py-2 pr-3 font-medium">{t("col.priority")}</th>
            {compact ? null : <th className="py-2 pr-3 font-medium">{t("col.type")}</th>}
            {hideAsset ? null : <th className="py-2 pr-3 font-medium">{t("col.asset")}</th>}
            <th className="py-2 pr-3 font-medium">{t("col.assigned")}</th>
            <th className="py-2 pr-3 font-medium">{t("col.due")}</th>
            {compact ? null : <th className="py-2 pr-3 font-medium">{t("col.origin")}</th>}
            {compact ? null : <th className="py-2 pr-4 font-medium">{t("col.createdAt")}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => {
            const overdue = isOverdue(w.due_date, w.status, today);
            return (
              <tr key={w.id} data-testid="work-order-row" className="border-t border-neutral-100 align-top">
                <td className="whitespace-nowrap px-4 py-2">
                  <Link href={`/work-orders/${w.id}`} className="font-mono text-xs font-medium text-primary-700 hover:underline">{w.number}</Link>
                </td>
                <td className="py-2 pr-3">
                  <Link href={`/work-orders/${w.id}`} className="hover:underline">{w.subject}</Link>
                  {w.timer_running_since ? (
                    <span className="ml-2 inline-flex items-center gap-0.5 text-xs text-warning" title={t("timerRunning")}>
                      <Timer className="h-3 w-3" aria-hidden />
                      {t("timerRunning")}
                    </span>
                  ) : null}
                </td>
                <td className="py-2 pr-3"><WorkOrderStatusBadge status={w.status} /></td>
                <td className="py-2 pr-3"><PriorityBadge priority={w.priority} /></td>
                {compact ? null : <td className="py-2 pr-3 text-xs">{workOrderTypeLabels[w.type]}</td>}
                {hideAsset ? null : (
                  <td className="py-2 pr-3">
                    {w.asset_id ? <Link href={`/assets/${w.asset_id}`} className="hover:underline">{w.asset_name}</Link> : "–"}
                  </td>
                )}
                <td className="py-2 pr-3 text-xs">
                  {w.assignee_names?.length ? <div>{w.assignee_names.join(", ")}</div> : null}
                  {w.group_name ? <div className="text-neutral-600">{w.group_name}</div> : null}
                  {!w.assignee_names?.length && !w.group_name ? <span className="text-neutral-400">{t("unassigned")}</span> : null}
                </td>
                <td className={cn("whitespace-nowrap py-2 pr-3 text-xs", overdue && "font-semibold text-danger")} data-overdue={overdue || undefined}>
                  {w.due_date ? formatDate(w.due_date) : "–"}
                  {overdue ? <span className="sr-only"> ({t("overdue")})</span> : null}
                </td>
                {compact ? null : (
                  <td className="whitespace-nowrap py-2 pr-3 text-xs">
                    {w.work_request_id ? (
                      <Link href={`/requests?status=all&open=${w.work_request_id}`} className="text-primary-700 hover:underline">
                        {t("fromRequest", { number: w.work_request_number ?? "" })}
                      </Link>
                    ) : (
                      t(`source.${w.source}`)
                    )}
                  </td>
                )}
                {compact ? null : <td className="whitespace-nowrap py-2 pr-4 text-xs text-neutral-600">{formatDateTime(w.created_at)}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
