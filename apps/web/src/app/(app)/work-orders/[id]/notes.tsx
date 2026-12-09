import { getTranslations } from "next-intl/server";
import { Trash2 } from "lucide-react";
import { formatDateTime } from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { deleteWorkOrderNote } from "../actions";
import { NoteForm } from "./note-form";

export async function WorkOrderNotes({ workOrderId, userId, isAdmin, finished }: { workOrderId: string; userId: string; isAdmin: boolean; finished: boolean }) {
  const t = await getTranslations("workOrders.notes");
  const supabase = await createClient();
  const [{ data: notes }, { data: people }] = await Promise.all([
    supabase.from("work_order_notes").select("id, body, created_at, created_by").eq("work_order_id", workOrderId).order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">{t("title")}</h2>
      {finished ? null : <NoteForm workOrderId={workOrderId} />}
      {(notes ?? []).length === 0 ? <p className="text-sm text-neutral-600">{t("empty")}</p> : null}
      <ul className="flex flex-col gap-2" data-testid="wo-notes">
        {(notes ?? []).map((n) => (
          <li key={n.id} className="rounded-lg border border-neutral-200 bg-white p-3 text-sm">
            <div className="mb-1 flex items-center justify-between text-xs text-neutral-600">
              <span><span className="font-medium text-neutral-800">{names.get(n.created_by ?? "") ?? "–"}</span> · {formatDateTime(n.created_at)}</span>
              {!finished && (n.created_by === userId || isAdmin) ? (
                <form action={deleteWorkOrderNote}>
                  <input type="hidden" name="id" value={n.id} />
                  <input type="hidden" name="work_order_id" value={workOrderId} />
                  <Button type="submit" variant="ghost" size="icon" className="h-7 w-7" aria-label={t("delete")}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </Button>
                </form>
              ) : null}
            </div>
            <p className="whitespace-pre-wrap">{n.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
