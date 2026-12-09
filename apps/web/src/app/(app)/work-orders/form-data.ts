import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@werkpilot/shared";

/** Options for the work order form: assets, groups and people of the workspace. */
export async function loadFormOptions(supabase: SupabaseClient<Database>) {
  const [{ data: assets }, { data: groups }, { data: people }] = await Promise.all([
    supabase.from("assets").select("id, number, name").order("number"),
    supabase.from("user_groups").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name, job_title").order("full_name"),
  ]);
  return {
    assets: (assets ?? []).map((a) => ({ id: a.id, label: `${a.number} · ${a.name}` })),
    groups: (groups ?? []).map((g) => ({ id: g.id, label: g.name })),
    people: (people ?? []).map((p) => ({ id: p.id, label: p.full_name, hint: p.job_title })),
  };
}
