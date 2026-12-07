# SPEC – Instandhaltungs-App mit KI-Assistent (Web + Mobile MVP)

> **Für Claude Code:** Dieses Dokument ist die einzige Quelle der Wahrheit für den Bau des MVP.
> Arbeite die Meilensteine in Abschnitt 12 der Reihe nach ab. Nach jedem Meilenstein müssen die
> Akzeptanzkriterien erfüllt sein, bevor der nächste beginnt. Code, Bezeichner und DB-Felder auf Englisch,
> UI-Texte auf Deutsch (i18n-fähig, `de` als Default).

**Arbeitstitel:** `Werkpilot` (frei umbenennbar, nur in `packages/shared/src/brand.ts` gepflegt)

**Quelle der Analyse:** Interaktive Produkttour (Storylane) eines KI-gestützten Instandhaltungssystems (CMMS) mit 6 Kapiteln, 119 Schritten und 75 erfassten Screens.
Übernommen werden **nur Funktionsumfang und Abläufe**. Name, Logo, Farben, UI-Texte und Demo-Daten des Originals werden **nicht** kopiert.

---

## 1. Produktidee in einem Satz

Ein System, in dem ein Produktionsbetrieb alle Anlagen digital führt, Wartung plant, Störungen per QR-Code meldet, Aufträge am Handy (auch offline) abarbeitet, Ersatzteile verwaltet und Kosten/Kennzahlen sieht. Ein KI-Assistent übernimmt Schreibarbeit, Planung und Fehlersuche und **schlägt immer nur vor**. Wirksam wird ein Vorschlag erst nach Freigabe durch einen Menschen.

## 2. Rollen

| Rolle | Plattform | Darf |
|---|---|---|
| **Admin** | Web | alles inkl. Workspace, Nutzer, Gruppen, Stammdaten |
| **Planer / Instandhaltungsleitung** | Web (+ Mobile) | Anlagen, Wartungspläne, Meldungen prüfen, Aufträge anlegen/einplanen, Ersatzteile, Dashboard |
| **Techniker** | Mobile (+ Web) | eigene/zugewiesene Aufträge bearbeiten, Anweisungen ausfüllen, Zeit buchen, Teile entnehmen, Meldungen erstellen, KI nutzen |
| **Melder (anonym)** | Öffentliche Web-Seite via QR | nur Störmeldung für genau eine Anlage absenden, **ohne Login** |

Nutzergruppen (z. B. „Mechanik“, „Elektrik“) sind Teams, denen Aufträge und Anlagen zugeordnet werden. Nutzer haben eine Berufsbezeichnung (Mechaniker, Elektriker, Instandhalter) und einen Stundensatz.

## 3. Plattformen & Tech-Stack (verbindlich)

**Monorepo mit pnpm + Turborepo:**

```
apps/
  web/        Next.js 15 (App Router), TypeScript, Tailwind, shadcn/ui
  mobile/     Expo (React Native), Expo Router, TypeScript
packages/
  shared/     Typen, Zod-Schemas, Enums, Domänenlogik (Statusübergänge, Fälligkeitsberechnung, KPI-Formeln)
  ai/         KI-Agent: Tool-Definitionen, Prompts, Proposal-Typen (von web + Edge Functions genutzt)
  ui-tokens/  Farben, Abstände, Statusfarben (gemeinsam für web + mobile)
supabase/
  migrations/ SQL-Migrationen inkl. RLS
  functions/  Edge Functions (public-work-request, ai-chat, plan-scheduler, shift-report)
  seed.sql
```

- **Backend:** Supabase (Postgres, Auth, Storage, Row Level Security, Edge Functions, pg_cron). Region **EU (Frankfurt)**.
- **Datenzugriff:** `@supabase/supabase-js` + TanStack Query (web + mobile).
- **Mobile offline:** TanStack Query mit persistiertem Cache (`@tanstack/query-async-storage-persister`) und einer **Offline-Mutation-Queue** (Outbox) für Aufträge, Anweisungsergebnisse, Zeitbuchungen und Teileentnahmen. Sync bei Netzrückkehr (`@react-native-community/netinfo`). Konflikt-Regel: *last write wins* pro Feld, plus Eintrag im Aktivitätslog.
- **KI:** Anthropic Claude API mit Tool Use, Modell per ENV `AI_MODEL` (Default `claude-sonnet-5-5`). Aufruf **nur serverseitig** (Edge Function `ai-chat`), nie mit API-Key im Client.
- **Sprache → Text:** Mobile: `expo-speech-recognition` (On-Device). Web: Web Speech API mit Fallback auf Texteingabe.
- **QR:** Generierung `qrcode` (web, PDF-Druck), Scan `expo-camera` (Barcode-Scanner, automatische Erkennung ohne Auslöser).
- **PDF:** Auftragsbericht serverseitig mit `@react-pdf/renderer` in einer Edge Function / Route Handler.
- **Charts:** Recharts (web).
- **Lageplan:** Hallenplan als hochgeladenes Bild, Anlagen als positionierte Pins (x/y in %), kein Kartendienst nötig.
- **Tests:** Vitest (shared/Domänenlogik), Playwright (web E2E für Kern-Flows), Jest + RNTL (mobile, Basis).

