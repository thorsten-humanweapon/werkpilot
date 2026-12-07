import { AppShell } from "@/components/layout/app-shell";
import { getSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, workspace } = await getSession();
  return (
    <AppShell workspaceName={workspace.name} fullName={profile.full_name} role={profile.role}>
      {children}
    </AppShell>
  );
}
