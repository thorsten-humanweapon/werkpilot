"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { can } from "@werkpilot/shared";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

const groupName = z.string().trim().min(1).max(80);

export async function createGroup(formData: FormData) {
  const { profile, workspace } = await getSession();
  if (!can(profile.role, "groups.manage")) return;
  const name = groupName.safeParse(formData.get("name"));
  if (!name.success) return;
  const supabase = await createClient();
  // RLS enforces workspace + admin again on the database side.
  await supabase.from("user_groups").insert({ workspace_id: workspace.id, name: name.data });
  revalidatePath("/settings");
}

export async function toggleMembership(formData: FormData) {
  const { profile, workspace } = await getSession();
  if (!can(profile.role, "groups.manage")) return;
  const groupId = z.uuid().parse(formData.get("group_id"));
  const userId = z.uuid().parse(formData.get("user_id"));
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("user_group_members")
    .select("id")
    .eq("group_id", groupId)
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) {
    await supabase.from("user_group_members").delete().eq("id", existing.id);
  } else {
    await supabase.from("user_group_members").insert({ workspace_id: workspace.id, group_id: groupId, user_id: userId });
  }
  revalidatePath("/settings");
}

const assetTypeName = z.string().trim().min(1).max(60);

export async function createAssetType(formData: FormData) {
  const { profile, workspace } = await getSession();
  if (!can(profile.role, "masterdata.manage")) return;
  const name = assetTypeName.safeParse(formData.get("name"));
  if (!name.success) return;
  const supabase = await createClient();
  await supabase.from("asset_types").insert({ workspace_id: workspace.id, name: name.data, icon: "cog" });
  revalidatePath("/settings");
}

/** S15 „Meldeformular-Optionen“: e-mail in the public request form optional or mandatory. */
export async function setRequestEmailRequired(formData: FormData) {
  const { profile, workspace } = await getSession();
  if (!can(profile.role, "workspace.manage")) return;
  const supabase = await createClient();
  await supabase
    .from("workspaces")
    .update({ request_email_required: formData.get("request_email_required") === "on" })
    .eq("id", workspace.id);
  revalidatePath("/settings");
}
