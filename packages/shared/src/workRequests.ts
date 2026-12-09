import { z } from "zod";
import type { AssetStatus } from "./assets";

/** SPEC 4.3 – work requests (Meldungen). */
export const workRequestStatuses = ["new", "approved", "rejected", "done"] as const;
export type WorkRequestStatus = (typeof workRequestStatuses)[number];
export const workRequestStatusLabels: Record<WorkRequestStatus, string> = {
  new: "Neu",
  approved: "Genehmigt",
  rejected: "Abgelehnt",
  done: "Erledigt",
};

export const reportedAssetStatuses = ["running", "restricted", "stopped"] as const;
export type ReportedAssetStatus = (typeof reportedAssetStatuses)[number];
export const reportedAssetStatusLabels: Record<ReportedAssetStatus, string> = {
  running: "Läuft",
  restricted: "Eingeschränkt",
  stopped: "Steht",
};

export const failureTypes = ["mechanical", "electrical", "software", "other"] as const;
export type FailureType = (typeof failureTypes)[number];
export const failureTypeLabels: Record<FailureType, string> = {
  mechanical: "Mechanisch",
  electrical: "Elektrisch",
  software: "Software",
  other: "Andere",
};
/** Explanations shown next to each failure type in the public form (W5). */
export const failureTypeHints: Record<FailureType, string> = {
  mechanical: "Bewegliche Teile, Lager, Dichtungen, Leckagen, Geräusche, Verschleiß",
  electrical: "Strom, Sicherungen, Motoren, Sensoren, Kabel, Schaltschrank",
  software: "Steuerung, Bedienpanel, Programme, Fehlermeldungen am Display",
  other: "Alles andere, z. B. Verschmutzung, fehlendes Material, Sicherheitsmangel",
};

export const WORK_REQUEST_DESCRIPTION_MAX = 1000;
export const PUBLIC_REQUEST_MAX_FILES = 3;
export const PUBLIC_REQUEST_MAX_FILE_BYTES = 20 * 1024 * 1024;
export const PUBLIC_REQUEST_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "video/mp4",
  "video/quicktime",
  "video/webm",
] as const;

/** Fields of the request form (public P2 and internal). Files are checked separately. */
export const workRequestFormSchema = z.object({
  reported_asset_status: z.enum(reportedAssetStatuses, { error: "Bitte den Anlagenstatus wählen." }),
  failure_types: z
    .array(z.enum(failureTypes))
    .min(1, { error: "Bitte mindestens einen Fehlertyp wählen." })
    .transform((v) => [...new Set(v)]),
  description: z
    .string()
    .trim()
    .min(1, { error: "Bitte beschreibe kurz, was los ist." })
    .max(WORK_REQUEST_DESCRIPTION_MAX, { error: `Höchstens ${WORK_REQUEST_DESCRIPTION_MAX} Zeichen.` }),
  email: z
    .union([z.literal(""), z.email({ error: "Bitte eine gültige E-Mail-Adresse eingeben." })])
    .optional()
    .transform((v) => (v ? v.toLowerCase() : null)),
});
export type WorkRequestFormValues = z.output<typeof workRequestFormSchema>;

/** Minimal FormData shape (shared has no DOM types). */
export type FormDataLike = { get(name: string): unknown; getAll(name: string): unknown[] };

/** Reads the request form from FormData (checkbox group `failure_types`). */
export function parseWorkRequestForm(formData: FormDataLike, opts: { emailRequired?: boolean } = {}) {
  const parsed = workRequestFormSchema.safeParse({
    reported_asset_status: formData.get("reported_asset_status") ?? undefined,
    failure_types: formData.getAll("failure_types"),
    description: formData.get("description") ?? "",
    email: formData.get("email") ?? "",
  });
  if (parsed.success && opts.emailRequired && !parsed.data.email) {
    return {
      success: false as const,
      fieldErrors: { email: "Bitte gib deine E-Mail-Adresse an." } as Record<string, string>,
    };
  }
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { success: false as const, fieldErrors };
  }
  return { success: true as const, data: parsed.data };
}

export type FileCheckError = "tooManyFiles" | "fileTooLarge" | "fileType";

/** Same limits as the Edge Function: max. 3 files, 20 MB each, images or videos. */
export function checkRequestFiles(files: readonly { size: number; type: string }[]): FileCheckError | null {
  if (files.length > PUBLIC_REQUEST_MAX_FILES) return "tooManyFiles";
  for (const f of files) {
    if (f.size > PUBLIC_REQUEST_MAX_FILE_BYTES) return "fileTooLarge";
    if (!(PUBLIC_REQUEST_FILE_TYPES as readonly string[]).includes(f.type)) return "fileType";
  }
  return null;
}

