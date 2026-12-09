import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { can, isFinished } from "@werkpilot/shared";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { loadFormOptions } from "../../form-data";
import { WorkOrderForm } from "../../work-order-form";

export const metadata = { title: "Auftrag bearbeiten" };

export default async function EditWorkOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { profile } = await getSession();
  const supabase = await createClient();
  const { data: wo } = await supabase.from("work_orders").select("*").eq("id", id).maybeSingle();
  if (!wo) notFound();
  if (!can(profile.role, "workorders.plan") || isFinished(wo.status)) redirect(`/work-orders/${id}`);
  const t = await getTranslations("workOrders");
  const options = await loadFormOptions(supabase);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{t("editTitle", { number: wo.number })}</h1>
      <WorkOrderForm {...options} cancelHref={`/work-orders/${id}`} defaults={wo} />
    </div>
  );
}
