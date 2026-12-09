"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Camera, Loader2, Mic, MicOff, OctagonX, AlertTriangle, CheckCircle2, X } from "lucide-react";
import {
  checkRequestFiles,
  failureTypeHints,
  failureTypeLabels,
  failureTypes,
  PUBLIC_REQUEST_FILE_TYPES,
  PUBLIC_REQUEST_MAX_FILES,
  reportedAssetStatuses,
  reportedAssetStatusLabels,
  WORK_REQUEST_DESCRIPTION_MAX,
  type ReportedAssetStatus,
} from "@werkpilot/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useSpeechInput } from "./use-speech-input";

export type SubmitResult = { ok: true } | { ok: false; error?: string; fieldErrors?: Record<string, string> };

const statusIcons: Record<ReportedAssetStatus, { Icon: typeof CheckCircle2; active: string }> = {
  running: { Icon: CheckCircle2, active: "border-success bg-green-50 text-success" },
  restricted: { Icon: AlertTriangle, active: "border-warning bg-amber-50 text-warning" },
  stopped: { Icon: OctagonX, active: "border-danger bg-red-50 text-danger" },
};

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Request form shared by the public page (P2) and the internal „Meldung erstellen“ page.
 * Fields per SPEC W5: asset status, failure types with explanations, description (typed or dictated,
 * counter x/1000), photos/videos, e-mail (optional/required per workspace), privacy hint.
 */
