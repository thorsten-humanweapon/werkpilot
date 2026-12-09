import "server-only";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  brand,
  checkResultLabels,
  formatDate,
  formatDateTime,
  formatMinutes,
  reportedAssetStatusLabels,
  timeEntrySourceLabels,
  workOrderPriorityLabels,
  workOrderStatusLabels,
  workOrderTypeLabels,
  type CheckResult,
  type Database,
} from "@werkpilot/shared";
import { FILES_BUCKET } from "@/lib/files";

type Client = SupabaseClient<Database>;

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 9, fontFamily: "Helvetica", color: "#1f2933", lineHeight: 1.35 },
  brand: { fontSize: 8, color: "#5b6572", marginBottom: 4 },
  title: { fontSize: 16, fontFamily: "Helvetica-Bold", lineHeight: 1.2, marginBottom: 2 },
  subtitle: { fontSize: 11, marginTop: 2, marginBottom: 10 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 6, paddingBottom: 2, borderBottom: "1pt solid #d5dae1" },
  h3: { fontSize: 10, fontFamily: "Helvetica-Bold", marginTop: 8, marginBottom: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "50%", flexDirection: "row", marginBottom: 3 },
  label: { width: 90, color: "#5b6572" },
  value: { flex: 1 },
  row: { flexDirection: "row", borderBottom: "0.5pt solid #e4e7eb", paddingVertical: 3 },
  head: { flexDirection: "row", borderBottom: "1pt solid #9aa5b1", paddingVertical: 3, fontFamily: "Helvetica-Bold" },
  ok: { color: "#1b7f3b", fontFamily: "Helvetica-Bold" },
  bad: { color: "#b42318", fontFamily: "Helvetica-Bold" },
  muted: { color: "#5b6572" },
  photo: { width: 140, height: 100, objectFit: "cover", marginTop: 3 },
  signature: { width: 180, height: 60, objectFit: "contain", marginTop: 3, borderBottom: "0.5pt solid #9aa5b1" },
  footer: { position: "absolute", bottom: 18, left: 36, right: 36, fontSize: 7, color: "#9aa5b1", flexDirection: "row", justifyContent: "space-between" },
});

async function loadImage(supabase: Client, path: string | null): Promise<{ data: Buffer; format: "png" | "jpg" } | null> {
  if (!path) return null;
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext !== "png" && ext !== "jpg" && ext !== "jpeg") return null;
  const { data } = await supabase.storage.from(FILES_BUCKET).download(path);
  if (!data) return null;
  return { data: Buffer.from(await data.arrayBuffer()), format: ext === "png" ? "png" : "jpg" };
}

