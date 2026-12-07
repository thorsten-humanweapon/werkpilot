"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import {
  assetFormSchema,
  assetSortKeys,
  can,
  clampPercent,
  prepareAssetImport,
  type AssetImportIssue,
} from "@werkpilot/shared";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { removeStoredFile, uploadImage } from "@/lib/files";
import { ASSET_LIST_COLUMNS, type AssetListRow } from "./types";

export type FormState = { error?: string; fieldErrors?: Record<string, string> } | undefined;

type PgError = { code?: string; message: string } | null;

async function errorMessage(error: NonNullable<PgError>): Promise<string> {
  const t = await getTranslations("assets.errors");
  if (error.code === "23505") return t("duplicateNumber");
  if (error.code === "42501") return t("forbidden");
  if (error.code === "23503") return (await getTranslations("assets"))("deleteHasChildren");
  if (error.code === "23514" || error.code === "22023" || error.code === "P0001") return error.message;
  return t("generic", { message: error.message });
}

async function requireManager() {
  const session = await getSession();
  if (!can(session.profile.role, "masterdata.manage")) {
    const t = await getTranslations("assets.errors");
    throw new Error(t("forbidden"));
  }
  return session;
}

const fileOrNull = (v: FormDataEntryValue | null) => (v instanceof File && v.size > 0 ? v : null);

/** Create (no id) or update an asset from the W1 form, incl. optional image upload. */
export async function saveAsset(_prev: FormState, formData: FormData): Promise<FormState> {
  const { workspace } = await requireManager();
  const t = await getTranslations("assets.errors");
  const raw = Object.fromEntries(formData.entries());
  const parsed = assetFormSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  const id = z.uuid().safeParse(formData.get("id")).data;
  const supabase = await createClient();

  let imageChange: { image_url: string | null } | undefined;
  let oldImage: string | null = null;
  if (id) {
    const { data } = await supabase.from("assets").select("image_url").eq("id", id).single();
    oldImage = data?.image_url ?? null;
  }
  const file = fileOrNull(formData.get("image"));
  if (file) {
    const up = await uploadImage(supabase, workspace.id, "assets", file);
    if ("error" in up) return { fieldErrors: { image: t(up.error) } };
    imageChange = { image_url: up.path };
  } else if (formData.get("remove_image") === "on") {
    imageChange = { image_url: null };
  }

  const values = { ...parsed.data, ...imageChange };
  const result = id
    ? await supabase.from("assets").update(values).eq("id", id).select("id").single()
    : await supabase.from("assets").insert({ ...values, workspace_id: workspace.id }).select("id").single();
  if (result.error) {
    if (imageChange?.image_url) await removeStoredFile(supabase, imageChange.image_url);
    const message = await errorMessage(result.error);
    return result.error.code === "23505" ? { fieldErrors: { number: message } } : { error: message };
  }
  if (imageChange && oldImage) await removeStoredFile(supabase, oldImage);
  revalidatePath("/assets", "layout");
  redirect(`/assets/${result.data.id}`);
}

export async function deleteAsset(id: string): Promise<{ error: string } | undefined> {
  await requireManager();
  const supabase = await createClient();
  const { count } = await supabase.from("assets").select("id", { count: "exact", head: true }).eq("parent_id", id);
  if (count) return { error: (await getTranslations("assets"))("deleteHasChildren") };
  const { data: asset } = await supabase.from("assets").select("image_url, floorplan_image_url, parent_id").eq("id", id).single();
  const { error } = await supabase.from("assets").delete().eq("id", id);
  if (error) return { error: await errorMessage(error) };
  await removeStoredFile(supabase, asset?.image_url);
  await removeStoredFile(supabase, asset?.floorplan_image_url);
  revalidatePath("/assets", "layout");
  redirect(asset?.parent_id ? `/assets/${asset.parent_id}?tab=children` : "/assets");
}

/** Children of one node for the lazily expanded tree. */
export async function loadChildren(parentId: string, sort = "number", dir = "asc"): Promise<AssetListRow[]> {
  await getSession();
  const supabase = await createClient();
  const key = (assetSortKeys as readonly string[]).includes(sort) ? sort : "number";
  const { data } = await supabase
    .from("asset_list")
    .select(ASSET_LIST_COLUMNS)
    .eq("parent_id", z.uuid().parse(parentId))
    .order(key, { ascending: dir !== "desc" })
    .order("number");
  return (data ?? []) as AssetListRow[];
}

