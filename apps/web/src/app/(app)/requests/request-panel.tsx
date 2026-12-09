import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FileVideo, X } from "lucide-react";
import { draftWorkOrderFromRequest, formatDateTime, workOrderStatusLabels } from "@werkpilot/shared";
import { StatusBadge } from "@/components/assets/badges";
import { FailureTypeList, ReportedStatusBadge, RequestStatusBadge } from "@/components/requests/badges";
import { resolveFileUrl } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";
import { ReviewForms } from "./review-forms";

/** Detail panel next to the list (S2): request data, attachments and „Auftrag aus Meldung“ (W6). */
export async function RequestPanel({ id, closeHref, canReview }: { id: string; closeHref: string; canReview: boolean }) {
  const t = await getTranslations("requests");
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("work_requests")
    .select(
      `id, number, status, description, reported_asset_status, failure_types, reporter_email, rejection_reason, created_at, decided_at,
       assets(id, number, name, status, criticality, responsible_group_id),
       reporter:profiles!work_requests_reporter_user_id_fkey(full_name),
       decider:profiles!work_requests_decided_by_fkey(full_name),
       work_orders!work_requests_work_order_fkey(id, number, status, subject)`,
    )
    .eq("id", id)
    .maybeSingle();

  if (!r) {
    return (
      <aside className="w-[28rem] shrink-0 rounded-lg border border-neutral-200 bg-white p-5 text-sm" data-testid="request-panel">
        <p>{t("errors.notFound")}</p>
        <Link href={closeHref} className="mt-2 inline-block text-primary-700 underline">{t("close")}</Link>
      </aside>
    );
  }

  const [{ data: files }, { data: groups }] = await Promise.all([
    supabase.from("attachments").select("id, file_url, file_name, mime, size").eq("entity_type", "work_request").eq("entity_id", id).order("created_at"),
    supabase.from("user_groups").select("id, name").order("name"),
  ]);
  const attachments = await Promise.all(
    (files ?? []).map(async (f) => ({ ...f, url: await resolveFileUrl(supabase, f.file_url) })),
  );

  const asset = r.assets!;
  const draft = draftWorkOrderFromRequest({
    description: r.description,
    reported_asset_status: r.reported_asset_status,
    failure_types: r.failure_types,
    asset,
  });
  const wo = r.work_orders;

  return (
    <aside
      className="sticky top-0 flex max-h-[calc(100vh-7rem)] w-[28rem] shrink-0 flex-col overflow-y-auto rounded-lg border border-neutral-200 bg-white shadow-sm"
      data-testid="request-panel"
      aria-label={r.number}
    >
      <div className="flex items-start justify-between gap-2 border-b border-neutral-200 p-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-mono text-lg font-semibold" data-testid="panel-number">{r.number}</h2>
            <RequestStatusBadge status={r.status} />
          </div>
          <p className="text-xs text-neutral-600">{formatDateTime(r.created_at)}</p>
        </div>
        <Link href={closeHref} scroll={false} className="rounded p-1 hover:bg-neutral-100" aria-label={t("close")}>
          <X className="h-5 w-5" aria-hidden />
        </Link>
      </div>

      <div className="flex flex-col gap-4 p-4 text-sm">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-neutral-600">{t("col.asset")}</dt>
          <dd>
            <Link href={`/assets/${asset.id}`} className="font-medium text-primary-700 hover:underline">{asset.name}</Link>
            <span className="ml-2 font-mono text-xs text-neutral-400">{asset.number}</span>
            <div className="mt-1 flex items-center gap-1 text-xs text-neutral-600">{t("currentAssetStatus")} <StatusBadge status={asset.status} /></div>
          </dd>
          <dt className="text-neutral-600">{t("col.assetStatus")}</dt>
          <dd><ReportedStatusBadge status={r.reported_asset_status} /></dd>
          <dt className="text-neutral-600">{t("col.failureTypes")}</dt>
          <dd><FailureTypeList types={r.failure_types} /></dd>
          <dt className="text-neutral-600">{t("col.createdBy")}</dt>
          <dd>{r.reporter?.full_name ?? (r.reporter_email ? <a className="text-primary-700 underline" href={`mailto:${r.reporter_email}`}>{r.reporter_email}</a> : t("anonymous"))}</dd>
        </dl>

        <div>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-600">{t("col.description")}</h3>
          <p className="whitespace-pre-wrap" data-testid="panel-description">{r.description}</p>
        </div>

        {attachments.length ? (
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-600">{t("attachments")}</h3>
            <ul className="grid grid-cols-2 gap-2" data-testid="panel-attachments">
              {attachments.map((f) => (
                <li key={f.id}>
                  {f.url && f.mime.startsWith("image/") && !f.mime.includes("hei") ? (
                    <a href={f.url} target="_blank" rel="noopener">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.url} alt={f.file_name} className="h-28 w-full rounded-md border border-neutral-200 object-cover" />
                    </a>
                  ) : f.url && f.mime.startsWith("video/") ? (
                    <video src={f.url} controls className="h-28 w-full rounded-md border border-neutral-200 bg-black" />
                  ) : (
                    <a href={f.url ?? "#"} target="_blank" rel="noopener" className="flex h-28 flex-col items-center justify-center gap-1 rounded-md border border-neutral-200 text-xs text-primary-700">
                      <FileVideo className="h-6 w-6" aria-hidden />
                      <span className="max-w-full truncate px-2">{f.file_name}</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {r.status === "rejected" ? (
          <div className="rounded-md bg-neutral-100 p-3" data-testid="panel-rejected">
            <p className="font-medium">{t("rejectedBy", { name: r.decider?.full_name ?? "–", date: r.decided_at ? formatDateTime(r.decided_at) : "–" })}</p>
            <p className="mt-1 text-neutral-800">{r.rejection_reason}</p>
          </div>
        ) : null}

        {wo ? (
          <div className="rounded-md border border-green-200 bg-green-50 p-3" data-testid="panel-work-order">
            <p className="text-xs text-neutral-600">{t("workOrderCreated", { name: r.decider?.full_name ?? "–" })}</p>
            <p className="mt-1 font-medium">
              <Link href={`/work-orders?open=${wo.id}`} className="font-mono text-primary-700 hover:underline">{wo.number}</Link> · {wo.subject}
            </p>
            <p className="text-xs text-neutral-600">{workOrderStatusLabels[wo.status]}</p>
          </div>
        ) : null}

        {r.status === "new" && canReview ? (
          <ReviewForms
            key={r.id}
            id={r.id}
            draft={draft}
            groups={groups ?? []}
            reportedStatus={r.reported_asset_status}
            assetStatus={asset.status}
          />
        ) : null}
        {r.status === "new" && !canReview ? <p className="text-xs text-neutral-600">{t("reviewHint")}</p> : null}
      </div>
    </aside>
  );
}
