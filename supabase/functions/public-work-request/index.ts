// Edge Function `public-work-request` (SPEC W5): the only public entry point for anonymous reporters.
//
//   GET  ?token=…            → asset summary for the QR page (P1)
//   GET  ?token=…&image=1    → the asset image (private storage, streamed)
//   POST multipart/form-data → create a work request (P2) incl. photos/videos
//
// No user session: the QR token is the credential. Rate limit per IP hash and per token, honeypot
// field instead of a captcha, max. 20 MB per file. Runs with the service role; nothing is exposed
// to the anon key directly. Dependency-free (plain fetch against PostgREST and Storage).

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const IP_SALT = Deno.env.get("PUBLIC_REQUEST_IP_SALT") ?? SERVICE_KEY;
const LIMIT_PER_IP = Number(Deno.env.get("PUBLIC_REQUEST_LIMIT_PER_IP") ?? "5");
const LIMIT_PER_TOKEN = Number(Deno.env.get("PUBLIC_REQUEST_LIMIT_PER_TOKEN") ?? "30");

const BUCKET = "workspace-files";
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 3;
const TOKEN_PATTERN = /^[A-Za-z0-9]{16}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FILE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-werkpilot-client-ip",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

const serviceHeaders = { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` };

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<{ data?: T; error?: { code?: string; message?: string } }> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { ...serviceHeaders, "content-type": "application/json" },
    body: JSON.stringify(args),
  });
  const body = await res.json().catch(() => null);
  return res.ok ? { data: body as T } : { error: body ?? { message: res.statusText } };
}

type PublicAsset = {
  id: string;
  number: string;
  name: string;
  status: "in_operation" | "restricted" | "stopped";
  image_url: string | null;
  workspace_name: string;
  email_required: boolean;
};

async function loadAsset(token: string): Promise<PublicAsset | null> {
  if (!TOKEN_PATTERN.test(token)) return null;
  const { data } = await rpc<PublicAsset[]>("public_asset_by_token", { p_token: token });
  return data?.[0] ?? null;
}

function isStoragePath(value: string): boolean {
  return !value.startsWith("/") && !/^https?:\/\//.test(value);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Client IP: set by the web app's proxy route, else the first X-Forwarded-For entry. */
function clientIp(req: Request): string {
  const fromApp = req.headers.get("x-werkpilot-client-ip")?.trim();
  if (fromApp) return fromApp;
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

async function handleGet(url: URL): Promise<Response> {
  const asset = await loadAsset(url.searchParams.get("token") ?? "");
  if (!asset) return json({ error: "not_found" }, 404);

  if (url.searchParams.get("image")) {
    if (!asset.image_url || !isStoragePath(asset.image_url)) return json({ error: "not_found" }, 404);
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${asset.image_url}`, { headers: serviceHeaders });
    if (!res.ok || !res.body) return json({ error: "not_found" }, 404);
    return new Response(res.body, {
      headers: {
        ...corsHeaders,
        "content-type": res.headers.get("content-type") ?? "application/octet-stream",
        "cache-control": "public, max-age=300",
      },
    });
  }

  const { image_url, ...rest } = asset;
  return json({
    asset: {
      ...rest,
      image: image_url ? (isStoragePath(image_url) ? "stored" : image_url) : null,
    },
  });
}

async function handlePost(req: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: "invalid", field: "form" }, 400);
  }
  const str = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };

  const token = str("token");
  const assetId = str("asset_id");
  if (!TOKEN_PATTERN.test(token) || (assetId && !UUID_PATTERN.test(assetId))) return json({ error: "not_found" }, 404);

  // Honeypot: bots fill every field. Pretend success, store nothing.
  if (str("website").trim() !== "") return json({ ok: true, number: null });

  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_FILES) return json({ error: "too_many_files" }, 400);
  for (const f of files) {
    if (f.size > MAX_FILE_BYTES) return json({ error: "file_too_large", file: f.name }, 400);
    if (!FILE_TYPES[f.type]) return json({ error: "file_type", file: f.name }, 400);
  }

  const { data, error } = await rpc<{ id: string; number: string; workspace_id: string }[]>("submit_public_work_request", {
    p_token: token,
    p_asset_id: assetId || null,
    p_ip_hash: await sha256Hex(`${IP_SALT}:${clientIp(req)}`),
    p_reported_asset_status: str("reported_asset_status"),
    p_failure_types: form.getAll("failure_types").filter((v): v is string => typeof v === "string"),
    p_description: str("description"),
    p_email: str("email"),
    p_limit_per_ip: LIMIT_PER_IP,
    p_limit_per_token: LIMIT_PER_TOKEN,
  });
  if (error || !data?.[0]) {
    switch (error?.code) {
      case "P0002":
        return json({ error: "not_found" }, 404);
      case "54000":
        return json({ error: "rate_limited" }, 429);
      case "22023":
      case "23514":
        return json({ error: "invalid", message: error.message }, 400);
      default:
        console.error("submit_public_work_request failed", error);
        return json({ error: "server" }, 500);
    }
  }
  const request = data[0];

  // Attachments: upload each file below {workspace}/work-requests/{request}/ and register it.
  let failedUploads = 0;
  for (const f of files) {
    const path = `${request.workspace_id}/work-requests/${request.id}/${crypto.randomUUID()}.${FILE_TYPES[f.type]}`;
    const up = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`, {
      method: "POST",
      headers: { ...serviceHeaders, "content-type": f.type, "x-upsert": "false" },
      body: f.stream(),
    });
    if (!up.ok) {
      failedUploads++;
      console.error("upload failed", up.status, await up.text().catch(() => ""));
      continue;
    }
    const ins = await fetch(`${SUPABASE_URL}/rest/v1/attachments`, {
      method: "POST",
      headers: { ...serviceHeaders, "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify({
        workspace_id: request.workspace_id,
        entity_type: "work_request",
        entity_id: request.id,
        file_url: path,
        file_name: (f.name || `datei.${FILE_TYPES[f.type]}`).slice(0, 255),
        mime: f.type,
        size: f.size,
        created_by: null,
      }),
    });
    if (!ins.ok) {
      failedUploads++;
      console.error("attachment insert failed", ins.status, await ins.text().catch(() => ""));
    }
  }

  return json({ ok: true, number: request.number, failed_uploads: failedUploads }, 201);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  try {
    if (req.method === "GET") return await handleGet(new URL(req.url));
    if (req.method === "POST") return await handlePost(req);
    return json({ error: "method_not_allowed" }, 405);
  } catch (e) {
    console.error(e);
    return json({ error: "server" }, 500);
  }
});
