import { z } from "zod";
import type { AssetStatus } from "./assets";
import {
  workOrderPriorities,
  workOrderTypes,
  type ReportedAssetStatus,
  type WorkOrderStatus,
} from "./workRequests";

/** SPEC 4.4/4.5/8 – work order execution rules. The SQL functions in the M3 migration mirror these. */

// ---------------------------------------------------------------------------
// Status transitions (SPEC 8)
// ---------------------------------------------------------------------------
/** open → in_progress → done | cancelled; done/cancelled are final, only admins reopen. */
export function canTransitionWorkOrder(from: WorkOrderStatus, to: WorkOrderStatus, opts: { isAdmin?: boolean } = {}): boolean {
  if (from === to) return false;
  if (from === "open") return to === "in_progress" || to === "cancelled";
  if (from === "in_progress") return to === "done" || to === "cancelled";
  return Boolean(opts.isAdmin) && (to === "in_progress" || to === "open");
}

export const isFinished = (status: WorkOrderStatus) => status === "done" || status === "cancelled";

/** Due date before today (Europe/Berlin date string YYYY-MM-DD) and order still open. */
export function isOverdue(dueDate: string | null | undefined, status: WorkOrderStatus, today: string): boolean {
  return Boolean(dueDate) && !isFinished(status) && dueDate! < today;
}

/** Today's date in Europe/Berlin as YYYY-MM-DD. */
export function todayInBerlin(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(now);
}

// ---------------------------------------------------------------------------
// Procedures (Anweisungen)
// ---------------------------------------------------------------------------
export const procedureFieldTypes = ["check", "number", "text", "photo", "signature"] as const;
export type ProcedureFieldType = (typeof procedureFieldTypes)[number];
export const procedureFieldTypeLabels: Record<ProcedureFieldType, string> = {
  check: "Prüfung (OK / Nicht OK / N/A)",
  number: "Messwert",
  text: "Text",
  photo: "Foto",
  signature: "Unterschrift",
};

export const checkResults = ["ok", "not_ok", "na"] as const;
export type CheckResult = (typeof checkResults)[number];
export const checkResultLabels: Record<CheckResult, string> = { ok: "OK", not_ok: "Nicht OK", na: "N/A" };

export const procedureStatuses = ["locked", "open", "done"] as const;
export type ProcedureStatus = (typeof procedureStatuses)[number];
export const procedureStatusLabels: Record<ProcedureStatus, string> = { locked: "Gesperrt", open: "Offen", done: "Erledigt" };

export type StepValue = {
  field_type: ProcedureFieldType;
  required: boolean;
  check_result?: CheckResult | null;
  number_value?: number | string | null;
  text_value?: string | null;
  photo_url?: string | null;
  signature_url?: string | null;
};

export function isStepFilled(s: StepValue): boolean {
  switch (s.field_type) {
    case "check": return s.check_result != null;
    case "number": return s.number_value != null && s.number_value !== "";
    case "text": return Boolean(s.text_value?.trim());
    case "photo": return Boolean(s.photo_url);
    case "signature": return Boolean(s.signature_url);
  }
}

/** A procedure is complete when all required steps are filled (all steps if none is required). */
export function isProcedureComplete(steps: readonly StepValue[]): boolean {
  const required = steps.filter((s) => s.required);
  return (required.length ? required : steps).every(isStepFilled);
}

export type ProcedureLike = { is_release: boolean; steps: readonly StepValue[] };

/** Status per procedure: release checklists stay locked until every other procedure is done. */
export function procedureStates(procedures: readonly ProcedureLike[]): ProcedureStatus[] {
  const othersDone = procedures.filter((p) => !p.is_release).every((p) => isProcedureComplete(p.steps));
  return procedures.map((p) => {
    if (p.is_release && !othersDone) return "locked";
    return isProcedureComplete(p.steps) ? "done" : "open";
  });
}

export type CompletionBlocker = "required_steps" | "release_signature";

/** SPEC 8: completion needs all required steps and a signature on every release checklist. */
export function completionBlockers(procedures: readonly ProcedureLike[]): CompletionBlocker[] {
  const blockers: CompletionBlocker[] = [];
  if (procedures.some((p) => p.steps.some((s) => s.required && !isStepFilled(s)))) blockers.push("required_steps");
  if (procedures.some((p) => p.is_release && !p.steps.some((s) => s.field_type === "signature" && Boolean(s.signature_url)))) {
    blockers.push("release_signature");
  }
  return blockers;
}

export const completionBlockerLabels: Record<CompletionBlocker, string> = {
  required_steps: "Es sind noch Pflichtschritte offen.",
  release_signature: "Die Freigabe ist noch nicht unterschrieben.",
};

/**
 * SPEC 8: after completion the asset returns to in_operation unless another open order still
 * reports it stopped (or restricted). Only orders that reported a stopped/restricted asset change it.
 */
