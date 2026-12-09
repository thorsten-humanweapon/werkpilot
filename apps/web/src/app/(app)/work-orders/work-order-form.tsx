"use client";
import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Loader2, Save } from "lucide-react";
import { workOrderPriorities, workOrderPriorityLabels, workOrderTypes, workOrderTypeLabels, type WorkOrderPriority, type WorkOrderType } from "@werkpilot/shared";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { submitKeepingValues } from "@/lib/form";
import { saveWorkOrder, type ActionState } from "./actions";

export type WorkOrderFormDefaults = {
  id?: string;
  subject: string;
  description: string | null;
  type: WorkOrderType;
  priority: WorkOrderPriority;
  asset_id: string | null;
  assigned_group_id: string | null;
  assigned_user_ids: string[];
  start_date: string | null;
  due_date: string | null;
  estimated_minutes: number | null;
};

type Option = { id: string; label: string };

/** Manual order (S3 „Neuer Auftrag“) and edit (S4 „Bearbeiten“). Planners and admins. */
export function WorkOrderForm({
  defaults,
  assets,
  groups,
  people,
  cancelHref,
}: {
  defaults: WorkOrderFormDefaults;
  assets: Option[];
  groups: Option[];
  people: (Option & { hint: string | null })[];
  cancelHref: string;
}) {
  const t = useTranslations("workOrders.form");
  const [state, action, pending] = useActionState<ActionState, FormData>(saveWorkOrder, undefined);
  const fe = (k: string) => (state?.fieldErrors?.[k] ? <p className="text-xs text-danger" role="alert">{state.fieldErrors[k]}</p> : null);
  return (
    <form onSubmit={submitKeepingValues(action)} className="flex max-w-3xl flex-col gap-4" data-testid="work-order-form">
      {defaults.id ? <input type="hidden" name="id" value={defaults.id} /> : null}
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="wo-subject" className="font-medium">{t("subject")} *</label>
        <Input id="wo-subject" name="subject" defaultValue={defaults.subject} maxLength={200} required />
        {fe("subject")}
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="wo-description" className="font-medium">{t("description")}</label>
        <Textarea id="wo-description" name="description" defaultValue={defaults.description ?? ""} rows={4} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="wo-type" className="font-medium">{t("type")}</label>
          <Select id="wo-type" name="type" defaultValue={defaults.type}>
            {workOrderTypes.map((x) => <option key={x} value={x}>{workOrderTypeLabels[x]}</option>)}
          </Select>
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="wo-priority" className="font-medium">{t("priority")}</label>
          <Select id="wo-priority" name="priority" defaultValue={defaults.priority}>
            {workOrderPriorities.map((x) => <option key={x} value={x}>{workOrderPriorityLabels[x]}</option>)}
          </Select>
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="wo-asset" className="font-medium">{t("asset")}</label>
          <Select id="wo-asset" name="asset_id" defaultValue={defaults.asset_id ?? ""}>
            <option value="">{t("noAsset")}</option>
            {assets.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="wo-start" className="font-medium">{t("startDate")}</label>
          <Input id="wo-start" type="date" name="start_date" defaultValue={defaults.start_date ?? ""} />
          {fe("start_date")}
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="wo-due" className="font-medium">{t("dueDate")}</label>
          <Input id="wo-due" type="date" name="due_date" defaultValue={defaults.due_date ?? ""} />
          {fe("due_date")}
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor="wo-est" className="font-medium">{t("estimate")}</label>
          <Input id="wo-est" type="number" min={0} step={5} name="estimated_minutes" defaultValue={defaults.estimated_minutes ?? ""} />
          {fe("estimated_minutes")}
        </div>
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="wo-group" className="font-medium">{t("group")}</label>
        <Select id="wo-group" name="assigned_group_id" defaultValue={defaults.assigned_group_id ?? ""} className="sm:w-1/3">
          <option value="">{t("noGroup")}</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
        </Select>
      </div>
      <fieldset className="flex flex-col gap-1 text-sm">
        <legend className="mb-1 font-medium">{t("people")}</legend>
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 rounded-md border border-neutral-200 px-3 py-2">
              <input type="checkbox" name="assigned_user_ids" value={p.id} defaultChecked={defaults.assigned_user_ids.includes(p.id)} />
              <span>{p.label}{p.hint ? <span className="block text-xs text-neutral-600">{p.hint}</span> : null}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {state?.error ? <p className="text-sm text-danger" role="alert">{state.error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
          {defaults.id ? t("save") : t("create")}
        </Button>
        <Link href={cancelHref} className={buttonVariants({ variant: "outline" })}>{t("cancel")}</Link>
      </div>
    </form>
  );
}
