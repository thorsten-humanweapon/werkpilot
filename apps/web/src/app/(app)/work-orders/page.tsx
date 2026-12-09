import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { can, todayInBerlin, type WorkOrderStatus } from "@werkpilot/shared";
import { WorkOrderTable, WORK_ORDER_COLUMNS, type WorkOrderRow } from "@/components/work-orders/work-order-table";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Aufträge" };

const PAGE_SIZES = [20, 50, 100];
const FILTERS = ["active", "open", "in_progress", "overdue", "done", "cancelled", "all"] as const;
type Filter = (typeof FILTERS)[number];
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** S3 – work order list: status filter, „nur meine“, search, server-side paging. */
export default async function WorkOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const filter: Filter = (FILTERS as readonly string[]).includes(str("status")) ? (str("status") as Filter) : "active";
  const mine = str("mine") === "1";
  const q = str("q").trim();
  const size = PAGE_SIZES.includes(Number(str("size"))) ? Number(str("size")) : 50;
  const page = Math.max(1, Number.parseInt(str("page") || "1", 10) || 1);

  const { profile, userId } = await getSession();
  const t = await getTranslations("workOrders");
  const supabase = await createClient();
  const today = todayInBerlin();

  let query = supabase.from("work_order_list").select(WORK_ORDER_COLUMNS, { count: "exact" });
  if (filter === "active") query = query.in("status", ["open", "in_progress"]);
  else if (filter === "overdue") query = query.in("status", ["open", "in_progress"]).lt("due_date", today);
  else if (filter !== "all") query = query.eq("status", filter as WorkOrderStatus);
  if (mine) query = query.contains("assigned_user_ids", [userId]);
  if (q) {
    const like = `%${q.replace(/[%_,()]/g, " ")}%`;
    query = query.or(`number.ilike.${like},subject.ilike.${like},asset_name.ilike.${like},asset_number.ilike.${like}`);
  }
  const ordered = filter === "done" || filter === "cancelled" || filter === "all"
    ? query.order("created_at", { ascending: false })
    : query.order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false });
  const { data, count } = await ordered.range((page - 1) * size, page * size - 1);
  const rows = (data ?? []) as WorkOrderRow[];
  const total = count ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / size));

  const href = (patch: Record<string, string | number | null>) => {
    const p = new URLSearchParams();
    const merged = { status: filter, mine: mine ? "1" : "", q, size: String(size), page: String(page), ...patch };
    for (const [k, v] of Object.entries(merged)) {
      if (v === null || v === "") continue;
      if ((k === "status" && v === "active") || (k === "size" && v === "50") || (k === "page" && v === "1")) continue;
      p.set(k, String(v));
    }
    const s = p.toString();
    return s ? `/work-orders?${s}` : "/work-orders";
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <p className="text-sm text-neutral-600">{t(`heading.${filter}`)}</p>
        </div>
        {can(profile.role, "workorders.plan") ? (
          <Link href="/work-orders/new" className={buttonVariants({ size: "sm" })}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("new")}
          </Link>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <nav aria-label={t("filterLabel")} className="flex flex-wrap gap-1 rounded-lg bg-neutral-100 p-1 text-sm">
            {FILTERS.map((f) => (
              <Link
                key={f}
                href={href({ status: f, page: 1 })}
                aria-current={f === filter ? "page" : undefined}
                className={cn("rounded-md px-3 py-1.5", f === filter ? "bg-white font-medium shadow-sm" : "text-neutral-600 hover:text-neutral-900")}
              >
                {t(`filter.${f}`)}
              </Link>
            ))}
          </nav>
          <Link
            href={href({ mine: mine ? null : "1", page: 1 })}
            aria-pressed={mine}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), mine && "border-primary-500 bg-primary-50 text-primary-700")}
            data-testid="filter-mine"
          >
            {t("onlyMine")}
          </Link>
        </div>
        <form method="get" action="/work-orders" role="search" className="flex gap-2">
          {filter !== "active" ? <input type="hidden" name="status" value={filter} /> : null}
          {mine ? <input type="hidden" name="mine" value="1" /> : null}
          <Input name="q" defaultValue={q} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} className="h-9 w-64" />
          <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>{t("search")}</button>
        </form>
      </div>

      <WorkOrderTable rows={rows} emptyText={q ? t("noResults") : t(`emptyFilter.${filter}`)} />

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
  );
}
