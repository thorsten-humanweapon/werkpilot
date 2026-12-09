import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronRight, ShieldCheck, Trash2 } from "lucide-react";
import { can, procedureFieldTypeLabels } from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { deleteTemplate } from "../actions";
import { TemplateEditor } from "../template-editor";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("procedure_templates").select("number, name").eq("id", id).maybeSingle();
  return { title: data ? `${data.number} · ${data.name}` : "Vorlage" };
}

/** S12 – template detail: editor for planners/admins, read-only list for technicians. */
export default async function TemplatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  const { profile } = await getSession();
  const t = await getTranslations("templates");
  const supabase = await createClient();
  const [{ data: tpl }, { data: steps }, { data: usage }] = await Promise.all([
    supabase.from("procedure_templates").select("*").eq("id", id).maybeSingle(),
    supabase.from("procedure_template_steps").select("*").eq("template_id", id).order("position"),
    supabase.from("procedure_template_list").select("usage_count").eq("id", id).maybeSingle(),
  ]);
  if (!tpl) notFound();
  const canEdit = can(profile.role, "workorders.plan");

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Pfad" className="flex items-center gap-1 text-sm text-neutral-600">
        <Link href="/templates" className="hover:underline">{t("title")}</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        <span className="font-mono">{tpl.number}</span>
      </nav>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-neutral-600">{tpl.number}</p>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            {tpl.is_release ? <ShieldCheck className="h-6 w-6 text-primary-700" aria-hidden /> : null}
            {tpl.name}
          </h1>
          <p className="text-xs text-neutral-600">{t("usage", { count: usage?.usage_count ?? 0 })}</p>
        </div>
        {canEdit ? (
          <form action={deleteTemplate}>
            <input type="hidden" name="id" value={id} />
            <Button type="submit" variant="ghost" size="sm" className="text-danger"><Trash2 className="h-4 w-4" aria-hidden />{t("delete")}</Button>
          </form>
        ) : null}
      </div>
      {saved ? <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-success" role="status" data-testid="tpl-saved">{t("saved")}</p> : null}
      {canEdit ? (
        <>
          <p className="text-xs text-neutral-600">{t("editHint")}</p>
          <TemplateEditor
            key={tpl.updated_at}
            initial={{
              id, name: tpl.name, description: tpl.description ?? "", is_release: tpl.is_release,
              steps: (steps ?? []).map((s) => ({ key: s.id, title: s.title, instruction: s.instruction ?? "", field_type: s.field_type, unit: s.unit ?? "", required: s.required })),
            }}
          />
        </>
      ) : (
        <ol className="flex max-w-3xl flex-col gap-2">
          {tpl.description ? <p className="text-sm text-neutral-600">{tpl.description}</p> : null}
          {(steps ?? []).map((s, i) => (
            <li key={s.id} className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm">
              <div className="flex justify-between gap-2">
                <span><span className="mr-1 text-neutral-400">{i + 1}.</span>{s.title}{s.required ? <span className="text-danger"> *</span> : null}</span>
                <span className="text-xs text-neutral-600">{procedureFieldTypeLabels[s.field_type]}{s.unit ? ` (${s.unit})` : ""}</span>
              </div>
              {s.instruction ? <p className="text-xs text-neutral-600">{s.instruction}</p> : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
