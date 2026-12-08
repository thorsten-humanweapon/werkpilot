"use client";
import { Fragment, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Columns3, Loader2 } from "lucide-react";
import { formatDate, type AssetSortKey } from "@werkpilot/shared";
import { AssetIcon } from "@/components/assets/asset-icon";
import { CriticalityBadge, StatusBadge } from "@/components/assets/badges";
import { loadChildren } from "./actions";
import { defaultColumns, optionalColumns, type AssetListRow, type OptionalColumn } from "./types";

const STORAGE_KEY = "werkpilot.assets.columns";
const sortable: Partial<Record<OptionalColumn | "number" | "name", AssetSortKey>> = {
  number: "number",
  name: "name",
  status: "status",
  criticality: "criticality",
  updated_at: "updated_at",
};

type Props = {
  rows: AssetListRow[];
  mode: "tree" | "flat";
  sort: AssetSortKey;
  dir: "asc" | "desc";
  sortLinks: Record<AssetSortKey, string>;
  emptyText: string;
};

export function AssetTable({ rows, mode, sort, dir, sortLinks, emptyText }: Props) {
  const t = useTranslations("assets");
  const [columns, setColumns] = useState<OptionalColumn[]>(defaultColumns);
  const [children, setChildren] = useState<Record<string, AssetListRow[]>>({});
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      // Column choice lives in localStorage (browser only), so it is applied after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(saved)) setColumns(optionalColumns.filter((c) => saved.includes(c)));
    } catch {
      /* ignore */
    }
  }, []);

  const toggleColumn = (c: OptionalColumn) => {
    const next = columns.includes(c) ? columns.filter((x) => x !== c) : optionalColumns.filter((x) => x === c || columns.includes(x));
    setColumns(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const toggle = (row: AssetListRow) => {
    const next = new Set(open);
    if (next.has(row.id)) {
      next.delete(row.id);
      setOpen(next);
      return;
    }
    next.add(row.id);
    setOpen(next);
    if (!children[row.id]) {
      setLoading(row.id);
      startTransition(async () => {
        const list = await loadChildren(row.id, sort, dir);
        setChildren((c) => ({ ...c, [row.id]: list }));
        setLoading(null);
      });
    }
  };

  const header = (key: OptionalColumn | "number" | "name") => {
    const s = sortable[key];
    const label = t(`col.${key}`);
    if (!s) return label;
    const active = sort === s;
    return (
      <Link href={sortLinks[s]} className="inline-flex items-center gap-1 hover:text-neutral-900" aria-label={`${label} sortieren`}>
        {label}
        {active ? (dir === "asc" ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden />) : null}
      </Link>
    );
  };

  const cell = (row: AssetListRow, c: OptionalColumn) => {
    switch (c) {
      case "type":
        return row.type_name ?? "–";
      case "status":
        return <StatusBadge status={row.status} />;
      case "criticality":
        return <CriticalityBadge value={row.criticality} />;
      case "group":
        return row.group_name ?? "–";
      case "updated_at":
        return formatDate(row.updated_at);
      default:
        return row[c] ?? "–";
    }
  };

  const renderRows = (list: AssetListRow[], depth: number): React.ReactNode =>
    list.map((row) => {
      const hasChildren = (row.child_count ?? 0) > 0;
      const isOpen = open.has(row.id);
      return (
        <Fragment key={row.id}>
          <tr className="border-t border-neutral-100 hover:bg-neutral-50" data-testid="asset-row" data-number={row.number} data-depth={depth}>
            <td className="py-2 pr-3">
              <div className="flex items-center gap-1" style={{ paddingLeft: mode === "tree" ? depth * 20 : 0 }}>
                {mode === "tree" ? (
                  hasChildren ? (
                    <button
                      type="button"
                      onClick={() => toggle(row)}
                      aria-expanded={isOpen}
                      aria-label={isOpen ? t("collapse", { name: row.name }) : t("expand", { name: row.name })}
                      className="rounded p-0.5 hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                    >
                      {loading === row.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : isOpen ? (
                        <ChevronDown className="h-4 w-4" aria-hidden />
                      ) : (
                        <ChevronRight className="h-4 w-4" aria-hidden />
                      )}
                    </button>
                  ) : (
                    <span className="inline-block w-5" />
                  )
                ) : null}
                <AssetIcon icon={row.type_icon} category={row.category} />
                <span className="font-mono text-xs text-neutral-600">{row.number}</span>
              </div>
            </td>
            <td className="py-2 pr-3">
              <Link href={`/assets/${row.id}`} className="font-medium text-primary-700 hover:underline">
                {row.name}
              </Link>
              {hasChildren && mode === "tree" ? (
                <span className="ml-2 text-xs text-neutral-400">({row.child_count})</span>
              ) : null}
            </td>
            {columns.map((c) => (
              <td key={c} className="py-2 pr-3 text-neutral-800">{cell(row, c)}</td>
            ))}
          </tr>
          {isOpen && children[row.id] ? renderRows(children[row.id]!, depth + 1) : null}
        </Fragment>
      );
    });

  return (
    <div className="rounded-lg border border-neutral-200 bg-white">
      <div className="flex justify-end border-b border-neutral-100 px-3 py-2">
        <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-1 rounded px-2 py-1 text-sm text-neutral-600 hover:bg-neutral-100">
            <Columns3 className="h-4 w-4" aria-hidden />
            {t("columns")}
          </summary>
          <fieldset className="absolute right-0 z-10 mt-1 w-56 rounded-md border border-neutral-200 bg-white p-2 shadow-lg">
            <legend className="sr-only">{t("columns")}</legend>
            {optionalColumns.map((c) => (
              <label key={c} className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-neutral-50">
                <input type="checkbox" checked={columns.includes(c)} onChange={() => toggleColumn(c)} />
                {t(`col.${c}`)}
              </label>
            ))}
          </fieldset>
        </details>
      </div>
      <table className="w-full text-left text-sm" data-testid="asset-table">
        <thead className="text-xs uppercase tracking-wide text-neutral-600">
          <tr>
            <th className="px-0 py-2 pl-3 pr-3 font-medium">{header("number")}</th>
            <th className="py-2 pr-3 font-medium">{header("name")}</th>
            {columns.map((c) => (
              <th key={c} className="py-2 pr-3 font-medium">{header(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td:first-child]:pl-3">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={2 + columns.length} className="p-6 text-center text-neutral-600">{emptyText}</td>
            </tr>
          ) : (
            renderRows(rows, 0)
          )}
        </tbody>
      </table>
    </div>
  );
}
