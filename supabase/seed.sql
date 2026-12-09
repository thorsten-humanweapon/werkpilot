-- Seed data (M0): demo workspace, 6 users in 2 groups, plus a foreign workspace for tenancy checks.
-- All demo users share the password `werkpilot123` (local development only).

insert into public.workspaces (id, name) values
  ('00000000-0000-4000-8000-000000000001', 'Demo Getränke GmbH'),
  ('00000000-0000-4000-8000-000000000002', 'Fremdfirma AG');

create or replace function pg_temp.seed_user(
  p_id uuid, p_email text, p_full_name text, p_job_title text, p_role text, p_ws uuid, p_rate numeric
) returns void language plpgsql as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('werkpilot123', extensions.gen_salt('bf')), now(),
    jsonb_build_object('provider', 'email', 'providers', array['email'], 'workspace_id', p_ws, 'role', p_role),
    jsonb_build_object('full_name', p_full_name, 'job_title', p_job_title),
    now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), p_id, p_id::text,
          jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
          'email', now(), now(), now());
  update public.profiles set hourly_rate = p_rate where id = p_id;
end $$;

select pg_temp.seed_user('10000000-0000-4000-8000-000000000001', 'leitung@demo.werkpilot.local',   'Sabine Krüger',  'Instandhaltungsleitung', 'admin',      '00000000-0000-4000-8000-000000000001', 85);
select pg_temp.seed_user('10000000-0000-4000-8000-000000000002', 'mechaniker1@demo.werkpilot.local','Jonas Weber',    'Mechaniker',             'technician', '00000000-0000-4000-8000-000000000001', 62);
select pg_temp.seed_user('10000000-0000-4000-8000-000000000003', 'mechaniker2@demo.werkpilot.local','Murat Yılmaz',   'Mechaniker',             'technician', '00000000-0000-4000-8000-000000000001', 62);
select pg_temp.seed_user('10000000-0000-4000-8000-000000000004', 'mechaniker3@demo.werkpilot.local','Lena Hoffmann',  'Instandhalter',          'planner',    '00000000-0000-4000-8000-000000000001', 68);
select pg_temp.seed_user('10000000-0000-4000-8000-000000000005', 'elektriker1@demo.werkpilot.local','Tobias Brandt',  'Elektriker',             'technician', '00000000-0000-4000-8000-000000000001', 66);
select pg_temp.seed_user('10000000-0000-4000-8000-000000000006', 'elektriker2@demo.werkpilot.local','Petra Lange',    'Elektriker',             'technician', '00000000-0000-4000-8000-000000000001', null);
select pg_temp.seed_user('20000000-0000-4000-8000-000000000001', 'admin@fremdfirma.werkpilot.local','Klaus Fremd',    'Betriebsleiter',         'admin',      '00000000-0000-4000-8000-000000000002', 70);