export function WorkRequestForm({
  onSubmit,
  emailField,
  emailRequired = false,
  honeypot = false,
  privacyHref,
  submitLabel,
}: {
  onSubmit: (formData: FormData) => Promise<SubmitResult>;
  emailField: boolean;
  emailRequired?: boolean;
  honeypot?: boolean;
  privacyHref?: string;
  submitLabel: string;
}) {
  const t = useTranslations("requestForm");
  const [status, setStatus] = useState<ReportedAssetStatus | null>(null);
  const [types, setTypes] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const clearError = (k: string) => setFieldErrors((e) => (e[k] ? { ...e, [k]: "" } : e));
  const speech = useSpeechInput((text) =>
    setDescription((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${text}`.slice(0, WORK_REQUEST_DESCRIPTION_MAX)),
  );

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files, ...Array.from(list)];
    const problem = checkRequestFiles(next);
    setFieldErrors((e) => ({ ...e, files: problem ? t(`fileErrors.${problem}`) : "" }));
    if (!problem) setFiles(next);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    speech.stop();
    const fd = new FormData(e.currentTarget);
    fd.delete("files_picker");
    for (const f of files) fd.append("files", f, f.name);

    const errors: Record<string, string> = {};
    if (!status) errors.reported_asset_status = t("errors.status");
    if (types.length === 0) errors.failure_types = t("errors.types");
    if (!description.trim()) errors.description = t("errors.description");
    if (emailField && emailRequired && !String(fd.get("email") ?? "").trim()) errors.email = t("errors.email");
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length) return;

    setPending(true);
    try {
      const result = await onSubmit(fd);
      if (!result.ok) {
        setError(result.error ?? null);
        setFieldErrors(result.fieldErrors ?? {});
        setPending(false);
      }
      // On success the caller navigates away; keep the button disabled meanwhile.
    } catch {
      setError(t("errors.network"));
      setPending(false);
    }
  }

  const err = (k: string) =>
    fieldErrors[k] ? (
      <p className="text-sm text-danger" role="alert">{fieldErrors[k]}</p>
    ) : null;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate data-testid="work-request-form">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">{t("status")} *</legend>
        <div className="grid grid-cols-3 gap-2">
          {reportedAssetStatuses.map((s) => {
            const { Icon, active } = statusIcons[s];
            return (
              <label
                key={s}
                className={cn(
                  "flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 bg-white p-2 text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500",
                  status === s ? active : "border-neutral-200 text-neutral-800",
                )}
              >
                <input type="radio" name="reported_asset_status" value={s} className="sr-only" checked={status === s} onChange={() => { setStatus(s); clearError("reported_asset_status"); }} />
                <Icon className="h-5 w-5" aria-hidden />
                {reportedAssetStatusLabels[s]}
              </label>
            );
          })}
        </div>
        {err("reported_asset_status")}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">{t("types")} *</legend>
        {failureTypes.map((ft) => (
          <label
            key={ft}
            className={cn(
              "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border bg-white p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500",
              types.includes(ft) ? "border-primary-500 bg-primary-50" : "border-neutral-200",
            )}
          >
            <input
              type="checkbox"
              name="failure_types"
              value={ft}
              checked={types.includes(ft)}
              onChange={(e) => {
                setTypes((prev) => (e.target.checked ? [...prev, ft] : prev.filter((x) => x !== ft)));
                clearError("failure_types");
              }}
              className="mt-0.5 h-5 w-5 accent-primary-600"
            />
            <span className="flex flex-col">
              <span className="text-sm font-medium">{failureTypeLabels[ft]}</span>
              <span className="text-xs text-neutral-600">{failureTypeHints[ft]}</span>
            </span>
          </label>
        ))}
        {err("failure_types")}
      </fieldset>

      <div className="flex flex-col gap-2">
        <div className="flex items-end justify-between gap-2">
          <label htmlFor="wr-description" className="text-sm font-semibold">{t("description")} *</label>
          {speech.supported ? (
            <Button
              type="button"
              variant={speech.listening ? "destructive" : "outline"}
              size="sm"
              onClick={speech.listening ? speech.stop : speech.start}
              aria-pressed={speech.listening}
            >
              {speech.listening ? <MicOff className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
              {speech.listening ? t("dictateStop") : t("dictate")}
            </Button>
          ) : null}
        </div>
        <Textarea
          id="wr-description"
          name="description"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value.slice(0, WORK_REQUEST_DESCRIPTION_MAX));
            clearError("description");
          }}
          maxLength={WORK_REQUEST_DESCRIPTION_MAX}
          rows={5}
          placeholder={t("descriptionPlaceholder")}
          className="text-base"
        />
        <div className="flex justify-between text-xs text-neutral-600">
          <span>{speech.listening ? t("listening") : speech.supported ? t("dictateHint") : ""}</span>
          <span data-testid="description-counter">{description.length}/{WORK_REQUEST_DESCRIPTION_MAX}</span>
        </div>
        {err("description")}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">{t("files")}</span>
        <input
          ref={fileInput}
          id="wr-files"
          type="file"
          name="files_picker"
          accept={PUBLIC_REQUEST_FILE_TYPES.join(",")}
          multiple
          className="sr-only"
          onChange={(e) => addFiles(e.target.files)}
          data-testid="file-input"
        />
        <label
          htmlFor="wr-files"
          className={cn(
            "flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-neutral-200 bg-white text-sm font-medium text-primary-700 hover:bg-neutral-50",
            files.length >= PUBLIC_REQUEST_MAX_FILES && "pointer-events-none opacity-50",
          )}
        >
          <Camera className="h-5 w-5" aria-hidden />
          {t("addFiles")}
        </label>
        <p className="text-xs text-neutral-600">{t("filesHint", { max: PUBLIC_REQUEST_MAX_FILES })}</p>
        {files.length ? (
          <ul className="flex flex-col gap-1" data-testid="file-list">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm">
                <span className="truncate">{f.name || t("unnamedFile")}</span>
                <span className="flex shrink-0 items-center gap-2 text-xs text-neutral-600">
                  {formatSize(f.size)}
                  <button
                    type="button"
                    className="rounded p-1 hover:bg-neutral-100"
                    aria-label={t("removeFile", { name: f.name })}
                    onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {err("files")}
      </div>

      {emailField ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="wr-email" className="text-sm font-semibold">
            {t("email")} {emailRequired ? "*" : <span className="font-normal text-neutral-600">({t("optional")})</span>}
          </label>
          <Input id="wr-email" name="email" type="email" inputMode="email" autoComplete="email" className="h-11 text-base" onChange={() => clearError("email")} />
          <p className="text-xs text-neutral-600">{t("emailHint")}</p>
          {err("email")}
        </div>
      ) : null}

      {honeypot ? (
        // Honeypot (SPEC W5): invisible for people, bots fill it in.
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label htmlFor="wr-website">Website</label>
          <input id="wr-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </div>
      ) : null}

      {privacyHref ? (
        <p className="text-xs text-neutral-600">
          {t.rich("privacy", {
            link: (chunks) => (
              <a href={privacyHref} target="_blank" rel="noopener" className="text-primary-700 underline">{chunks}</a>
            ),
          })}
        </p>
      ) : null}

      {error ? (
        <p className="rounded-md bg-red-50 p-3 text-sm text-danger" role="alert" data-testid="form-error">{error}</p>
      ) : null}

      <Button type="submit" className="h-14 text-base" disabled={pending}>
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
        {pending ? t("sending") : submitLabel}
      </Button>
    </form>
  );
}
