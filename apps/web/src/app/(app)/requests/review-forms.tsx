"use client";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Loader2, X } from "lucide-react";
import {
  assetStatusAfterReport,
  assetStatusLabels,
  rejectionReasons,
  workOrderPriorities,
  workOrderPriorityLabels,
  workOrderTypes,
  workOrderTypeLabels,
  type AssetStatus,
  type ReportedAssetStatus,
  type WorkOrderDraft,
} from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { approveRequest, rejectRequest, type ReviewState } from "./actions";

/** „Auftrag aus Meldung“ (W6): editable prefill + Genehmigen, or Ablehnen with a reason. */
export function ReviewForms({
  id,
  draft,
  groups,
  reportedStatus,
  assetStatus,
}: {
  id: string;
  draft: WorkOrderDraft;
  groups: { id: string; name: string }[];
  reportedStatus: ReportedAssetStatus;
  assetStatus: AssetStatus;
}) {
  const t = useTranslations("requests.review");
  const [mode, setMode] = useState<"approve" | "reject">("approve");
  const [approveState, approve, approving] = useActionState<ReviewState, FormData>(approveRequest, undefined);
  const [rejectState, reject, rejecting] = useActionState<ReviewState, FormData>(rejectRequest, undefined);
  const nextAssetStatus = assetStatusAfterReport(assetStatus, reportedStatus);

  if (approveState?.done || rejectState?.done) {
    return (
      <p className="rounded-md bg-green-50 p-3 text-sm text-success" role="status" data-testid="review-done">
        {approveState?.done ? t("approved", { number: approveState.workOrderNumber ?? "" }) : t("rejected")}
      </p>
    );
  }

  const fe = (state: ReviewState, k: string) =>
    state?.fieldErrors?.[k] ? <p className="text-xs text-danger" role="alert">{state.fieldErrors[k]}</p> : null;

  return (
    <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
      <div className="flex gap-1 rounded-lg bg-neutral-100 p-1 text-sm" role="tablist">
        <button type="button" role="tab" aria-selected={mode === "approve"} onClick={() => setMode("approve")}
          className={mode === "approve" ? "flex-1 rounded-md bg-white py-1.5 font-medium shadow-sm" : "flex-1 py-1.5 text-neutral-600"}>
          {t("workOrderTab")}
        </button>
        <button type="button" role="tab" aria-selected={mode === "reject"} onClick={() => setMode("reject")}
          className={mode === "reject" ? "flex-1 rounded-md bg-white py-1.5 font-medium shadow-sm" : "flex-1 py-1.5 text-neutral-600"}>
          {t("rejectTab")}
        </button>
      </div>

      {mode === "approve" ? (
        <form action={approve} className="flex flex-col gap-3" data-testid="approve-form">
          <input type="hidden" name="id" value={id} />
          <p className="text-xs text-neutral-600">{t("prefillHint")}</p>
          <div className="flex flex-col gap-1 text-sm">
            <label htmlFor="rv-subject" className="font-medium">{t("subject")}</label>
            <Input id="rv-subject" name="subject" defaultValue={draft.subject} maxLength={200} required />
            {fe(approveState, "subject")}
          </div>
          <div className="flex flex-col gap-1 text-sm">
            <label htmlFor="rv-description" className="font-medium">{t("description")}</label>
            <Textarea id="rv-description" name="description" defaultValue={draft.description} rows={4} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1 text-sm">
              <label htmlFor="rv-type" className="font-medium">{t("type")}</label>
              <Select id="rv-type" name="type" defaultValue={draft.type}>
                {workOrderTypes.map((x) => <option key={x} value={x}>{workOrderTypeLabels[x]}</option>)}
              </Select>
            </div>
            <div className="flex flex-col gap-1 text-sm">
              <label htmlFor="rv-priority" className="font-medium">{t("priority")}</label>
              <Select id="rv-priority" name="priority" defaultValue={draft.priority}>
                {workOrderPriorities.map((x) => <option key={x} value={x}>{workOrderPriorityLabels[x]}</option>)}
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-1 text-sm">
            <label htmlFor="rv-group_id" className="font-medium">{t("group")}</label>
            <Select id="rv-group_id" name="group_id" defaultValue={draft.group_id ?? ""}>
              <option value="">{t("noGroup")}</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </Select>
          </div>
          <p className="text-xs text-neutral-600" data-testid="asset-status-hint">
            {nextAssetStatus !== assetStatus
              ? t("assetStatusChange", { from: assetStatusLabels[assetStatus], to: assetStatusLabels[nextAssetStatus] })
              : t("assetStatusSame", { status: assetStatusLabels[assetStatus] })}
          </p>
          {approveState?.error ? <p className="text-sm text-danger" role="alert">{approveState.error}</p> : null}
          <Button type="submit" disabled={approving}>
            {approving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
            {t("approve")}
          </Button>
        </form>
      ) : (
        <form action={reject} className="flex flex-col gap-3" data-testid="reject-form">
          <input type="hidden" name="id" value={id} />
          <div className="flex flex-col gap-1 text-sm">
            <label htmlFor="rv-reason_preset" className="font-medium">{t("reason")}</label>
            <Select id="rv-reason_preset" name="reason_preset" defaultValue="">
              <option value="">{t("reasonOther")}</option>
              {rejectionReasons.map((x) => <option key={x} value={x}>{x}</option>)}
            </Select>
          </div>
          <div className="flex flex-col gap-1 text-sm">
            <label htmlFor="rv-reason" className="font-medium">{t("reasonText")}</label>
            <Textarea id="rv-reason" name="reason" rows={3} maxLength={400} placeholder={t("reasonPlaceholder")} />
            {fe(rejectState, "reason")}
          </div>
          {rejectState?.error ? <p className="text-sm text-danger" role="alert">{rejectState.error}</p> : null}
          <Button type="submit" variant="destructive" disabled={rejecting}>
            {rejecting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <X className="h-4 w-4" aria-hidden />}
            {t("reject")}
          </Button>
        </form>
      )}
    </div>
  );
}
