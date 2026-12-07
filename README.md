# Werkpilot

Instandhaltungs-App (CMMS) mit KI-Assistent – Web + Mobile. Vorgabe: [`docs/SPEC.md`](docs/SPEC.md).

## Aufbau

```
apps/web        Next.js 15 (App Router), Tailwind, next-intl
apps/mobile     Expo (SDK 58) + Expo Router, i18next
packages/shared Typen, Zod-Schemas, Rollen/Rechte, Formatierung, DB-Typen
packages/ui-tokens  Farben, Abstände, Statusfarben (web + mobile)
packages/ai     KI-Agent (ab M7)
supabase/       Migrationen inkl. RLS, Seed, pgTAP-Tests
```

## Lokal starten

Voraussetzungen: Node 22, pnpm 10, Docker.

```bash
pnpm install
pnpm db:start            # Supabase lokal (Migrationen + Seed)
cp apps/web/.env.example apps/web/.env.local        # PUBLISHABLE_KEY (sb_publishable_…) aus `pnpm exec supabase status` eintragen
cp apps/mobile/.env.example apps/mobile/.env.local
pnpm --filter @werkpilot/web dev     # http://localhost:3000
pnpm --filter @werkpilot/mobile start  # Expo Go: QR-Code scannen
```

Auf einem echten Handy in `apps/mobile/.env.local` statt `127.0.0.1` die LAN-IP des Rechners eintragen.

### Demo-Zugänge (Passwort `werkpilot123`)

| E-Mail | Rolle | Workspace |
|---|---|---|
| leitung@demo.werkpilot.local | Admin (Instandhaltungsleitung) | Demo Getränke GmbH |
| mechaniker1@demo.werkpilot.local | Techniker | Demo Getränke GmbH |
| mechaniker3@demo.werkpilot.local | Planer | Demo Getränke GmbH |
| elektriker1@demo.werkpilot.local | Techniker | Demo Getränke GmbH |
| admin@fremdfirma.werkpilot.local | Admin | Fremdfirma AG (zum Prüfen der Mandantentrennung) |

## Prüfen

```bash
pnpm lint && pnpm typecheck && pnpm test   # ESLint, tsc, Vitest + Jest
pnpm db:test                               # pgTAP: RLS-Mandantentrennung
pnpm e2e                                   # Playwright: Login + Mandantentrennung im Web
pnpm db:types                              # DB-Typen nach Schemaänderung neu erzeugen
```

## Mandanten & Rechte

- Jede mandantenbezogene Tabelle hat `workspace_id`; RLS lässt nur Zeilen des eigenen Workspace zu (`app_workspace_id()`).
- Selbst-Registrierung legt einen neuen Workspace an (Nutzer wird Admin). Einladungen in einen bestehenden Workspace setzen `workspace_id`/`role` in den App-Metadaten (nur mit Service-Role möglich), nie über Nutzer-Metadaten.
- Admins verwalten Gruppen und Mitglieder; Techniker dürfen nur eigenen Namen/Berufsbezeichnung ändern, nicht Rolle oder Stundensatz.
- Alle Änderungen an den Tabellen landen im `activity_log`; lesbare Nummern kommen aus `next_number(entity)`.