insert into public.user_groups (id, workspace_id, name) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Mechanik'),
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Elektrik'),
  ('30000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'Werkstatt');

insert into public.user_group_members (workspace_id, group_id, user_id) values
  ('00000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004'),
  ('00000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005'),
  ('00000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006'),
  ('00000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001');

-- ---------------------------------------------------------------------------
-- M1: asset types and asset hierarchy (Standort > Halle > Linie > Maschine).
-- Floor plans are simple SVGs served by the web app from /floorplans.
-- ---------------------------------------------------------------------------
insert into public.asset_types (id, workspace_id, name, icon) values
  ('41000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Standort',    'map-pin'),
  ('41000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Halle',       'warehouse'),
  ('41000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Lager',       'package'),
  ('41000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', 'Linie',       'workflow'),
  ('41000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000001', 'Maschine',    'cog'),
  ('41000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000001', 'Technikraum', 'wrench'),
  ('41000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000002', 'Standort',    'map-pin'),
  ('41000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000002', 'Maschine',    'cog');

create or replace function pg_temp.seed_asset(
  p_id text, p_number text, p_name text, p_type text, p_parent text, p_category text,
  p_status text, p_crit int, p_group text, p_manufacturer text, p_model text, p_serial text, p_year int,
  p_x numeric, p_y numeric, p_floorplan text default null
) returns void language sql as $$
  insert into public.assets (id, workspace_id, number, name, asset_type_id, parent_id, category, status, criticality,
                             responsible_group_id, manufacturer, model, serial_number, year_built,
                             floorplan_x, floorplan_y, floorplan_image_url)
  values (('40000000-0000-4000-8000-' || p_id)::uuid, '00000000-0000-4000-8000-000000000001', p_number, p_name,
          ('41000000-0000-4000-8000-' || p_type)::uuid,
          case when p_parent is null then null else ('40000000-0000-4000-8000-' || p_parent)::uuid end,
          p_category::public.asset_category, p_status::public.asset_status, p_crit,
          case p_group when 'M' then '30000000-0000-4000-8000-000000000001'::uuid
                       when 'E' then '30000000-0000-4000-8000-000000000002'::uuid end,
          p_manufacturer, p_model, p_serial, p_year, p_x, p_y, p_floorplan);
$$;

--                       id              number         name                              type            parent          cat         status          crit grp hersteller            modell              seriennr          bj    x     y     lageplan
select pg_temp.seed_asset('000000000001', 'WERK-NH',     'Werk Nordheim',                  '000000000001', null,           'location', 'in_operation', 3, null, null, null, null, null, null, null, '/floorplans/werk-nordheim.svg');
select pg_temp.seed_asset('000000000010', 'H1',          'Halle 1 – Abfüllung',            '000000000002', '000000000001', 'location', 'in_operation', 3, null, null, null, null, null, 22, 30, '/floorplans/halle-1.svg');
select pg_temp.seed_asset('000000000020', 'H2',          'Halle 2 – Prozesstechnik',       '000000000002', '000000000001', 'location', 'in_operation', 3, null, null, null, null, null, 55, 30, '/floorplans/halle-2.svg');
select pg_temp.seed_asset('000000000030', 'H3',          'Halle 3 – Logistik',             '000000000002', '000000000001', 'location', 'in_operation', 2, null, null, null, null, null, 85, 30, '/floorplans/halle-3.svg');
select pg_temp.seed_asset('000000000040', 'LAGER-1',     'Lager 1 – Ersatzteile',          '000000000003', '000000000001', 'location', 'in_operation', 2, null, null, null, null, null, 20, 78);
select pg_temp.seed_asset('000000000041', 'LAGER-2',     'Lager 2 – Leergut',              '000000000003', '000000000001', 'location', 'in_operation', 1, null, null, null, null, null, 45, 78);
select pg_temp.seed_asset('000000000050', 'TR-1',        'Technikraum',                    '000000000006', '000000000001', 'location', 'in_operation', 3, null, null, null, null, null, 75, 78);

-- Halle 1: two filling lines
select pg_temp.seed_asset('000000000100', 'ABF-L1',      'Linie 1 – Glas',                 '000000000004', '000000000010', 'asset', 'restricted',   3, 'M', null, null, null, null, 30, 35);
select pg_temp.seed_asset('000000000101', 'ABF-L1-FUE',  'Abfüllanlage Glas',              '000000000005', '000000000100', 'asset', 'restricted',   3, 'M', 'Krones',             'Modulfill VFS',     'KR-2019-44812', 2019, null, null);
select pg_temp.seed_asset('000000000102', 'ABF-L1-VS',   'Verschließer Linie 1',           '000000000005', '000000000100', 'asset', 'in_operation', 3, 'M', 'Krones',             'Capmatic',          'KR-2019-44813', 2019, null, null);
select pg_temp.seed_asset('000000000103', 'ABF-L1-ETI',  'Etikettierer Linie 1',           '000000000005', '000000000100', 'asset', 'in_operation', 2, 'E', 'Krones',             'Ergomodul',         'KR-2020-51207', 2020, null, null);
select pg_temp.seed_asset('000000000104', 'ABF-L1-FB',   'Förderband Linie 1',             '000000000005', '000000000100', 'asset', 'in_operation', 2, 'M', 'Interroll',          'RollerDrive EC5000','IR-77310',      2018, null, null);
select pg_temp.seed_asset('000000000200', 'ABF-L2',      'Linie 2 – PET',                  '000000000004', '000000000010', 'asset', 'in_operation', 3, 'M', null, null, null, null, 70, 65);
select pg_temp.seed_asset('000000000201', 'ABF-L2-FUE',  'Abfüllanlage PET',               '000000000005', '000000000200', 'asset', 'in_operation', 3, 'M', 'KHS',                'Innofill PET DRV',  'KHS-88-20934',  2021, null, null);
select pg_temp.seed_asset('000000000202', 'ABF-L2-ETI',  'Etikettierer Linie 2',           '000000000005', '000000000200', 'asset', 'stopped',      2, 'E', 'KHS',                'Innoket Neo',       'KHS-88-20951',  2021, null, null);
select pg_temp.seed_asset('000000000203', 'ABF-L2-FB',   'Förderband Linie 2',             '000000000005', '000000000200', 'asset', 'in_operation', 2, 'M', 'Interroll',          'RollerDrive EC5000','IR-77455',      2021, null, null);

-- Halle 2: process engineering
select pg_temp.seed_asset('000000000301', 'PROZ-PAS',    'Tunnelpasteur',                  '000000000005', '000000000020', 'asset', 'in_operation', 4, 'M', 'Sander Hansen',      'Pasteur TP 40',     'SH-40-1187',    2016, 25, 40);
select pg_temp.seed_asset('000000000302', 'PROZ-CIP',    'CIP-Anlage',                     '000000000005', '000000000020', 'asset', 'restricted',   4, 'E', 'GEA',                'CIP-Station 3T',    'GEA-CIP-3301',  2017, 55, 70);
select pg_temp.seed_asset('000000000303', 'PROZ-HOM',    'Homogenisator',                  '000000000005', '000000000020', 'asset', 'in_operation', 3, 'M', 'GEA',                'Ariete NS3015',     'GEA-NS-6620',   2018, 75, 35);
select pg_temp.seed_asset('000000000304', 'PROZ-MIX',    'Mischtank Sirup',                '000000000005', '000000000020', 'asset', 'in_operation', 2, 'M', 'Zeta',               'MT-5000',           'ZT-5000-118',   2015, 50, 25);

-- Halle 3: logistics
select pg_temp.seed_asset('000000000401', 'LOG-PAL',     'Palettierer',                    '000000000005', '000000000030', 'asset', 'stopped',      3, 'M', 'Krones',             'Modulpal Pro 2A',   'KR-2017-30110', 2017, 30, 50);
select pg_temp.seed_asset('000000000402', 'LOG-FB',      'Förderband Versand',             '000000000005', '000000000030', 'asset', 'in_operation', 2, 'M', 'Interroll',          'Belt Conveyor 8400','IR-91002',      2019, 60, 50);
select pg_temp.seed_asset('000000000403', 'LOG-STR',     'Stretchwickler',                 '000000000005', '000000000030', 'asset', 'in_operation', 1, 'E', 'Lantech',            'Q-300',             'LT-Q3-4471',    2020, 80, 30);

-- Technikraum
select pg_temp.seed_asset('000000000501', 'TR-KAE',      'Kälteanlage',                    '000000000005', '000000000050', 'asset', 'in_operation', 4, 'E', 'Bitzer',             'CSH7573',           'BZ-7573-0091',  2014, null, null);
select pg_temp.seed_asset('000000000502', 'TR-DRL',      'Druckluftkompressor',            '000000000005', '000000000050', 'asset', 'in_operation', 3, 'E', 'Kaeser',             'ASD 40',            'KS-ASD-55120',  2019, null, null);

-- Foreign workspace: a few assets to prove tenant separation.
insert into public.assets (id, workspace_id, number, name, asset_type_id, category, status, criticality) values
  ('40000000-0000-4000-8000-000000009001', '00000000-0000-4000-8000-000000000002', 'FF-WERK', 'Werk Fremdstadt', '41000000-0000-4000-8000-000000000011', 'location', 'in_operation', 2);
insert into public.assets (id, workspace_id, number, name, asset_type_id, parent_id, category, status, criticality, manufacturer) values
  ('40000000-0000-4000-8000-000000009002', '00000000-0000-4000-8000-000000000002', 'FF-PRESSE', 'Hydraulikpresse Fremd', '41000000-0000-4000-8000-000000000012',
   '40000000-0000-4000-8000-000000009001', 'asset', 'stopped', 3, 'Schuler');

insert into public.asset_notes (workspace_id, asset_id, body, created_by) values
  ('00000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000101',
   'Füllventile 7 und 12 tropfen leicht nach. Dichtungen beim nächsten Stillstand tauschen. @Jonas Weber bitte prüfen.',
   '10000000-0000-4000-8000-000000000004'),
  ('00000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000202',
   'Etikettenleim-Aggregat ausgefallen, Ersatzteil ist bestellt.',
   '10000000-0000-4000-8000-000000000005');

-- ---------------------------------------------------------------------------
-- M2: work requests (oldest first, so WR numbers follow the dates) and the work orders
-- created from approved ones. Statuses are set afterwards like the review functions do.
-- ---------------------------------------------------------------------------
create or replace function pg_temp.seed_request(
  p_id text, p_asset text, p_status text, p_types text[], p_description text, p_ago interval,
  p_email text default null, p_reporter text default null
) returns void language sql as $$
  insert into public.work_requests (id, workspace_id, asset_id, reported_asset_status, failure_types, description,
                                    reporter_email, reporter_user_id, created_by, created_at, updated_at)
  values (('50000000-0000-4000-8000-' || p_id)::uuid, '00000000-0000-4000-8000-000000000001',
          ('40000000-0000-4000-8000-' || p_asset)::uuid, p_status::public.reported_asset_status,
          p_types::public.failure_type[], p_description, p_email,
          case when p_reporter is null then null else ('10000000-0000-4000-8000-' || p_reporter)::uuid end,
          case when p_reporter is null then null else ('10000000-0000-4000-8000-' || p_reporter)::uuid end,
          now() - p_ago, now() - p_ago);
$$;

select pg_temp.seed_request('000000000001', '000000000101', 'restricted', '{mechanical}',
  'Füllventile 7 und 12 tropfen nach, Füllhöhe schwankt.', interval '9 days', null, '000000000002');
select pg_temp.seed_request('000000000002', '000000000202', 'stopped', '{electrical}',
  'Leimaggregat Etikettierer heizt nicht mehr auf, Fehlermeldung E-214 am Panel.', interval '6 days', 'schichtleitung@demo-getraenke.example');
select pg_temp.seed_request('000000000003', '000000000102', 'running', '{mechanical}',
  'Verschließer quietscht beim Anlauf.', interval '5 days', null, '000000000003');
select pg_temp.seed_request('000000000004', '000000000302', 'restricted', '{software,electrical}',
  'CIP-Programm 3 bricht nach dem Laugenschritt ab, Leitfähigkeitssensor zeigt Sprünge.', interval '20 hours');
select pg_temp.seed_request('000000000005', '000000000401', 'stopped', '{mechanical}',
  'Palettierer steht: Greiferkopf fährt nicht mehr hoch, Lichtschranke 3 meldet Störung. Versand staut sich.', interval '3 hours',
  'versand@demo-getraenke.example');
select pg_temp.seed_request('000000000006', '000000000501', 'running', '{other}',
  'Ungewöhnliches Brummen am Verdichter 2, Temperaturen aber normal.', interval '40 minutes');

insert into public.work_orders (id, workspace_id, subject, description, type, priority, status, asset_id, assigned_group_id,
                                source, work_request_id, reported_asset_status, created_by, created_at, updated_at)
values
  ('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001',
   'Füllventile 7 und 12 abdichten', 'Füllventile 7 und 12 tropfen nach, Füllhöhe schwankt.', 'repair', 'high', 'open',
   '40000000-0000-4000-8000-000000000101', '30000000-0000-4000-8000-000000000001', 'work_request',
   '50000000-0000-4000-8000-000000000001', 'restricted', '10000000-0000-4000-8000-000000000001', now() - interval '8 days', now() - interval '8 days'),
  ('60000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001',
   'Leimaggregat Etikettierer L2 instand setzen', 'Leimaggregat heizt nicht auf, Fehler E-214.', 'repair', 'urgent', 'open',
   '40000000-0000-4000-8000-000000000202', '30000000-0000-4000-8000-000000000002', 'work_request',
   '50000000-0000-4000-8000-000000000002', 'stopped', '10000000-0000-4000-8000-000000000001', now() - interval '6 days', now() - interval '6 days');

update public.work_requests set status = 'approved', work_order_id = '60000000-0000-4000-8000-000000000001',
  decided_by = '10000000-0000-4000-8000-000000000001', decided_at = now() - interval '8 days'
  where id = '50000000-0000-4000-8000-000000000001';
update public.work_requests set status = 'approved', work_order_id = '60000000-0000-4000-8000-000000000002',
  decided_by = '10000000-0000-4000-8000-000000000001', decided_at = now() - interval '6 days'
  where id = '50000000-0000-4000-8000-000000000002';
update public.work_requests set status = 'rejected', rejection_reason = 'Kein Defekt: Anlaufgeräusch ist normal, Schmierung läuft über den Wartungsplan.',
  decided_by = '10000000-0000-4000-8000-000000000004', decided_at = now() - interval '4 days'
  where id = '50000000-0000-4000-8000-000000000003';

-- ---------------------------------------------------------------------------
-- M3: procedure templates (one release checklist with signature), procedures on open orders,
-- assignments and one manual inspection order.
-- ---------------------------------------------------------------------------
insert into public.procedure_templates (id, workspace_id, name, description, is_release, created_by) values
  ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Füllventile prüfen und abdichten',
   'Sichtprüfung und Dichtungswechsel an Füllventilen der Abfüllanlagen.', false, '10000000-0000-4000-8000-000000000004'),
  ('70000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Elektrische Sichtprüfung',
   'Schaltschrank, Leitungen und Schutzleiter nach DGUV V3 (Sichtprüfung).', false, '10000000-0000-4000-8000-000000000004'),
  ('70000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Freigabe nach Instandsetzung',
   'Abschließende Freigabe der Anlage für die Produktion. Erst nach allen anderen Anweisungen möglich.', true, '10000000-0000-4000-8000-000000000001');

