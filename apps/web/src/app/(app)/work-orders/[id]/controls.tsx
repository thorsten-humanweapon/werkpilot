"use client";
import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Ban, CheckCircle2, Loader2, Pause, Play, RotateCcw, Timer } from "lucide-react";
import { completionBlockerLabels, formatStopwatch, type CompletionBlocker, type WorkOrderStatus } from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  cancelWorkOrder,
  completeWorkOrder,
  pauseWorkOrder,
  reopenWorkOrder,
  startWorkOrder,
  type ActionState,
} from "../actions";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

function ActionButton({
  id,
  action,
  children,
  variant,
  disabled,
  testId,
  onError,
}: {
  id: string;
  action: Action;
  children: React.ReactNode;
  variant?: "default" | "outline" | "destructive";
  disabled?: boolean;
  testId: string;
  onError: (msg: string | undefined) => void;
}) {
  const [state, run, pending] = useActionState<ActionState, FormData>(action, undefined);
  useEffect(() => onError(state?.error), [state, onError]);
  return (
    <form action={run}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant={variant} size="sm" disabled={disabled || pending} data-testid={testId}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {children}
      </Button>
    </form>
  );
}

/** Stopwatch: booked time plus the running interval, ticking every second. */
function Stopwatch({ since, bookedMinutes }: { since: string | null; bookedMinutes: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!since) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [since]);
  const running = since ? Math.max(0, (now - new Date(since).getTime()) / 1000) : 0;
  return (
    <span
      className={cn("inline-flex items-center gap-2 rounded-md px-3 py-1.5 font-mono text-lg tabular-nums",
        since ? "bg-amber-50 text-warning" : "bg-neutral-100 text-neutral-800")}
      data-testid="stopwatch"
      data-running={since ? "true" : "false"}
      suppressHydrationWarning
    >
      <Timer className={cn("h-5 w-5", since && "animate-pulse")} aria-hidden />
      {formatStopwatch(bookedMinutes * 60 + running)}
    </span>
  );
}

/** Start / Pause / Fortsetzen / Abschließen (+ Abbrechen for planners, Wieder öffnen for admins). */
export function WorkOrderControls({
  id,
  status,
  timerRunningSince,
  bookedMinutes,
  canExecute,
  canPlan,
  isAdmin,
  blockers,
  hasRelease,
}: {
  id: string;
  status: WorkOrderStatus;
  timerRunningSince: string | null;
  bookedMinutes: number;
  canExecute: boolean;
  canPlan: boolean;
  isAdmin: boolean;
  blockers: string[];
  hasRelease: boolean;
}) {
  const t = useTranslations("workOrders.controls");
  const [error, setError] = useState<string | undefined>();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const active = status === "open" || status === "in_progress";

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-3 shadow-sm" data-testid="wo-controls">
      <div className="flex flex-wrap items-center gap-3">
        <Stopwatch since={timerRunningSince} bookedMinutes={bookedMinutes} />
        {canExecute && active ? (
          <>
            {status === "open" ? (
              <ActionButton id={id} action={startWorkOrder} testId="wo-start" onError={setError}>
                <Play className="h-4 w-4" aria-hidden />
                {t("start")}
              </ActionButton>
            ) : timerRunningSince ? (
              <ActionButton id={id} action={pauseWorkOrder} variant="outline" testId="wo-pause" onError={setError}>
                <Pause className="h-4 w-4" aria-hidden />
                {t("pause")}
              </ActionButton>
            ) : (
              <ActionButton id={id} action={startWorkOrder} testId="wo-resume" onError={setError}>
                <Play className="h-4 w-4" aria-hidden />
                {t("resume")}
              </ActionButton>
            )}
            {status === "in_progress" ? (
              <ActionButton id={id} action={completeWorkOrder} testId="wo-complete" onError={setError} disabled={blockers.length > 0}
                variant={blockers.length ? "outline" : "default"}>
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                {t("complete")}
              </ActionButton>
            ) : null}
          </>
        ) : null}
        {canPlan && active ? (
          confirmCancel ? (
            <span className="flex items-center gap-2 text-sm">
              {t("cancelConfirm")}
              <ActionButton id={id} action={cancelWorkOrder} variant="destructive" testId="wo-cancel-confirm" onError={setError}>
                {t("cancelYes")}
              </ActionButton>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmCancel(false)}>{t("cancelNo")}</Button>
            </span>
          ) : (
            <Button type="button" size="sm" variant="ghost" className="ml-auto text-neutral-600" onClick={() => setConfirmCancel(true)} data-testid="wo-cancel">
              <Ban className="h-4 w-4" aria-hidden />
              {t("cancel")}
            </Button>
          )
        ) : null}
        {isAdmin && !active ? (
          <span className="ml-auto">
            <ActionButton id={id} action={reopenWorkOrder} variant="outline" testId="wo-reopen" onError={setError}>
              <RotateCcw className="h-4 w-4" aria-hidden />
              {t("reopen")}
            </ActionButton>
          </span>
        ) : null}
      </div>
      {status === "open" && canExecute ? <p className="text-xs text-neutral-600">{t("startHint")}</p> : null}
      {status === "in_progress" && blockers.length ? (
        <p className="text-xs text-neutral-600" data-testid="wo-blockers">
          {blockers.map((b) => completionBlockerLabels[b as CompletionBlocker] ?? b).join(" ")}{" "}
          {hasRelease ? t("autoComplete") : null}
        </p>
      ) : null}
      {!canExecute && active ? <p className="text-xs text-neutral-600">{t("notAssigned")}</p> : null}
      {status === "done" ? <p className="text-xs text-success">{t("doneHint")}</p> : null}
      {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
    </div>
  );
}
