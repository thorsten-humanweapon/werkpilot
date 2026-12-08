"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";
import { assetImportHeaders, prepareAssetImport, type AssetImportIssue, type AssetImportPreview } from "@werkpilot/shared";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { existingAssetNumbers, importAssets } from "../actions";

export function ImportForm() {
  const t = useTranslations("assets.importPage");
  const [csv, setCsv] = useState<string | null>(null);
  const [preview, setPreview] = useState<AssetImportPreview | null>(null);
  const [serverIssues, setServerIssues] = useState<AssetImportIssue[]>([]);
  const [result, setResult] = useState<{ created: number; updated: number } | null>(null);
  const [pending, start] = useTransition();

  const onFile = (file: File | undefined) => {
    setResult(null);
    setServerIssues([]);
    if (!file) return;
    start(async () => {
      const text = await file.text();
      const numbers = await existingAssetNumbers();
      setCsv(text);
      setPreview(prepareAssetImport(text, numbers));
    });
  };

  const run = () =>
    start(async () => {
      if (!csv) return;
      const res = await importAssets(csv);
      if (res.ok) {
        setResult({ created: res.created, updated: res.updated });
        setPreview(null);
        setCsv(null);
      } else setServerIssues(res.issues);
    });

  const issues = [...(preview?.issues ?? []), ...serverIssues];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="csv">{t("file")}</Label>
          <Input id="csv" type="file" accept=".csv,text/csv" className="h-auto w-80 py-1.5" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        <a href="/assets/import/template" download className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <Download className="h-4 w-4" aria-hidden />
          {t("template")}
        </a>
      </div>

      {result ? (
        <div className="rounded-md bg-green-50 p-3 text-sm text-success" role="status">
          {t("success", result)}{" "}
          <Link href="/assets" className="underline">{t("toList")}</Link>
        </div>
      ) : null}

      {issues.length ? (
        <div className="rounded-md bg-red-50 p-3 text-sm text-danger" role="alert" data-testid="import-errors">
          <p className="font-medium">{t("errors")}</p>
          <ul className="mt-1 list-disc pl-5">
            {issues.map((i, n) => (
              <li key={n}>{i.line ? `${t("line", { line: i.line })}: ` : ""}{i.message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {preview && preview.rows.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{t("preview")}</h2>
          <p className="text-sm text-neutral-600" data-testid="import-summary">
            {t("rows", { count: preview.rows.length })} · {t("newCount", { count: preview.rows.length - preview.updates.length })} ·{" "}
            {t("updateCount", { count: preview.updates.length })}
            {preview.ignoredColumns.length ? ` · ${t("ignored", { columns: preview.ignoredColumns.join(", ") })}` : ""}
          </p>
          <div className="max-h-96 overflow-auto rounded-lg border border-neutral-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-neutral-50 text-xs text-neutral-600">
                <tr>
                  <th className="px-3 py-2">#</th>
                  {preview.columns.map((c) => <th key={c} className="py-2 pr-3">{assetImportHeaders[c]}</th>)}
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.line} className="border-t border-neutral-100">
                    <td className="px-3 py-1 text-neutral-400">{r.line}</td>
                    {preview.columns.map((c) => <td key={c} className="py-1 pr-3">{r[c]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <Button onClick={run} disabled={pending || issues.length > 0}>{t("start")}</Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
