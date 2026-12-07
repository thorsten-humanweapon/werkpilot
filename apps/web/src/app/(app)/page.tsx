import { getTranslations } from "next-intl/server";
import { firstName } from "@werkpilot/shared";
import { getSession } from "@/lib/session";

export default async function HomePage() {
  const { profile } = await getSession();
  const t = await getTranslations("home");
  return (
    <section>
      <h1 className="text-2xl font-semibold">{t("welcome", { name: firstName(profile.full_name) })}</h1>
      <p className="mt-2 text-sm text-neutral-600">{t("placeholder")}</p>
    </section>
  );
}
