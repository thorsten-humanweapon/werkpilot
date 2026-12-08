import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import { PublicNotFound, PublicShell } from "@/components/public/public-shell";
import { fetchPublicAsset } from "@/lib/public-requests";
import { PublicRequestForm } from "./request-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Störung melden", robots: { index: false } };

/** P2 – public request form. The QR token in the URL authorises the anonymous report. */
export default async function PublicRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ id }, { token = "" }] = await Promise.all([params, searchParams]);
  const t = await getTranslations("public");
  const asset = await fetchPublicAsset(token);
  if (!asset || asset.id !== id) return <PublicNotFound title={t("notFoundTitle")} text={t("notFoundText")} />;

  return (
    <PublicShell workspaceName={asset.workspace_name}>
      <div>
        <Link href={`/qr/${token}`} className="inline-flex items-center gap-1 text-sm text-primary-700 hover:underline">
          <ChevronLeft className="h-4 w-4" aria-hidden />
          {t("back")}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{t("formTitle")}</h1>
        <p className="text-sm text-neutral-600">
          <span className="font-medium text-neutral-800">{asset.name}</span> · <span className="font-mono">{asset.number}</span>
        </p>
      </div>
      <PublicRequestForm assetId={asset.id} token={token} emailRequired={asset.email_required} />
    </PublicShell>
  );
}
