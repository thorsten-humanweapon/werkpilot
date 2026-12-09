import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Pencil, Plus } from "lucide-react";
import QRCode from "qrcode";
import {
  assetCategoryLabels,
  assetQrUrl,
  can,
  formatDateTime,
  type AssetCategory,
} from "@werkpilot/shared";
import { AssetIcon } from "@/components/assets/asset-icon";
import { CriticalityBadge, StatusBadge } from "@/components/assets/badges";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { appBaseUrl, resolveFileUrl } from "@/lib/files";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { ActivityList } from "./activity";
import { DeleteAssetButton } from "./delete-button";
import { Floorplan } from "./floorplan";
import { Notes } from "./notes";
import { RegenerateQrButton } from "./regenerate-qr";
import { AssetRequests } from "./requests";
import { FileList } from "@/components/files/file-list";
import { WorkOrderTable, WORK_ORDER_COLUMNS, type WorkOrderRow } from "@/components/work-orders/work-order-table";

const allTabs = [
  "overview", "floorplan", "requests", "workOrders", "plans", "parts", "files", "children", "notes", "costs", "activity", "qr",
] as const;
type Tab = (typeof allTabs)[number];
/** Tabs whose data arrive with later milestones (SPEC 12). */
const comingWith: Partial<Record<Tab, string>> = {
  plans: "M5", parts: "M4", costs: "M8",
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("assets").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ?? "Anlage" };
}

