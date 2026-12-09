"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { can, parseDecimal, timeEntryFormSchema, workOrderFormSchema } from "@werkpilot/shared";
import { FILES_BUCKET, MAX_UPLOAD_BYTES } from "@/lib/files";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { storeWorkOrderReport } from "@/lib/work-order-report";

export type ActionState = { error?: string; fieldErrors?: Record<string, string>; ok?: boolean; status?: string } | undefined;

type DbError = { code?: string; message: string };

async function dbError(error: DbError): Promise<string> {
  const t = await getTranslations("workOrders.errors");
  // Our SQL functions raise German messages with these codes.
  if (["23514", "P0002", "42501", "22023"].includes(error.code ?? "")) {
    return error.code === "42501" && !/[äöüÄÖÜß]|Du |Nur /.test(error.message) ? t("forbidden") : error.message;
  }
  return t("generic", { message: error.message });
}

const uuid = (v: FormDataEntryValue | null) => z.uuid().safeParse(v);

function revalidateWorkOrder(id: string) {
  revalidatePath(`/work-orders/${id}`);
  revalidatePath("/work-orders");
}

function fieldErrorsOf(issues: readonly { path: readonly PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) fieldErrors[String(issue.path[0])] ??= issue.message;
  return fieldErrors;
}

function readWorkOrderForm(formData: FormData) {
  return workOrderFormSchema.safeParse({
    subject: formData.get("subject") ?? "",
    description: formData.get("description") ?? "",
    type: formData.get("type"),
    priority: formData.get("priority"),
    asset_id: formData.get("asset_id") ?? "",
    assigned_group_id: formData.get("assigned_group_id") ?? "",
    assigned_user_ids: formData.getAll("assigned_user_ids"),
    start_date: formData.get("start_date") ?? "",
    due_date: formData.get("due_date") ?? "",
    estimated_minutes: formData.get("estimated_minutes") ?? "",
  });
}

// ---------------------------------------------------------------------------
// Create / edit (planners)
// ---------------------------------------------------------------------------
export async function saveWorkOrder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { profile, workspace } = await getSession();
  const t = await getTranslations("workOrders.errors");
  if (!can(profile.role, "workorders.plan")) return { error: t("forbidden") };
  const parsed = readWorkOrderForm(formData);
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error.issues) };
  const supabase = await createClient();
  const id = uuid(formData.get("id"));
  let woId: string;
  if (id.success) {
    const { error } = await supabase.from("work_orders").update(parsed.data).eq("id", id.data);
    if (error) return { error: await dbError(error) };
    woId = id.data;
  } else {
    const { data, error } = await supabase
      .from("work_orders")
      .insert({ ...parsed.data, workspace_id: workspace.id, source: "manual" })
      .select("id")
      .single();
    if (error || !data) return { error: await dbError(error ?? { message: "?" }) };
    woId = data.id;
  }
  revalidatePath("/", "layout");
  redirect(`/work-orders/${woId}`);
}

// ---------------------------------------------------------------------------
// Execution: start / pause / complete / cancel / reopen
// ---------------------------------------------------------------------------
type ExecFn = "start_work_order" | "pause_work_order" | "complete_work_order" | "cancel_work_order" | "reopen_work_order";

async function exec(fn: ExecFn, formData: FormData): Promise<ActionState> {
  const id = uuid(formData.get("id"));
  if (!id.success) return { error: (await getTranslations("workOrders.errors"))("notFound") };
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, { p_work_order_id: id.data });
  if (error) return { error: await dbError(error) };
  if (fn === "complete_work_order") await storeWorkOrderReport(supabase, id.data);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function startWorkOrder(_prev: ActionState, formData: FormData) { return exec("start_work_order", formData); }
export async function pauseWorkOrder(_prev: ActionState, formData: FormData) { return exec("pause_work_order", formData); }
export async function completeWorkOrder(_prev: ActionState, formData: FormData) { return exec("complete_work_order", formData); }
export async function cancelWorkOrder(_prev: ActionState, formData: FormData) { return exec("cancel_work_order", formData); }
export async function reopenWorkOrder(_prev: ActionState, formData: FormData) { return exec("reopen_work_order", formData); }

