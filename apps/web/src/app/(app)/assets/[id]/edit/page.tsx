import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { can } from "@werkpilot/shared";
import { resolveFileUrl } from "@/lib/files";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { AssetForm } from "../../asset-form";
import { loadFormOptions } from "../../form-data";

export const metadata = { title: "Anlage bearbeiten" };

export default async function EditAssetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { profile } = await getSession();
  if (!can(profile.role, "masterdata.manage")) redirect(`/assets/${id}`);
  const t = await getTranslations("assets");
  const supabase = await createClient();
  const { data: asset } = await supabase
    .from("assets")
    .select("id, number, name, asset_type_id, parent_id, category, status, criticality, responsible_group_id, manufacturer, model, serial_number, year_built, image_url")
    .eq("id", id)
    .maybeSingle();
  if (!asset) notFound();
  const [options, imageUrl] = await Promise.all([loadFormOptions(id), resolveFileUrl(supabase, asset.image_url)]);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">
        {t("edit")}: {asset.name}
      </h1>
      <AssetForm asset={asset} imageUrl={imageUrl} {...options} />
    </div>
  );
}
