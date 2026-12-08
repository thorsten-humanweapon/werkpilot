import { AlertTriangle, CheckCircle2, OctagonX, ShieldAlert } from "lucide-react";
import {
  assetStatusLabels,
  criticalityLabels,
  isCriticality,
  type AssetStatus,
} from "@werkpilot/shared";
import { cn } from "@/lib/utils";

/** Status colors (SPEC W2: green running / yellow restricted / red stopped), always with icon + text. */
export const statusStyles: Record<AssetStatus, { dot: string; badge: string; Icon: typeof CheckCircle2 }> = {
  in_operation: { dot: "bg-success", badge: "bg-green-50 text-success ring-success/30", Icon: CheckCircle2 },
  restricted: { dot: "bg-warning", badge: "bg-amber-50 text-warning ring-warning/30", Icon: AlertTriangle },
  stopped: { dot: "bg-danger", badge: "bg-red-50 text-danger ring-danger/30", Icon: OctagonX },
};

export function StatusBadge({ status, className }: { status: AssetStatus; className?: string }) {
  const { badge, Icon } = statusStyles[status];
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", badge, className)}
      data-status={status}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {assetStatusLabels[status]}
    </span>
  );
}

const critStyles: Record<number, string> = {
  1: "bg-neutral-100 text-neutral-600",
  2: "bg-primary-50 text-primary-700",
  3: "bg-amber-50 text-warning",
  4: "bg-red-50 text-danger",
};

export function CriticalityBadge({ value }: { value: number }) {
  if (!isCriticality(value)) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium", critStyles[value])}>
      {value === 4 ? <ShieldAlert className="h-3.5 w-3.5" aria-hidden /> : null}
      {value} · {criticalityLabels[value]}
    </span>
  );
}
