"use client";
import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ClipboardList, Loader2, Plus, ShieldCheck, X } from "lucide-react";
import { procedureFieldTypeLabels, type ProcedureFieldType } from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { attachTemplate, type ActionState } from "../actions";

type TemplateOption = {
  id: string;
  number: string;
  name: string;
  description: string | null;
  is_release: boolean;
  steps: { position: number; title: string; instruction: string | null; field_type: ProcedureFieldType; unit: string | null; required: boolean }[];
};

/** „Vorlage anhängen“: picker with search and a preview of all steps (W7). */
export function AttachTemplate({ workOrderId, templates }: { workOrderId: string; templates: TemplateOption[] }) {
  const t = useTranslations("workOrders.procedures");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string | null>(templates[0]?.id ?? null);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const result = await attachTemplate(prev, fd);
    if (result?.ok) setOpen(false);
    return result;
  }, undefined);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const filtered = templates.filter((x) => `${x.number} ${x.name}`.toLowerCase().includes(q.toLowerCase()));
  const current = templates.find((x) => x.id === selected) ?? null;

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)} data-testid="attach-template">
        <Plus className="h-4 w-4" aria-hidden />
        {t("attach")}
      </Button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={t("attachTitle")}>
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg bg-white shadow-xl" data-testid="template-picker">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3">
              <h2 className="text-lg font-semibold">{t("attachTitle")}</h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded p-1 hover:bg-neutral-100" aria-label={t("close")}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-[18rem_1fr]">
              <div className="flex min-h-0 flex-col gap-2 border-r border-neutral-200 p-3">
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchTemplates")} aria-label={t("searchTemplates")} className="h-9" />
                <ul className="min-h-0 flex-1 overflow-y-auto">
                  {filtered.map((x) => (
                    <li key={x.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(x.id)}
                        aria-pressed={x.id === selected}
                        className={cn("flex w-full flex-col rounded-md px-3 py-2 text-left text-sm", x.id === selected ? "bg-primary-50" : "hover:bg-neutral-50")}
                      >
                        <span className="flex items-center gap-1 font-medium">
                          {x.is_release ? <ShieldCheck className="h-3.5 w-3.5 text-primary-700" aria-hidden /> : <ClipboardList className="h-3.5 w-3.5 text-neutral-400" aria-hidden />}
                          {x.name}
                        </span>
                        <span className="font-mono text-xs text-neutral-400">{x.number} · {t("stepCount", { count: x.steps.length })}</span>
                      </button>
                    </li>
                  ))}
                  {filtered.length === 0 ? <li className="px-3 py-2 text-sm text-neutral-600">{t("noTemplates")}</li> : null}
                </ul>
              </div>
              <div className="min-h-0 overflow-y-auto p-5" data-testid="template-preview">
                {current ? (
                  <>
                    <p className="font-mono text-xs text-neutral-400">{current.number}</p>
                    <h3 className="text-lg font-semibold">{current.name}</h3>
                    {current.is_release ? <p className="mt-1 text-xs text-primary-700">{t("releaseHint")}</p> : null}
                    {current.description ? <p className="mt-1 text-sm text-neutral-600">{current.description}</p> : null}
                    <ol className="mt-4 flex flex-col gap-2">
                      {current.steps.map((s, i) => (
                        <li key={s.position} className="rounded-md border border-neutral-200 px-3 py-2 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span><span className="mr-1 text-neutral-400">{i + 1}.</span>{s.title}{s.required ? <span className="text-danger"> *</span> : null}</span>
                            <span className="shrink-0 rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-600">
                              {procedureFieldTypeLabels[s.field_type]}{s.unit ? ` (${s.unit})` : ""}
                            </span>
                          </div>
                          {s.instruction ? <p className="mt-0.5 text-xs text-neutral-600">{s.instruction}</p> : null}
                        </li>
                      ))}
                    </ol>
                  </>
                ) : (
                  <p className="text-sm text-neutral-600">{t("noTemplates")}</p>
                )}
              </div>
            </div>
            <form action={action} className="flex items-center justify-end gap-3 border-t border-neutral-200 px-5 py-3">
              <input type="hidden" name="work_order_id" value={workOrderId} />
              <input type="hidden" name="template_id" value={selected ?? ""} />
              {state?.error ? <p className="mr-auto text-sm text-danger" role="alert">{state.error}</p> : null}
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t("close")}</Button>
              <Button type="submit" disabled={!current || pending} data-testid="attach-confirm">
                {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
                {t("attachConfirm")}
              </Button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