## 4. Datenmodell

Alle Tabellen haben `id uuid pk`, `workspace_id uuid fk` (Mandant), `created_at`, `updated_at`, `created_by`. RLS: Zugriff nur innerhalb des eigenen Workspace. Lesbare Nummern pro Workspace über Tabelle `counters (workspace_id, entity, next_value)` und eine SQL-Funktion `next_number(entity)`.

### 4.1 Organisation
- **workspaces**: name, locale, currency (EUR), default_hourly_rate
- **profiles** (1:1 auth.users): full_name, job_title, hourly_rate, role (`admin|planner|technician`), avatar_url
- **user_groups**: name (z. B. Mechanik, Elektrik)
- **user_group_members**: group_id, user_id

### 4.2 Anlagen
- **asset_types**: name (z. B. Standort, Halle, Lager, Linie, Maschine), icon
- **assets**
  - `number` (frei, z. B. `ABF-L1`, eindeutig pro Workspace), `name`
  - `asset_type_id`, `parent_id` (Hierarchie, beliebig tief)
  - `category` (`location|asset`)
  - `status` (`in_operation|restricted|stopped`), UI: In Betrieb / Eingeschränkt / Angehalten
  - `criticality` (1 = Nicht kritisch, 2 = Wichtig, 3 = Kernprozess, 4 = Sicherheit)
  - `responsible_group_id` (wird bei neuen Aufträgen/Plänen vorbefüllt)
  - `manufacturer`, `model`, `serial_number`, `year_built`, `image_url`
  - `floorplan_image_url` (nur für Standorte/Hallen), `floorplan_x`, `floorplan_y` (Position im Plan des Parents, 0–100 %)
  - `qr_token` (zufällig, 16 Zeichen, für öffentliche URL)
  - `custom_fields jsonb`
  - Regel: Anlage mit Kindern kann nicht gelöscht werden.
- **asset_notes**: asset_id, body (Rich Text, @-Mentions), created_by

### 4.3 Meldungen (Work Requests)
- **work_requests**
  - `number` `WR-000001`
  - `asset_id`, `description` (max. 1000 Zeichen), `reported_asset_status` (`running|restricted|stopped`)
  - `failure_types text[]` aus: `mechanical` (Mechanisch), `electrical` (Elektrisch), `software` (Software), `other` (Andere), jeweils mit Erklärtext im UI
  - `status` (`new|approved|rejected|done`)
  - `reporter_email` (optional, per Workspace-Setting Pflichtfeld schaltbar), `reporter_user_id` (null bei anonym)
  - `work_order_id` (gesetzt bei Genehmigung)
  - Anhänge: Fotos/Videos über `attachments`

### 4.4 Aufträge (Work Orders)
- **work_orders**
  - `number` `WO-000001`, `subject`, `description`
  - `type` (`preventive|inspection|repair`): Präventive Wartung / Inspektion / Reparatur
  - `priority` (`low|medium|high|urgent`): Niedrig / Mittel / Hoch / Dringend
  - `status` (`open|in_progress|done|cancelled`)
  - `asset_id`, `assigned_group_id`, `assigned_user_ids uuid[]`
  - `start_date`, `due_date`, `estimated_minutes`
  - `source` (`manual|work_request|maintenance_plan`), `work_request_id`, `maintenance_plan_id`
  - `started_at`, `completed_at`, `timer_running_since` (Stoppuhr)
  - `reported_asset_status` (aus Meldung übernommen)
  - `report_pdf_url`
- **work_order_notes**: work_order_id, body
- **time_entries**: work_order_id, user_id, started_at, ended_at, minutes, source (`timer|manual|ai`)

### 4.5 Anweisungen (Checklisten)
- **procedure_templates**: `number` `PR-001`, name, description, `is_release` (Freigabe-Checkliste)
- **procedure_template_steps**: template_id, position, title, instruction, `field_type` (`check|number|text|photo|signature`), `unit` (bei number), `required bool`
- **work_order_procedures**: work_order_id, name, template_id (nullable), position, `is_release`, `status` (`locked|open|done`)
  - Regel: Eine Prozedur mit `is_release = true` ist `locked`, bis alle anderen Prozeduren des Auftrags `done` sind.
- **work_order_procedure_steps**: Kopie der Template-Schritte + Ergebnis: `check_result` (`ok|not_ok|na`), `number_value`, `text_value`, `photo_url`, `signature_url`, `signed_by`, `signed_at`, `completed_by`, `completed_at`
  - Ausfüllen erst möglich, wenn der Auftrag gestartet ist (Hinweis im UI: „Starte den Auftrag, bevor du die Anweisung ausfüllst“).

