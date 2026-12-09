import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus, ShieldCheck } from "lucide-react";
import { can, formatDateTime } from "@werkpilot/shared";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Vorlagen" };

/** S12 – procedure templates (Anweisungsvorlagen). */
export default async function TemplatesPage() {
  const { profile } = await getSession();
  const t = await getTranslations("templates");
  const supabase = await createClient();
  const { data } = await supabase.from("procedure_template_list").select("*").order("number");
  const rows = data ?? [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <p className="text-sm text-neutral-600">{t("subtitle")}</p>
        </div>
        {can(profile.role, "workorders.plan") ? (
          <Link href="/templates/new" className={buttonVariants({ size: "sm" })}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("new")}
          </Link>
        ) : null}
      </div>
      {rows.length === 0 ? <p className="text-sm text-neutral-600">{t("empty")}</p> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="templates-table">
            <thead className="text-xs uppercase tracking-wide text-neutral-600">
              <tr>
                <th className="px-4 py-2 font-medium">{t("col.number")}</th>
                <th className="py-2 pr-3 font-medium">{t("col.name")}</th>
                <th className="py-2 pr-3 font-medium">{t("col.kind")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("col.steps")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("col.usage")}</th>
                <th className="py-2 pr-4 font-medium">{t("col.updatedAt")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-neutral-100" data-testid="template-row">
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-xs"><Link href={`/templates/${r.id}`} className="text-primary-700 hover:underline">{r.number}</Link></td>
                  <td className="py-2 pr-3">
                    <Link href={`/templates/${r.id}`} className="font-medium hover:underline">{r.name}</Link>
                    {r.description ? <p className="line-clamp-1 text-xs text-neutral-600">{r.description}</p> : null}
                  </td>
                  <td className="py-2 pr-3 text-xs">
                    {r.is_release ? (
                      <span className="inline-flex items-center gap-1 rounded bg-primary-50 px-1.5 py-0.5 text-primary-700"><ShieldCheck className="h-3 w-3" aria-hidden />{t("release")}</span>
                    ) : t("normal")}
                  </td>
                  <td className="py-2 pr-3 text-right">{r.step_count}</td>
                  <td className="py-2 pr-3 text-right">{r.usage_count}</td>
                  <td className="whitespace-nowrap py-2 pr-4 text-xs text-neutral-600">{r.updated_at ? formatDateTime(r.updated_at) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
