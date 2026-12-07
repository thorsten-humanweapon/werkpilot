"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@werkpilot/shared";
import { supabaseAnonKey, supabaseUrl } from "@/lib/env";

export function createClient() {
  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
}