### 4.6 Wartungspläne
- **maintenance_plans**
  - `number` `MP-000001`, `name`, `description`, `active`
  - `mode` (`calendar|after_completion`)
    - *Kalenderbasiert:* Aufträge entstehen zu festen Terminen ab Startdatum.
    - *Nach Abschluss:* Der nächste Auftrag entsteht erst, wenn der vorherige erledigt ist; das Intervall zählt ab Abschlussdatum.
  - `start_date`, `end_date` (optional), `interval_value`, `interval_unit` (`days|weeks|months|years`)
  - `lead_time_value`, `lead_time_unit`: Auftrag wird X vor Fälligkeit erzeugt
  - `skip_if_previous_open bool` (nur calendar)
  - `next_due_date`
  - Auftragsvorlage: `wo_subject`, `wo_description`, `wo_type`, `wo_priority`, `wo_group_id`, `wo_user_ids`, `wo_estimated_minutes`, `procedure_template_id`
- **maintenance_plan_assets**: plan_id, asset_id (ein Plan kann mehrere Anlagen haben, max. 350)
- **maintenance_plan_parts**: plan_id, part_id, quantity (werden im erzeugten Auftrag als **geplant** gebucht)
- **Scheduler:** pg_cron ruft stündlich `plan-scheduler` auf. Logik in `packages/shared/src/maintenance/nextDue.ts` (unit-getestet):
  - calendar: Für jede Fälligkeit, deren `due - lead_time <= now`, Auftrag erzeugen (bei `skip_if_previous_open` überspringen, wenn ein vorheriger Auftrag offen ist), dann `next_due_date += interval`.
  - after_completion: Bei Abschluss eines Plan-Auftrags `next_due_date = completed_at + interval`; Erzeugung bei `next_due_date - lead_time <= now`.
  - Plan-Detail zeigt „Zukünftige Aufträge“ (Vorschau der nächsten 3 Termine), „Ausstehende Aufträge“ (offen, überfällige rot) und „Durchgeführte Aufträge“.

### 4.7 Ersatzteile
- **storage_locations**: name, number (z. B. Lager 1 / `LAGER-1`), optional als Asset vom Typ Lager referenzierbar
- **suppliers**: name, website
- **parts**: `number` `ET-1001`, name, reference_number, manufacturer, unit (Stk., kg, l), price, min_stock, order_url, supplier_id, responsible_group_id, image_url
- **part_assets**: part_id, asset_id (Teil passt zu Anlage)
- **part_stock**: part_id, location_id, quantity_on_hand
- **part_transactions** (Historie, unveränderlich): part_id, location_id, `action` (`planned|reserved|withdrawn|added|removed|unplanned`), quantity (signiert), comment, user_id, work_order_id, created_at
- **Abgeleitete Werte** (View `parts_overview`):
  - `available = on_hand - reserved`
  - `planned = Summe offener geplanter Mengen aus offenen Aufträgen`
  - `below_min = available <= min_stock` → rot in Liste
  - „Bestand anfordern“ öffnet `order_url` in neuem Tab.
- Am Auftrag: Teil **planen** (Bedarf, kein Bestandseffekt), **reservieren** (blockiert verfügbaren Bestand), **entnehmen** (reduziert Bestand sofort, wird als „verbaut“ am Auftrag gezeigt).

### 4.8 Querschnitt
- **attachments**: entity_type, entity_id, file_url, file_name, mime, size (Supabase Storage, Bucket pro Workspace)
- **activity_log**: entity_type, entity_id, action, diff jsonb, user_id (für Historie-Tabs „Änderungen“ / „Aktivitäten“)
- **ai_conversations / ai_messages**: user_id, context_entity_type, context_entity_id, messages jsonb
- **ai_proposals**: conversation_id, `kind`, payload jsonb, status (`pending|accepted|rejected`), decided_by, decided_at
- **saved_views**: user_id, page, filters/columns/sort jsonb, is_default

## 5. Kern-Workflows (End-to-End)

### W1 Anlage anlegen (manuell oder per Foto)
1. Anlagenliste → „+“ → Formular (Name, Nummer, Typ, übergeordnete Anlage, Kritikalität, Status, Hersteller, Modell, Seriennr., Baujahr, Bild).
2. **KI-Variante:** Im KI-Panel „/Anlage erstellen“ + Foto vom Typenschild (+ optional Handbuch-PDF). Der Agent extrahiert Hersteller, Modell, Seriennummer und Baujahr und schlägt Anlagentyp und Platz in der Hierarchie vor. Als Ergebnis erscheint eine **Vorschlagskarte** mit allen Feldern und den Buttons Ablehnen und Akzeptieren. Angelegt wird erst bei Akzeptieren.

