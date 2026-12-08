-- M2: work requests – public submission (rate limit, validation), review rules, RLS and tenant isolation.
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

-- Workspace A: Alice (admin), Tom (technician), Paula (planner). Workspace B: Bob (admin).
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
grant select on ids to authenticated, service_role;

insert into public.user_groups (id, workspace_id, name) select 'a1000000-0000-4000-8000-000000000001', ws_a, 'Mechanik' from ids;
insert into public.assets (id, workspace_id, number, name, criticality, responsible_group_id, qr_token)
select 'a0000000-0000-4000-8000-000000000001', ws_a, 'PAL', 'Palettierer', 3, 'a1000000-0000-4000-8000-000000000001', 'TokenAAAAAAAAAA1' from ids;
insert into public.assets (id, workspace_id, number, name, qr_token)
select 'b0000000-0000-4000-8000-000000000001', ws_b, 'B-1', 'Anlage von B', 'TokenBBBBBBBBBB1' from ids;

-- ---------- Public submission (service role = Edge Function) ----------
set local role service_role;

select is((select name from public.public_asset_by_token('TokenAAAAAAAAAA1')), 'Palettierer', 'token resolves the public asset');
select is((select count(*)::int from public.public_asset_by_token('TokenUnknown0000')), 0, 'unknown token resolves nothing');

select is((select number from public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'ip-1', 'stopped',
  array['mechanical', 'mechanical', 'electrical'], '  Greifer fährt nicht hoch  ', 'Melder@Example.de')), 'WR-000001',
  'anonymous report gets the first WR number of the workspace');
select is((select number from public.submit_public_work_request('TokenAAAAAAAAAA1', 'a0000000-0000-4000-8000-000000000001', 'ip-2',
  'running', array['other'], 'Brummt', null)), 'WR-000002', 'numbers increase per workspace');
select is((select number from public.submit_public_work_request('TokenBBBBBBBBBB1', null, 'ip-3', 'running', array['other'], 'B', null)),
  'WR-000001', 'other workspace counts on its own');

select is((select row(status, reported_asset_status, failure_types, description, reporter_email, reporter_user_id)::text
           from public.work_requests where number = 'WR-000001' and asset_id = 'a0000000-0000-4000-8000-000000000001'),
  row('new'::public.work_request_status, 'stopped'::public.reported_asset_status, '{mechanical,electrical}'::public.failure_type[],
      'Greifer fährt nicht hoch', 'melder@example.de', null::uuid)::text,
  'stored as new, failure types deduplicated, text trimmed, e-mail lower case, no user');

select throws_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', 'b0000000-0000-4000-8000-000000000001', 'ip-4',
  'running', array['other'], 'x', null)$$, 'P0002', null, 'asset id must match the token');
select throws_ok($$select public.submit_public_work_request('TokenUnknown0000', null, 'ip-4', 'running', array['other'], 'x', null)$$,
  'P0002', null, 'unknown token is rejected');
select throws_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'ip-5', 'kaputt', array['other'], 'x', null)$$,
  '22023', null, 'invalid asset status');
select throws_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'ip-5', 'running', array['laser'], 'x', null)$$,
  '22023', null, 'invalid failure type');
select throws_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'ip-5', 'running', array['other'], '   ', null)$$,
  '23514', null, 'empty description');
select throws_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'ip-5', 'running', array['other'], repeat('x', 1001), null)$$,
  '23514', null, 'description max. 1000 characters');

-- Rate limit per IP: 3 attempts allowed in this test, the 4th is refused (attempts count even when invalid).
select lives_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'ip-rl', 'running', array['other'], 'a', null, 3)$$, 'rate limit: 1');
select lives_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'ip-rl', 'running', array['other'], 'b', null, 3)$$, 'rate limit: 2');
select lives_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'ip-rl', 'running', array['other'], 'c', null, 3)$$, 'rate limit: 3');
select throws_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'ip-rl', 'running', array['other'], 'd', null, 3)$$,
  '54000', null, 'rate limit per IP');