// ---------------------------------------------------------------------------
// Procedures
// ---------------------------------------------------------------------------
export async function attachTemplate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const wo = uuid(formData.get("work_order_id"));
  const tpl = uuid(formData.get("template_id"));
  if (!wo.success || !tpl.success) return { error: (await getTranslations("workOrders.errors"))("chooseTemplate") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("attach_procedure_template", { p_work_order_id: wo.data, p_template_id: tpl.data });
  if (error) return { error: await dbError(error) };
  revalidateWorkOrder(wo.data);
  return { ok: true };
}

export async function removeProcedure(formData: FormData) {
  const id = uuid(formData.get("id"));
  const wo = uuid(formData.get("work_order_id"));
  if (!id.success || !wo.success) return;
  const supabase = await createClient();
  await supabase.rpc("remove_work_order_procedure", { p_procedure_id: id.data });
  revalidateWorkOrder(wo.data);
}

export async function moveProcedure(formData: FormData) {
  const id = uuid(formData.get("id"));
  const wo = uuid(formData.get("work_order_id"));
  if (!id.success || !wo.success) return;
  const supabase = await createClient();
  await supabase.rpc("move_work_order_procedure", { p_procedure_id: id.data, p_direction: formData.get("direction") === "up" ? -1 : 1 });
  revalidateWorkOrder(wo.data);
}