### W2 Anlage finden und verstehen
- Hierarchische Liste mit Aufklappen (Standort > Halle > Linie > Maschine), Suche nach Name/ID, Filter, Sortierung, Spaltenwahl.
- Hallen-Detail mit **Lageplan**: Pins zeigen Anlagen, Farbe = Status (grün läuft / gelb eingeschränkt / rot steht). Klick auf Pin öffnet Mini-Karte → „Anlage öffnen“.
- **Anlagen-Detail = digitale Lebenslaufakte** mit Tabs: Übersicht (Stammdaten, Status, Kritikalität, Bild, verantwortliche Gruppe), Meldungen, Aufträge, Wartungspläne, Ersatzteile, Dateien, Untergeordnete Anlagen, Notizen, Kosten, Aktivitäten, QR-Code.
- **Globale Suche** (⌘K / Lupe): durchsucht Anlagen, Meldungen, Aufträge, Ersatzteile (Postgres Full Text Search, deutsch).
- **QR-Code-Tab:** Code anzeigen, als PDF-Etikett drucken (Name + Nummer + QR).

### W3 Wiederkehrende Wartung planen
1. Wartungspläne → „Plan anlegen“ → Wizard mit 3 Schritten:
   - **Wiederholung:** Name, Beschreibung, Modus (Kalenderbasiert / Nach Abschluss mit Erklärtext), Startdatum, Enddatum optional, Intervall (Zahl + Einheit), Vorlaufzeit, Option „Erstellung überspringen, wenn vorheriger Auftrag offen“ (nur calendar).
   - **Verknüpfungen:** Anlagen auswählen (Mehrfachauswahl mit Suche, max. 350).
   - **Auftragsvorlage:** Gruppe(n), Person(en), Typ, Priorität, geschätzte Dauer, Beschreibung, Anweisungsvorlage (Auswahl-Modal mit **Vorschau aller Schritte**), Ersatzteile + Menge, Dateien.
2. „Erstellen“ → Plan steht oben in der Liste (Spalten: ID, Name, Modus, Intervall, nächster Fälligkeitstermin, Anlage, aktualisiert am; überfällige Termine rot).

### W4 Aufträge einplanen (Planungsansicht)
- Wochenansicht (Mo–Fr, KW-Anzeige, ±1 Woche, Heute), Zeilen = Personen der gewählten Gruppe (mit Berufsbezeichnung), Zellen = Aufträge als Karten (Betreff + Nummer).
- Seitenleiste **„Ungeplante Aufträge“** (ohne Termin/Person), Suche, ein-/ausblendbar.
- **Drag & Drop** einer Karte auf Person × Tag → Bestätigungsdialog „Änderungen am Auftrag bestätigen?“ mit Vorher/Nachher (Person, Gruppe, Startdatum) und Checkbox „Team benachrichtigen“.
- Auftragsdetail zeigt Herkunft („Wartungsplan: MP-000008“).
- **KI-Variante „/Aufträge einplanen“** (z. B. „für diese Woche, nur Linie 1, berücksichtige Kritikalität und Erfahrung“): Agent liest offene Aufträge, prüft, wer vergleichbare Aufträge an derselben Anlage erledigt hat, prüft Auslastung/Abwesenheiten → Liste von Vorschlägen *(Auftrag – Priorität – Person – Tag – Begründung)*, jeweils einzeln oder „Alle akzeptieren“.

### W5 Störung melden per QR (ohne Login)
1. Scan → öffentliche Seite `/{locale}/qr/{qr_token}`: Anlagenname, Bild, Status, Button „Meldung erstellen“. Kein App-Download, kein Login.
2. Formular `/{locale}/public/assets/{id}/request`: Anlagenstatus (läuft / eingeschränkt / steht), Fehlertyp(en) mit Erklärtexten, Beschreibung (Tippen **oder Spracheingabe**, Zähler x/1000), Foto/Video-Upload, E-Mail (optional/konfigurierbar), Hinweis auf AGB/Datenschutz, „Anfrage senden“.
3. Absenden über Edge Function `public-work-request` (Rate-Limit pro IP + Token, Captcha-frei aber mit Honeypot-Feld, Dateigröße max. 20 MB).
4. Bestätigungsseite.

### W6 Meldung prüfen → Auftrag
1. Liste „Alle neuen Meldungen“ (Spalten: Status, ID, Anlage, Anlagenstatus, Fehlertypen, Beschreibung, Auftrag, Erstellt von, Erstellt am). Neueste oben, „Angehalten“ farblich hervorgehoben.
2. Meldung öffnen → Seitenpanel **„Auftrag aus Meldung“**, von der KI **vorbefüllt**: Betreff, Beschreibung, Typ, Priorität, Gruppe (aus `responsible_group_id` der Anlage).
3. Buttons **Genehmigen** (erzeugt Auftrag, übernimmt gemeldeten Anlagenstatus, setzt Anlagenstatus) oder **Ablehnen** (z. B. Duplikat, mit Grund).

