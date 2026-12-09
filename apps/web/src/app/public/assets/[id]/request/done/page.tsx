import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CheckCircle2 } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Meldung gesendet", robots: { index: false } };

/** Confirmation after a public report (W5 step 4). */
export default async function DonePage({ searchParams }: { searchParams: Promise<{ token?: string; number?: string }> }) {
  const { token = "", number = "" } = await searchParams;
  const t = await getTranslations("public");
  const validNumber = /^WR-\d{6}$/.test(number) ? number : null;
  return (
    <PublicShell>
      <section className="flex flex-col items-center gap-3 rounded-xl border border-neutral-200 bg-white p-8 text-center" data-testid="request-done">
        <CheckCircle2 className="h-12 w-12 text-success" aria-hidden />
        <h1 className="text-xl font-semibold">{t("doneTitle")}</h1>
        {validNumber ? (
          <p className="text-sm text-neutral-600">
            {t("doneNumber")} <span className="font-mono font-semibold text-neutral-900" data-testid="request-number">{validNumber}</span>
          </p>
        ) : null}
        <p className="text-sm text-neutral-600">{t("doneText")}</p>
      </section>
      {/^[A-Za-z0-9]{16}$/.test(token) ? (
        <Link href={`/qr/${token}`} className={buttonVariants({ variant: "outline" })}>{t("backToAsset")}</Link>
      ) : null}
    </PublicShell>
  );
}
