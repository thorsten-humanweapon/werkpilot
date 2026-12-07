-- Proves tenant isolation: a user of workspace A can neither read nor modify data of workspace B.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- Two self-signed-up users → each gets their own workspace as admin (via handle_new_user).
insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'alice@a.test', '{}', '{"full_name":"Alice A","workspace_name":"Firma A"}'),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'bob@b.test', '{}', '{"full_name":"Bob B","workspace_name":"Firma B"}');

-- A technician invited into workspace A (workspace from app metadata, set by service role only).
insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
       'tom@a.test', jsonb_build_object('workspace_id', p.workspace_id, 'role', 'technician'), '{"full_name":"Tom A"}'
from public.profiles p where p.id = 'aaaaaaaa-0000-4000-8000-000000000001';

-- Sign-up that tries to smuggle a workspace via user metadata must NOT join that workspace.
insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', 'cccccccc-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
       'mallory@c.test', '{}', jsonb_build_object('workspace_id', p.workspace_id, 'role', 'admin')
from public.profiles p where p.id = 'bbbbbbbb-0000-4000-8000-000000000001';

select isnt(
  (select workspace_id from public.profiles where id = 'cccccccc-0000-4000-8000-000000000001'),
  (select workspace_id from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000001'),
  'user metadata cannot be used to join a foreign workspace');

-- Keep workspace ids around for assertions (temp table readable by every role).
create temp table ids as
select (select workspace_id from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001') as ws_a,
       (select workspace_id from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000001') as ws_b;
grant select on ids to authenticated, anon;

insert into public.user_groups (workspace_id, name) select ws_a, 'Mechanik A' from ids;
insert into public.user_groups (workspace_id, name) select ws_b, 'Mechanik B' from ids;

-- ---------- act as Alice (admin of A) ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true);

select results_eq('select count(*)::int from public.workspaces', array[1], 'Alice sees exactly one workspace');
select results_eq('select name from public.workspaces', array['Firma A'], 'Alice sees only her workspace');
select results_eq('select count(*)::int from public.profiles', array[2], 'Alice sees only profiles of A (Alice, Tom)');
select is_empty($$select 1 from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$, 'Alice cannot read Bob''s profile');
select results_eq('select name from public.user_groups', array['Mechanik A'], 'Alice sees only groups of A');
select is_empty('select 1 from public.activity_log where workspace_id = (select ws_b from ids)', 'Alice cannot read B''s activity log');
select isnt_empty('select 1 from public.activity_log', 'Alice can read A''s activity log');

-- writes into B are rejected or affect nothing
select throws_ok(
  $$insert into public.user_groups (workspace_id, name) select ws_b, 'Hijack' from ids$$,
  '42501', null, 'Alice cannot create a group in B');
update public.workspaces set name = 'pwned' where id = (select ws_b from ids);
update public.user_groups set name = 'pwned' where workspace_id = (select ws_b from ids);
update public.profiles set full_name = 'pwned' where id = 'bbbbbbbb-0000-4000-8000-000000000001';
delete from public.user_groups where workspace_id = (select ws_b from ids);
select throws_ok(
  $$insert into public.user_group_members (workspace_id, group_id, user_id)
    select ws_a, (select id from public.user_groups limit 1), 'bbbbbbbb-0000-4000-8000-000000000001' from ids$$,
  '23503', null, 'Alice cannot add Bob (workspace B) to a group of A');
select throws_ok(
  $$update public.profiles set workspace_id = (select ws_b from ids) where id = auth.uid()$$,
  '42501', null, 'Alice cannot move herself into workspace B');

-- own workspace is writable for the admin
select lives_ok($$insert into public.user_groups (workspace_id, name) select ws_a, 'Elektrik A' from ids$$, 'Alice (admin) can create a group in A');
select is(public.next_number('work_order'), 1::bigint, 'numbering starts at 1 per workspace');
select is(public.next_number('work_order'), 2::bigint, 'numbering increments');
select throws_ok('select * from public.counters', '42501', null, 'counters are not directly readable');

-- ---------- act as Tom (technician in A) ----------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}', true);
select results_eq('select name from public.workspaces', array['Firma A'], 'Tom sees workspace A');
select throws_ok(
  $$insert into public.user_groups (workspace_id, name) select ws_a, 'Tom-Gruppe' from ids$$,
  '42501', null, 'technicians cannot create groups');
select throws_ok(
  $$update public.profiles set role = 'admin' where id = auth.uid()$$,
  '42501', null, 'technicians cannot promote themselves');
select lives_ok($$update public.profiles set job_title = 'Mechaniker' where id = auth.uid()$$, 'technicians can edit their own job title');

-- ---------- act as Bob (admin of B) ----------
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is(public.next_number('work_order'), 1::bigint, 'numbering is independent per workspace');
select results_eq('select name from public.user_groups', array['Mechanik B'], 'B''s group survived Alice''s delete');

-- ---------- anonymous ----------
reset role;
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');

-- ---------- verify nothing in B was changed (as superuser) ----------
reset role;
select results_eq($$select name from public.workspaces where id = (select ws_b from ids)$$, array['Firma B'], 'B''s workspace name unchanged');
select results_eq($$select full_name from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$, array['Bob B'], 'Bob''s profile unchanged');

select * from finish();
rollback;