### W7 Auftrag vorbereiten & abarbeiten (Web)
- Auftragsdetail, Tab **Allgemein**: Nummer, Status, Typ, Priorität, Anlage, Meldung, Gruppe, Personen, Start/Fällig, Herkunft.
- Tab **Arbeit**: Beschreibung, Dateien, Notizen, Anweisungen (mehrere, sortierbar), Ersatzteile, Zeiten.
- **„/Auftrag vorbereiten“ (KI):** liest Anlage, ähnliche frühere Aufträge, Ersatzteilbestand und hinterlegte Handbücher. Ergebnis sind Vorschläge: Teil reservieren (mit Lager, Menge, Kommentar inkl. Quelle) und Notiz mit Ursachen, Werkzeug, Arbeitsschritten und Sicherheitshinweisen. Bei „Alle akzeptieren“ werden Reservierung und Notiz gespeichert.
- **Anweisung mit KI erstellen:** Kurzbeschreibung eingeben → KI erzeugt Schritte (Feldtyp check mit OK / Nicht OK / N/A, number, signature …) im Editor. Nachsteuern per Satz („nach dem Entfernen die Riemenscheiben prüfen“) fügt Schritt an der richtigen Stelle ein. „Erstellen“ übernimmt.
- **Vorlage anhängen:** Auswahl-Modal mit Vorschau. Freigabe-Vorlagen (`is_release`) bleiben gesperrt, bis die übrigen Anweisungen erledigt sind.
- **Start** → Status `in_progress`, Stoppuhr läuft. Teile planen, reservieren oder entnehmen.
- **Abschluss:** Wenn alle Pflichtschritte erledigt sind und die Freigabe unterschrieben ist, passiert automatisch:
  - Status `done`, Stoppuhr stoppt, Zeitbuchung wird erzeugt
  - Anlagenstatus geht zurück auf `in_operation`
  - die verknüpfte Meldung wird `done`
  - das **PDF** mit allen Prüfschritten, Messwerten, Teilen, Zeiten und Unterschrift wird erzeugt und als Anhang abgelegt

### W8 Mobile: Auftrag an der Anlage erledigen
1. Suche/Lupe → **QR scannen** (Kamera erkennt automatisch) → Sheet „Anlage erkannt“: *Störung melden* | *Anlage anzeigen*.
2. Anlagen-Detail mobil: Bild, Status, Kerndaten, Tabs (Details / Meldungen & Aufträge / Notizen), offene Aufträge mit Status-Badge.
3. Auftrag öffnen → **Start** (Stoppuhr). Offline-Banner, wenn kein Netz; alles läuft weiter und synchronisiert später.
4. Anweisung Schritt für Schritt: große Buttons ✓ / ✗ / ?, Zahlenfelder mit Einheit, Foto direkt aus Kamera, Unterschrift per Finger.
5. **KI-Knopf** (Floating Button unten rechts) kennt den aktuellen Auftrag. Aktion „Auftrag dokumentieren“ → **Spracheingabe** („Zwei Stunden, alle 12 Dichtungen getauscht, Ventile dicht“) → Transkript erscheint im Eingabefeld → prüfen → senden.
6. Agent erzeugt Vorschlagskarten: Zeitbuchung (Person, von/bis, Dauer), Teileentnahme (Teil, Lager, Menge) und Prüfergebnisse für Anweisungsschritte. „Gebucht ist noch nichts“, bis der Nutzer bestätigt. „Alle akzeptieren“ → Unterschrift → Auftrag `done`.

### W9 Ersatzteile verwalten
- Liste: Name, Nummer, Lieferant, verfügbarer Bestand, geplant, Mindestbestand; **rot** bei Unterschreitung; Suche; CSV-Import.
- Detail: Stammdaten (Nummer, Referenz, Preis, Mindestbestand, Bestelllink, Einheit, Hersteller, Gruppe), Kacheln (Gesamtbestand, verfügbar, geplant, Änderung letzte 14 Tage), Tabs **Inventare** (Bestand je Lagerort, „Aktualisieren“ → Hinzufügen/Entnehmen mit Menge + Kommentar = Wareneingang), **Änderungen** (Historie: Lagerort, Aktion, Änderung, Kommentar, Quelle/Person, Datum), **Anlagen** (passende Anlagen), **Lieferanten**.
- Button „Bestand anfordern“ → externer Bestelllink.
- Benachrichtigung an verantwortliche Gruppe bei Unterschreitung (In-App + E-Mail, MVP: In-App).

### W10 Berichte, Dashboard, KPIs
- **Startseite / Berichte:** „Willkommen zurück, {Vorname}“, **KI-Schichtbericht** für die letzten 12 Stunden (oder frei wählbar): Meldungen (Anzahl, Anteil mit Stillstand, wichtigste), abgeschlossene Aufträge und neue Anlagennotizen. Erzeugt per Edge Function `shift-report`, Cache 15 min. Darunter liegt die Liste „Meine ausstehenden Aufträge“.
- **Dashboard** mit Reitern:
  - *Allgemein:* offene Meldungen, offene/überfällige Aufträge, Anlagen nach Status.
  - *Auftrags-KPIs:* Anteil geplant (preventive+inspection) vs. ungeplant (repair), **Reaktionszeit** (Ø `WO.started_at − WR.created_at`), **MTTR** (Ø `WO.completed_at − WO.started_at` für repair).
  - *Zeiterfassung:* Stunden pro Person/Gruppe/Woche.
  - *Kosten:* Monatsbalken der letzten 12 Monate; Kosten pro Anlage (Top 10). Kosten = Σ(Minuten/60 × Stundensatz) + Σ(entnommene Teile × Preis).
