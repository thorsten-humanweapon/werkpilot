import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronRight, FileText, Pencil } from "lucide-react";
import {
  can,
  formatDate,
  formatDateTime,
  formatMinutes,
  isFinished,
  isOverdue,
  todayInBerlin,
  workOrderTypeLabels,
} from "@werkpilot/shared";
import { StatusBadge } from "@/components/assets/badges";
import { FileList } from "@/components/files/file-list";
import { PriorityBadge, ReportedStatusBadge, WorkOrderStatusBadge } from "@/components/requests/badges";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { WorkOrderActivity } from "./activity";
import { WorkOrderControls } from "./controls";
import { WorkOrderNotes } from "./notes";
import { Procedures } from "./procedures";
import { TimeEntries } from "./time-entries";

const TABS = ["general", "work", "parts", "time", "activity"] as const;
type Tab = (typeof TABS)[number];

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("work_orders").select("number, subject").eq("id", id).maybeSingle();
  return { title: data ? `${data.number} · ${data.subject}` : "Auftrag" };
}

/** S4 – work order detail: header with stopwatch and actions, tabs Allgemein / Arbeit / Ersatzteile / Zeiten / Aktivitäten. */
export default async function WorkOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ id }, { tab: tabParam }] = await Promise.all([params, searchParams]);
  const { profile, userId } = await getSession();
  const t = await getTranslations("workOrders");
  const supabase = await createClient();

  const { data: wo } = await supabase
    .from("work_orders")
    .select(
      `*, assets(id, number, name, status), user_groups(name),
       work_requests!work_orders_work_request_fkey(id, number, description, created_at)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (!wo) notFound();

  const tab: Tab = (TABS as readonly string[]).includes(tabParam ?? "") ? (tabParam as Tab) : "general";
  const [{ data: canExecute }, { data: people }, { data: times }, { data: procs }, { count: noteCount }, { data: blockers }] = await Promise.all([
    supabase.rpc("app_can_execute_work_order", { p_work_order_id: id }),
    supabase.from("profiles").select("id, full_name, job_title, hourly_rate"),
    supabase.from("time_entries").select("minutes").eq("work_order_id", id),
    supabase.from("work_order_procedures").select("id, is_release").eq("work_order_id", id),
    supabase.from("work_order_notes").select("id", { count: "exact", head: true }).eq("work_order_id", id),
    supabase.rpc("work_order_completion_blockers", { p_work_order_id: id }),
  ]);
  const names = new Map((people ?? []).map((p) => [p.id, p]));
  const bookedMinutes = (times ?? []).reduce((s, x) => s + x.minutes, 0);
  const canPlan = can(profile.role, "workorders.plan");
  const finished = isFinished(wo.status);
  const overdue = isOverdue(wo.due_date, wo.status, todayInBerlin());
  const request = wo.work_requests;

  const counts: Partial<Record<Tab, number>> = { work: (procs?.length ?? 0) + (noteCount ?? 0), time: times?.length ?? 0 };

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Pfad" className="flex items-center gap-1 text-sm text-neutral-600">
        <Link href="/work-orders" className="hover:underline">{t("title")}</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        <span className="font-mono">{wo.number}</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4" data-testid="wo-header">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-neutral-600" data-testid="wo-number">{wo.number}</span>
            <WorkOrderStatusBadge status={wo.status} />
            <PriorityBadge priority={wo.priority} />
          </div>
          <h1 className="mt-1 text-2xl font-semibold">{wo.subject}</h1>
          {wo.assets ? (
            <p className="mt-1 flex items-center gap-2 text-sm text-neutral-600">
              <Link href={`/assets/${wo.assets.id}`} className="text-primary-700 hover:underline">{wo.assets.name}</Link>
              <span className="font-mono text-xs">{wo.assets.number}</span>
              <StatusBadge status={wo.assets.status} />
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {wo.status === "done" ? (
            <a href={`/work-orders/${id}/report`} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline", size: "sm" })} data-testid="report-link">
              <FileText className="h-4 w-4" aria-hidden />
              {t("report")}
            </a>
          ) : null}
          {canPlan && !finished ? (
            <Link href={`/work-orders/${id}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Pencil className="h-4 w-4" aria-hidden />
              {t("edit")}
            </Link>
          ) : null}
        </div>
      </header>

      <WorkOrderControls
        id={id}
        status={wo.status}
        timerRunningSince={wo.timer_running_since}
        bookedMinutes={bookedMinutes}
        canExecute={Boolean(canExecute)}
        canPlan={canPlan}
        isAdmin={profile.role === "admin"}
        blockers={(blockers ?? []) as string[]}
        hasRelease={(procs ?? []).some((p) => p.is_release)}
      />

      <nav aria-label="Bereiche" className="flex flex-wrap gap-1 border-b border-neutral-200">
        {TABS.map((key) => (
          <Link
            key={key}
            href={key === "general" ? `/work-orders/${id}` : `/work-orders/${id}?tab=${key}`}
            aria-current={tab === key ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm",
              tab === key ? "border-primary-600 font-medium text-primary-700" : "border-transparent text-neutral-600 hover:text-neutral-900",
            )}
          >
            {t(`tabs.${key}`)}
            {counts[key] ? <span className="ml-1 text-xs text-neutral-400">{counts[key]}</span> : null}
          </Link>
        ))}
      </nav>

      <section aria-label={t(`tabs.${tab}`)}>
        {tab === "general" ? (
          <Card className="max-w-4xl">
            <CardContent className="pt-5">
              <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-[auto_1fr_auto_1fr]" data-testid="wo-general">
                <dt className="text-neutral-600">{t("field.number")}</dt>
                <dd className="font-mono">{wo.number}</dd>
                <dt className="text-neutral-600">{t("field.status")}</dt>
                <dd><WorkOrderStatusBadge status={wo.status} /></dd>
                <dt className="text-neutral-600">{t("field.type")}</dt>
                <dd>{workOrderTypeLabels[wo.type]}</dd>
                <dt className="text-neutral-600">{t("field.priority")}</dt>
                <dd><PriorityBadge priority={wo.priority} /></dd>
                <dt className="text-neutral-600">{t("field.asset")}</dt>
                <dd>{wo.assets ? <Link href={`/assets/${wo.assets.id}`} className="text-primary-700 hover:underline">{wo.assets.name}</Link> : "–"}</dd>
                <dt className="text-neutral-600">{t("field.request")}</dt>
                <dd>
                  {request ? (
                    <Link href={`/requests?status=all&open=${request.id}`} className="font-mono text-primary-700 hover:underline">{request.number}</Link>
                  ) : "–"}
                </dd>
                <dt className="text-neutral-600">{t("field.group")}</dt>
                <dd>{wo.user_groups?.name ?? "–"}</dd>
                <dt className="text-neutral-600">{t("field.people")}</dt>
                <dd data-testid="wo-people">
                  {wo.assigned_user_ids.length
                    ? wo.assigned_user_ids.map((u) => names.get(u)?.full_name ?? "–").join(", ")
                    : <span className="text-neutral-400">{t("unassigned")}</span>}
                </dd>
                <dt className="text-neutral-600">{t("field.startDate")}</dt>
                <dd>{wo.start_date ? formatDate(wo.start_date) : "–"}</dd>
                <dt className="text-neutral-600">{t("field.dueDate")}</dt>
                <dd className={cn(overdue && "font-semibold text-danger")}>
                  {wo.due_date ? formatDate(wo.due_date) : "–"}{overdue ? ` · ${t("overdue")}` : ""}
                </dd>
                <dt className="text-neutral-600">{t("field.estimate")}</dt>
                <dd>{wo.estimated_minutes ? formatMinutes(wo.estimated_minutes) : "–"}</dd>
                <dt className="text-neutral-600">{t("field.booked")}</dt>
                <dd>{formatMinutes(bookedMinutes)}</dd>
                <dt className="text-neutral-600">{t("field.origin")}</dt>
                <dd>{request ? t("fromRequest", { number: request.number }) : t(`source.${wo.source}`)}</dd>
                <dt className="text-neutral-600">{t("field.reportedStatus")}</dt>
                <dd>{wo.reported_asset_status ? <ReportedStatusBadge status={wo.reported_asset_status} /> : "–"}</dd>
                <dt className="text-neutral-600">{t("field.startedAt")}</dt>
                <dd>{wo.started_at ? formatDateTime(wo.started_at) : "–"}</dd>
                <dt className="text-neutral-600">{t("field.completedAt")}</dt>
                <dd>{wo.completed_at ? formatDateTime(wo.completed_at) : "–"}</dd>
                <dt className="text-neutral-600">{t("field.createdAt")}</dt>
                <dd>{formatDateTime(wo.created_at)}</dd>
              </dl>
              {wo.description ? (
                <div className="mt-5 border-t border-neutral-100 pt-4 text-sm">
                  <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-600">{t("field.description")}</h2>
                  <p className="whitespace-pre-wrap">{wo.description}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {tab === "work" ? (
          <div className="flex max-w-4xl flex-col gap-8">
            {wo.description ? (
              <div className="text-sm">
                <h2 className="mb-1 text-sm font-semibold">{t("field.description")}</h2>
                <p className="whitespace-pre-wrap text-neutral-800">{wo.description}</p>
              </div>
            ) : null}
            <Procedures workOrderId={id} status={wo.status} canExecute={Boolean(canExecute)} />
            <WorkOrderNotes workOrderId={id} userId={userId} isAdmin={profile.role === "admin"} finished={finished} />
            <div>
              <h2 className="mb-2 text-sm font-semibold">{t("files.title")}</h2>
              <FileList entityType="work_order" entityId={id} canUpload={!finished} userId={userId} isAdmin={profile.role === "admin"} />
            </div>
          </div>
        ) : null}

        {tab === "parts" ? (
          <div className="rounded-lg border border-dashed border-neutral-300 p-6 text-sm text-neutral-600">
            <p className="font-medium text-neutral-800">{t("parts.title")}</p>
            <p className="mt-1">{t("parts.comingWith")}</p>
          </div>
        ) : null}

        {tab === "time" ? (
          <TimeEntries
            workOrderId={id}
            userId={userId}
            canPlan={canPlan}
            canExecute={Boolean(canExecute)}
            finished={finished}
          />
        ) : null}

        {tab === "activity" ? <WorkOrderActivity workOrderId={id} /> : null}
      </section>
    </div>
  );
}