export default async function AssetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ id }, { tab: tabParam }] = await Promise.all([params, searchParams]);
  const { profile, userId } = await getSession();
  const t = await getTranslations("assets");
  const supabase = await createClient();

  const { data: asset } = await supabase
    .from("assets")
    .select("*, asset_types(name, icon), user_groups(name)")
    .eq("id", id)
    .maybeSingle();
  if (!asset) notFound();

  const isLocation = asset.category === "location";
  const tabs = allTabs.filter((x) => x !== "floorplan" || isLocation);
  const tab: Tab = (tabs as readonly string[]).includes(tabParam ?? "") ? (tabParam as Tab) : "overview";
  const isManager = can(profile.role, "masterdata.manage");

  const [{ data: ancestors }, { data: children }, { count: noteCount }, { count: requestCount }, { count: workOrderCount }] = await Promise.all([
    supabase.rpc("asset_ancestors", { p_asset_id: id }),
    supabase
      .from("asset_list")
      .select("id, number, name, status, criticality, type_name, type_icon, category, floorplan_x, floorplan_y, child_count")
      .eq("parent_id", id)
      .order("number"),
    supabase.from("asset_notes").select("id", { count: "exact", head: true }).eq("asset_id", id),
    supabase.from("work_requests").select("id", { count: "exact", head: true }).eq("asset_id", id),
    supabase.from("work_orders").select("id", { count: "exact", head: true }).eq("asset_id", id),
  ]);
  const childList = children ?? [];

  const counts: Partial<Record<Tab, number>> = {
    children: childList.length,
    notes: noteCount ?? 0,
    requests: requestCount ?? 0,
    workOrders: workOrderCount ?? 0,
  };

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Pfad" className="flex flex-wrap items-center gap-1 text-sm text-neutral-600">
        <Link href="/assets" className="hover:underline">{t("title")}</Link>
        {(ancestors ?? []).map((a) => (
          <span key={a.id} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            <Link href={`/assets/${a.id}`} className="hover:underline">{a.name}</Link>
          </span>
        ))}
      </nav>

      <header className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <AssetIcon icon={asset.asset_types?.icon} category={asset.category} className="h-7 w-7" />
          <div>
            <h1 className="text-2xl font-semibold">{asset.name}</h1>
            <div className="mt-1 flex items-center gap-2 text-sm text-neutral-600">
              <span className="font-mono" data-testid="asset-number">{asset.number}</span>
              <StatusBadge status={asset.status} />
              <CriticalityBadge value={asset.criticality} />
            </div>
          </div>
        </div>
        {isManager ? (
          <div className="flex gap-2">
            <Link href={`/assets/${id}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Pencil className="h-4 w-4" aria-hidden />
              {t("edit")}
            </Link>
            <DeleteAssetButton id={id} name={asset.name} />
          </div>
        ) : null}
      </header>

      <nav aria-label="Bereiche" className="flex flex-wrap gap-1 border-b border-neutral-200">
        {tabs.map((key) => (
          <Link
            key={key}
            href={key === "overview" ? `/assets/${id}` : `/assets/${id}?tab=${key}`}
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
        {tab === "overview" ? (
          <Overview asset={asset} imageUrl={await resolveFileUrl(supabase, asset.image_url)} ancestors={ancestors ?? []} />
        ) : null}

        {tab === "floorplan" ? (
          <Floorplan
            assetId={id}
            imageUrl={await resolveFileUrl(supabase, asset.floorplan_image_url)}
            canEdit={isManager}
            items={childList.map((c) => ({
              id: c.id,
              number: c.number,
              name: c.name,
              status: c.status,
              x: c.floorplan_x === null ? null : Number(c.floorplan_x),
              y: c.floorplan_y === null ? null : Number(c.floorplan_y),
            }))}
          />
        ) : null}

        {tab === "children" ? (
          <div className="flex flex-col gap-3">
            {isManager ? (
              <div>
                <Link href={`/assets/new?parent=${id}`} className={buttonVariants({ size: "sm" })}>
                  <Plus className="h-4 w-4" aria-hidden />
                  {t("newChild")}
                </Link>
              </div>
            ) : null}
            {childList.length === 0 ? (
              <p className="text-sm text-neutral-600">{t("noChildren")}</p>
            ) : (
              <Card>
                <table className="w-full text-left text-sm" data-testid="children-table">
                  <thead className="text-xs uppercase tracking-wide text-neutral-600">
                    <tr>
                      <th className="px-4 py-2 font-medium">{t("col.number")}</th>
                      <th className="py-2 font-medium">{t("col.name")}</th>
                      <th className="py-2 font-medium">{t("col.type")}</th>
                      <th className="py-2 font-medium">{t("col.status")}</th>
                      <th className="py-2 font-medium">{t("col.criticality")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {childList.map((c) => (
                      <tr key={c.id} className="border-t border-neutral-100">
                        <td className="px-4 py-2 font-mono text-xs">{c.number}</td>
                        <td className="py-2">
                          <Link href={`/assets/${c.id}`} className="font-medium text-primary-700 hover:underline">{c.name}</Link>
                          {c.child_count ? <span className="ml-2 text-xs text-neutral-400">({c.child_count})</span> : null}
                        </td>
                        <td className="py-2">{c.type_name ?? "–"}</td>
                        <td className="py-2"><StatusBadge status={c.status} /></td>
                        <td className="py-2"><CriticalityBadge value={c.criticality} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </div>
        ) : null}

        {tab === "requests" ? <AssetRequests assetId={id} /> : null}
        {tab === "workOrders" ? <AssetWorkOrders assetId={id} canPlan={can(profile.role, "workorders.plan")} /> : null}
        {tab === "files" ? (
          <FileList entityType="asset" entityId={id} canUpload userId={userId} isAdmin={profile.role === "admin"} />
        ) : null}
        {tab === "notes" ? <Notes assetId={id} userId={userId} isAdmin={profile.role === "admin"} /> : null}
        {tab === "activity" ? <ActivityList assetId={id} /> : null}
        {tab === "qr" ? <QrPanel id={id} token={asset.qr_token} name={asset.name} number={asset.number} canEdit={isManager} hasChildren={childList.length > 0} /> : null}

        {comingWith[tab] ? (
          <div className="rounded-lg border border-dashed border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600" data-testid="empty-tab">
            <p className="font-medium text-neutral-800">{t("emptyTab")}</p>
            <p className="mt-1">{t("comingWith", { milestone: comingWith[tab]! })}</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

type AssetRow = {
  number: string;
  category: AssetCategory;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  year_built: number | null;
  created_at: string;
  updated_at: string;
  asset_types: { name: string } | null;
  user_groups: { name: string } | null;
};

async function Overview({
  asset,
  imageUrl,
  ancestors,
}: {
  asset: AssetRow;
  imageUrl: string | null;
  ancestors: { id: string; name: string }[];
}) {
  const t = await getTranslations("assets");
  const parent = ancestors.at(-1);
  const rows: [string, React.ReactNode][] = [
    [t("col.number"), <span key="n" className="font-mono">{asset.number}</span>],
    [t("col.type"), asset.asset_types?.name ?? "–"],
    [t("col.category"), assetCategoryLabels[asset.category]],
    [t("col.parent"), parent ? <Link key="p" href={`/assets/${parent.id}`} className="text-primary-700 hover:underline">{parent.name}</Link> : "–"],
    [t("col.group"), asset.user_groups?.name ?? "–"],
    [t("col.manufacturer"), asset.manufacturer ?? "–"],
    [t("col.model"), asset.model ?? "–"],
    [t("col.serial_number"), asset.serial_number ?? "–"],
    [t("col.year_built"), asset.year_built ?? "–"],
    [t("col.updated_at"), formatDateTime(asset.updated_at)],
  ];
  return (
    <div className="grid grid-cols-[1fr_auto] gap-6">
      <Card>
        <CardContent className="pt-5">
          <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm" data-testid="asset-overview">
            {rows.map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <dt className="text-neutral-600">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" className="h-56 w-72 rounded-lg border border-neutral-200 object-cover" />
      ) : null}
    </div>
  );
}

async function QrPanel(props: { id: string; token: string; name: string; number: string; canEdit: boolean; hasChildren: boolean }) {
  const t = await getTranslations("assets.qr");
  const url = assetQrUrl(await appBaseUrl(), props.token);
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return (
    <div className="flex gap-8">
      <div
        className="h-56 w-56 rounded-lg border border-neutral-200 bg-white p-2"
        role="img"
        aria-label={`${t("title")} ${props.number}`}
        data-testid="qr-code"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="flex max-w-xl flex-col gap-3 text-sm">
        <p className="text-neutral-600">{t("hint")}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-neutral-600">{t("url")}</dt>
          <dd className="break-all font-mono text-xs" data-testid="qr-url">{url}</dd>
          <dt className="text-neutral-600">{t("token")}</dt>
          <dd className="font-mono text-xs">{props.token}</dd>
        </dl>
        <div className="flex flex-wrap gap-2">
          <a href={`/assets/${props.id}/qr-label`} target="_blank" rel="noopener" className={buttonVariants({ size: "sm" })}>
            {t("print")}
          </a>
          {props.hasChildren ? (
            <a href={`/assets/${props.id}/qr-label?scope=subtree`} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline", size: "sm" })}>
              {t("printSubtree")}
            </a>
          ) : null}
          {props.canEdit ? <RegenerateQrButton id={props.id} /> : null}
        </div>
      </div>
    </div>
  );
}

async function AssetWorkOrders({ assetId, canPlan }: { assetId: string; canPlan: boolean }) {
  const t = await getTranslations("workOrders");
  const supabase = await createClient();
  const { data } = await supabase
    .from("work_order_list")
    .select(WORK_ORDER_COLUMNS)
    .eq("asset_id", assetId)
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <div className="flex flex-col gap-3">
      {canPlan ? (
        <div>
          <Link href={`/work-orders/new?asset=${assetId}`} className={buttonVariants({ size: "sm" })}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("new")}
          </Link>
        </div>
      ) : null}
      <WorkOrderTable rows={(data ?? []) as WorkOrderRow[]} hideAsset />
    </div>
  );
}
