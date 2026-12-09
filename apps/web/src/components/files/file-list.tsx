import { getTranslations } from "next-intl/server";
import { FileText, Trash2 } from "lucide-react";
import { formatDateTime } from "@werkpilot/shared";
import { deleteAttachment } from "@/app/(app)/work-orders/actions";
import { Button } from "@/components/ui/button";
import { resolveFileUrl } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";
import { UploadForm } from "./upload-form";

const size = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/**
 * Files of a work order, or of an asset incl. its requests and orders (Tab „Dateien“).
 */
export async function FileList({ entityType, entityId, canUpload, userId, isAdmin }: {
  entityType: "work_order" | "asset"; entityId: string; canUpload: boolean; userId: string; isAdmin: boolean;
}) {
  const t = await getTranslations("workOrders.files");
  const supabase = await createClient();
  let filter = `and(entity_type.eq.${entityType},entity_id.eq.${entityId})`;
  const origin = new Map<string, string>();
  if (entityType === "asset") {
    const [{ data: wrs }, { data: wos }] = await Promise.all([
      supabase.from("work_requests").select("id, number").eq("asset_id", entityId),
      supabase.from("work_orders").select("id, number").eq("asset_id", entityId),
    ]);
    for (const x of [...(wrs ?? []), ...(wos ?? [])]) origin.set(x.id, x.number);
    if (wrs?.length) filter += `,and(entity_type.eq.work_request,entity_id.in.(${wrs.map((x) => x.id).join(",")}))`;
    if (wos?.length) filter += `,and(entity_type.eq.work_order,entity_id.in.(${wos.map((x) => x.id).join(",")}))`;
  }
  const { data } = await supabase.from("attachments").select("id, entity_type, entity_id, file_url, file_name, mime, size, created_at, created_by")
    .or(filter).order("created_at", { ascending: false });
  const files = await Promise.all((data ?? []).map(async (f) => ({ ...f, url: await resolveFileUrl(supabase, f.file_url) })));
  return (
    <div className="flex flex-col gap-3">
      {canUpload ? <UploadForm entityType={entityType} entityId={entityId} /> : null}
      {files.length === 0 ? <p className="text-sm text-neutral-600">{t("empty")}</p> : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2" data-testid="file-list">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-2 text-sm">
              {f.url && f.mime.startsWith("image/") && !f.mime.includes("hei") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.url} alt="" className="h-12 w-12 shrink-0 rounded object-cover" />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-neutral-100"><FileText className="h-5 w-5 text-neutral-600" aria-hidden /></span>
              )}
              <div className="min-w-0 flex-1">
                <a href={f.url ?? "#"} target="_blank" rel="noopener" className="block truncate font-medium text-primary-700 hover:underline">{f.file_name}</a>
                <p className="text-xs text-neutral-600">
                  {size(f.size)} · {formatDateTime(f.created_at)}
                  {origin.has(f.entity_id) ? ` · ${origin.get(f.entity_id)}` : ""}
                </p>
              </div>
              {f.entity_type === entityType && f.entity_id === entityId && (f.created_by === userId || isAdmin) && canUpload ? (
                <form action={deleteAttachment}>
                  <input type="hidden" name="id" value={f.id} />
                  <Button type="submit" variant="ghost" size="icon" className="h-8 w-8" aria-label={t("delete")}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