select throws_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'ip-new', 'running', array['other'], 'e', null, 5, 2)$$,
  '54000', null, 'rate limit per token');

-- E-mail required by workspace setting
reset role;
update public.workspaces set request_email_required = true where id = (select ws_b from ids);
set local role service_role;
select throws_ok($$select public.submit_public_work_request('TokenBBBBBBBBBB1', null, 'ip-6', 'running', array['other'], 'x', '')$$,
  '22023', null, 'e-mail required when the workspace says so');
reset role;

-- Anonymous visitors have no direct access at all.
set local role anon;
select throws_ok($$select * from public.work_requests$$, '42501', null, 'anon cannot read requests');
select throws_ok($$select public.submit_public_work_request('TokenAAAAAAAAAA1', null, 'x', 'running', array['other'], 'x', null)$$,
  '42501', null, 'anon cannot call the submit function directly');
reset role;

-- ---------- Tom (technician in A) ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}', true);

select lives_ok($$insert into public.work_requests (workspace_id, asset_id, description, reported_asset_status, failure_types, reporter_user_id)
  select ws_a, 'a0000000-0000-4000-8000-000000000001', 'Intern gemeldet', 'restricted', '{mechanical}', 'aaaaaaaa-0000-4000-8000-000000000002' from ids$$,
  'technician reports as himself');
select throws_ok($$insert into public.work_requests (workspace_id, asset_id, description, reported_asset_status, failure_types, reporter_user_id)
  select ws_a, 'a0000000-0000-4000-8000-000000000001', 'x', 'running', '{other}', 'aaaaaaaa-0000-4000-8000-000000000003' from ids$$,
  '42501', null, 'cannot report in someone else''s name');
select throws_ok($$select public.approve_work_request((select id from public.work_requests where description = 'Intern gemeldet'),
  'x', null, 'repair', 'low', null)$$, '42501', null, 'technician cannot approve');
select throws_ok($$update public.work_requests set status = 'rejected', rejection_reason = 'x' where description = 'Intern gemeldet'$$,
  '42501', null, 'no direct status updates, only through the review functions');

-- ---------- Paula (planner in A) ----------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}', true);
select lives_ok($$select public.approve_work_request(
  (select id from public.work_requests where description = 'Greifer fährt nicht hoch'),
  'Palettierer: Greifer', 'Details', 'repair', 'urgent', 'a1000000-0000-4000-8000-000000000001')$$, 'planner approves');
select is((select row(w.number, w.source, w.priority, w.reported_asset_status, w.assigned_group_id)::text
           from public.work_orders w join public.work_requests r on r.work_order_id = w.id where r.description = 'Greifer fährt nicht hoch'),
  row('WO-000001', 'work_request'::public.work_order_source, 'urgent'::public.work_order_priority, 'stopped'::public.reported_asset_status,
      'a1000000-0000-4000-8000-000000000001'::uuid)::text, 'approval creates the linked work order');
select is((select status::text from public.work_requests where description = 'Greifer fährt nicht hoch'), 'approved', 'request is approved');
select is((select status::text from public.assets where number = 'PAL'), 'stopped', 'asset takes over the reported status „steht“');
select throws_ok($$select public.approve_work_request((select id from public.work_requests where description = 'Greifer fährt nicht hoch'),
  'x', null, 'repair', 'low', null)$$, '23514', null, 'a request is approved only once');

select throws_ok($$select public.reject_work_request((select id from public.work_requests where description = 'Brummt'), ' ')$$,
  '23514', null, 'rejecting needs a reason');
select lives_ok($$select public.reject_work_request((select id from public.work_requests where description = 'Brummt'), 'Duplikat')$$,
  'planner rejects with reason');

-- ---------- Bob (admin of B) sees nothing of A ----------
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.work_requests), 1, 'other workspace sees only its own request');
select is((select count(*)::int from public.work_orders), 0, 'other workspace sees no work orders of A');
select throws_ok($$select public.reject_work_request((select id from public.work_requests r where r.description = 'Intern gemeldet'), 'x')$$,
  'P0002', null, 'cannot review requests of another workspace');
select * from finish();
rollback;
