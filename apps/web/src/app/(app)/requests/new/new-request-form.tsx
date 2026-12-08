"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { WorkRequestForm, type SubmitResult } from "@/components/requests/work-request-form";
import { Select } from "@/components/ui/select";
import { createRequest } from "../actions";

export function NewRequestForm({
  assets,
  preselected,
}: {
  assets: { id: string; number: string; name: string; category: string }[];
  preselected: string;
}) {
  const t = useTranslations("requests");
  const router = useRouter();
  const [assetId, setAssetId] = useState(preselected);
  const [assetError, setAssetError] = useState<string | null>(null);

  async function submit(fd: FormData): Promise<SubmitResult> {
    if (!assetId) {
      setAssetError(t("errors.assetRequired"));
      return { ok: false };
    }
    fd.set("asset_id", assetId);
    const result = await createRequest(fd);
    if (result.ok) {
      router.push(`/requests?open=${result.id}`);
      return { ok: true };
    }
    setAssetError(result.fieldErrors?.asset_id ?? null);
    return result;
  }

  return (
    <div className="flex flex-col gap-6 rounded-lg border border-neutral-200 bg-white p-5">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold">{t("col.asset")} *</span>
        <Select value={assetId} onChange={(e) => { setAssetId(e.target.value); setAssetError(null); }} data-testid="asset-select">
          <option value="">{t("chooseAsset")}</option>
          {assets.map((a) => (
            <option key={a.id} value={a.id}>{a.number} · {a.name}</option>
          ))}
        </Select>
        {assetError ? <span className="text-sm text-danger" role="alert">{assetError}</span> : null}
      </label>
      <WorkRequestForm onSubmit={submit} emailField={false} submitLabel={t("submit")} />
    </div>
  );
}
