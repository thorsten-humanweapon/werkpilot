import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Megaphone } from "lucide-react";
import { StatusBadge } from "@/components/assets/badges";
import { PublicNotFound, PublicShell } from "@/components/public/public-shell";
import { buttonVariants } from "@/components/ui/button";
import { fetchPublicAsset, publicImageUrl } from "@/lib/public-requests";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Störung melden", robots: { index: false } };

/** P1 – public asset page behind the QR code (SPEC W5): no login, no app download. */
export default async function QrPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTranslations("public");
  const asset = await fetchPublicAsset(token);
  if (!asset) return <PublicNotFound title={t("notFoundTitle")} text={t("notFoundText")} />;
  const image = publicImageUrl(token, asset);

  return (
    <PublicShell workspaceName={asset.workspace_name}>
      <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="h-52 w-full object-cover" />
        ) : null}
        <div className="flex flex-col gap-2 p-5">
          <p className="font-mono text-xs text-neutral-600">{asset.number}</p>
          <h1 className="text-2xl font-semibold" data-testid="public-asset-name">{asset.name}</h1>
          <div className="flex items-center gap-2 text-sm text-neutral-600">
            {t("currentStatus")} <StatusBadge status={asset.status} />
          </div>
        </div>
      </section>

      <Link
        href={`/public/assets/${asset.id}/request?token=${token}`}
        className={cn(buttonVariants(), "h-14 text-base")}
        data-testid="create-request"
      >
        <Megaphone className="h-5 w-5" aria-hidden />
        {t("createRequest")}
      </Link>
      <p className="text-center text-sm text-neutral-600">{t("qrIntro")}</p>
    </PublicShell>
  );
}
