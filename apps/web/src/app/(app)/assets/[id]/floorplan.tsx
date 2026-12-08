"use client";
import { useActionState, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { MapPin, X } from "lucide-react";
import { assetStatuses, assetStatusLabels, clampPercent, type AssetStatus } from "@werkpilot/shared";
import { StatusBadge, statusStyles } from "@/components/assets/badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { removeFloorplan, setPin, uploadFloorplan, type FormState } from "../actions";

export type FloorplanItem = { id: string; number: string; name: string; status: AssetStatus; x: number | null; y: number | null };

type Props = { assetId: string; imageUrl: string | null; items: FloorplanItem[]; canEdit: boolean };

/** Hall plan with status-colored pins (SPEC W2). Managers upload the plan and place/drag pins. */
export function Floorplan({ assetId, imageUrl, items, canEdit }: Props) {
  const t = useTranslations("assets.floorplan");
  const [positions, setPositions] = useState(() => new Map(items.map((i) => [i.id, i.x === null || i.y === null ? null : { x: i.x, y: i.y }])));
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [placing, setPlacing] = useState<string | null>(null);
  const [, start] = useTransition();
  const planRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  const [uploadState, uploadAction, uploading] = useActionState<FormState, FormData>(uploadFloorplan, undefined);

  // Server data changed (after save/revalidate): take over the new positions.
  const [prevItems, setPrevItems] = useState(items);
  if (prevItems !== items) {
    setPrevItems(items);
    setPositions(new Map(items.map((i) => [i.id, i.x === null || i.y === null ? null : { x: i.x, y: i.y }])));
  }

  const toPercent = (clientX: number, clientY: number) => {
    const r = planRef.current!.getBoundingClientRect();
    return { x: clampPercent(((clientX - r.left) / r.width) * 100), y: clampPercent(((clientY - r.top) / r.height) * 100) };
  };
  const save = (id: string, pos: { x: number; y: number } | null) => {
    setPositions((m) => new Map(m).set(id, pos));
    start(async () => {
      await setPin(id, pos?.x ?? null, pos?.y ?? null);
    });
  };

  const placed = items.filter((i) => positions.get(i.id));
  const unplaced = items.filter((i) => !positions.get(i.id));
  const selectedItem = items.find((i) => i.id === selected);
  const placingItem = items.find((i) => i.id === placing);

  if (!imageUrl) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-neutral-600" data-testid="floorplan-empty">{t("none")}</p>
        {canEdit ? <UploadForm assetId={assetId} action={uploadAction} pending={uploading} error={uploadState?.error} label={t("upload")} /> : null}
      </div>
    );
  }

  return (
    <div className="flex gap-5">
      <div className="min-w-0 flex-1">
        {placingItem ? (
          <p className="mb-2 rounded-md bg-primary-50 px-3 py-2 text-sm text-primary-700" role="status">
            {t("placeHint", { name: placingItem.name })}
          </p>
        ) : null}
        <div
          ref={planRef}
          className={cn("relative select-none overflow-hidden rounded-lg border border-neutral-200 bg-white", placing && "cursor-crosshair")}
          data-testid="floorplan"
          onClick={(e) => {
            if (placing) {
              save(placing, toPercent(e.clientX, e.clientY));
              setPlacing(null);
            } else if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === "IMG") {
              setSelected(null);
            }
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            drag.current.moved = true;
            const pos = toPercent(e.clientX, e.clientY);
            setPositions((m) => new Map(m).set(drag.current!.id, pos));
          }}
          onPointerUp={() => {
            const d = drag.current;
            drag.current = null;
            if (d?.moved) save(d.id, positions.get(d.id) ?? null);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt={t("title")} className="block w-full" draggable={false} />
          {placed.map((item) => {
            const pos = positions.get(item.id)!;
            const { dot, Icon } = statusStyles[item.status];
            return (
              <button
                key={item.id}
                type="button"
                data-testid="floorplan-pin"
                data-status={item.status}
                data-number={item.number}
                aria-label={t("pinLabel", { name: item.name, status: assetStatusLabels[item.status] })}
                title={`${item.name} (${item.number}) – ${assetStatusLabels[item.status]}`}
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                className={cn(
                  "absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-white shadow-md ring-2 ring-white focus-visible:outline-none focus-visible:ring-primary-500",
                  dot,
                  editing ? "cursor-move" : "cursor-pointer",
                  selected === item.id && "ring-4 ring-primary-300",
                )}
                onPointerDown={(e) => {
                  if (!editing) return;
                  e.preventDefault();
                  drag.current = { id: item.id, moved: false };
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (placing) return;
                  setSelected(item.id === selected ? null : item.id);
                }}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </button>
            );
          })}
          {selectedItem && positions.get(selectedItem.id) ? (
            <div
              role="dialog"
              aria-label={selectedItem.name}
              data-testid="pin-card"
              className={cn(
                "absolute z-10 w-60 -translate-x-1/2 rounded-lg border border-neutral-200 bg-white p-3 text-sm shadow-lg",
                positions.get(selectedItem.id)!.y > 55 && "-translate-y-full",
              )}
              style={{
                left: `${Math.min(85, Math.max(15, positions.get(selectedItem.id)!.x))}%`,
                top: positions.get(selectedItem.id)!.y > 55
                  ? `calc(${positions.get(selectedItem.id)!.y}% - 22px)`
                  : `calc(${positions.get(selectedItem.id)!.y}% + 22px)`,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-medium">{selectedItem.name}</div>
                  <div className="font-mono text-xs text-neutral-600">{selectedItem.number}</div>
                </div>
                <button type="button" onClick={() => setSelected(null)} aria-label="Schließen" className="rounded p-0.5 hover:bg-neutral-100">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
              <div className="my-2"><StatusBadge status={selectedItem.status} /></div>
              <div className="flex gap-2">
                <Link href={`/assets/${selectedItem.id}`} className={buttonVariants({ size: "sm" })}>{t("open")}</Link>
                {editing ? (
                  <Button size="sm" variant="ghost" onClick={() => { save(selectedItem.id, null); setSelected(null); }}>
                    {t("removePin")}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-neutral-600" aria-label={t("legend")}>
          {assetStatuses.map((s) => (
            <span key={s} className="flex items-center gap-1.5">
              <span className={cn("inline-block h-3 w-3 rounded-full", statusStyles[s].dot)} aria-hidden />
              {assetStatusLabels[s]}
            </span>
          ))}
          {editing ? <span>{t("dragHint")}</span> : null}
        </div>
      </div>

      {canEdit ? (
        <aside className="flex w-64 shrink-0 flex-col gap-3 text-sm">
          <Button variant={editing ? "default" : "outline"} size="sm" onClick={() => { setEditing(!editing); setPlacing(null); }} aria-pressed={editing}>
            <MapPin className="h-4 w-4" aria-hidden />
            {editing ? t("done") : t("edit")}
          </Button>
          {editing ? (
            <>
              <div>
                <h3 className="mb-1 font-medium">{t("unplaced")}</h3>
                {items.length === 0 ? (
                  <p className="text-neutral-600">{t("noChildren")}</p>
                ) : unplaced.length === 0 ? (
                  <p className="text-neutral-600">{t("allPlaced")}</p>
                ) : (
                  <ul className="flex flex-col gap-1" data-testid="unplaced">
                    {unplaced.map((i) => (
                      <li key={i.id} className="flex items-center justify-between gap-2 rounded border border-neutral-200 px-2 py-1">
                        <span className="truncate" title={i.name}>{i.name}</span>
                        <Button size="sm" variant={placing === i.id ? "default" : "ghost"} className="h-7 px-2" onClick={() => setPlacing(i.id)}>
                          {t("place")}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <UploadForm assetId={assetId} action={uploadAction} pending={uploading} error={uploadState?.error} label={t("replace")} />
              <Button variant="ghost" size="sm" onClick={() => start(() => removeFloorplan(assetId))}>{t("remove")}</Button>
            </>
          ) : null}
        </aside>
      ) : null}
    </div>
  );
}

function UploadForm({ assetId, action, pending, error, label }: { assetId: string; action: (f: FormData) => void; pending: boolean; error?: string; label: string }) {
  return (
    <form action={action} className="flex max-w-sm flex-col gap-2">
      <input type="hidden" name="id" value={assetId} />
      <Input name="floorplan" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" required aria-label={label} className="h-auto py-1.5" />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>{label}</Button>
      {error ? <p className="text-xs text-danger" role="alert">{error}</p> : null}
    </form>
  );
}
