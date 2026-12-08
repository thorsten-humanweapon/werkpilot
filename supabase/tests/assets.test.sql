-- M1: asset hierarchy rules, permissions, tenant isolation, search and CSV import.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

-- Two workspaces: Alice (admin of A), Tom (technician in A), Paula (planner in A), Bob (admin of B).
insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'alice@a.test', '{}', '{"full_name":"Alice A","workspace_name":"Firma A"}'),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'bob@b.test', '{}', '{"full_name":"Bob B","workspace_name":"Firma B"}');
insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', x.id, 'authenticated', 'authenticated', x.email,
       jsonb_build_object('workspace_id', p.workspace_id, 'role', x.role), '{}'
from public.profiles p,
     (values ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'tom@a.test', 'technician'),
             ('aaaaaaaa-0000-4000-8000-000000000003'::uuid, 'paula@a.test', 'planner')) as x(id, email, role)
where p.id = 'aaaaaaaa-0000-4000-8000-000000000001';

create temp table ids as
select (select workspace_id from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001') as ws_a,
       (select workspace_id from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000001') as ws_b;
grant select on ids to authenticated;

insert into public.assets (id, workspace_id, number, name, category)
select 'b0000000-0000-4000-8000-000000000001', ws_b, 'B-1', 'Anlage von B', 'asset' from ids;
insert into public.user_groups (id, workspace_id, name) select 'a1000000-0000-4000-8000-000000000001', ws_a, 'Mechanik' from ids;

-- ---------- Alice (admin of A) ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true);

select lives_ok($$insert into public.assets (id, workspace_id, number, name, category)
  select 'a0000000-0000-4000-8000-000000000001', ws_a, 'WERK', 'Werk', 'location' from ids$$, 'admin creates a root asset');
select lives_ok($$insert into public.assets (id, workspace_id, number, name, parent_id)
  select 'a0000000-0000-4000-8000-000000000002', ws_a, 'L1', 'Linie 1', 'a0000000-0000-4000-8000-000000000001' from ids$$, 'admin creates a child');
select lives_ok($$insert into public.assets (id, workspace_id, number, name, parent_id, manufacturer)
  select 'a0000000-0000-4000-8000-000000000003', ws_a, 'L1-FUE', 'Abfüllanlage', 'a0000000-0000-4000-8000-000000000002', 'Krones' from ids$$, 'admin creates a grandchild');

select matches((select qr_token from public.assets where number = 'WERK'), '^[A-Za-z0-9]{16}$', 'QR token has 16 characters');
select isnt((select qr_token from public.assets where number = 'WERK'), (select qr_token from public.assets where number = 'L1'), 'QR tokens differ');

select throws_ok($$insert into public.assets (workspace_id, number, name) select ws_a, 'werk', 'Doppelt' from ids$$,
  '23505', null, 'numbers are unique per workspace (case-insensitive)');
select lives_ok($$insert into public.assets (workspace_id, number, name) select ws_a, 'B-1', 'Gleiche Nummer wie in B' from ids$$,
  'the same number may exist in another workspace');
select throws_ok($$insert into public.assets (workspace_id, number, name) select ws_a, 'MIT LEER', 'x' from ids$$,
  '23514', null, 'numbers without spaces');

select throws_ok($$delete from public.assets where number = 'WERK'$$, '23503', null, 'an asset with children cannot be deleted');
select throws_ok($$update public.assets set parent_id = 'a0000000-0000-4000-8000-000000000003' where number = 'WERK'$$,
  '23514', null, 'no cycles in the hierarchy');
select throws_ok($$update public.assets set parent_id = id where number = 'L1'$$, '23514', null, 'no self parent');
select throws_ok($$update public.assets set parent_id = 'b0000000-0000-4000-8000-000000000001' where number = 'L1'$$,
  '23503', null, 'parent must be in the same workspace');
select throws_ok($$update public.assets set floorplan_x = 120, floorplan_y = 10 where number = 'L1'$$, '23514', null, 'pin position is 0–100 %');

update public.assets set floorplan_x = 10, floorplan_y = 20 where number = 'L1-FUE';
update public.assets set parent_id = 'a0000000-0000-4000-8000-000000000001' where number = 'L1-FUE';
select is((select floorplan_x from public.assets where number = 'L1-FUE'), null, 'moving to another parent drops the old pin position');

select is((select child_count from public.asset_list where number = 'WERK'), 2, 'asset_list counts children');
select results_eq($$select number from public.asset_ancestors('a0000000-0000-4000-8000-000000000002')$$, array['WERK'], 'ancestors root first');
select results_eq($$select number from public.search_assets('abfüll')$$, array['L1-FUE'], 'full text search with prefix (German)');
select results_eq($$select number from public.search_assets('krones')$$, array['L1-FUE'], 'search covers manufacturer');
select is_empty($$select 1 from public.search_assets('Anlage von B')$$, 'search never returns assets of another workspace');
select is_empty($$select 1 from public.assets where workspace_id = (select ws_b from ids)$$, 'Alice cannot read B''s assets');

select is(
  public.import_assets($$[
    {"line":2,"number":"H2","name":"Halle 2","type":"Halle","parent_number":"WERK","category":"location"},
    {"line":3,"number":"H2-P","name":"Presse","type":"Maschine","parent_number":"H2","status":"stopped","criticality":"4","responsible_group":"Mechanik","year_built":"2020"},
    {"line":4,"number":"werk","name":"Werk Nord"}
  ]$$::jsonb),
  '{"created": 2, "updated": 1}'::jsonb, 'CSV import creates and updates');
select results_eq($$select a.status::text, a.criticality::int, t.name, g.name from public.assets a
  join public.asset_types t on t.id = a.asset_type_id join public.user_groups g on g.id = a.responsible_group_id where a.number = 'H2-P'$$,
  $$values ('stopped', 4, 'Maschine'::text, 'Mechanik'::text)$$, 'import resolves types and groups');
select throws_ok($$select public.import_assets('[{"line":7,"number":"X","name":"X","parent_number":"NOPE"}]')$$,
  '22023', 'Zeile 7: Übergeordnete Anlage „NOPE“ gibt es nicht.', 'import reports unknown parents with line number');

-- ---------- Tom (technician) ----------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}', true);
select isnt_empty('select 1 from public.assets', 'technicians read assets');
select throws_ok($$insert into public.assets (workspace_id, number, name) select ws_a, 'T1', 'x' from ids$$, '42501', null, 'technicians cannot create assets');
select lives_ok($$insert into public.asset_notes (workspace_id, asset_id, body, created_by)
  select ws_a, 'a0000000-0000-4000-8000-000000000002', 'Lager läuft heiß', auth.uid() from ids$$, 'technicians write notes');

-- ---------- Paula (planner) ----------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}', true);
select lives_ok($$update public.assets set status = 'restricted' where number = 'L1'$$, 'planners maintain assets');

reset role;
select * from finish();
rollback;
