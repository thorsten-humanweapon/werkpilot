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
pnpm db:test                               # pgTAP: RLS-Mandantentrennung, Anlagen-Regeln
pnpm e2e                                   # Playwright: Login, Mandantentrennung, Anlagen, QR-Meldungen
pnpm db:types                              # DB-Typen nach Schemaänderung neu erzeugen
```

## Anlagen (M1)

- `/assets`: hierarchische Liste (Standort > Halle > Linie > Maschine) zum Aufklappen; Suche/Filter zeigen eine flache, seitenweise Liste. Spalten wählbar.
- `/assets/[id]`: Lebenslaufakte mit Tabs (Übersicht, Lageplan bei Standorten, Untergeordnete Anlagen, Notizen, Aktivitäten, QR-Code; die übrigen Tabs füllen sich ab M2).
- Lageplan: Bild hochladen, Pins per „Pins bearbeiten“ platzieren und verschieben; Pin-Farbe = Status.
- QR-Code: `/assets/[id]/qr-label` liefert ein PDF-Etikett 100 × 50 mm, `?scope=subtree` alle untergeordneten Anlagen. Die gedruckte Adresse kommt aus `NEXT_PUBLIC_APP_URL` (sonst die aktuelle Adresse).
- Globale Suche: ⌘K / Strg+K (Postgres-Volltextsuche, deutsch).
- CSV-Import: `/assets/import` (Vorlage dort herunterladbar), Semikolon oder Komma, atomar über `import_assets()`.
- Bilder liegen im privaten Storage-Bucket `workspace-files` unter `{workspace_id}/…`.

## Meldungen & öffentliche QR-Seite (M2)

- `/qr/[token]` (P1): öffentliche Anlagenseite ohne Login, mobil optimiert → „Meldung erstellen“.
- `/public/assets/[id]/request?token=…` (P2): Meldeformular mit Anlagenstatus, Fehlertypen (mit Erklärtext), Beschreibung (Tippen oder Spracheingabe, Zähler x/1000), bis zu 3 Fotos/Videos à 20 MB, E-Mail (optional, unter Einstellungen auf Pflicht schaltbar), Datenschutzhinweis. Danach Bestätigungsseite mit Meldungsnummer.
- Der Browser des Melders spricht nur mit der Web-App (`/public/work-requests`), die an die Edge Function `public-work-request` weiterreicht. Dort: Rate-Limit pro IP (5 in 10 min, IP nur als Hash gespeichert) und pro QR-Token (30 pro Stunde), Honeypot-Feld statt Captcha, Upload in den privaten Bucket. Limits per Function-Secret `PUBLIC_REQUEST_LIMIT_PER_IP` / `PUBLIC_REQUEST_LIMIT_PER_TOKEN` änderbar.
- `/requests` (S2): Liste „Alle neuen Meldungen“ (neueste oben, „Steht“ rot hinterlegt), Filter Neu/Genehmigt/Abgelehnt/Erledigt/Alle, Suche. Detail-Panel mit Fotos/Videos und „Auftrag aus Meldung“: vorbefüllt (Betreff aus erstem Satz, Typ Reparatur, Priorität aus Anlagenstatus + Kritikalität, Gruppe der Anlage). **Genehmigen** erzeugt atomar den Auftrag (`WO-…`) und setzt den Anlagenstatus (steht/eingeschränkt), **Ablehnen** braucht einen Grund. Nur Planer und Admins prüfen.
- Eingeloggte Nutzer melden über `/requests/new` (auch aus dem Anlagen-Tab „Meldungen“).
- Handy im WLAN: `NEXT_PUBLIC_APP_URL=http://<IP-des-Rechners>:3000` in `apps/web/.env.local`, dann zeigen QR-Codes diese Adresse. Supabase muss dafür nicht im WLAN erreichbar sein.
- Neue Edge Functions werden beim `supabase start` geladen: nach dem Update einmal `pnpm db:stop && pnpm db:start`.

## Aufträge & Anweisungen (M3)

- `/work-orders` (S3): Liste mit Filtern (Offen & in Arbeit, Offen, In Arbeit, Überfällig, Durchgeführt, Abgebrochen, Alle), „Nur meine“, Suche, Seiten 20/50/100; überfällige Termine rot. Planer/Admins legen Aufträge manuell an (`/work-orders/new`, auch aus dem Anlagen-Tab „Aufträge“).
- `/work-orders/[id]` (S4): Kopf mit Stoppuhr und Start / Pause / Fortsetzen / Abschließen, Tabs Allgemein, Arbeit (Anweisungen, Notizen, Dateien), Ersatzteile (ab M4), Zeiten (Stoppuhr + manuelle Buchung, Arbeitskosten), Aktivitäten.
- Anweisungen: Vorlage anhängen (Auswahl mit Vorschau aller Schritte), sortieren, entfernen. Schritte: Prüfung OK / Nicht OK / N/A, Messwert mit Einheit, Text, Foto, Unterschrift (Finger/Maus). Ausfüllen erst nach „Start“. Freigabe-Checklisten (`is_release`) bleiben gesperrt, bis alle anderen Anweisungen erledigt sind.
- Abschluss-Automatik: Mit der Unterschrift der Freigabe (oder „Abschließen“ ohne Freigabe) wird der Auftrag durchgeführt, die Stoppuhr bucht die Zeit, die Anlage geht auf „In Betrieb“ (außer ein anderer offener Auftrag meldet sie noch als angehalten/eingeschränkt), die Meldung wird „Erledigt“ und der PDF-Bericht landet unter „Dateien“ (`/work-orders/[id]/report`).
- Techniker bearbeiten Aufträge, denen sie persönlich oder über die Gruppe zugewiesen sind (oder nicht zugewiesene). Planer/Admins bearbeiten alles und brechen ab; nur Admins öffnen durchgeführte Aufträge wieder.
- `/templates` (S12): Anweisungsvorlagen `PR-001 …` mit Editor (Schritte, Feldtyp, Einheit, Pflicht, Reihenfolge, Freigabe-Checkliste mit Pflicht-Unterschrift).
- Status, Stoppuhr und Schrittergebnisse ändern sich nur über SQL-Funktionen (`start_work_order`, `save_procedure_step`, `complete_work_order` …), die Rechte und Regeln prüfen.

## Mandanten & Rechte

- Jede mandantenbezogene Tabelle hat `workspace_id`; RLS lässt nur Zeilen des eigenen Workspace zu (`app_workspace_id()`).
- Selbst-Registrierung legt einen neuen Workspace an (Nutzer wird Admin). Einladungen in einen bestehenden Workspace setzen `workspace_id`/`role` in den App-Metadaten (nur mit Service-Role möglich), nie über Nutzer-Metadaten.
- Anlagen und Anlagentypen pflegen Admins und Planer; Techniker lesen Anlagen und schreiben Notizen.
- Admins verwalten Gruppen und Mitglieder; Techniker dürfen nur eigenen Namen/Berufsbezeichnung ändern, nicht Rolle oder Stundensatz.
- Alle Änderungen an den Tabellen landen im `activity_log`; lesbare Nummern kommen aus `next_number(entity)`.