insert into public.procedure_template_steps (workspace_id, template_id, position, title, instruction, field_type, unit, required)
select '00000000-0000-4000-8000-000000000001', ('70000000-0000-4000-8000-00000000000' || t)::uuid, pos, title, instr, ft::public.procedure_field_type, unit, req
from (values
  (1, 0, 'Anlage abschalten und gegen Wiedereinschalten sichern', 'Hauptschalter aus, Schloss anbringen (LOTO).', 'check', null, true),
  (1, 1, 'Produktzufuhr schließen und Ventilblock drucklos machen', null, 'check', null, true),
  (1, 2, 'Dichtungen der betroffenen Füllventile tauschen', 'Ventilnummern im Kommentar notieren.', 'text', null, true),
  (1, 3, 'Prüfdruck nach Montage', 'Sollwert 2,5 bar ± 0,2 bar.', 'number', 'bar', true),
  (1, 4, 'Foto der montierten Ventile', null, 'photo', null, false),
  (2, 0, 'Schaltschrank außen unbeschädigt, Tür schließt', null, 'check', null, true),
  (2, 1, 'Leitungen und Steckverbindungen ohne Scheuerstellen', null, 'check', null, true),
  (2, 2, 'Schutzleiterwiderstand', 'Grenzwert ≤ 0,3 Ω.', 'number', 'Ω', true),
  (2, 3, 'Bemerkungen', null, 'text', null, false),
  (3, 0, 'Schutzeinrichtungen vollständig montiert', null, 'check', null, true),
  (3, 1, 'Werkzeug und Material entfernt, Bereich gereinigt', null, 'check', null, true),
  (3, 2, 'Probelauf ohne Auffälligkeiten', null, 'check', null, true),
  (3, 3, 'Freigabe durch verantwortliche Person', 'Mit der Unterschrift wird die Anlage für die Produktion freigegeben.', 'signature', null, true)
) as v(t, pos, title, instr, ft, unit, req);

