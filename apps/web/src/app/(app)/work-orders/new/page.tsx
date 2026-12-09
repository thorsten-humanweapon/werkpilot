import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { can } from "@werkpilot/shared";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { loadFormOptions } from "../form-data";
import { WorkOrderForm } from "../work-order-form";

export const metadata = { title: "Neuer Auftrag" };

export default async function NewWorkOrderPage({ searchParams }: { searchParams: Promise<{ asset?: string }> }) {
  const { asset } = await searchParams;
  const { profile } = await getSession();
  if (!can(profile.role, "workorders.plan")) redirect("/work-orders");
  const t = await getTranslations("workOrders");
  const supabase = await createClient();
  const options = await loadFormOptions(supabase);
  const preset = options.assets.some((a) => a.id === asset) ? asset! : null;
  let group: string | null = null;
  if (preset) {
    const { data } = await supabase.from("assets").select("responsible_group_id").eq("id", preset).single();
    group = data?.responsible_group_id ?? null;
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{t("new")}</h1>
      <WorkOrderForm
        {...options}
        cancelHref={preset ? `/assets/${preset}?tab=workOrders` : "/work-orders"}
        defaults={{
          subject: "", description: null, type: "repair", priority: "medium", asset_id: preset, assigned_group_id: group,
          assigned_user_ids: [], start_date: null, due_date: null, estimated_minutes: null,
        }}
      />
    </div>
  );
}
