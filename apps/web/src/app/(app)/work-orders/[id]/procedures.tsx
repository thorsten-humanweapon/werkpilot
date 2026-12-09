import { getTranslations } from "next-intl/server";
import { ArrowDown, ArrowUp, Info, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { isFinished, isStepFilled, procedureStatusLabels, type ProcedureStatus, type WorkOrderStatus } from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { resolveFileUrl } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { moveProcedure, removeProcedure } from "../actions";
import { AttachTemplate } from "./attach-template";
import { StepEditor } from "./step-editor";

const statusStyle: Record<ProcedureStatus, string> = {
  locked: "bg-neutral-100 text-neutral-600 ring-neutral-200",
  open: "bg-blue-50 text-info ring-info/30",
  done: "bg-green-50 text-success ring-success/30",
};

/** Tab „Arbeit“ › Anweisungen: procedures in order, step by step, release lock, template picker. */
export async function Procedures({ workOrderId, status, canExecute }: { workOrderId: string; status: WorkOrderStatus; canExecute: boolean }) {
  const t = await getTranslations("workOrders.procedures");
  const supabase = await createClient();
  const [{ data: procedures }, { data: steps }, { data: templates }, { data: templateSteps }, { data: people }] = await Promise.all([
    supabase.from("work_order_procedures").select("id, name, is_release, status, position").eq("work_order_id", workOrderId).order("position"),
    supabase.from("work_order_procedure_steps").select("*").eq("work_order_id", workOrderId).order("position"),
    supabase.from("procedure_templates").select("id, number, name, description, is_release").order("number"),
    supabase.from("procedure_template_steps").select("template_id, position, title, instruction, field_type, unit, required").order("position"),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  const active = !isFinished(status);
  const editable = canExecute && status === "in_progress";
  const list = procedures ?? [];
  const stepsWithUrls = await Promise.all(
    (steps ?? []).map(async (s) => ({
      ...s,
      file_preview: await resolveFileUrl(supabase, s.photo_url ?? s.signature_url),
      completed_by_name: s.completed_by ? (names.get(s.completed_by) ?? null) : null,
      signed_by_name: s.signed_by ? (names.get(s.signed_by) ?? null) : null,
    })),
  );

  return (
    <div className="flex flex-col gap-3" data-testid="procedures">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">{t("title")}</h2>
        {canExecute && active ? (
          <AttachTemplate
            workOrderId={workOrderId}
            templates={(templates ?? []).map((tpl) => ({
              ...tpl,
              steps: (templateSteps ?? []).filter((s) => s.template_id === tpl.id),
            }))}
          />
        ) : null}
      </div>

      {status === "open" && list.length ? (
        <p className="flex items-center gap-2 rounded-md bg-blue-50 px-3 py-2 text-sm text-info" data-testid="start-first">
          <Info className="h-4 w-4 shrink-0" aria-hidden />
          {t("startFirst")}
        </p>
      ) : null}

      {list.length === 0 ? <p className="text-sm text-neutral-600">{t("empty")}</p> : null}

      {list.map((p, index) => {
        const own = stepsWithUrls.filter((s) => s.procedure_id === p.id);
        const filled = own.filter((s) => isStepFilled(s)).length;
        const started = own.some((s) => s.completed_at);
        const locked = p.status === "locked";
        return (
          <Card key={p.id} className={cn(locked && "bg-neutral-50")} data-testid="procedure" data-status={p.status} data-release={p.is_release || undefined}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3">
              <div className="flex items-center gap-2">
                {p.is_release ? <ShieldCheck className="h-4 w-4 text-primary-700" aria-hidden /> : null}
                <h3 className="font-medium">{p.name}</h3>
                {p.is_release ? <span className="rounded bg-primary-50 px-1.5 py-0.5 text-xs text-primary-700">{t("release")}</span> : null}
                <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", statusStyle[p.status])} data-testid="procedure-status">
                  {locked ? <Lock className="h-3 w-3" aria-hidden /> : null}
                  {procedureStatusLabels[p.status]}
                </span>
                <span className="text-xs text-neutral-600">{t("progress", { done: filled, total: own.length })}</span>
              </div>
              {canExecute && active ? (
                <div className="flex items-center gap-1">
                  <form action={moveProcedure}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="work_order_id" value={workOrderId} />
                    <input type="hidden" name="direction" value="up" />
                    <Button type="submit" variant="ghost" size="icon" className="h-8 w-8" disabled={index === 0} aria-label={t("moveUp")}>
                      <ArrowUp className="h-4 w-4" aria-hidden />
                    </Button>
                  </form>
                  <form action={moveProcedure}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="work_order_id" value={workOrderId} />
                    <input type="hidden" name="direction" value="down" />
                    <Button type="submit" variant="ghost" size="icon" className="h-8 w-8" disabled={index === list.length - 1} aria-label={t("moveDown")}>
                      <ArrowDown className="h-4 w-4" aria-hidden />
                    </Button>
                  </form>
                  {!started ? (
                    <form action={removeProcedure}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="work_order_id" value={workOrderId} />
                      <Button type="submit" variant="ghost" size="icon" className="h-8 w-8" aria-label={t("remove")}>
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </Button>
                    </form>
                  ) : null}
                </div>
              ) : null}
            </div>
            {locked ? (
              <p className="flex items-center gap-2 px-4 pt-3 text-sm text-neutral-600" data-testid="release-locked">
                <Lock className="h-4 w-4" aria-hidden />
                {t("lockedHint")}
              </p>
            ) : null}
            <ol className="flex flex-col divide-y divide-neutral-100">
              {own.map((s, i) => (
                <li key={s.id} className="px-4 py-3">
                  <StepEditor
                    index={i + 1}
                    workOrderId={workOrderId}
                    step={{
                      id: s.id,
                      title: s.title,
                      instruction: s.instruction,
                      field_type: s.field_type,
                      unit: s.unit,
                      required: s.required,
                      check_result: s.check_result,
                      number_value: s.number_value,
                      text_value: s.text_value,
                      photo_url: s.photo_url,
                      signature_url: s.signature_url,
                      file_preview: s.file_preview,
                      completed_at: s.completed_at,
                      completed_by_name: s.completed_by_name,
                      signed_by_name: s.signed_by_name,
                      signed_at: s.signed_at,
                    }}
                    editable={editable && !locked}
                  />
                </li>
              ))}
            </ol>
          </Card>
        );
      })}
    </div>
  );
}
