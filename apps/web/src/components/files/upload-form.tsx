"use client";
import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Upload } from "lucide-react";
import { uploadFiles, type ActionState } from "@/app/(app)/work-orders/actions";

export function UploadForm({ entityType, entityId }: { entityType: "work_order" | "asset"; entityId: string }) {
  const t = useTranslations("workOrders.files");
  const [state, action, pending] = useActionState<ActionState, FormData>(uploadFiles, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) form.current?.reset(); }, [state]);
  return (
    <form action={action} ref={form} className="flex flex-col gap-1">
      <input type="hidden" name="entity_type" value={entityType} />
      <input type="hidden" name="entity_id" value={entityId} />
      <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm font-medium hover:bg-neutral-50">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
        {t("upload")}
        <input type="file" name="files" multiple className="sr-only" data-testid="upload-input" onChange={() => form.current?.requestSubmit()} />
      </label>
      <p className="text-xs text-neutral-600">{t("hint")}</p>
      {state?.error ? <p className="text-sm text-danger" role="alert">{state.error}</p> : null}
    </form>
  );
}
