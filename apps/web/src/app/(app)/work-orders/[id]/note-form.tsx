"use client";
import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { addWorkOrderNote, type ActionState } from "../actions";

export function NoteForm({ workOrderId }: { workOrderId: string }) {
  const t = useTranslations("workOrders.notes");
  const [state, action, pending] = useActionState<ActionState, FormData>(addWorkOrderNote, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) form.current?.reset(); }, [state]);
  return (
    <form action={action} ref={form} className="flex flex-col gap-2">
      <input type="hidden" name="work_order_id" value={workOrderId} />
      <Textarea name="body" rows={2} maxLength={5000} placeholder={t("placeholder")} aria-label={t("placeholder")} />
      {state?.fieldErrors?.body || state?.error ? <p className="text-xs text-danger" role="alert">{state.fieldErrors?.body ?? state.error}</p> : null}
      <div><Button type="submit" size="sm" disabled={pending}>{t("add")}</Button></div>
    </form>
  );
}