update public.work_orders set assigned_user_ids = array['10000000-0000-4000-8000-000000000002'::uuid],
  start_date = current_date, due_date = current_date + 2, estimated_minutes = 120
  where id = '60000000-0000-4000-8000-000000000001';
update public.work_orders set assigned_user_ids = array['10000000-0000-4000-8000-000000000005'::uuid],
  start_date = current_date - 5, due_date = current_date - 1, estimated_minutes = 90
  where id = '60000000-0000-4000-8000-000000000002';

insert into public.work_orders (id, workspace_id, subject, description, type, priority, status, asset_id, assigned_group_id,
                                assigned_user_ids, start_date, due_date, estimated_minutes, source, created_by, created_at, updated_at)
values ('60000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001',
        'Elektrische Sichtprüfung Kälteanlage', 'Jährliche Sichtprüfung Schaltschrank und Zuleitungen.', 'inspection', 'medium', 'open',
        '40000000-0000-4000-8000-000000000501', '30000000-0000-4000-8000-000000000002',
        array['10000000-0000-4000-8000-000000000006'::uuid], current_date + 1, current_date + 7, 60, 'manual',
        '10000000-0000-4000-8000-000000000004', now() - interval '2 days', now() - interval '2 days');

create or replace function pg_temp.seed_procedure(p_wo text, p_template text, p_pos int) returns void language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
  t public.procedure_templates%rowtype;
