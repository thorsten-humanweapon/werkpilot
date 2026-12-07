"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteAsset } from "../actions";

export function DeleteAssetButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations("assets");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(t("deleteConfirm", { name }))) return;
          start(async () => {
            const res = await deleteAsset(id);
            if (res?.error) setError(res.error);
          });
        }}
      >
        <Trash2 className="h-4 w-4" aria-hidden />
        {t("delete")}
      </Button>
      {error ? <p className="max-w-xs text-right text-xs text-danger" role="alert">{error}</p> : null}
    </div>
  );
}
