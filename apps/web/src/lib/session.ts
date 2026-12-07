import { cache } from "react";
import { redirect } from "next/navigation";
import type { Profile, Workspace } from "@werkpilot/shared";
import { createClient } from "@/lib/supabase/server";

export type Session = {
  userId: string;
  email: string;
  profile: Profile;
  workspace: Workspace;
};

/** Loads the signed-in user's profile + workspace (RLS-scoped). Redirects to /login if absent. */
export const getSession = cache(async (): Promise<Session> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile) redirect("/login");
  const { data: workspace } = await supabase
    .from("workspaces")
    .select("*")
    .eq("id", profile.workspace_id)
    .single();
  if (!workspace) redirect("/login");

  return {
    userId: user.id,
    email: user.email ?? "",
    profile: { ...profile, hourly_rate: profile.hourly_rate === null ? null : Number(profile.hourly_rate) },
    workspace: { ...workspace, default_hourly_rate: Number(workspace.default_hourly_rate) },
  };
});
