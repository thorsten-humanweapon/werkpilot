import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/public/public-shell";

export const metadata = { title: "Datenschutz" };

/** Short privacy notice for anonymous reporters (SPEC 10). Operators replace it with their own text. */
export default async function PrivacyPage() {
  const t = await getTranslations("public.privacy");
  return (
    <PublicShell>
      <article className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-6 text-sm leading-relaxed">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <p>{t("p1")}</p>
        <p>{t("p2")}</p>
        <p>{t("p3")}</p>
      </article>
    </PublicShell>
  );
}
