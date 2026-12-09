"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import {
  approveRequestSchema,
  can,
  checkRequestFiles,
  parseWorkRequestForm,
} from "@werkpilot/shared";
import { FILES_BUCKET } from "@/lib/files";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type ReviewState = { error?: string; fieldErrors?: Record<string, string>; workOrderNumber?: string; done?: "approved" | "rejected" } | undefined;

const FILE_EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif",
  "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
};

async function requirePlanner() {
  const session = await getSession();
  if (!can(session.profile.role, "workorders.plan")) {
    throw new Error((await getTranslations("requests.errors"))("forbidden"));
  }
  return session;
}

function dbError(error: { code?: string; message: string }, t: (k: string, v?: Record<string, string>) => string): string {
  if (error.code === "42501") return t("forbidden");
  if (error.code === "23514" || error.code === "P0002") return error.message;
  return t("generic", { message: error.message });
}

/** W6 „Genehmigen“: creates the work order from the (editable) prefill and sets the asset status. */
export async function approveRequest(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  await requirePlanner();
  const t = await getTranslations("requests.errors");
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: t("notFound") };
  const parsed = approveRequestSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  const supabase = await createClient();
  const { data: woId, error } = await supabase.rpc("approve_work_request", {
    p_request_id: id.data,
    p_subject: parsed.data.subject,
    p_description: parsed.data.description ?? "",
    p_type: parsed.data.type,
    p_priority: parsed.data.priority,
    p_group_id: parsed.data.group_id as string,
  });
  if (error) return { error: dbError(error, t) };
  const { data: wo } = await supabase.from("work_orders").select("number").eq("id", woId).single();
  revalidatePath("/", "layout");
  return { done: "approved", workOrderNumber: wo?.number };
}

/** W6 „Ablehnen“ with a reason (e.g. duplicate). */
export async function rejectRequest(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  await requirePlanner();
  const t = await getTranslations("requests.errors");
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: t("notFound") };
  const preset = String(formData.get("reason_preset") ?? "").trim();
  const text = String(formData.get("reason") ?? "").trim();
  const reason = [preset, text].filter(Boolean).join(": ").slice(0, 500);
  if (!reason) return { fieldErrors: { reason: t("reasonRequired") } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_work_request", { p_request_id: id.data, p_reason: reason });
  if (error) return { error: dbError(error, t) };
  revalidatePath("/", "layout");
  return { done: "rejected" };
}

export type CreateResult = { ok: true; id: string } | { ok: false; error?: string; fieldErrors?: Record<string, string> };

/** Internal report by a signed-in member (W8 M8 on mobile later; web form today). */
export async function createRequest(formData: FormData): Promise<CreateResult> {
  const { workspace, userId } = await getSession();
  const t = await getTranslations("requests.errors");
  const tf = await getTranslations("requestForm.fileErrors");
  const assetId = z.uuid().safeParse(formData.get("asset_id"));
  const parsed = parseWorkRequestForm(formData);
  const fieldErrors: Record<string, string> = parsed.success ? {} : { ...parsed.fieldErrors };
  if (!assetId.success) fieldErrors.asset_id = t("assetRequired");
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const fileError = checkRequestFiles(files);
  if (fileError) fieldErrors.files = tf(fileError);
  if (!parsed.success || !assetId.success || Object.keys(fieldErrors).length) return { ok: false, fieldErrors };

  const supabase = await createClient();
  const { data: request, error } = await supabase
    .from("work_requests")
    .insert({
      workspace_id: workspace.id,
      asset_id: assetId.data,
      reported_asset_status: parsed.data.reported_asset_status,
      failure_types: parsed.data.failure_types,
      description: parsed.data.description,
      reporter_user_id: userId,
    })
    .select("id")
    .single();
  if (error || !request) return { ok: false, error: dbError(error ?? { message: "?" }, t) };

  for (const f of files) {
    const path = `${workspace.id}/work-requests/${request.id}/${crypto.randomUUID()}.${FILE_EXT[f.type]}`;
    const up = await supabase.storage.from(FILES_BUCKET).upload(path, f, { contentType: f.type });
    if (up.error) continue;
    await supabase.from("attachments").insert({
      workspace_id: workspace.id,
      entity_type: "work_request",
      entity_id: request.id,
      file_url: path,
      file_name: f.name.slice(0, 255) || path.split("/").pop()!,
      mime: f.type,
      size: f.size,
    });
  }
  revalidatePath("/", "layout");
  return { ok: true, id: request.id };
}
