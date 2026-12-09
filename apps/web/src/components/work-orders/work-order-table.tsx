import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { formatDateTime, workOrderTypeLabels, type Database } from "@werkpilot/shared";
import { PriorityBadge, WorkOrderStatusBadge } from "@/components/requests/badges";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type WorkOrderRow = Pick<
  Database["public"]["Views"]["work_order_list"]["Row"],
  "id" | "number" | "subject" | "type" | "priority" | "status" | "asset_id" | "asset_name" | "asset_number" | "group_name" | "work_request_id" | "work_request_number" | "created_at"
>;

export const WORK_ORDER_COLUMNS =
  "id, number, subject, type, priority, status, asset_id, asset_name, asset_number, group_name, work_request_id, work_request_number, created_at";

/** Read-only work order table (M2). Detail page, editing and execution follow in M3. */
export async function WorkOrderTable({ rows, highlight, hideAsset }: { rows: WorkOrderRow[]; highlight?: string; hideAsset?: boolean }) {
  const t = await getTranslations("workOrders");
  if (rows.length === 0) return <p className="text-sm text-neutral-600">{t("empty")}</p>;
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left text-sm" data-testid="work-orders-table">
        <thead className="text-xs uppercase tracking-wide text-neutral-600">
          <tr>
            <th className="px-4 py-2 font-medium">{t("col.number")}</th>
            <th className="py-2 pr-3 font-medium">{t("col.subject")}</th>
            <th className="py-2 pr-3 font-medium">{t("col.status")}</th>
            <th className="py-2 pr-3 font-medium">{t("col.priority")}</th>
            <th className="py-2 pr-3 font-medium">{t("col.type")}</th>
            {hideAsset ? null : <th className="py-2 pr-3 font-medium">{t("col.asset")}</th>}
            <th className="py-2 pr-3 font-medium">{t("col.group")}</th>
            <th className="py-2 pr-3 font-medium">{t("col.origin")}</th>
            <th className="py-2 pr-4 font-medium">{t("col.createdAt")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.id} data-testid="work-order-row" className={cn("border-t border-neutral-100", w.id === highlight && "bg-primary-50")}>
              <td className="whitespace-nowrap px-4 py-2 font-mono text-xs font-medium">{w.number}</td>
              <td className="py-2 pr-3">{w.subject}</td>
              <td className="py-2 pr-3"><WorkOrderStatusBadge status={w.status} /></td>
              <td className="py-2 pr-3"><PriorityBadge priority={w.priority} /></td>
              <td className="py-2 pr-3 text-xs">{workOrderTypeLabels[w.type]}</td>
              {hideAsset ? null : (
                <td className="py-2 pr-3">
                  {w.asset_id ? <Link href={`/assets/${w.asset_id}`} className="hover:underline">{w.asset_name}</Link> : "–"}
                </td>
              )}
              <td className="py-2 pr-3 text-xs">{w.group_name ?? "–"}</td>
              <td className="whitespace-nowrap py-2 pr-3 text-xs">
                {w.work_request_id ? (
                  <Link href={`/requests?status=all&open=${w.work_request_id}`} className="text-primary-700 hover:underline">
                    {t("fromRequest", { number: w.work_request_number ?? "" })}
                  </Link>
                ) : (
                  t("manual")
                )}
              </td>
              <td className="whitespace-nowrap py-2 pr-4 text-xs text-neutral-600">{formatDateTime(w.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
