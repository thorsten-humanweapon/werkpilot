import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { can } from "@werkpilot/shared";
import { getSession } from "@/lib/session";
import { ImportForm } from "./import-form";

export const metadata = { title: "Anlagen importieren" };

export default async function ImportPage() {
  const { profile } = await getSession();
  if (!can(profile.role, "masterdata.manage")) redirect("/assets");
  const t = await getTranslations("assets.importPage");
  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-sm text-neutral-600">{t("intro")}</p>
      <ImportForm />
    </div>
  );
}
