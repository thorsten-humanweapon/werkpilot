import { getTranslations } from "next-intl/server";
import { Trash2 } from "lucide-react";
import { formatDateTime } from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/server";
import { addNote, deleteNote } from "../actions";

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Highlights @-mentions of workspace members (`@Vorname Nachname` or `@Vorname`). */
function renderBody(body: string, names: string[]) {
  const candidates = names.flatMap((n) => [n, n.split(" ")[0]!]).filter(Boolean).sort((a, b) => b.length - a.length);
  if (candidates.length === 0) return body;
  const re = new RegExp(`(@(?:${candidates.map(escapeRe).join("|")}))`, "g");
  return body.split(re).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded bg-primary-50 px-0.5 font-medium text-primary-700">{part}</mark>
    ) : (
      part
    ),
  );
}

export async function Notes({ assetId, userId, isAdmin }: { assetId: string; userId: string; isAdmin: boolean }) {
  const t = await getTranslations("assets.notes");
  const supabase = await createClient();
  const [{ data: notes }, { data: members }] = await Promise.all([
    supabase.from("asset_notes").select("id, body, created_at, created_by").eq("asset_id", assetId).order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const nameOf = new Map((members ?? []).map((m) => [m.id, m.full_name]));
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <form action={addNote} className="flex flex-col gap-2">
        <input type="hidden" name="asset_id" value={assetId} />
        <Textarea name="body" required maxLength={5000} placeholder={t("placeholder")} aria-label={t("placeholder")} rows={3} />
        <div>
          <Button type="submit" size="sm">{t("add")}</Button>
        </div>
      </form>
      {(notes ?? []).length === 0 ? <p className="text-sm text-neutral-600">{t("empty")}</p> : null}
      <ul className="flex flex-col gap-3" data-testid="notes">
        {(notes ?? []).map((n) => (
          <li key={n.id}>
            <Card>
              <CardContent className="pt-4">
                <div className="mb-1 flex items-center justify-between text-xs text-neutral-600">
                  <span>
                    <span className="font-medium text-neutral-800">{nameOf.get(n.created_by ?? "") ?? "–"}</span> · {formatDateTime(n.created_at)}
                  </span>
                  {n.created_by === userId || isAdmin ? (
                    <form action={deleteNote}>
                      <input type="hidden" name="id" value={n.id} />
                      <input type="hidden" name="asset_id" value={assetId} />
                      <Button type="submit" variant="ghost" size="icon" className="h-7 w-7" aria-label={t("delete")}>
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                    </form>
                  ) : null}
                </div>
                <p className="whitespace-pre-wrap text-sm">{renderBody(n.body, [...nameOf.values()])}</p>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
