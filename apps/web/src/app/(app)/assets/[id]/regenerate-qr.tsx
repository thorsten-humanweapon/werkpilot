"use client";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { regenerateQrToken } from "../actions";

export function RegenerateQrButton({ id }: { id: string }) {
  const t = useTranslations("assets.qr");
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => {
        if (window.confirm(t("regenerateConfirm"))) start(() => regenerateQrToken(id));
      }}
    >
      <RefreshCw className="h-4 w-4" aria-hidden />
      {t("regenerate")}
    </Button>
  );
}
