"use client";
import { useTranslations } from "next-intl";
import { Bell, Building2, CheckSquare, LogOut, Search, Sparkles } from "lucide-react";
import { roleLabels, type Role } from "@werkpilot/shared";
import { Button } from "@/components/ui/button";

type Props = {
  workspaceName: string;
  fullName: string;
  role: Role;
  onToggleAi: () => void;
  aiOpen: boolean;
};

export function Topbar({ workspaceName, fullName, role, onToggleAi, aiOpen }: Props) {
  const t = useTranslations();
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-neutral-200 bg-white px-4">
      {/* Workspace switcher: single workspace per user in the MVP, prepared for more. */}
      <label className="flex items-center gap-2 text-sm">
        <Building2 className="h-4 w-4 text-neutral-600" aria-hidden />
        <span className="sr-only">{t("topbar.workspace")}</span>
        <select
          className="rounded-md border border-neutral-200 bg-white px-2 py-1 text-sm font-medium"
          defaultValue="current"
          data-testid="workspace-switcher"
        >
          <option value="current">{workspaceName}</option>
        </select>
      </label>

      <div className="relative ml-4 max-w-md flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden />
        <input
          type="search"
          placeholder={`${t("topbar.search")}  ⌘K`}
          aria-label={t("topbar.search")}
          className="h-9 w-full rounded-md border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        />
      </div>

      <div className="ml-auto flex items-center gap-1">
        {/* Unread badge appears once notifications exist (W9). */}
        <Button variant="ghost" size="icon" aria-label={t("topbar.notifications")}>
          <Bell className="h-5 w-5" aria-hidden />
        </Button>
        <Button variant="ghost" size="icon" aria-label={t("topbar.tasks")}>
          <CheckSquare className="h-5 w-5" aria-hidden />
        </Button>
        <Button
          variant={aiOpen ? "default" : "outline"}
          size="sm"
          onClick={onToggleAi}
          aria-pressed={aiOpen}
          aria-label={t("topbar.ai")}
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          KI
        </Button>
        <div className="ml-3 hidden text-right text-xs leading-tight md:block" data-testid="current-user">
          <div className="font-medium text-neutral-900">{fullName}</div>
          <div className="text-neutral-600">{roleLabels[role]}</div>
        </div>
        <form action="/auth/signout" method="post">
          <Button variant="ghost" size="icon" type="submit" aria-label={t("auth.logout")} title={t("auth.logout")}>
            <LogOut className="h-5 w-5" aria-hidden />
          </Button>
        </form>
      </div>
    </header>
  );
}
