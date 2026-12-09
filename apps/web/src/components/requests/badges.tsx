import { AlertTriangle, CheckCircle2, OctagonX } from "lucide-react";
import {
  failureTypeLabels,
  reportedAssetStatusLabels,
  workOrderPriorityLabels,
  workOrderStatusLabels,
  workRequestStatusLabels,
  type FailureType,
  type ReportedAssetStatus,
  type WorkOrderPriority,
  type WorkOrderStatus,
  type WorkRequestStatus,
} from "@werkpilot/shared";
import { cn } from "@/lib/utils";

const pill = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap";

const requestStatusStyles: Record<WorkRequestStatus, string> = {
  new: "bg-blue-50 text-info ring-info/30",
  approved: "bg-green-50 text-success ring-success/30",
  rejected: "bg-neutral-100 text-neutral-600 ring-neutral-200",
  done: "bg-neutral-100 text-neutral-800 ring-neutral-200",
};

export function RequestStatusBadge({ status }: { status: WorkRequestStatus }) {
  return <span className={cn(pill, requestStatusStyles[status])} data-status={status}>{workRequestStatusLabels[status]}</span>;
}

const reportedStyles: Record<ReportedAssetStatus, { cls: string; Icon: typeof CheckCircle2 }> = {
  running: { cls: "bg-green-50 text-success ring-success/30", Icon: CheckCircle2 },
  restricted: { cls: "bg-amber-50 text-warning ring-warning/30", Icon: AlertTriangle },
  stopped: { cls: "bg-red-50 text-danger ring-danger/30", Icon: OctagonX },
};

/** Asset status as reported (läuft / eingeschränkt / steht), always icon + text. */
export function ReportedStatusBadge({ status }: { status: ReportedAssetStatus }) {
  const { cls, Icon } = reportedStyles[status];
  return (
    <span className={cn(pill, cls)} data-reported={status}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {reportedAssetStatusLabels[status]}
    </span>
  );
}

export function FailureTypeList({ types }: { types: readonly FailureType[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {types.map((t) => (
        <span key={t} className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-800">{failureTypeLabels[t]}</span>
      ))}
    </span>
  );
}

const priorityStyles: Record<WorkOrderPriority, string> = {
  low: "bg-neutral-100 text-neutral-600 ring-neutral-200",
  medium: "bg-primary-50 text-primary-700 ring-primary-300/40",
  high: "bg-amber-50 text-warning ring-warning/30",
  urgent: "bg-red-50 text-danger ring-danger/30",
};

export function PriorityBadge({ priority }: { priority: WorkOrderPriority }) {
  return <span className={cn(pill, priorityStyles[priority])}>{workOrderPriorityLabels[priority]}</span>;
}

const woStatusStyles: Record<WorkOrderStatus, string> = {
  open: "bg-blue-50 text-info ring-info/30",
  in_progress: "bg-amber-50 text-warning ring-warning/30",
  done: "bg-green-50 text-success ring-success/30",
  cancelled: "bg-neutral-100 text-neutral-600 ring-neutral-200",
};

export function WorkOrderStatusBadge({ status }: { status: WorkOrderStatus }) {
  return <span className={cn(pill, woStatusStyles[status])}>{workOrderStatusLabels[status]}</span>;
}
