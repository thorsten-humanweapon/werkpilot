import { FILES_BUCKET } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";
import { reportFileName, storeWorkOrderReport } from "@/lib/work-order-report";

/** Opens the stored report PDF of a finished order (creates it first if it is missing). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Unauthorized", { status: 401 });
  const { data: wo } = await supabase.from("work_orders").select("number, status, report_pdf_url").eq("id", id).maybeSingle();
  if (!wo || wo.status !== "done") return new Response("Not found", { status: 404 });
  const path = wo.report_pdf_url ?? (await storeWorkOrderReport(supabase, id));
  if (!path) return new Response("Report unavailable", { status: 500 });
  const { data } = await supabase.storage.from(FILES_BUCKET).download(path);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${reportFileName(wo.number)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
