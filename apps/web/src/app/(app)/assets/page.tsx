import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus, Upload } from "lucide-react";
import {
  assetSortKeys,
  assetStatuses,
  assetStatusLabels,
  can,
  criticalities,
  criticalityLabels,
  type AssetSortKey,
} from "@werkpilot/shared";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { AssetTable } from "./asset-table";
import { ASSET_LIST_COLUMNS, type AssetListRow } from "./types";

export const metadata = { title: "Anlagen" };

const PAGE_SIZES = [20, 50, 100];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AssetsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = str("q").trim();
  const status = (assetStatuses as readonly string[]).includes(str("status")) ? str("status") : "";
  const crit = /^[1-4]$/.test(str("crit")) ? str("crit") : "";
  const type = /^[0-9a-f-]{36}$/.test(str("type")) ? str("type") : "";
  const sort: AssetSortKey = (assetSortKeys as readonly string[]).includes(str("sort")) ? (str("sort") as AssetSortKey) : "number";
  const dir = str("dir") === "desc" ? "desc" : "asc";
  const size = PAGE_SIZES.includes(Number(str("size"))) ? Number(str("size")) : 50;
  const page = Math.max(1, Number.parseInt(str("page") || "1", 10) || 1);
  const flat = Boolean(q || status || crit || type);

  const { profile } = await getSession();
  const t = await getTranslations("assets");
  const supabase = await createClient();
  const { data: types } = await supabase.from("asset_types").select("id, name").order("name");

  let query = supabase.from("asset_list").select(ASSET_LIST_COLUMNS, { count: "exact" });
  if (flat) {
    if (q) {
      const like = `%${q.replace(/[%_,()]/g, " ")}%`;
      query = query.or(`name.ilike.${like},number.ilike.${like}`);
    }
    if (status) query = query.eq("status", status as "in_operation");
    if (crit) query = query.eq("criticality", Number(crit));
    if (type) query = query.eq("asset_type_id", type);
    query = query.range((page - 1) * size, page * size - 1);
  } else {
    query = query.is("parent_id", null);
  }
  const { data, count } = await query.order(sort, { ascending: dir === "asc" }).order("number");
  const rows = (data ?? []) as AssetListRow[];
  const total = count ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / size));

  const params = (patch: Record<string, string | number | null>) => {
    const p = new URLSearchParams();
    const merged = { q, status, crit, type, sort, dir, size: String(size), page: String(page), ...patch };
    for (const [k, v] of Object.entries(merged)) {
      if (v !== null && v !== "" && !(k === "size" && v === "50") && !(k === "page" && v === "1")) p.set(k, String(v));
    }
    const s = p.toString();
    return s ? `/assets?${s}` : "/assets";
  };
  const sortLinks = Object.fromEntries(
    assetSortKeys.map((k) => [k, params({ sort: k, dir: sort === k && dir === "asc" ? "desc" : "asc", page: 1 })]),
  ) as Record<AssetSortKey, string>;

  const isManager = can(profile.role, "masterdata.manage");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        {isManager ? (
          <div className="flex gap-2">
            <Link href="/assets/import" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Upload className="h-4 w-4" aria-hidden />
              {t("import")}
            </Link>
            <Link href="/assets/new" className={buttonVariants({ size: "sm" })}>
              <Plus className="h-4 w-4" aria-hidden />
              {t("new")}
            </Link>
          </div>
        ) : null}
      </div>

      <form method="get" action="/assets" className="flex flex-wrap items-end gap-2" role="search">
        <Input name="q" defaultValue={q} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} className="h-9 w-64" />
        <Select name="status" defaultValue={status} aria-label={t("col.status")} className="h-9 w-44">
          <option value="">{t("allStatuses")}</option>
          {assetStatuses.map((s) => (
            <option key={s} value={s}>{assetStatusLabels[s]}</option>
          ))}
        </Select>
        <Select name="crit" defaultValue={crit} aria-label={t("col.criticality")} className="h-9 w-48">
          <option value="">{t("allCriticalities")}</option>
          {criticalities.map((c) => (
            <option key={c} value={c}>{c} · {criticalityLabels[c]}</option>
          ))}
        </Select>
        <Select name="type" defaultValue={type} aria-label={t("col.type")} className="h-9 w-40">
          <option value="">{t("allTypes")}</option>
          {(types ?? []).map((ty) => (
            <option key={ty.id} value={ty.id}>{ty.name}</option>
          ))}
        </Select>
        {sort !== "number" ? <input type="hidden" name="sort" value={sort} /> : null}
        {dir !== "asc" ? <input type="hidden" name="dir" value={dir} /> : null}
        <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>{t("filter")}</button>
        {flat ? (
          <Link href="/assets" className={buttonVariants({ variant: "ghost", size: "sm" })}>{t("reset")}</Link>
        ) : null}
      </form>

      <AssetTable
        key={`${sort}-${dir}`}
        rows={rows}
        mode={flat ? "flat" : "tree"}
        sort={sort}
        dir={dir}
        sortLinks={sortLinks}
        emptyText={flat ? t("noResults") : t("empty")}
      />

      {flat ? (
        <nav className="flex items-center justify-between text-sm text-neutral-600" aria-label="Seiten">
          <span data-testid="result-count">{t("resultCount", { count: total })}</span>
          <div className="flex items-center gap-3">
            <span>{t("page", { page, pages })}</span>
            {page > 1 ? <Link className="underline" href={params({ page: page - 1 })}>{t("prev")}</Link> : null}
            {page < pages ? <Link className="underline" href={params({ page: page + 1 })}>{t("next")}</Link> : null}
            <span className="ml-2 flex gap-1">
              {PAGE_SIZES.map((s) => (
                <Link key={s} href={params({ size: s, page: 1 })} aria-current={s === size ? "true" : undefined}
                  className={s === size ? "font-semibold text-neutral-900" : "underline"}>{s}</Link>
              ))}
              <span>{t("perPage")}</span>
            </span>
          </div>
        </nav>
      ) : (
        <p className="text-xs text-neutral-600">{t("treeHint")}</p>
      )}
    </div>
  );
}