/** Sets or clears the pin of `assetId` on its parent's floor plan. */
export async function setPin(assetId: string, x: number | null, y: number | null) {
  await requireManager();
  const supabase = await createClient();
  const pos = x === null || y === null ? { floorplan_x: null, floorplan_y: null } : { floorplan_x: clampPercent(x), floorplan_y: clampPercent(y) };
  const { data, error } = await supabase.from("assets").update(pos).eq("id", z.uuid().parse(assetId)).select("parent_id").single();
  if (error) return { error: await errorMessage(error) };
  if (data.parent_id) revalidatePath(`/assets/${data.parent_id}`);
  revalidatePath(`/assets/${assetId}`);
}

export async function uploadFloorplan(_prev: FormState, formData: FormData): Promise<FormState> {
  const { workspace } = await requireManager();
  const t = await getTranslations("assets.errors");
  const id = z.uuid().parse(formData.get("id"));
  const file = fileOrNull(formData.get("floorplan"));
  if (!file) return { error: t("fileType") };
  const supabase = await createClient();
  const { data: old } = await supabase.from("assets").select("floorplan_image_url").eq("id", id).single();
  const up = await uploadImage(supabase, workspace.id, "floorplans", file);
  if ("error" in up) return { error: t(up.error) };
  const { error } = await supabase.from("assets").update({ floorplan_image_url: up.path }).eq("id", id);
  if (error) {
    await removeStoredFile(supabase, up.path);
    return { error: await errorMessage(error) };
  }
  await removeStoredFile(supabase, old?.floorplan_image_url);
  revalidatePath(`/assets/${id}`);
  return {};
}

export async function removeFloorplan(id: string) {
  await requireManager();
  const supabase = await createClient();
  const { data: old } = await supabase.from("assets").select("floorplan_image_url").eq("id", id).single();
  await supabase.from("assets").update({ floorplan_image_url: null }).eq("id", id);
  await removeStoredFile(supabase, old?.floorplan_image_url);
  revalidatePath(`/assets/${id}`);
}

/** Issues a new QR token; previously printed labels stop working. */
export async function regenerateQrToken(id: string) {
  await requireManager();
  const supabase = await createClient();
  const { data: token } = await supabase.rpc("generate_qr_token");
  if (token) await supabase.from("assets").update({ qr_token: token }).eq("id", id);
  revalidatePath(`/assets/${id}`);
}

const noteSchema = z.object({ asset_id: z.uuid(), body: z.string().trim().min(1).max(5000) });

export async function addNote(formData: FormData) {
  const { workspace, userId } = await getSession();
  const note = noteSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!note.success) return;
  const supabase = await createClient();
  await supabase.from("asset_notes").insert({ ...note.data, workspace_id: workspace.id, created_by: userId });
  revalidatePath(`/assets/${note.data.asset_id}`);
}

export async function deleteNote(formData: FormData) {
  await getSession();
  const id = z.uuid().parse(formData.get("id"));
  const assetId = z.uuid().parse(formData.get("asset_id"));
  const supabase = await createClient();
  await supabase.from("asset_notes").delete().eq("id", id);
  revalidatePath(`/assets/${assetId}`);
}

export type SearchHit = {
  id: string;
  number: string;
  name: string;
  status: "in_operation" | "restricted" | "stopped";
  type_name: string | null;
  parent_name: string | null;
};

/** Global search (⌘K). M1: assets only. */
export async function searchAssets(query: string): Promise<SearchHit[]> {
  await getSession();
  const q = query.trim().slice(0, 100);
  if (q.length < 2) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("search_assets", { p_query: q, p_limit: 12 });
  return (data ?? []).map(({ id, number, name, status, type_name, parent_name }) => ({ id, number, name, status, type_name, parent_name }));
}

export type ImportResult =
  | { ok: true; created: number; updated: number }
  | { ok: false; issues: AssetImportIssue[] };

/** Validates again on the server, then imports atomically through `import_assets()`. */
export async function importAssets(csv: string): Promise<ImportResult> {
  await requireManager();
  const supabase = await createClient();
  const { data: existing } = await supabase.from("assets").select("number");
  const preview = prepareAssetImport(csv, (existing ?? []).map((a) => a.number));
  if (preview.issues.length) return { ok: false, issues: preview.issues };
  const { data, error } = await supabase.rpc("import_assets", { p_rows: preview.rows });
  if (error) return { ok: false, issues: [{ line: null, message: await errorMessage(error) }] };
  revalidatePath("/assets", "layout");
  const result = data as { created: number; updated: number };
  return { ok: true, created: result.created, updated: result.updated };
}

/** Existing numbers for the client-side import preview. */
export async function existingAssetNumbers(): Promise<string[]> {
  await getSession();
  const supabase = await createClient();
  const { data } = await supabase.from("assets").select("number");
  return (data ?? []).map((a) => a.number);
}
