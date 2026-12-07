"use client";
import { useState } from "react";
import type { Role } from "@werkpilot/shared";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { AiPanel } from "./ai-panel";

type Props = {
  children: React.ReactNode;
  workspaceName: string;
  fullName: string;
  role: Role;
};

export function AppShell({ children, ...user }: Props) {
  const [aiOpen, setAiOpen] = useState(false);
  return (
    <div className="flex h-screen min-w-[1024px]">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar {...user} aiOpen={aiOpen} onToggleAi={() => setAiOpen((v) => !v)} />
        <div className="flex min-h-0 flex-1">
          <main className="min-w-0 flex-1 overflow-y-auto p-6">{children}</main>
          {aiOpen ? <AiPanel onClose={() => setAiOpen(false)} /> : null}
        </div>
      </div>
    </div>
  );
}
