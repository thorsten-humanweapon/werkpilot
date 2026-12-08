import { renderToBuffer } from "@react-pdf/renderer";
import { appBaseUrl } from "@/lib/files";
import { QrLabelDocument, type LabelAsset } from "@/lib/qr-label";
import { createClient } from "@/lib/supabase/server";

/** QR label(s) as PDF: `?scope=subtree` prints the asset and all of its descendants. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const subtree = new URL(request.url).searchParams.get("scope") === "subtree";
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Unauthorized", { status: 401 });

  let assets: LabelAsset[] = [];
  if (subtree) {
    const { data } = await supabase.rpc("asset_subtree", { p_asset_id: id });
    assets = data ?? [];
  } else {
    const { data } = await supabase.from("assets").select("number, name, qr_token").eq("id", id).maybeSingle();
    assets = data ? [data] : [];
  }
  if (assets.length === 0) return new Response("Not found", { status: 404 });

  const doc = await QrLabelDocument({ assets, baseUrl: await appBaseUrl() });
  const pdf = await renderToBuffer(doc);
  const filename = `qr-etikett-${assets[0]!.number.replace(/[^A-Za-z0-9_-]/g, "_")}${subtree ? "-alle" : ""}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