const PHOTO_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Saves one step: check result, number, text, photo (file) or signature (PNG data URL). */
export async function saveStep(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await getSession();
  const t = await getTranslations("workOrders.errors");
  const stepId = uuid(formData.get("step_id"));
  const wo = uuid(formData.get("work_order_id"));
  if (!stepId.success || !wo.success) return { error: t("notFound") };
  const kind = String(formData.get("kind") ?? "");
  const supabase = await createClient();
  const args: {
    p_step_id: string;
    p_check_result?: string;
    p_number_value?: number;
    p_text_value?: string;
    p_file_path?: string;
    p_clear?: boolean;
  } = { p_step_id: stepId.data };

  if (kind === "clear") args.p_clear = true;
  else if (kind === "check") args.p_check_result = String(formData.get("value") ?? "");
  else if (kind === "number") {
    const n = parseDecimal(formData.get("value"));
    if (n === null) return { error: t("number") };
    args.p_number_value = n;
  } else if (kind === "text") args.p_text_value = String(formData.get("value") ?? "");
  else if (kind === "photo" || kind === "signature") {
    let body: Blob;
    let ext: string;
    if (kind === "photo") {
      const file = formData.get("file");
      if (!(file instanceof File) || file.size === 0) return { error: t("photoMissing") };
      if (file.size > MAX_UPLOAD_BYTES) return { error: t("fileTooLarge") };
      ext = PHOTO_EXT[file.type] ?? "";
      if (!ext) return { error: t("photoType") };
      body = file;
    } else {
      const dataUrl = String(formData.get("value") ?? "");
      const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!m || m[1]!.length > 2_000_000) return { error: t("signatureMissing") };
      body = new Blob([Buffer.from(m[1]!, "base64")], { type: "image/png" });
      ext = "png";
    }
    const path = `${workspace.id}/work-orders/${wo.data}/steps/${stepId.data}-${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from(FILES_BUCKET).upload(path, body, { contentType: body.type });
    if (up.error) return { error: t("upload") };
    args.p_file_path = path;
  } else return { error: t("notFound") };

  const { data: status, error } = await supabase.rpc("save_procedure_step", args);
  if (error) return { error: await dbError(error) };
  if (status === "done") {
    await storeWorkOrderReport(supabase, wo.data);
    revalidatePath("/", "layout");
  } else revalidateWorkOrder(wo.data);
  return { ok: true, status: status ?? undefined };
}

// ---------------------------------------------------------------------------
// Notes, files, time
// ---------------------------------------------------------------------------
export async function addWorkOrderNote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await getSession();
  const wo = uuid(formData.get("work_order_id"));
  const body = String(formData.get("body") ?? "").trim();
  if (!wo.success) return { error: (await getTranslations("workOrders.errors"))("notFound") };
  if (!body) return { fieldErrors: { body: (await getTranslations("workOrders.errors"))("noteEmpty") } };
  const supabase = await createClient();
  const { error } = await supabase.from("work_order_notes").insert({ workspace_id: workspace.id, work_order_id: wo.data, body: body.slice(0, 5000) });
  if (error) return { error: await dbError(error) };
  revalidateWorkOrder(wo.data);
  return { ok: true };
}

export async function deleteWorkOrderNote(formData: FormData) {
  const id = uuid(formData.get("id"));
  const wo = uuid(formData.get("work_order_id"));
  if (!id.success || !wo.success) return;
  const supabase = await createClient();
  await supabase.from("work_order_notes").delete().eq("id", id.data);
  revalidateWorkOrder(wo.data);
}

const FILE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic",
  "application/pdf": "pdf", "text/plain": "txt", "text/csv": "csv",
  "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};

/** Files on a work order or an asset (Tab „Dateien“). */
export async function uploadFiles(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await getSession();
  const t = await getTranslations("workOrders.errors");
  const entityType = formData.get("entity_type") === "asset" ? "asset" : "work_order";
  const entityId = uuid(formData.get("entity_id"));
  if (!entityId.success) return { error: t("notFound") };
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return { error: t("noFiles") };
  if (files.some((f) => f.size > MAX_UPLOAD_BYTES)) return { error: t("fileTooLarge") };
  if (files.some((f) => !FILE_TYPES[f.type])) return { error: t("fileType") };
  const supabase = await createClient();
  const folder = entityType === "asset" ? "assets" : "work-orders";
  for (const f of files) {
    const path = `${workspace.id}/${folder}/${entityId.data}/files/${crypto.randomUUID()}.${FILE_TYPES[f.type]}`;
    const up = await supabase.storage.from(FILES_BUCKET).upload(path, f, { contentType: f.type });
    if (up.error) return { error: t("upload") };
    const { error } = await supabase.from("attachments").insert({
      workspace_id: workspace.id, entity_type: entityType, entity_id: entityId.data, file_url: path,
      file_name: f.name.slice(0, 255) || path.split("/").pop()!, mime: f.type, size: f.size,
    });
    if (error) return { error: await dbError(error) };
  }
  revalidatePath(entityType === "asset" ? `/assets/${entityId.data}` : `/work-orders/${entityId.data}`);
  return { ok: true };
}

export async function deleteAttachment(formData: FormData) {
  const id = uuid(formData.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  const { data } = await supabase.from("attachments").delete().eq("id", id.data).select("file_url, entity_type, entity_id").maybeSingle();
  if (data) {
    await supabase.storage.from(FILES_BUCKET).remove([data.file_url]);
    revalidatePath(data.entity_type === "asset" ? `/assets/${data.entity_id}` : `/work-orders/${data.entity_id}`);
  }
}

/** Berlin local date + time → ISO timestamp. */
function berlinToIso(date: string, time: string): string {
  const guess = new Date(`${date}T${time}:00Z`);
  const offset = (d: Date) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", timeZoneName: "longOffset" }).formatToParts(d);
    const m = /GMT([+-])(\d{2}):(\d{2})/.exec(parts.find((p) => p.type === "timeZoneName")?.value ?? "");
    return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  };
  return new Date(guess.getTime() - offset(guess) * 60000).toISOString();
}

export async function addTimeEntry(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await getSession();
  const wo = uuid(formData.get("work_order_id"));
  if (!wo.success) return { error: (await getTranslations("workOrders.errors"))("notFound") };
  const parsed = timeEntryFormSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error.issues) };
  const started = berlinToIso(parsed.data.date, parsed.data.start_time);
  const ended = new Date(new Date(started).getTime() + parsed.data.minutes * 60000).toISOString();
  const supabase = await createClient();
  const { error } = await supabase.from("time_entries").insert({
    workspace_id: workspace.id, work_order_id: wo.data, user_id: parsed.data.user_id,
    started_at: started, ended_at: ended, minutes: parsed.data.minutes, source: "manual",
  });
  if (error) return { error: await dbError(error) };
  revalidateWorkOrder(wo.data);
  return { ok: true };
}

export async function deleteTimeEntry(formData: FormData) {
  const id = uuid(formData.get("id"));
  const wo = uuid(formData.get("work_order_id"));
  if (!id.success || !wo.success) return;
  const supabase = await createClient();
  await supabase.from("time_entries").delete().eq("id", id.data);
  revalidateWorkOrder(wo.data);
}