/** SPEC 8: new → approved | rejected; approved → done. */
export function canTransitionWorkRequest(from: WorkRequestStatus, to: WorkRequestStatus): boolean {
  return (from === "new" && (to === "approved" || to === "rejected")) || (from === "approved" && to === "done");
}

/**
 * SPEC 8: an approved request with `stopped`/`restricted` sets the asset accordingly; `running` leaves it.
 * A stopped asset is not "upgraded" to restricted by a weaker report. Mirrors SQL `asset_status_after_report`.
 */
export function assetStatusAfterReport(current: AssetStatus, reported: ReportedAssetStatus): AssetStatus {
  if (reported === "stopped") return "stopped";
  if (reported === "restricted") return current === "stopped" ? current : "restricted";
  return current;
}

// ---------------------------------------------------------------------------
// Work orders (SPEC 4.4) – enums needed as soon as a request is approved.
// ---------------------------------------------------------------------------
export const workOrderTypes = ["preventive", "inspection", "repair"] as const;
export type WorkOrderType = (typeof workOrderTypes)[number];
export const workOrderTypeLabels: Record<WorkOrderType, string> = {
  preventive: "Präventive Wartung",
  inspection: "Inspektion",
  repair: "Reparatur",
};

export const workOrderPriorities = ["low", "medium", "high", "urgent"] as const;
export type WorkOrderPriority = (typeof workOrderPriorities)[number];
export const workOrderPriorityLabels: Record<WorkOrderPriority, string> = {
  low: "Niedrig",
  medium: "Mittel",
  high: "Hoch",
  urgent: "Dringend",
};

export const workOrderStatuses = ["open", "in_progress", "done", "cancelled"] as const;
export type WorkOrderStatus = (typeof workOrderStatuses)[number];
export const workOrderStatusLabels: Record<WorkOrderStatus, string> = {
  open: "Offen",
  in_progress: "In Arbeit",
  done: "Durchgeführt",
  cancelled: "Abgebrochen",
};

/** Form in the „Auftrag aus Meldung“ panel (W6). */
export const approveRequestSchema = z.object({
  subject: z.string().trim().min(1, { error: "Bitte einen Betreff angeben." }).max(200, { error: "Höchstens 200 Zeichen." }),
  description: z.string().trim().max(10000).optional().transform((v) => v || null),
  type: z.enum(workOrderTypes),
  priority: z.enum(workOrderPriorities),
  group_id: z
    .union([z.uuid(), z.literal("")])
    .optional()
    .transform((v) => v || null),
});

export type WorkOrderDraft = {
  subject: string;
  description: string;
  type: WorkOrderType;
  priority: WorkOrderPriority;
  group_id: string | null;
};

/**
 * Rule-based prefill for „Auftrag aus Meldung“ (W6, until the AI takes over in M7):
 * subject from the first sentence (with asset name unless already mentioned), type repair, priority from reported status and asset criticality,
 * group from the asset's responsible group.
 */
export function draftWorkOrderFromRequest(input: {
  description: string;
  reported_asset_status: ReportedAssetStatus;
  failure_types: readonly FailureType[];
  asset: { name: string; criticality: number; responsible_group_id: string | null };
}): WorkOrderDraft {
  const text = input.description.trim().replace(/\s+/g, " ");
  const firstSentence = text.split(/(?<=[.!?])\s|\n/)[0]?.replace(/[.!?]+$/, "") ?? "";
  const short = firstSentence.length > 80 ? `${firstSentence.slice(0, 79).trimEnd()}…` : firstSentence;
  // Prefix the asset name unless the reporter already named it ("Palettierer steht: …").
  const named = short.toLowerCase().includes(input.asset.name.toLowerCase());
  const subject = (
    !short ? `${input.asset.name}: ${failureTypeLabels[input.failure_types[0] ?? "other"]}` : named ? short : `${input.asset.name}: ${short}`
  ).slice(0, 200);

  const critical = input.asset.criticality >= 3;
  const priority: WorkOrderPriority =
    input.reported_asset_status === "stopped"
      ? critical ? "urgent" : "high"
      : input.reported_asset_status === "restricted"
        ? critical ? "high" : "medium"
        : "low";

  return {
    subject,
    description: input.description.trim(),
    type: "repair",
    priority,
    group_id: input.asset.responsible_group_id,
  };
}

/** Reasons offered when rejecting a request (free text is always possible). */
export const rejectionReasons = ["Duplikat", "Kein Defekt", "Bereits behoben", "Nicht zuständig"] as const;
