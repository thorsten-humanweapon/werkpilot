import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { can } from "@werkpilot/shared";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { AssetForm } from "../asset-form";
import { loadFormOptions } from "../form-data";

export const metadata = { title: "Anlage anlegen" };

export default async function NewAssetPage({ searchParams }: { searchParams: Promise<{ parent?: string }> }) {
  const { profile } = await getSession();
  if (!can(profile.role, "masterdata.manage")) redirect("/assets");
  const { parent } = await searchParams;
  const t = await getTranslations("assets");
  const options = await loadFormOptions();
  const parentId = parent && options.parents.some((p) => p.id === parent) ? parent : undefined;
  let category: string | undefined;
  if (parentId) {
    // Children of a line or machine are assets; children of a site usually areas.
    const supabase = await createClient();
    const { data } = await supabase.from("assets").select("parent_id").eq("id", parentId).single();
    category = data?.parent_id ? "asset" : "location";
  }
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t("new")}</h1>
      <AssetForm {...options} defaults={{ parent_id: parentId, category }} />
    </div>
  );
}
