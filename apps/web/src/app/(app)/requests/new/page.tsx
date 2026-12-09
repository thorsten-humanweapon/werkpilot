import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { NewRequestForm } from "./new-request-form";

export const metadata = { title: "Meldung erstellen" };

/** Internal report by a signed-in member (same fields as the public form, without e-mail). */
export default async function NewRequestPage({ searchParams }: { searchParams: Promise<{ asset?: string }> }) {
  const { asset } = await searchParams;
  const t = await getTranslations("requests");
  const supabase = await createClient();
  const { data: assets } = await supabase.from("assets").select("id, number, name, category").order("number");
  const preselected = (assets ?? []).some((a) => a.id === asset) ? asset! : "";

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Link href="/requests" className="inline-flex items-center gap-1 text-sm text-primary-700 hover:underline">
        <ChevronLeft className="h-4 w-4" aria-hidden />
        {t("title")}
      </Link>
      <h1 className="text-2xl font-semibold">{t("new")}</h1>
      <NewRequestForm assets={assets ?? []} preselected={preselected} />
    </div>
  );
}
