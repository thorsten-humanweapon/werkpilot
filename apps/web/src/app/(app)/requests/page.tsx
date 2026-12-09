import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Paperclip, Plus } from "lucide-react";
import {
  can,
  formatDateTime,
  type WorkRequestStatus,
} from "@werkpilot/shared";
import { FailureTypeList, ReportedStatusBadge, RequestStatusBadge } from "@/components/requests/badges";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { RequestPanel } from "./request-panel";

export const metadata = { title: "Meldungen" };

const PAGE_SIZES = [20, 50, 100];
const FILTERS = ["new", "approved", "rejected", "done", "all"] as const;
type Filter = (typeof FILTERS)[number];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** S2 – request list (W6): newest first, „Angehalten“ highlighted, detail panel with review. */
export default async function RequestsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const filter: Filter = (FILTERS as readonly string[]).includes(str("status")) ? (str("status") as Filter) : "new";
  const q = str("q").trim();
  const open = /^[0-9a-f-]{36}$/.test(str("open")) ? str("open") : "";
  const size = PAGE_SIZES.includes(Number(str("size"))) ? Number(str("size")) : 50;
  const page = Math.max(1, Number.parseInt(str("page") || "1", 10) || 1);

  const { profile } = await getSession();
  const t = await getTranslations("requests");
  const supabase = await createClient();

  let query = supabase
    .from("work_request_list")
    .select(
      "id, number, status, asset_id, asset_name, asset_number, reported_asset_status, failure_types, description, work_order_id, work_order_number, reporter_name, reporter_email, created_at, attachment_count",
      { count: "exact" },
    );
  if (filter !== "all") query = query.eq("status", filter as WorkRequestStatus);
  if (q) {
    const like = `%${q.replace(/[%_,()]/g, " ")}%`;
    query = query.or(`number.ilike.${like},description.ilike.${like},asset_name.ilike.${like},asset_number.ilike.${like}`);
  }
  const [{ data, count }, { data: counts }] = await Promise.all([
    query.order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1),
    supabase.from("work_requests").select("status"),
  ]);
  const rows = data ?? [];
  const total = count ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const countBy = (s: WorkRequestStatus) => (counts ?? []).filter((r) => r.status === s).length;

  const href = (patch: Record<string, string | number | null>) => {
    const p = new URLSearchParams();
    const merged = { status: filter, q, size: String(size), page: String(page), open, ...patch };
    for (const [k, v] of Object.entries(merged)) {
      if (v === null || v === "") continue;
      if ((k === "status" && v === "new") || (k === "size" && v === "50") || (k === "page" && v === "1")) continue;
      p.set(k, String(v));
    }
    const s = p.toString();
    return s ? `/requests?${s}` : "/requests";
  };

  // With the detail panel open, secondary columns are hidden so the table stays readable.
  const wide = !open;

  return (
    <div className="flex gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">{t("title")}</h1>
            <p className="text-sm text-neutral-600">{t(`heading.${filter}`)}</p>
          </div>
          <Link href="/requests/new" className={buttonVariants({ size: "sm" })}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("new")}
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label={t("filterLabel")} className="flex gap-1 rounded-lg bg-neutral-100 p-1 text-sm">
            {FILTERS.map((f) => (
              <Link
                key={f}
                href={href({ status: f, page: 1, open: null })}
                aria-current={f === filter ? "page" : undefined}
                className={cn("rounded-md px-3 py-1.5", f === filter ? "bg-white font-medium shadow-sm" : "text-neutral-600 hover:text-neutral-900")}
              >
                {t(`filter.${f}`)}
                {f !== "all" && f !== "done" && f !== "rejected" ? (
                  <span className="ml-1 text-xs text-neutral-400">{countBy(f)}</span>
                ) : null}
              </Link>
            ))}
          </nav>
          <form method="get" action="/requests" role="search" className="flex gap-2">
            {filter !== "new" ? <input type="hidden" name="status" value={filter} /> : null}
            <Input name="q" defaultValue={q} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} className="h-9 w-64" />
            <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>{t("search")}</button>
          </form>
        </div>

        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="requests-table">
            <thead className="text-xs uppercase tracking-wide text-neutral-600">
              <tr>
                <th className="px-4 py-2 font-medium">{t("col.status")}</th>
                <th className="py-2 pr-3 font-medium">{t("col.number")}</th>
                <th className="py-2 pr-3 font-medium">{t("col.asset")}</th>
                <th className="py-2 pr-3 font-medium">{t("col.assetStatus")}</th>
                {wide ? <th className="py-2 pr-3 font-medium">{t("col.failureTypes")}</th> : null}
                <th className="py-2 pr-3 font-medium">{t("col.description")}</th>
                {wide ? <th className="py-2 pr-3 font-medium">{t("col.workOrder")}</th> : null}
                {wide ? <th className="py-2 pr-3 font-medium">{t("col.createdBy")}</th> : null}
                <th className="py-2 pr-4 font-medium">{t("col.createdAt")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={wide ? 9 : 6} className="px-4 py-8 text-center text-neutral-600">{q ? t("noResults") : t(`empty.${filter}`)}</td>
                </tr>
              ) : null}
              {rows.map((r) => (
                <tr
                  key={r.id}
                  data-testid="request-row"
                  data-stopped={r.reported_asset_status === "stopped" ? "true" : undefined}
                  className={cn(
                    "border-t border-neutral-100 align-top",
                    r.reported_asset_status === "stopped" && "bg-red-50/60",
                    r.id === open && "outline outline-2 -outline-offset-2 outline-primary-500",
                  )}
                >
                  <td className="px-4 py-2"><RequestStatusBadge status={r.status} /></td>
                  <td className="py-2 pr-3">
                    <Link href={href({ open: r.id })} className="whitespace-nowrap font-mono text-xs font-medium text-primary-700 hover:underline" scroll={false}>
                      {r.number}
                    </Link>
                  </td>
                  <td className="py-2 pr-3">
                    <Link href={`/assets/${r.asset_id}`} className="hover:underline">{r.asset_name}</Link>
                    <div className="font-mono text-xs text-neutral-400">{r.asset_number}</div>
                  </td>
                  <td className="py-2 pr-3"><ReportedStatusBadge status={r.reported_asset_status} /></td>
                  {wide ? <td className="py-2 pr-3"><FailureTypeList types={r.failure_types} /></td> : null}
                  <td className="max-w-xs py-2 pr-3">
                    <Link href={href({ open: r.id })} scroll={false} className="line-clamp-2 hover:underline">{r.description}</Link>
                    {r.attachment_count ? (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-neutral-600">
                        <Paperclip className="h-3 w-3" aria-hidden />
                        {t("attachmentCount", { count: r.attachment_count })}
                      </span>
                    ) : null}
                  </td>
                  {wide ? <td className="whitespace-nowrap py-2 pr-3 font-mono text-xs">{r.work_order_number ?? "–"}</td> : null}
                  {wide ? <td className="py-2 pr-3 text-xs">{r.reporter_name ?? r.reporter_email ?? t("anonymous")}</td> : null}
                  <td className="whitespace-nowrap py-2 pr-4 text-xs text-neutral-600">{formatDateTime(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <nav className="flex items-center justify-between text-sm text-neutral-600" aria-label="Seiten">
          <span data-testid="result-count">{t("resultCount", { count: total })}</span>
          <div className="flex items-center gap-3">
            <span>{t("page", { page, pages })}</span>
            {page > 1 ? <Link className="underline" href={href({ page: page - 1 })}>{t("prev")}</Link> : null}
            {page < pages ? <Link className="underline" href={href({ page: page + 1 })}>{t("next")}</Link> : null}
            <span className="ml-2 flex gap-1">
              {PAGE_SIZES.map((s) => (
                <Link key={s} href={href({ size: s, page: 1 })} aria-current={s === size ? "true" : undefined}
                  className={s === size ? "font-semibold text-neutral-900" : "underline"}>{s}</Link>
              ))}
              <span>{t("perPage")}</span>
            </span>
          </div>
        </nav>
      </div>

      {open ? (
        <RequestPanel id={open} closeHref={href({ open: null })} canReview={can(profile.role, "workorders.plan")} />
      ) : null}
    </div>
  );
}