/** Collects everything the report shows (RLS of the caller applies). */
export async function loadReportData(supabase: Client, id: string) {
  const { data: wo } = await supabase
    .from("work_orders")
    .select(
      `*, assets(number, name), user_groups(name),
       work_requests!work_orders_work_request_fkey(number, description, created_at)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (!wo) return null;
  const [{ data: workspace }, { data: profiles }, { data: procedures }, { data: steps }, { data: times }, { data: notes }] = await Promise.all([
    supabase.from("workspaces").select("name").eq("id", wo.workspace_id).single(),
    supabase.from("profiles").select("id, full_name, job_title"),
    supabase.from("work_order_procedures").select("id, name, is_release, status, position").eq("work_order_id", id).order("position"),
    supabase.from("work_order_procedure_steps").select("*").eq("work_order_id", id).order("position"),
    supabase.from("time_entries").select("user_id, started_at, ended_at, minutes, source").eq("work_order_id", id).order("started_at"),
    supabase.from("work_order_notes").select("body, created_at, created_by").eq("work_order_id", id).order("created_at"),
  ]);
  const names = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
  const images = new Map<string, Awaited<ReturnType<typeof loadImage>>>();
  for (const s of steps ?? []) {
    for (const p of [s.photo_url, s.signature_url]) if (p) images.set(p, await loadImage(supabase, p));
  }
  return { wo, workspaceName: workspace?.name ?? "", names, procedures: procedures ?? [], steps: steps ?? [], times: times ?? [], notes: notes ?? [], images };
}

type ReportData = NonNullable<Awaited<ReturnType<typeof loadReportData>>>;

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.cell}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value || "–"}</Text>
    </View>
  );
}

export function WorkOrderReport({ d }: { d: ReportData }) {
  const { wo, names } = d;
  const totalMinutes = d.times.reduce((sum, t) => sum + t.minutes, 0);
  const people = wo.assigned_user_ids.map((u) => names.get(u) ?? "").filter(Boolean).join(", ");
  const request = wo.work_requests;
  return (
    <Document title={`Auftragsbericht ${wo.number}`} author={brand.name}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.brand}>{brand.name} · {d.workspaceName}</Text>
        <Text style={styles.title}>Auftragsbericht {wo.number}</Text>
        <Text style={styles.subtitle}>{wo.subject}</Text>

        <View style={styles.grid}>
          <Field label="Status" value={workOrderStatusLabels[wo.status]} />
          <Field label="Typ" value={workOrderTypeLabels[wo.type]} />
          <Field label="Anlage" value={wo.assets ? `${wo.assets.name} (${wo.assets.number})` : ""} />
          <Field label="Priorität" value={workOrderPriorityLabels[wo.priority]} />
          <Field label="Gruppe" value={wo.user_groups?.name ?? ""} />
          <Field label="Personen" value={people} />
          <Field label="Gestartet" value={wo.started_at ? formatDateTime(wo.started_at) : ""} />
          <Field label="Abgeschlossen" value={wo.completed_at ? formatDateTime(wo.completed_at) : ""} />
          <Field label="Start / Fällig" value={`${wo.start_date ? formatDate(wo.start_date) : "–"} / ${wo.due_date ? formatDate(wo.due_date) : "–"}`} />
          <Field label="Arbeitszeit" value={formatMinutes(totalMinutes)} />
          {request ? <Field label="Meldung" value={`${request.number} vom ${formatDateTime(request.created_at)}`} /> : null}
          {wo.reported_asset_status ? <Field label="Gemeldeter Status" value={reportedAssetStatusLabels[wo.reported_asset_status]} /> : null}
        </View>
        {wo.description ? (
          <>
            <Text style={styles.h3}>Beschreibung</Text>
            <Text>{wo.description}</Text>
          </>
        ) : null}

        <Text style={styles.h2}>Anweisungen und Prüfschritte</Text>
        {d.procedures.length === 0 ? <Text style={styles.muted}>Keine Anweisungen.</Text> : null}
        {d.procedures.map((p) => (
          <View key={p.id} wrap>
            <Text style={styles.h3}>{p.name}{p.is_release ? " (Freigabe)" : ""}</Text>
            {d.steps.filter((s) => s.procedure_id === p.id).map((s, i) => {
              const by = s.completed_by ? names.get(s.completed_by) : null;
              const img = s.photo_url ? d.images.get(s.photo_url) : s.signature_url ? d.images.get(s.signature_url) : null;
              let result = "–";
              if (s.field_type === "check" && s.check_result) result = checkResultLabels[s.check_result as CheckResult];
              if (s.field_type === "number" && s.number_value !== null) result = `${String(s.number_value).replace(".", ",")}${s.unit ? ` ${s.unit}` : ""}`;
              if (s.field_type === "text") result = s.text_value ?? "–";
              if (s.field_type === "photo") result = s.photo_url ? (img ? "" : "Foto vorhanden") : "–";
              if (s.field_type === "signature") result = s.signature_url ? `Unterschrieben von ${names.get(s.signed_by ?? "") ?? "–"}, ${s.signed_at ? formatDateTime(s.signed_at) : ""}` : "nicht unterschrieben";
              return (
                <View key={s.id} style={styles.row} wrap={false}>
                  <Text style={{ width: 18 }}>{i + 1}.</Text>
                  <View style={{ flex: 1 }}>
                    <Text>{s.title}{s.required ? "" : " (optional)"}</Text>
                    {img ? (
                      // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
                      <Image src={img} style={s.field_type === "signature" ? styles.signature : styles.photo} />
                    ) : null}
                  </View>
                  <View style={{ width: 170 }}>
                    <Text style={s.check_result === "ok" ? styles.ok : s.check_result === "not_ok" ? styles.bad : {}}>{result}</Text>
                    {by && s.completed_at ? <Text style={styles.muted}>{by} · {formatDateTime(s.completed_at)}</Text> : null}
                  </View>
                </View>
              );
            })}
          </View>
        ))}

        <Text style={styles.h2}>Ersatzteile</Text>
        <Text style={styles.muted}>Keine Ersatzteile gebucht.</Text>

        <Text style={styles.h2}>Zeiten</Text>
        {d.times.length === 0 ? <Text style={styles.muted}>Keine Zeiten gebucht.</Text> : (
          <View>
            <View style={styles.head}>
              <Text style={{ flex: 1 }}>Person</Text>
              <Text style={{ width: 120 }}>Von</Text>
              <Text style={{ width: 120 }}>Bis</Text>
              <Text style={{ width: 60 }}>Quelle</Text>
              <Text style={{ width: 60, textAlign: "right" }}>Dauer</Text>
            </View>
            {d.times.map((t, i) => (
              <View key={i} style={styles.row}>
                <Text style={{ flex: 1 }}>{names.get(t.user_id) ?? "–"}</Text>
                <Text style={{ width: 120 }}>{formatDateTime(t.started_at)}</Text>
                <Text style={{ width: 120 }}>{formatDateTime(t.ended_at)}</Text>
                <Text style={{ width: 60 }}>{timeEntrySourceLabels[t.source]}</Text>
                <Text style={{ width: 60, textAlign: "right" }}>{formatMinutes(t.minutes)}</Text>
              </View>
            ))}
            <View style={[styles.row, { fontFamily: "Helvetica-Bold" }]}>
              <Text style={{ flex: 1 }}>Summe</Text>
              <Text style={{ width: 60, textAlign: "right" }}>{formatMinutes(totalMinutes)}</Text>
            </View>
          </View>
        )}

        {d.notes.length ? (
          <>
            <Text style={styles.h2}>Notizen</Text>
            {d.notes.map((n, i) => (
              <View key={i} style={{ marginBottom: 4 }}>
                <Text style={styles.muted}>{names.get(n.created_by ?? "") ?? "–"} · {formatDateTime(n.created_at)}</Text>
                <Text>{n.body}</Text>
              </View>
            ))}
          </>
        ) : null}

        <View style={styles.footer} fixed>
          <Text>{wo.number} · erstellt {formatDateTime(new Date())}</Text>
          <Text render={({ pageNumber, totalPages }) => `Seite ${pageNumber} von ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function renderWorkOrderReport(supabase: Client, id: string): Promise<{ pdf: Buffer; number: string } | null> {
  const d = await loadReportData(supabase, id);
  if (!d) return null;
  return { pdf: await renderToBuffer(<WorkOrderReport d={d} />), number: d.wo.number };
}

export const reportFileName = (number: string) => `Auftragsbericht-${number}.pdf`;

/**
 * W7: renders the report of a finished order, stores it in the workspace bucket, sets
 * `report_pdf_url` and lists it under the order's files. Failures are logged, never thrown:
 * the report can be produced again from the detail page.
 */
export async function storeWorkOrderReport(supabase: Client, id: string): Promise<string | null> {
  try {
    const { data: wo } = await supabase.from("work_orders").select("workspace_id, status").eq("id", id).single();
    if (!wo || wo.status !== "done") return null;
    const rendered = await renderWorkOrderReport(supabase, id);
    if (!rendered) return null;
    const name = reportFileName(rendered.number);
    const path = `${wo.workspace_id}/work-orders/${id}/report/${Date.now()}-${name}`;
    const up = await supabase.storage.from(FILES_BUCKET).upload(path, new Blob([new Uint8Array(rendered.pdf)], { type: "application/pdf" }), {
      contentType: "application/pdf",
    });
    if (up.error) throw up.error;
    const { error } = await supabase.rpc("set_work_order_report", { p_work_order_id: id, p_path: path });
    if (error) throw error;
    await supabase.from("attachments").insert({
      workspace_id: wo.workspace_id, entity_type: "work_order", entity_id: id, file_url: path,
      file_name: name, mime: "application/pdf", size: rendered.pdf.length,
    });
    return path;
  } catch (e) {
    console.error("work order report failed", e);
    return null;
  }
}
