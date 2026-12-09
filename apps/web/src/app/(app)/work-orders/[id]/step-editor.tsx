"use client";
import { useActionState, useRef } from "react";
import { useTranslations } from "next-intl";
import { Camera, Check, HelpCircle, Loader2, RotateCcw, X } from "lucide-react";
import { formatDateTime, isStepFilled, type CheckResult, type ProcedureFieldType } from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { submitKeepingValues } from "@/lib/form";
import { saveStep, type ActionState } from "../actions";
import { SignaturePad } from "./signature-pad";

export type StepView = {
  id: string;
  title: string;
  instruction: string | null;
  field_type: ProcedureFieldType;
  unit: string | null;
  required: boolean;
  check_result: CheckResult | null;
  number_value: number | null;
  text_value: string | null;
  photo_url: string | null;
  signature_url: string | null;
  file_preview: string | null;
  completed_at: string | null;
  completed_by_name: string | null;
  signed_by_name: string | null;
  signed_at: string | null;
};

const checkButtons: { value: CheckResult; Icon: typeof Check; on: string }[] = [
  { value: "ok", Icon: Check, on: "border-success bg-green-600 text-white" },
  { value: "not_ok", Icon: X, on: "border-danger bg-danger text-white" },
  { value: "na", Icon: HelpCircle, on: "border-neutral-600 bg-neutral-600 text-white" },
];

/** One step of a procedure: large touch targets for checks, number with unit, text, photo, signature. */
export function StepEditor({ step, index, workOrderId, editable }: { step: StepView; index: number; workOrderId: string; editable: boolean }) {
  const t = useTranslations("workOrders.steps");
  const [state, action, pending] = useActionState<ActionState, FormData>(saveStep, undefined);
  const photoForm = useRef<HTMLFormElement>(null);
  const filled = isStepFilled(step);
  const hidden = (kind: string) => (
    <>
      <input type="hidden" name="step_id" value={step.id} />
      <input type="hidden" name="work_order_id" value={workOrderId} />
      <input type="hidden" name="kind" value={kind} />
    </>
  );
  const numberText = step.number_value === null ? "" : String(step.number_value).replace(".", ",");

  return (
    <div className="flex flex-col gap-2" data-testid="step" data-filled={filled ? "true" : "false"} data-type={step.field_type}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">
            <span className="mr-1 text-neutral-400">{index}.</span>
            {step.title}
            {step.required ? <span className="ml-1 text-danger" title={t("required")}>*</span> : <span className="ml-1 text-xs font-normal text-neutral-400">({t("optional")})</span>}
          </p>
          {step.instruction ? <p className="text-xs text-neutral-600">{step.instruction}</p> : null}
        </div>
        {filled && step.completed_at ? (
          <div className="flex shrink-0 items-center gap-2 text-xs text-neutral-600">
            <span>{step.completed_by_name ?? "–"} · {formatDateTime(step.completed_at)}</span>
            {editable ? (
              <form action={action}>
                {hidden("clear")}
                <Button type="submit" variant="ghost" size="icon" className="h-7 w-7" aria-label={t("clear")} title={t("clear")} disabled={pending}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </form>
            ) : null}
          </div>
        ) : null}
      </div>

      {step.field_type === "check" ? (
        <form action={action} className="flex flex-wrap gap-2">
          {hidden("check")}
          {checkButtons.map(({ value, Icon, on }) => (
            <button
              key={value}
              type="submit"
              name="value"
              value={value}
              disabled={!editable || pending}
              aria-pressed={step.check_result === value}
              data-testid={`check-${value}`}
              className={cn(
                "inline-flex min-h-11 min-w-24 items-center justify-center gap-1.5 rounded-md border px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed",
                step.check_result === value ? on : "border-neutral-200 bg-white text-neutral-800",
                editable && step.check_result !== value && "hover:bg-neutral-50",
                !editable && step.check_result !== value && "opacity-50",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {t(`check.${value}`)}
            </button>
          ))}
        </form>
      ) : null}

      {step.field_type === "number" ? (
        editable ? (
          <form onSubmit={submitKeepingValues(action)} className="flex items-center gap-2">
            {hidden("number")}
            <Input name="value" inputMode="decimal" defaultValue={numberText} className="h-11 w-36" aria-label={step.title} data-testid="number-input" key={numberText} />
            {step.unit ? <span className="text-sm text-neutral-600">{step.unit}</span> : null}
            <Button type="submit" size="sm" variant="outline" disabled={pending} data-testid="save-number">{t("save")}</Button>
          </form>
        ) : (
          <p className="text-sm" data-testid="number-value">{numberText ? `${numberText}${step.unit ? ` ${step.unit}` : ""}` : "–"}</p>
        )
      ) : null}

      {step.field_type === "text" ? (
        editable ? (
          <form onSubmit={submitKeepingValues(action)} className="flex flex-col gap-2">
            {hidden("text")}
            <Textarea name="value" rows={2} maxLength={2000} defaultValue={step.text_value ?? ""} aria-label={step.title} data-testid="text-input" key={step.text_value ?? ""} />
            <div><Button type="submit" size="sm" variant="outline" disabled={pending} data-testid="save-text">{t("save")}</Button></div>
          </form>
        ) : (
          <p className="whitespace-pre-wrap text-sm">{step.text_value || "–"}</p>
        )
      ) : null}

      {step.field_type === "photo" ? (
        <div className="flex flex-wrap items-end gap-3">
          {step.file_preview ? (
            <a href={step.file_preview} target="_blank" rel="noopener">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={step.file_preview} alt={step.title} className="h-28 w-40 rounded-md border border-neutral-200 object-cover" data-testid="photo-preview" />
            </a>
          ) : null}
          {editable ? (
            <form action={action} ref={photoForm}>
              {hidden("photo")}
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-neutral-200 bg-white px-4 text-sm font-medium hover:bg-neutral-50">
                {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Camera className="h-4 w-4" aria-hidden />}
                {step.photo_url ? t("photoReplace") : t("photo")}
                <input
                  type="file"
                  name="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="sr-only"
                  data-testid="photo-input"
                  onChange={() => photoForm.current?.requestSubmit()}
                />
              </label>
            </form>
          ) : !step.file_preview ? <p className="text-sm text-neutral-600">–</p> : null}
        </div>
      ) : null}

      {step.field_type === "signature" ? (
        step.signature_url ? (
          <div className="flex flex-col gap-1" data-testid="signature-done">
            {step.file_preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={step.file_preview} alt={t("signature")} className="h-20 w-64 rounded-md border border-neutral-200 bg-white object-contain" />
            ) : null}
            <p className="text-xs text-neutral-600">
              {t("signedBy", { name: step.signed_by_name ?? "–", date: step.signed_at ? formatDateTime(step.signed_at) : "–" })}
            </p>
          </div>
        ) : editable ? (
          <SignaturePad
            pending={pending}
            onSubmit={(dataUrl) => {
              const fd = new FormData();
              fd.set("step_id", step.id);
              fd.set("work_order_id", workOrderId);
              fd.set("kind", "signature");
              fd.set("value", dataUrl);
              action(fd);
            }}
          />
        ) : (
          <p className="text-sm text-neutral-600">{t("notSigned")}</p>
        )
      ) : null}

      {state?.error ? <p className="text-sm text-danger" role="alert">{state.error}</p> : null}
    </div>
  );
}
