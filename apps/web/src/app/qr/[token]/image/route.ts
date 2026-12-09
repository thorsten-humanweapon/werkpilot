import { functionHeaders, publicRequestFunctionUrl } from "@/lib/public-requests";

/** Streams the asset image for the public QR page (the storage bucket itself is private). */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9]{16}$/.test(token)) return new Response("Not found", { status: 404 });
  const res = await fetch(`${publicRequestFunctionUrl}?token=${encodeURIComponent(token)}&image=1`, {
    headers: functionHeaders,
    cache: "no-store",
  });
  if (!res.ok || !res.body) return new Response("Not found", { status: 404 });
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "application/octet-stream",
      "cache-control": "public, max-age=300",
    },
  });
}
