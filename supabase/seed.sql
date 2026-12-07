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
