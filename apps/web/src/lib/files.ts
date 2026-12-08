import "server-only";
import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@werkpilot/shared";

export const FILES_BUCKET = "workspace-files";
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

/** Stored file references are either app-relative/absolute URLs (seed) or storage object paths. */
export function isStoragePath(value: string): boolean {
  return !value.startsWith("/") && !/^https?:\/\//.test(value);
}

/** Resolves a stored file reference to a URL the browser can load (signed for storage objects). */
export async function resolveFileUrl(
  supabase: SupabaseClient<Database>,
  value: string | null | undefined,
): Promise<string | null> {
  if (!value) return null;
  if (!isStoragePath(value)) return value;
  const { data } = await supabase.storage.from(FILES_BUCKET).createSignedUrl(value, 60 * 60);
  return data?.signedUrl ?? null;
}

export type UploadResult = { path: string } | { error: "upload" | "fileTooLarge" | "fileType" };

/** Uploads an image below `{workspace}/{folder}/` (storage RLS checks the workspace segment). */
export async function uploadImage(
  supabase: SupabaseClient<Database>,
  workspaceId: string,
  folder: string,
  file: File,
): Promise<UploadResult> {
  if (file.size > MAX_UPLOAD_BYTES) return { error: "fileTooLarge" };
  const ext = IMAGE_TYPES[file.type];
  if (!ext) return { error: "fileType" };
  const path = `${workspaceId}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(FILES_BUCKET).upload(path, file, { contentType: file.type });
  return error ? { error: "upload" } : { path };
}

export async function removeStoredFile(supabase: SupabaseClient<Database>, value: string | null | undefined) {
  if (value && isStoragePath(value)) await supabase.storage.from(FILES_BUCKET).remove([value]);
}

/** Base URL for links printed on QR labels: NEXT_PUBLIC_APP_URL or the current request's origin. */
export async function appBaseUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
