"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Search } from "lucide-react";
import { AssetIcon } from "@/components/assets/asset-icon";
import { StatusBadge } from "@/components/assets/badges";
import { searchAssets, type SearchHit } from "@/app/(app)/assets/actions";
import { cn } from "@/lib/utils";

/** Global search (⌘K / Ctrl+K). M1 searches assets; requests, work orders and parts follow. */
export function CommandPalette() {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const hits = query.trim().length < 2 ? [] : results;
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setHits([]);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const id = ++seq.current;
    const timer = setTimeout(() => {
      start(async () => {
        const res = await searchAssets(q);
        if (id === seq.current) {
          setHits(res);
          setActive(0);
        }
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const go = useCallback(
    (hit: SearchHit | undefined) => {
      if (!hit) return;
      close();
      router.push(`/assets/${hit.id}`);
    },
    [router, close],
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative ml-4 flex h-9 max-w-md flex-1 items-center rounded-md border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-left text-sm text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        aria-label={t("search.open")}
        aria-keyshortcuts="Meta+K Control+K"
      >
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden />
        {t("topbar.searchHint")}
        <kbd className="ml-auto rounded border border-neutral-200 bg-white px-1.5 text-xs text-neutral-600">⌘K</kbd>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-neutral-900/30 pt-24" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("search.title")}
            className="w-full max-w-xl overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-neutral-200 px-3">
              {pending ? <Loader2 className="h-4 w-4 animate-spin text-neutral-400" aria-hidden /> : <Search className="h-4 w-4 text-neutral-400" aria-hidden />}
              <input
                ref={inputRef}
                autoFocus
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") close();
                  else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, hits.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, 0));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    go(hits[active]);
                  }
                }}
                placeholder={t("search.placeholder")}
                aria-label={t("search.placeholder")}
                aria-controls="search-results"
                aria-activedescendant={hits[active] ? `hit-${hits[active]!.id}` : undefined}
                className="h-12 flex-1 bg-transparent text-sm outline-none"
              />
            </div>
            <div className="max-h-96 overflow-y-auto p-2">
              {query.trim().length < 2 ? (
                <p className="p-3 text-sm text-neutral-600">{t("search.hint")}</p>
              ) : hits.length === 0 && !pending ? (
                <p className="p-3 text-sm text-neutral-600">{t("search.empty")}</p>
              ) : (
                <>
                  <p className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-neutral-400">{t("search.assets")}</p>
                  <ul id="search-results" role="listbox" aria-label={t("search.assets")}>
                    {hits.map((h, i) => (
                      <li
                        key={h.id}
                        id={`hit-${h.id}`}
                        role="option"
                        aria-selected={i === active}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => go(h)}
                        className={cn("flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm", i === active && "bg-primary-50")}
                      >
                        <AssetIcon />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{h.name}</div>
                          <div className="truncate text-xs text-neutral-600">
                            <span className="font-mono">{h.number}</span>
                            {h.type_name ? ` · ${h.type_name}` : ""}
                            {h.parent_name ? ` · ${h.parent_name}` : ""}
                          </div>
                        </div>
                        <StatusBadge status={h.status} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
