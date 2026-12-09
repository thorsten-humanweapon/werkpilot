import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { firstName } from "@werkpilot/shared";
import { WorkOrderTable, WORK_ORDER_COLUMNS, type WorkOrderRow } from "@/components/work-orders/work-order-table";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

/** S1 (M3 part): greeting and „Meine ausstehenden Aufträge“. The AI shift report follows with M8. */
export default async function HomePage() {
  const { profile, userId } = await getSession();
  const t = await getTranslations("home");
  const supabase = await createClient();
  const { data } = await supabase
    .from("work_order_list")
    .select(WORK_ORDER_COLUMNS)
    .in("status", ["open", "in_progress"])
    .contains("assigned_user_ids", [userId])
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(20);
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{t("welcome", { name: firstName(profile.full_name) })}</h1>
        <p className="mt-2 text-sm text-neutral-600">{t("placeholder")}</p>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t("myOrders")}</h2>
          <Link href="/work-orders?mine=1" className="text-sm text-primary-700 hover:underline">{t("allOrders")}</Link>
        </div>
        <WorkOrderTable rows={(data ?? []) as WorkOrderRow[]} compact emptyText={t("myOrdersEmpty")} />
      </div>
    </section>
  );
}
