import { NextResponse } from "next/server";
import { checkRequestFiles, parseWorkRequestForm } from "@werkpilot/shared";
import { clientIpFrom, functionHeaders, publicRequestFunctionUrl } from "@/lib/public-requests";

/**
 * POST from the public request form (P2). Validates like the form, then forwards the multipart body
 * to the Edge Function, which rate-limits, stores the request and uploads the files.
 */
export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const fileError = checkRequestFiles(files);
  if (fileError) return NextResponse.json({ error: "invalid", fieldErrors: { files: fileError } }, { status: 400 });

  // Honeypot filled → let the function answer (it pretends success and stores nothing).
  if (String(form.get("website") ?? "") === "") {
    const parsed = parseWorkRequestForm(form);
    if (!parsed.success) return NextResponse.json({ error: "invalid", fieldErrors: parsed.fieldErrors }, { status: 400 });
  }

  const forward = new FormData();
  for (const key of ["token", "asset_id", "reported_asset_status", "description", "email", "website"]) {
    const v = form.get(key);
    if (typeof v === "string") forward.set(key, v);
  }
  for (const v of form.getAll("failure_types")) if (typeof v === "string") forward.append("failure_types", v);
  for (const f of files) forward.append("files", f, f.name);

  const res = await fetch(publicRequestFunctionUrl, {
    method: "POST",
    headers: { ...functionHeaders, "x-werkpilot-client-ip": clientIpFrom(request.headers) },
    body: forward,
  });
  const body = await res.json().catch(() => ({ error: "server" }));
  return NextResponse.json(body, { status: res.status });
}
