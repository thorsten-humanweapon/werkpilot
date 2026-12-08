import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { formatDateTime } from "@werkpilot/shared";
import { FailureTypeList, ReportedStatusBadge, RequestStatusBadge } from "@/components/requests/badges";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/** Asset tab „Meldungen“: all requests for this asset, newest first. */
export async function AssetRequests({ assetId }: { assetId: string }) {
  const t = await getTranslations("requests");
  const supabase = await createClient();
  const { data } = await supabase
    .from("work_request_list")
    .select("id, number, status, reported_asset_status, failure_types, description, work_order_number, reporter_name, reporter_email, created_at")
    .eq("asset_id", assetId)
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = data ?? [];
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Link href={`/requests/new?asset=${assetId}`} className={buttonVariants({ size: "sm" })}>
          <Plus className="h-4 w-4" aria-hidden />
          {t("new")}
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-neutral-600">{t("empty.asset")}</p>
      ) : (
        <Card>
          <table className="w-full text-left text-sm" data-testid="asset-requests">
            <thead className="text-xs uppercase tracking-wide text-neutral-600">
              <tr>
                <th className="px-4 py-2 font-medium">{t("col.status")}</th>
                <th className="py-2 pr-3 font-medium">{t("col.number")}</th>
                <th className="py-2 pr-3 font-medium">{t("col.assetStatus")}</th>
                <th className="py-2 pr-3 font-medium">{t("col.failureTypes")}</th>
                <th className="py-2 pr-3 font-medium">{t("col.description")}</th>
                <th className="py-2 pr-3 font-medium">{t("col.workOrder")}</th>
                <th className="py-2 pr-4 font-medium">{t("col.createdAt")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={cn("border-t border-neutral-100 align-top", r.reported_asset_status === "stopped" && "bg-red-50/60")}>
                  <td className="px-4 py-2"><RequestStatusBadge status={r.status} /></td>
                  <td className="py-2 pr-3">
                    <Link href={`/requests?status=all&open=${r.id}`} className="font-mono text-xs font-medium text-primary-700 hover:underline">{r.number}</Link>
                  </td>
                  <td className="py-2 pr-3"><ReportedStatusBadge status={r.reported_asset_status} /></td>
                  <td className="py-2 pr-3"><FailureTypeList types={r.failure_types} /></td>
                  <td className="max-w-sm py-2 pr-3"><span className="line-clamp-2">{r.description}</span></td>
                  <td className="py-2 pr-3 font-mono text-xs">{r.work_order_number ?? "–"}</td>
                  <td className="whitespace-nowrap py-2 pr-4 text-xs text-neutral-600">{formatDateTime(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
