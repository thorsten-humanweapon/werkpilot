"use client";
import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { submitKeepingValues } from "@/lib/form";
import { addTimeEntry, type ActionState } from "../actions";

/** Manual time booking (Person, Datum, Beginn, Dauer). */
export function TimeForm({ workOrderId, people, defaultUser, today }: {
  workOrderId: string; people: { id: string; label: string }[]; defaultUser: string; today: string;
}) {
  const t = useTranslations("workOrders.time");
  const [state, action, pending] = useActionState<ActionState, FormData>(addTimeEntry, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) form.current?.reset(); }, [state]);
  const fe = (k: string) => (state?.fieldErrors?.[k] ? <p className="text-xs text-danger" role="alert">{state.fieldErrors[k]}</p> : null);
  return (
    <form onSubmit={submitKeepingValues(action)} ref={form} className="flex flex-col gap-3 rounded-lg border border-neutral-200 bg-white p-4" data-testid="time-form">
      <h3 className="text-sm font-semibold">{t("add")}</h3>
      <input type="hidden" name="work_order_id" value={workOrderId} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="te-user" className="font-medium">{t("person")}</label>
          <Select id="te-user" name="user_id" defaultValue={defaultUser}>
            {people.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </Select>
          {fe("user_id")}
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="te-date" className="font-medium">{t("date")}</label>
          <Input id="te-date" type="date" name="date" defaultValue={today} max={today} />
          {fe("date")}
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="te-start" className="font-medium">{t("start")}</label>
          <Input id="te-start" type="time" name="start_time" defaultValue="07:00" />
          {fe("start_time")}
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="te-minutes" className="font-medium">{t("minutes")}</label>
          <Input id="te-minutes" type="number" name="minutes" min={1} max={1440} placeholder="60" />
          {fe("minutes")}
        </div>
      </div>
      {state?.error ? <p className="text-sm text-danger" role="alert">{state.error}</p> : null}
      <div>
        <Button type="submit" size="sm" disabled={pending} data-testid="time-submit">
          <Plus className="h-4 w-4" aria-hidden />
          {t("book")}
        </Button>
      </div>
    </form>
  );
}
