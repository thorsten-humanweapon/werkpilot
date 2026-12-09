"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { WorkRequestForm, type SubmitResult } from "@/components/requests/work-request-form";

type ApiResponse = { ok?: boolean; number?: string | null; error?: string; message?: string; fieldErrors?: Record<string, string> };

/** P2 client part: posts to /public/work-requests (→ Edge Function) and shows the confirmation. */
export function PublicRequestForm({ assetId, token, emailRequired }: { assetId: string; token: string; emailRequired: boolean }) {
  const router = useRouter();
  const t = useTranslations("requestForm");

  async function submit(fd: FormData): Promise<SubmitResult> {
    fd.set("token", token);
    fd.set("asset_id", assetId);
    const res = await fetch("/public/work-requests", { method: "POST", body: fd });
    const body = (await res.json().catch(() => ({}))) as ApiResponse;
    if (res.ok && body.ok) {
      const q = new URLSearchParams({ token, ...(body.number ? { number: body.number } : {}) });
      router.push(`/public/assets/${assetId}/request/done?${q}`);
      return { ok: true };
    }
    if (res.status === 429) return { ok: false, error: t("errors.rateLimited") };
    if (res.status === 404) return { ok: false, error: t("errors.notFound") };
    if (body.message === "email required") return { ok: false, fieldErrors: { email: t("errors.email") } };
    if (body.error === "file_too_large" || body.error === "file_type" || body.error === "too_many_files") {
      const key = body.error === "file_too_large" ? "fileTooLarge" : body.error === "file_type" ? "fileType" : "tooManyFiles";
      return { ok: false, fieldErrors: { files: t(`fileErrors.${key}`) } };
    }
    if (body.fieldErrors) {
      const fe = { ...body.fieldErrors };
      if (fe.files) fe.files = t(`fileErrors.${fe.files}`);
      return { ok: false, fieldErrors: fe };
    }
    return { ok: false, error: t("errors.generic") };
  }

  return (
    <WorkRequestForm
      onSubmit={submit}
      emailField
      emailRequired={emailRequired}
      honeypot
      privacyHref="/public/datenschutz"
      submitLabel={t("submit")}
    />
  );
}
