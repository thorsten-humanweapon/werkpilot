"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  Boxes,
  CalendarRange,
  ClipboardList,
  Factory,
  FileText,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  Repeat,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { brand, webNavigation, type WebNavKey } from "@werkpilot/shared";
import { cn, isNavActive } from "@/lib/utils";

const icons: Record<WebNavKey, LucideIcon> = {
  reports: FileText,
  requests: Megaphone,
  workOrders: ClipboardList,
  plans: Repeat,
  schedule: CalendarRange,
  assets: Factory,
  parts: Boxes,
  files: FolderOpen,
  dashboard: LayoutDashboard,
  templates: ListChecks,
  settings: Settings,
};

export function Sidebar({ badges }: { badges?: Partial<Record<WebNavKey, number>> }) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-neutral-200 bg-white">
      <div className="flex h-14 items-center gap-2 border-b border-neutral-200 px-5">
        <BarChart3 className="h-5 w-5 text-primary-600" aria-hidden />
        <span className="font-semibold text-primary-900">{brand.name}</span>
      </div>
      <nav aria-label="Hauptnavigation" className="flex-1 overflow-y-auto p-3">
        <ul className="flex flex-col gap-0.5">
          {webNavigation.map((item) => {
            const Icon = icons[item.key];
            const active = isNavActive(item.href, pathname);
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500",
                    active
                      ? "bg-primary-50 font-medium text-primary-700"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {t(item.key)}
                  {badges?.[item.key] ? (
                    <span
                      className="ml-auto rounded-full bg-info px-1.5 text-xs font-semibold text-white"
                      data-testid={`nav-badge-${item.key}`}
                      title={t("badge", { count: badges[item.key]! })}
                      aria-hidden
                    >
                      {badges[item.key]}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
