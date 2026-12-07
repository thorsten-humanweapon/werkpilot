"use client";
import { useTranslations } from "next-intl";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AiPanel({ onClose }: { onClose: () => void }) {
  const t = useTranslations("ai");
  return (
    <aside aria-label={t("title")} className="flex w-96 shrink-0 flex-col border-l border-neutral-200 bg-white">
      <div className="flex h-14 items-center justify-between border-b border-neutral-200 px-4">
        <span className="flex items-center gap-2 font-medium">
          <Sparkles className="h-4 w-4 text-primary-600" aria-hidden />
          {t("title")}
        </span>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label={t("close")}>
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </div>
      <p className="p-4 text-sm text-neutral-600">{t("placeholder")}</p>
    </aside>
  );
}
