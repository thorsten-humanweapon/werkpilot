"use client";
import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  assetCategories,
  assetCategoryLabels,
  assetStatuses,
  assetStatusLabels,
  criticalities,
  criticalityLabels,
} from "@werkpilot/shared";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { saveAsset, type FormState } from "./actions";

export type AssetFormAsset = {
  id: string;
  number: string;
  name: string;
  asset_type_id: string | null;
  parent_id: string | null;
  category: string;
  status: string;
  criticality: number;
  responsible_group_id: string | null;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  year_built: number | null;
  image_url: string | null;
};

type Option = { id: string; label: string };

type Props = {
  asset?: AssetFormAsset;
  imageUrl?: string | null;
  parents: Option[];
  types: Option[];
  groups: Option[];
  defaults?: { parent_id?: string; category?: string };
};

export function AssetForm({ asset, imageUrl, parents, types, groups, defaults }: Props) {
  const t = useTranslations("assets");
  const [state, action, pending] = useActionState<FormState, FormData>(saveAsset, undefined);
  const err = (k: string) =>
    state?.fieldErrors?.[k] ? (
      <p className="text-xs text-danger" id={`${k}-error`} role="alert">{state.fieldErrors[k]}</p>
    ) : null;
  const field = (name: keyof AssetFormAsset, label: string, input: React.ReactNode) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      {input}
      {err(name)}
    </div>
  );

  return (
    <form action={action} className="flex max-w-3xl flex-col gap-5" encType="multipart/form-data">
      {asset ? <input type="hidden" name="id" value={asset.id} /> : null}
      {state?.error ? <p className="rounded-md bg-red-50 p-3 text-sm text-danger" role="alert">{state.error}</p> : null}

      <div className="grid grid-cols-2 gap-4">
        {field("name", t("col.name"), <Input id="name" name="name" required maxLength={120} defaultValue={asset?.name} />)}
        {field("number", t("col.number"), <Input id="number" name="number" required maxLength={40} defaultValue={asset?.number} placeholder="z. B. ABF-L1" />)}
        {field(
          "asset_type_id",
          t("col.type"),
          <Select id="asset_type_id" name="asset_type_id" defaultValue={asset?.asset_type_id ?? ""}>
            <option value="">{t("noType")}</option>
            {types.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </Select>,
        )}
        {field(
          "parent_id",
          t("col.parent"),
          <Select id="parent_id" name="parent_id" defaultValue={asset?.parent_id ?? defaults?.parent_id ?? ""}>
            <option value="">{t("noParent")}</option>
            {parents.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </Select>,
        )}
        {field(
          "category",
          t("col.category"),
          <Select id="category" name="category" defaultValue={asset?.category ?? defaults?.category ?? "asset"}>
            {assetCategories.map((c) => <option key={c} value={c}>{assetCategoryLabels[c]}</option>)}
          </Select>,
        )}
        {field(
          "status",
          t("col.status"),
          <Select id="status" name="status" defaultValue={asset?.status ?? "in_operation"}>
            {assetStatuses.map((s) => <option key={s} value={s}>{assetStatusLabels[s]}</option>)}
          </Select>,
        )}
        {field(
          "criticality",
          t("col.criticality"),
          <Select id="criticality" name="criticality" defaultValue={String(asset?.criticality ?? 1)}>
            {criticalities.map((c) => <option key={c} value={c}>{c} · {criticalityLabels[c]}</option>)}
          </Select>,
        )}
        {field(
          "responsible_group_id",
          t("col.group"),
          <Select id="responsible_group_id" name="responsible_group_id" defaultValue={asset?.responsible_group_id ?? ""}>
            <option value="">{t("noGroup")}</option>
            {groups.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </Select>,
        )}
        {field("manufacturer", t("col.manufacturer"), <Input id="manufacturer" name="manufacturer" maxLength={120} defaultValue={asset?.manufacturer ?? ""} />)}
        {field("model", t("col.model"), <Input id="model" name="model" maxLength={120} defaultValue={asset?.model ?? ""} />)}
        {field("serial_number", t("col.serial_number"), <Input id="serial_number" name="serial_number" maxLength={120} defaultValue={asset?.serial_number ?? ""} />)}
        {field("year_built", t("col.year_built"), <Input id="year_built" name="year_built" type="number" min={1900} max={2100} defaultValue={asset?.year_built ?? ""} />)}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="image">{t("col.image")}</Label>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="h-32 w-48 rounded-md border border-neutral-200 object-cover" />
        ) : null}
        <Input id="image" name="image" type="file" accept="image/jpeg,image/png,image/webp" className="h-auto py-1.5" />
        <p className="text-xs text-neutral-600">{t("imageHint")}</p>
        {imageUrl ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="remove_image" /> {t("removeImage")}
          </label>
        ) : null}
        {err("image")}
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{t("save")}</Button>
        <Link href={asset ? `/assets/${asset.id}` : "/assets"} className={buttonVariants({ variant: "ghost" })}>{t("cancel")}</Link>
      </div>
    </form>
  );
}
