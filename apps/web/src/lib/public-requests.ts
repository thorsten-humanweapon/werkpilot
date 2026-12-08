import "server-only";
import type { AssetStatus } from "@werkpilot/shared";
import { supabaseAnonKey, supabaseUrl } from "@/lib/env";

/**
 * Server-side client for the Edge Function `public-work-request` (SPEC W5).
 * The browser of an anonymous reporter only ever talks to this web app, which forwards
 * to the function. So a phone in the Wi-Fi only needs to reach the web app.
 */
export const publicRequestFunctionUrl = `${process.env.SUPABASE_FUNCTIONS_URL ?? `${supabaseUrl}/functions/v1`}/public-work-request`;

export const functionHeaders: Record<string, string> = supabaseAnonKey ? { apikey: supabaseAnonKey } : {};

export type PublicAsset = {
  id: string;
  number: string;
  name: string;
  status: AssetStatus;
  workspace_name: string;
  email_required: boolean;
  /** "stored" = private storage image (served via /qr/[token]/image), URL, or null. */
  image: string | null;
};

export async function fetchPublicAsset(token: string): Promise<PublicAsset | null> {
  if (!/^[A-Za-z0-9]{16}$/.test(token)) return null;
  const res = await fetch(`${publicRequestFunctionUrl}?token=${encodeURIComponent(token)}`, {
    headers: functionHeaders,
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`public-work-request: ${res.status}`);
  const body = (await res.json()) as { asset: PublicAsset };
  return body.asset;
}

export function publicImageUrl(token: string, asset: PublicAsset): string | null {
  if (!asset.image) return null;
  return asset.image === "stored" ? `/qr/${token}/image` : asset.image;
}

/** Client IP for the rate limit: first X-Forwarded-For entry or X-Real-IP. */
export function clientIpFrom(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "unknown";
}
