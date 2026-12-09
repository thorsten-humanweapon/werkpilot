import { brand } from "@werkpilot/shared";

/** Minimal mobile-first frame for the public QR pages (no navigation, no login). */
export function PublicShell({ workspaceName, children }: { workspaceName?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-12 max-w-xl items-center justify-between px-4 text-sm">
          <span className="font-semibold text-primary-900">{workspaceName ?? brand.name}</span>
          <span className="text-xs text-neutral-400">{brand.name}</span>
        </div>
      </header>
      <main className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-6">{children}</main>
    </div>
  );
}

export function PublicNotFound({ title, text }: { title: string; text: string }) {
  return (
    <PublicShell>
      <section className="rounded-lg border border-neutral-200 bg-white p-6 text-center" data-testid="public-not-found">
        <h1 className="text-lg font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-neutral-600">{text}</p>
      </section>
    </PublicShell>
  );
}
