import { AppShell } from "@/components/layout/app-shell";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, workspace } = await getSession();
  const supabase = await createClient();
  const { count: newRequests } = await supabase
    .from("work_requests")
    .select("id", { count: "exact", head: true })
    .eq("status", "new");
  return (
    <AppShell
      workspaceName={workspace.name}
      fullName={profile.full_name}
      role={profile.role}
      badges={{ requests: newRequests ?? 0 }}
    >
      {children}
    </AppShell>
  );
}
