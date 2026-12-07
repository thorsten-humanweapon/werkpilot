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
