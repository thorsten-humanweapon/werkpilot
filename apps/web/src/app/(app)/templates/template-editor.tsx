"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { procedureFieldTypeLabels, procedureFieldTypes, type ProcedureFieldType } from "@werkpilot/shared";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveTemplate, type TemplateState } from "./actions";

export type EditorStep = { key: string; title: string; instruction: string; field_type: ProcedureFieldType; unit: string; required: boolean };
export type EditorTemplate = { id?: string; name: string; description: string; is_release: boolean; steps: EditorStep[] };

const newStep = (field_type: ProcedureFieldType = "check"): EditorStep => ({
  key: Math.random().toString(36).slice(2), title: "", instruction: "", field_type, unit: "", required: true,
});

/** S12 editor: name, description, release flag and an ordered list of steps (type, unit, required). */
export function TemplateEditor({ initial }: { initial: EditorTemplate }) {
  const t = useTranslations("templates.editor");
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [isRelease, setIsRelease] = useState(initial.is_release);
  const [steps, setSteps] = useState<EditorStep[]>(initial.steps.length ? initial.steps : [newStep()]);
  const [state, action, pending] = useActionState<TemplateState, FormData>(saveTemplate, undefined);

  const update = (i: number, patch: Partial<EditorStep>) => setSteps((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) => setSteps((s) => {
    const n = [...s];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x!);
    return n;
  });
  const payload = JSON.stringify({
    name, description, is_release: isRelease,
    steps: steps.map(({ title, instruction, field_type, unit, required }) => ({ title, instruction, field_type, unit, required })),
  });
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={action} className="flex max-w-4xl flex-col gap-5" data-testid="template-editor">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="payload" value={payload} />
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="tpl-name" className="font-medium">{t("name")} *</label>
        <Input id="tpl-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} />
        {fe.name ? <p className="text-xs text-danger" role="alert">{fe.name}</p> : null}
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="tpl-desc" className="font-medium">{t("description")}</label>
        <Textarea id="tpl-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} />
      </div>
      <label className="flex items-start gap-2 rounded-md border border-neutral-200 bg-white p-3 text-sm">
        <input type="checkbox" checked={isRelease} onChange={(e) => setIsRelease(e.target.checked)} className="mt-0.5" data-testid="tpl-release" />
        <span>
          <span className="font-medium">{t("release")}</span>
          <span className="block text-xs text-neutral-600">{t("releaseHint")}</span>
        </span>
      </label>

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">{t("steps")}</h2>
        {fe.steps ? <p className="text-sm text-danger" role="alert">{fe.steps}</p> : null}
        <ol className="flex flex-col gap-2">
          {steps.map((s, i) => (
            <li key={s.key} className="rounded-lg border border-neutral-200 bg-white p-3" data-testid="tpl-step">
              <div className="flex items-start gap-2">
                <span className="mt-2 w-6 text-right text-sm text-neutral-400">{i + 1}.</span>
                <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-[1fr_14rem]">
                  <Input value={s.title} onChange={(e) => update(i, { title: e.target.value })} placeholder={t("stepTitle")} aria-label={t("stepTitle")} maxLength={300} />
                  <Select value={s.field_type} onChange={(e) => update(i, { field_type: e.target.value as ProcedureFieldType })} aria-label={t("fieldType")}>
                    {procedureFieldTypes.map((ft) => <option key={ft} value={ft}>{procedureFieldTypeLabels[ft]}</option>)}
                  </Select>
                  <Input value={s.instruction} onChange={(e) => update(i, { instruction: e.target.value })} placeholder={t("instruction")} aria-label={t("instruction")} maxLength={2000} />
                  <div className="flex items-center gap-3 text-sm">
                    {s.field_type === "number" ? (
                      <Input value={s.unit} onChange={(e) => update(i, { unit: e.target.value })} placeholder={t("unit")} aria-label={t("unit")} className="w-24" maxLength={20} />
                    ) : null}
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={s.required || (isRelease && s.field_type === "signature")} disabled={isRelease && s.field_type === "signature"}
                        onChange={(e) => update(i, { required: e.target.checked })} />
                      {t("required")}
                    </label>
                  </div>
                  {fe[`step.${i}`] ? <p className="text-xs text-danger sm:col-span-2" role="alert">{fe[`step.${i}`]}</p> : null}
                </div>
                <div className="flex flex-col">
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("up")}><ArrowUp className="h-4 w-4" aria-hidden /></Button>
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={i === steps.length - 1} onClick={() => move(i, 1)} aria-label={t("down")}><ArrowDown className="h-4 w-4" aria-hidden /></Button>
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={steps.length === 1} onClick={() => setSteps((x) => x.filter((_, j) => j !== i))} aria-label={t("removeStep")}><Trash2 className="h-4 w-4" aria-hidden /></Button>
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setSteps((x) => [...x, newStep()])} data-testid="tpl-add-step">
            <Plus className="h-4 w-4" aria-hidden />{t("addStep")}
          </Button>
          {isRelease && !steps.some((s) => s.field_type === "signature") ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setSteps((x) => [...x, { ...newStep("signature"), title: t("signatureDefault") }])}>
              <Plus className="h-4 w-4" aria-hidden />{t("addSignature")}
            </Button>
          ) : null}
        </div>
      </div>

      {state?.error ? <p className="text-sm text-danger" role="alert">{state.error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} data-testid="tpl-save">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
          {initial.id ? t("save") : t("create")}
        </Button>
        <Link href={initial.id ? `/templates/${initial.id}` : "/templates"} className={buttonVariants({ variant: "outline" })}>{t("cancel")}</Link>
      </div>
    </form>
  );
}