begin
  select * into t from public.procedure_templates where id = ('70000000-0000-4000-8000-' || p_template)::uuid;
  insert into public.work_order_procedures (id, workspace_id, work_order_id, name, template_id, position, is_release, status)
  values (v_id, t.workspace_id, ('60000000-0000-4000-8000-' || p_wo)::uuid, t.number || ' · ' || t.name, t.id, p_pos, t.is_release,
          case when t.is_release then 'locked' else 'open' end::public.procedure_status);
  insert into public.work_order_procedure_steps (workspace_id, procedure_id, work_order_id, position, title, instruction, field_type, unit, required)
  select t.workspace_id, v_id, ('60000000-0000-4000-8000-' || p_wo)::uuid, s.position, s.title, s.instruction, s.field_type, s.unit, s.required
    from public.procedure_template_steps s where s.template_id = t.id;
end $$;

select pg_temp.seed_procedure('000000000001', '000000000001', 0);
select pg_temp.seed_procedure('000000000001', '000000000003', 1);
select pg_temp.seed_procedure('000000000003', '000000000002', 0);

insert into public.work_order_notes (workspace_id, work_order_id, body, created_by) values
  ('00000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001',
   'Dichtungssatz DS-40 liegt im Lager 1, Regal B3.', '10000000-0000-4000-8000-000000000004');
