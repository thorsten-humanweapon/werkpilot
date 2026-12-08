import { getTranslations } from "next-intl/server";
import { WorkOrderTable, WORK_ORDER_COLUMNS, type WorkOrderRow } from "@/components/work-orders/work-order-table";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Aufträge" };

/** S3 (M2 preview): work orders created from approved requests. Full list/detail follow in M3. */
export default async function WorkOrdersPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { open } = await searchParams;
  const t = await getTranslations("workOrders");
  const supabase = await createClient();
  const { data } = await supabase.from("work_order_list").select(WORK_ORDER_COLUMNS).order("created_at", { ascending: false }).limit(100);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-sm text-neutral-600">{t("m2Hint")}</p>
      </div>
      <WorkOrderTable rows={(data ?? []) as WorkOrderRow[]} highlight={open} />
    </div>
  );
}