export function assetStatusAfterCompletion(
  reported: ReportedAssetStatus | null,
  otherOpenReported: readonly (ReportedAssetStatus | null)[],
): AssetStatus | null {
  if (reported !== "stopped" && reported !== "restricted") return null;
  if (otherOpenReported.includes("stopped")) return "stopped";
  if (otherOpenReported.includes("restricted")) return "restricted";
  return "in_operation";
}

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------
export const timeEntrySources = ["timer", "manual", "ai"] as const;
export type TimeEntrySource = (typeof timeEntrySources)[number];
export const timeEntrySourceLabels: Record<TimeEntrySource, string> = { timer: "Stoppuhr", manual: "Manuell", ai: "KI" };

/** 95 → „1 h 35 min“, 30 → „30 min“, 120 → „2 h“. */
export function formatMinutes(total: number): string {
  const m = Math.max(0, Math.round(total));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest} min`;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}

/** Stopwatch display „01:05:09“. */
export function formatStopwatch(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** Minutes booked by the stopwatch for an interval (at least one minute, like SQL). */
export function timerMinutes(startedAt: Date | string, endedAt: Date | string): number {
  const ms = new Date(endedAt).getTime() - new Date(startedAt).getTime();
  return Math.max(1, Math.round(ms / 60000));
}

/** Labour cost of minutes at an hourly rate (Kosten = Minuten/60 × Stundensatz). */
export function labourCost(minutes: number, hourlyRate: number | null | undefined): number {
  return Math.round(((minutes / 60) * (hourlyRate ?? 0)) * 100) / 100;
}

/** Accepts „1,5“ and „1.5“. */
export function parseDecimal(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const v = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(v)) return null;
  return Number(v);
}

// ---------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------
const optionalUuid = z.union([z.uuid(), z.literal("")]).optional().transform((v) => v || null);
const optionalDate = z
  .union([z.iso.date({ error: "Bitte ein gültiges Datum angeben." }), z.literal("")])
  .optional()
  .transform((v) => v || null);

/** Manual order / edit form (S3/S4, planners). */
export const workOrderFormSchema = z
  .object({
    subject: z.string().trim().min(1, { error: "Bitte einen Betreff angeben." }).max(200, { error: "Höchstens 200 Zeichen." }),
    description: z.string().trim().max(10000).optional().transform((v) => v || null),
    type: z.enum(workOrderTypes),
    priority: z.enum(workOrderPriorities),
    asset_id: optionalUuid,
    assigned_group_id: optionalUuid,
    assigned_user_ids: z.array(z.uuid()).default([]).transform((v) => [...new Set(v)]),
    start_date: optionalDate,
    due_date: optionalDate,
    estimated_minutes: z
      .union([z.literal(""), z.coerce.number({ error: "Bitte eine Zahl angeben." }).int().min(0).max(100000)])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : v)),
  })
  .refine((v) => !v.start_date || !v.due_date || v.due_date >= v.start_date, {
    error: "Fällig darf nicht vor dem Start liegen.",
    path: ["due_date"],
  });
export type WorkOrderFormValues = z.output<typeof workOrderFormSchema>;

/** Manual time booking: date, start time and duration. */
export const timeEntryFormSchema = z.object({
  user_id: z.uuid({ error: "Bitte eine Person wählen." }),
  date: z.iso.date({ error: "Bitte ein Datum angeben." }),
  start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Bitte eine Uhrzeit angeben (HH:MM)." }),
  minutes: z.coerce
    .number({ error: "Bitte die Dauer in Minuten angeben." })
    .int({ error: "Bitte ganze Minuten angeben." })
    .min(1, { error: "Mindestens 1 Minute." })
    .max(24 * 60, { error: "Höchstens 24 Stunden pro Buchung." }),
});

export const templateStepSchema = z
  .object({
    title: z.string().trim().min(1, { error: "Jeder Schritt braucht einen Titel." }).max(300),
    instruction: z.string().trim().max(2000).optional().transform((v) => v || null),
    field_type: z.enum(procedureFieldTypes),
    unit: z.string().trim().max(20).optional().transform((v) => v || null),
    required: z.boolean().default(true),
  })
  .transform((s) => ({ ...s, unit: s.field_type === "number" ? s.unit : null }));

export const procedureTemplateSchema = z
  .object({
    name: z.string().trim().min(1, { error: "Bitte einen Namen angeben." }).max(200),
    description: z.string().trim().max(2000).optional().transform((v) => v || null),
    is_release: z.boolean().default(false),
    steps: z.array(templateStepSchema).min(1, { error: "Bitte mindestens einen Schritt anlegen." }).max(200),
  })
  .refine((t) => !t.is_release || t.steps.some((s) => s.field_type === "signature"), {
    error: "Eine Freigabe-Checkliste braucht einen Unterschrift-Schritt.",
    path: ["steps"],
  });
export type ProcedureTemplateInput = z.output<typeof procedureTemplateSchema>;