- **KI neben dem Dashboard:** „Warum ist Anlage X so teuer?“ → Antwort mit Aufschlüsselung (Arbeitszeit vs. Material) und **klickbaren Belegen** (Auftragsnummern).

## 6. Screen-Inventar

### Web (Desktop-first, responsive ab 1024 px)
Linke Navigation: Berichte · Meldungen · Aufträge · Wartungspläne · Planungsansicht · Anlagen · Ersatzteile · Dateien · Dashboard · Vorlagen (Anweisungen) · Einstellungen. Oben: Workspace-Wechsler, Suche, Benachrichtigungen (Badge), Aufgaben, **KI-Button** (öffnet rechtes Seitenpanel).

| # | Route | Inhalt |
|---|---|---|
| S1 | `/` | Berichte + Schichtbericht + meine Aufträge |
| S2 | `/requests` | Meldungsliste, Detail-Panel mit Genehmigen/Ablehnen |
| S3 | `/work-orders` | Auftragsliste (Tabelle, Filter, gespeicherte Ansichten) |
| S4 | `/work-orders/[id]` | Auftragsdetail: Tabs Allgemein / Arbeit / Ersatzteile / Zeiten / Aktivitäten |
| S5 | `/plans` | Wartungsplanliste |
| S6 | `/plans/new` | Plan-Wizard (3 Schritte) |
| S7 | `/plans/[id]` | Plan-Detail: Zusammenfassung, zukünftige, ausstehende und durchgeführte Aufträge |
| S8 | `/schedule` | Planungsansicht (Woche × Personen, Drag & Drop) |
| S9 | `/assets` | Anlagenliste hierarchisch |
| S10 | `/assets/[id]` | Lebenslaufakte (Tabs, siehe W2), Lageplan bei Standorten |
| S11 | `/parts`, `/parts/[id]` | Ersatzteile |
| S12 | `/templates`, `/templates/[id]` | Anweisungsvorlagen + Editor |
| S13 | `/dashboard` | Reiter Allgemein / Auftrags-KPIs / Zeiterfassung / Kosten |
| S14 | `/files` | Alle Dateien, nach Anlage filterbar |
| S15 | `/settings` | Workspace, Nutzer, Gruppen, Anlagentypen, Lagerorte, Lieferanten, Meldeformular-Optionen |
| P1 | `/qr/[token]` | öffentliche Anlagen-Seite (mobil optimiert) |
| P2 | `/public/assets/[id]/request` | öffentliches Meldeformular |

**KI-Seitenpanel (überall):** Begrüßung, Schnellaktionen als Chips (kontextabhängig: *Anlage erstellen, Wartungsplan erstellen, Anweisung erstellen, Auftrag vorbereiten, Auftrag dokumentieren, Fehler analysieren, Aufträge einplanen*), Slash-Befehle, Chatverlauf, **Fortschrittsanzeige der Agentenschritte** („Anlage gelesen · Aufträge durchsucht · Nachgedacht“, einklappbar, „14 Schritte ausgeführt“), Vorschlagskarten, Quellen-Chips (WR-/WO-Nummern verlinkt).

### Mobile (Expo, iOS + Android, Hoch- und Querformat)
Bottom-Tabs: **Aufträge** (meine/heute/überfällig) · **Anlagen** · **Melden** · **Suche/Scan** · **Profil**.

| # | Screen | Inhalt |
|---|---|---|
| M1 | Login | E-Mail + Passwort / Magic Link |
| M2 | Meine Aufträge | Liste mit Priorität, Fälligkeit, Anlage; Pull-to-refresh; Offline-Indikator |
| M3 | Scanner | Vollbild-Kamera, Auto-Erkennung, danach Sheet „Anlage erkannt“ |
| M4 | Anlage | Bild, Status, Daten, Tabs, offene Aufträge, „Störung melden“ |
| M5 | Auftrag | Kopf (Nummer, Status, Stoppuhr), Start/Pause/Fertig, Abschnitte Anweisungen / Teile / Zeiten / Notizen |
| M6 | Anweisung | ein Schritt pro Karte, große Touch-Ziele, Foto, Zahl, Unterschrift |
| M7 | KI-Chat | Kontext-Header (aktueller Auftrag), Mikrofon, Transkript, Vorschlagskarten mit Akzeptieren/Ablehnen/„Alle akzeptieren“ |
| M8 | Störung melden | wie P2, aber eingeloggt |
| M9 | Teil entnehmen | Teil suchen/scannen, Lager, Menge |

## 7. KI-Agent – Architektur & Regeln

**Grundprinzip „Vorschlagen, nicht handeln“:** Der Agent hat **Lese-Tools** und **Vorschlags-Tools**. Schreibende Änderungen entstehen ausschließlich, wenn ein Nutzer eine `ai_proposal` akzeptiert. Das Akzeptieren läuft durch dieselben Server-Funktionen und RLS-Regeln wie manuelle Änderungen.

