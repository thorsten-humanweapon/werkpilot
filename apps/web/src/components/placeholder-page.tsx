import { getTranslations } from "next-intl/server";
import type { WebNavKey } from "@werkpilot/shared";

export async function PlaceholderPage({ navKey }: { navKey: WebNavKey }) {
  const t = await getTranslations();
  return (
    <section>
      <h1 className="text-2xl font-semibold">{t(`nav.${navKey}`)}</h1>
      <p className="mt-2 text-sm text-neutral-600">{t("placeholder.comingSoon")}</p>
    </section>
  );
}
