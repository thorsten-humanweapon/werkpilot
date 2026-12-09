"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { can, procedureTemplateSchema } from "@werkpilot/shared";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type TemplateState = { error?: string; fieldErrors?: Record<string, string> } | undefined;

/** S12: creates or replaces a template incl. all steps (atomic in `save_procedure_template`). */
export async function saveTemplate(_prev: TemplateState, formData: FormData): Promise<TemplateState> {
  const { profile } = await getSession();
  const t = await getTranslations("templates.errors");
  if (!can(profile.role, "workorders.plan")) return { error: t("forbidden") };
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return { error: t("invalid") };
  }
  const parsed = procedureTemplateSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] === "steps" && typeof issue.path[1] === "number" ? `step.${issue.path[1]}` : String(issue.path[0]);
      fieldErrors[key] ??= issue.message;
    }
    return { fieldErrors };
  }
  const id = z.uuid().safeParse(formData.get("id"));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_procedure_template", {
    p_id: id.success ? id.data : (null as unknown as string),
    p_name: parsed.data.name,
    p_description: parsed.data.description ?? "",
    p_is_release: parsed.data.is_release,
    p_steps: parsed.data.steps,
  });
  if (error) return { error: ["23514", "42501", "P0002"].includes(error.code) ? error.message : t("generic", { message: error.message }) };
  revalidatePath("/templates");
  redirect(`/templates/${data}?saved=1`);
}

export async function deleteTemplate(formData: FormData) {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  await supabase.from("procedure_templates").delete().eq("id", id.data);
  revalidatePath("/templates");
  redirect("/templates");
}