**Edge Function `ai-chat`:** Input: Nachricht, optionale Anhänge (Bilder/PDF), Kontext (`entity_type`, `entity_id`), Slash-Befehl. Streaming-Antwort (SSE) mit Event-Typen `step` (Fortschritt), `text`, `proposal`, `citation`, `done`.

**Lese-Tools:**
`search(query, types[])`, `get_asset(id)`, `list_work_requests(filter)`, `list_work_orders(filter)`, `get_work_order(id)`, `get_procedure(id)`, `get_part_stock(part_id|query)`, `get_team_calendar(group_id, from, to)`, `get_user_history(user_id, asset_id)`, `get_costs(asset_id, from, to)`, `search_documents(asset_id, query)` (Textsuche in hochgeladenen Handbüchern; MVP: PDF-Text beim Upload extrahieren und in `document_chunks` mit `tsvector` speichern).

**Vorschlags-Tools (erzeugen `ai_proposals`):**
`propose_asset`, `propose_work_order_from_request`, `propose_assignment` (Person, Tag, Begründung), `propose_part_action` (plan/reserve/withdraw), `propose_time_entry`, `propose_note`, `propose_procedure` (Schritte), `propose_step_results`, `propose_maintenance_plan` (aus Handbuch).

**Antwortregeln (System-Prompt):**
- Deutsch, knapp, fachlich.
- Jede Tatsachenaussage über Betriebsdaten **muss** auf eine Quelle verweisen (WR-/WO-/PR-Nummer, Dokumentseite). Ohne Quelle sagt der Agent, dass er es nicht weiß.
- Keine erfundenen Ersatzteile/Lagerbestände; nur Daten aus Tools.
- Sicherheitshinweise aus Handbüchern immer mit aufnehmen.

**Use Cases im MVP (Priorität):**
1. Meldung → Auftrag vorbefüllen (W6)
2. Auftrag dokumentieren per Sprache (W8)
3. „Hatten wir das schon mal?“ an der Anlage (Historie mit Belegen)
4. Auftrag vorbereiten (W7)
5. Anweisung aus Text erzeugen + nachsteuern (W7)
6. Schichtbericht (W10)
7. Kostenursache erklären (W10)
8. Aufträge einplanen (W4)
9. Anlage aus Typenschild-Foto (W1)

## 8. Status- und Geschäftsregeln (in `packages/shared`, unit-getestet)

- `work_request`: new → approved (erzeugt WO) | rejected; approved → done (wenn WO done).
- `work_order`: open → in_progress (Start) → done (Abschluss) | cancelled; done ist final (Admin kann wieder öffnen → Log).
- Abschluss nur, wenn alle `required` Schritte ausgefüllt **und** jede Release-Prozedur unterschrieben ist.
- Anlagenstatus: Genehmigte Meldung mit `stopped`/`restricted` setzt Anlage entsprechend. Abschluss des zugehörigen Auftrags setzt `in_operation`, sofern kein anderer offener Auftrag mit `stopped` existiert.
- Teile: `withdrawn` nur bei `available >= qty`; Reservierung verfällt bei Auftragsabbruch.
- Nummernvergabe atomar (SQL-Funktion mit `FOR UPDATE`).
- Alle Mutationen schreiben `activity_log`.

## 9. Seed-Daten (frei erfunden, Branche: Lebensmittelabfüllung)

Workspace „Demo Getränke GmbH“, 1 Standort mit 3 Hallen + 2 Lagern + Technikraum, ca. 15 Maschinen (Abfüllanlage, Etikettierer, Verschließer, Förderbänder, Palettierer, Kälteanlage, Pasteur, CIP-Anlage, Homogenisator), Kritikalität gemischt. 6 Nutzer (1 Leitung, 3 Mechaniker, 2 Elektriker) in 2 Gruppen. 10 Wartungspläne (beide Modi), 3 Anweisungsvorlagen (davon 1 Freigabe-Checkliste mit Unterschrift), 13 Ersatzteile (1–2 unter Mindestbestand), 20 historische Meldungen und 40 Aufträge über 12 Monate mit Zeitbuchungen und Teileentnahmen, damit Dashboard und KI-Historie Inhalte haben. Hallenplan als einfaches generiertes SVG/PNG. Seed als `supabase/seed.sql` + Script `pnpm seed`.

## 10. Nicht-funktionale Anforderungen

- DSGVO: Hosting EU, Auftragsverarbeitung für KI-Anbieter dokumentieren, anonyme Melder: nur freiwillige E-Mail speichern.
- Performance: Listen serverseitig paginiert (20/50/100), Ladezeit < 1,5 s bei 5.000 Anlagen.
- Barrierearm: Tastaturbedienbar (web), Touch-Ziele ≥ 44 px (mobile), Statusfarben immer mit Text/Icon.
- Sicherheit: RLS auf allen Tabellen, öffentliche Endpunkte nur über Edge Functions mit Rate-Limit, Storage-Pfade pro Workspace, keine Secrets im Client.
- Internationalisierung: `next-intl` (web), `i18next` (mobile), Datumsformat `TT.MM.JJJJ, HH:mm`, Zeitzone Europe/Berlin.

