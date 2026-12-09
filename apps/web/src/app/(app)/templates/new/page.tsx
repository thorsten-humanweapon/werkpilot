import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { can } from "@werkpilot/shared";
import { getSession } from "@/lib/session";
import { TemplateEditor } from "../template-editor";

export const metadata = { title: "Neue Vorlage" };

export default async function NewTemplatePage() {
  const { profile } = await getSession();
  if (!can(profile.role, "workorders.plan")) redirect("/templates");
  const t = await getTranslations("templates");
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{t("new")}</h1>
      <TemplateEditor initial={{ name: "", description: "", is_release: false, steps: [] }} />
    </div>
  );
}