## 11. Scope

**MUSS (MVP):** W1–W10 inkl. Web + Mobile, öffentliche QR-Meldung, Offline-Auftragsbearbeitung, PDF-Bericht, KI-Use-Cases 1–7, CSV-Import für Anlagen und Ersatzteile.

**SOLL (direkt danach):** KI-Use-Cases 8–9, E-Mail-Benachrichtigungen, gespeicherte Ansichten, Kalender-Abwesenheiten.

**SPÄTER:** SAP-/ERP-Anbindung (Stammdatenimport, Rückmeldungen), Custom-Agenten („Konversation als Agent speichern“), Status-Signale aus Maschinen (IIoT), Mehrsprachigkeit über DE/EN hinaus, SSO.

## 12. Build-Reihenfolge mit Akzeptanzkriterien

**M0 – Gerüst**
Monorepo, Supabase lokal (`supabase start`), Auth, Workspaces, Profile, Gruppen, Layout web (Navigation) und mobile (Tabs), CI (lint, typecheck, test).
✅ Login in web und mobile funktioniert; RLS-Test beweist Mandantentrennung.

**M1 – Anlagen**
Schema 4.2, Liste hierarchisch, Detail mit Tabs (leer, wo noch keine Daten), Lageplan mit Pins, QR-Token + Druck-PDF, globale Suche (nur Anlagen), CSV-Import, Seed-Anlagen.
✅ Anlage anlegen/bearbeiten, Hierarchie aufklappen, Pin-Farbe folgt Status, QR-PDF druckbar.

**M2 – Meldungen & öffentliche QR-Seite**
Schema 4.3, P1/P2, Edge Function mit Rate-Limit, Meldungsliste, Genehmigen/Ablehnen (noch ohne KI).
✅ Anonymer Nutzer meldet per Handy-Browser mit Foto; Meldung erscheint oben in der Liste; Genehmigen erzeugt Auftrag.

**M3 – Aufträge & Anweisungen (Web)**
Schema 4.4/4.5, Auftragsliste/Detail, Vorlagen-Editor, Prozeduren inkl. Release-Sperre, Start/Stoppuhr, Zeitbuchung, Abschluss-Automatik, PDF.
✅ Kompletter Durchlauf Meldung → Auftrag → Anweisung + Freigabe-Unterschrift → durchgeführt → PDF; Anlagenstatus wechselt korrekt.

**M4 – Ersatzteile**
Schema 4.7, Liste/Detail, Inventare, Historie, planen/reservieren/entnehmen am Auftrag, Mindestbestand rot, CSV-Import.
✅ Entnahme am Auftrag senkt Bestand sofort und erscheint in Teil-Historie mit Auftragsnummer.

**M5 – Wartungspläne & Planungsansicht**
Schema 4.6, Wizard, Scheduler (pg_cron), Plan-Detail, Planungsansicht mit Drag & Drop + Bestätigungsdialog.
✅ Unit-Tests für beide Modi grün; Plan „Nach Abschluss, 6 Wochen, 5 Tage Vorlauf“ erzeugt nach Abschluss den Folgeauftrag mit korrektem Datum; geplante Teile erscheinen beim Ersatzteil.

**M6 – Mobile App**
M1–M9, Scanner, Offline-Queue, Anweisungen ausfüllen, Teile entnehmen, Unterschrift.
✅ Im Flugmodus: Auftrag starten, Schritte ausfüllen, Teil entnehmen, abschließen. Nach Reconnect sind alle Daten im Web sichtbar, ohne Duplikate.

**M7 – KI-Assistent**
Edge Function `ai-chat`, Panel web + Chat mobile, Proposal-Mechanik, Use-Cases 1–7, Sprachdiktat, Dokument-Upload + Textsuche.
✅ Jede KI-Antwort mit Betriebsdaten enthält klickbare Belege; ohne Akzeptieren wird nichts geschrieben (E2E-Test); Diktat „2 Stunden, 12 Dichtungen getauscht“ erzeugt korrekte Zeit- und Entnahme-Vorschläge.

**M8 – Dashboard & Berichte**
Schichtbericht, KPI-Reiter, Kosten 12 Monate, Kosten pro Anlage, KI-Kostenerklärung.
✅ KPIs stimmen mit manuell nachgerechneten Seed-Werten überein (Test).

## 13. Offene Entscheidungen (vor M0 klären, sonst gelten die Defaults)

| Frage | Default |
|---|---|
| Produktname / Branding | `Werkpilot`, neutrales Blau-Grau |
| Zielkunde des MVP | ein Produktionsbetrieb (Single-Werk), mandantenfähig vorbereitet |
| Stundensatz | pro Nutzer, Fallback Workspace-Default 65 €/h |
| E-Mail im Meldeformular | optional |
| App-Store-Veröffentlichung | zunächst Expo Go / TestFlight / interne Android-Builds |
