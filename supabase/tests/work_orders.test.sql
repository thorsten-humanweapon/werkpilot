-- M3: work orders – templates, procedures with release lock, start/stopwatch, completion automation,
-- permissions and tenant isolation.
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

-- Workspace A: Alice (admin), Tom (technician, assigned), Tim (technician, not assigned), Paula (planner). Workspace B: Bob.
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
             ('aaaaaaaa-0000-4000-8000-000000000003'::uuid, 'paula@a.test', 'planner'),
             ('aaaaaaaa-0000-4000-8000-000000000004'::uuid, 'tim@a.test', 'technician')) as x(id, email, role)
where p.id = 'aaaaaaaa-0000-4000-8000-000000000001';

create temp table ids as
select (select workspace_id from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001') as ws_a,
       (select workspace_id from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000001') as ws_b;
grant select on ids to authenticated;

insert into public.assets (id, workspace_id, number, name, criticality, status)
select 'a0000000-0000-4000-8000-000000000001', ws_a, 'PAL', 'Palettierer', 3, 'stopped' from ids;
insert into public.work_requests (id, workspace_id, asset_id, description, reported_asset_status, failure_types)
select 'a2000000-0000-4000-8000-000000000001', ws_a, 'a0000000-0000-4000-8000-000000000001', 'Greifer', 'stopped', '{mechanical}' from ids;
insert into public.work_orders (id, workspace_id, subject, asset_id, source, work_request_id, reported_asset_status, assigned_user_ids)
select 'a3000000-0000-4000-8000-000000000001', ws_a, 'Greifer reparieren', 'a0000000-0000-4000-8000-000000000001', 'work_request',
       'a2000000-0000-4000-8000-000000000001', 'stopped', array['aaaaaaaa-0000-4000-8000-000000000002'::uuid] from ids;
update public.work_requests set status = 'approved', work_order_id = 'a3000000-0000-4000-8000-000000000001'
 where id = 'a2000000-0000-4000-8000-000000000001';

set local role authenticated;

-- ---------- Paula (planner): templates ----------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}', true);

select throws_ok($$select public.save_procedure_template(null, 'Leer', null, false, '[]')$$, '23514', null, 'template needs a step');
select throws_ok($$select public.save_procedure_template(null, 'Freigabe', null, true, '[{"title":"OK?","field_type":"check"}]')$$,
  '23514', null, 'release template needs a signature step');
create temp table tpl (kind text, id uuid);
grant all on tpl to authenticated;
insert into tpl select 'work', public.save_procedure_template(null, 'Greifer prüfen', 'Beschreibung', false,
  '[{"title":"Greifer gängig","field_type":"check"},
    {"title":"Druck","field_type":"number","unit":"bar"},
    {"title":"Bemerkung","field_type":"text","required":false}]');
insert into tpl select 'release', public.save_procedure_template(null, 'Freigabe', null, true,
  '[{"title":"Probelauf ok","field_type":"check"},{"title":"Unterschrift","field_type":"signature","required":false}]');
select is((select string_agg(number, ',' order by number) from public.procedure_templates), 'PR-001,PR-002', 'templates are numbered PR-001…');
select is((select string_agg(title || ':' || field_type || ':' || coalesce(unit, '-') || ':' || required, '|' order by position)
           from public.procedure_template_steps where template_id = (select id from tpl where kind = 'work')),
  'Greifer gängig:check:-:true|Druck:number:bar:true|Bemerkung:text:-:false', 'steps keep order, type, unit and required flag');
select is((select required from public.procedure_template_steps s join tpl on tpl.id = s.template_id
           where tpl.kind = 'release' and s.field_type = 'signature'), true, 'signature in a release checklist is always required');
select lives_ok($$select public.save_procedure_template((select id from tpl where kind = 'work'), 'Greifer prüfen', null, false,
  '[{"title":"Greifer gängig","field_type":"check"},{"title":"Druck","field_type":"number","unit":"bar"},
    {"title":"Bemerkung","field_type":"text","required":false}]')$$, 'editing a template replaces its steps');
select is((select count(*)::int from public.procedure_template_steps where template_id = (select id from tpl where kind = 'work')), 3,
  'no duplicate steps after editing');

select throws_ok($$update public.work_orders set status = 'done' where id = 'a3000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'status never changes by direct update, only through start/complete');

-- ---------- Tom (assigned technician) ----------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok($$select public.save_procedure_template(null, 'x', null, false, '[{"title":"a","field_type":"check"}]')$$,
  '42501', null, 'technicians cannot edit templates');
select lives_ok($$select public.attach_procedure_template('a3000000-0000-4000-8000-000000000001', (select id from tpl where kind = 'release'))$$,
  'assigned technician attaches the release checklist');
select lives_ok($$select public.attach_procedure_template('a3000000-0000-4000-8000-000000000001', (select id from tpl where kind = 'work'))$$,
  'and a work procedure');
select is((select string_agg(name || '=' || status, ' | ' order by position) from public.work_order_procedures),
  'PR-002 · Freigabe=locked | PR-001 · Greifer prüfen=open', 'release checklist is locked while other procedures are open');
select lives_ok($$select public.move_work_order_procedure((select id from public.work_order_procedures where is_release), 1)$$, 'reorder');
select is((select string_agg(name, ' | ' order by position) from public.work_order_procedures),
  'PR-001 · Greifer prüfen | PR-002 · Freigabe', 'release moved to the end');

select throws_ok($$select public.save_procedure_step((select id from public.work_order_procedure_steps where title = 'Greifer gängig'), 'ok')$$,
  '23514', 'Starte den Auftrag, bevor du die Anweisung ausfüllst.', 'steps can only be filled after start');

select lives_ok($$select public.start_work_order('a3000000-0000-4000-8000-000000000001')$$, 'start');
select is((select status::text || ':' || (started_at is not null) || ':' || (timer_running_since is not null) from public.work_orders),
  'in_progress:true:true', 'started: in progress, stopwatch runs');
select throws_ok($$select public.complete_work_order('a3000000-0000-4000-8000-000000000001')$$,
  '23514', 'Es sind noch Pflichtschritte offen.', 'cannot complete with open required steps');
select throws_ok($$select public.save_procedure_step((select id from public.work_order_procedure_steps where title = 'Probelauf ok'), 'ok')$$,
  '23514', null, 'locked release checklist cannot be filled');
select throws_ok($$select public.save_procedure_step((select id from public.work_order_procedure_steps where title = 'Greifer gängig'), 'kaputt')$$,
  '22023', null, 'invalid check result');

select is(public.save_procedure_step((select id from public.work_order_procedure_steps where title = 'Greifer gängig'), 'ok')::text,
  'in_progress', 'check saved');
select lives_ok($$select public.save_procedure_step((select id from public.work_order_procedure_steps where title = 'Druck'), null, 2.5)$$, 'number saved');
select is((select string_agg(status::text, ',' order by position) from public.work_order_procedures), 'done,open',
  'optional step not needed: procedure done, release unlocked');
select lives_ok($$select public.save_procedure_step((select id from public.work_order_procedure_steps where title = 'Druck'), p_clear => true)$$, 'clear a value');
select is((select string_agg(status::text, ',' order by position) from public.work_order_procedures), 'open,locked',
  'clearing a required value locks the release again');
select lives_ok($$select public.save_procedure_step((select id from public.work_order_procedure_steps where title = 'Druck'), null, 2.4)$$, 'number saved again');

-- Pause books the time.
reset role;
update public.work_orders set timer_running_since = now() - interval '95 minutes' where id = 'a3000000-0000-4000-8000-000000000001';
set local role authenticated;
select lives_ok($$select public.pause_work_order('a3000000-0000-4000-8000-000000000001')$$, 'pause');
select is((select user_id::text || ':' || minutes || ':' || source from public.time_entries),
  'aaaaaaaa-0000-4000-8000-000000000002:95:timer', 'pause books the stopwatch time for the user');

-- Tim is not assigned.
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","role":"authenticated"}', true);
select throws_ok($$select public.start_work_order('a3000000-0000-4000-8000-000000000001')$$, '42501', null, 'unassigned technician cannot start');
select throws_ok($$insert into public.time_entries (workspace_id, work_order_id, user_id, started_at, ended_at, minutes)
  select ws_a, 'a3000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000004', now(), now(), 5 from ids$$,
  '42501', null, 'unassigned technician cannot book time');

-- Tom finishes: release checklist + signature completes automatically.
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}', true);
select lives_ok($$select public.start_work_order('a3000000-0000-4000-8000-000000000001')$$, 'resume');
select lives_ok($$select public.save_procedure_step((select id from public.work_order_procedure_steps where title = 'Probelauf ok'), 'ok')$$, 'release check');
select is(public.save_procedure_step((select id from public.work_order_procedure_steps where title = 'Unterschrift'), p_file_path =>
  (select ws_a from ids)::text || '/work-orders/x/signature.png')::text, 'done', 'signature completes the order automatically');
select is((select status::text || ':' || (completed_at is not null) || ':' || (timer_running_since is null) from public.work_orders),
  'done:true:true', 'order done, stopwatch stopped');
select is((select count(*)::int from public.time_entries), 2, 'stopwatch time booked on completion');
select is((select status::text from public.work_requests), 'done', 'linked request is done');
select is((select status::text from public.assets where number = 'PAL'), 'in_operation', 'asset back in operation');
select throws_ok($$insert into public.work_order_notes (workspace_id, work_order_id, body)
  select ws_a, 'a3000000-0000-4000-8000-000000000001', 'zu spät' from ids$$, '23514', null, 'no notes on finished orders');

-- ---------- Alice (admin) reopens ----------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok($$select public.reopen_work_order('a3000000-0000-4000-8000-000000000001')$$, 'admin reopens');
select is((select w.status::text || ':' || r.status from public.work_orders w join public.work_requests r on r.work_order_id = w.id),
  'in_progress:approved', 'reopened order is in progress, request approved again');

-- ---------- Bob (other workspace) ----------
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.procedure_templates) + (select count(*)::int from public.work_order_procedure_steps)
          + (select count(*)::int from public.time_entries), 0, 'other workspace sees no templates, steps or times of A');
select throws_ok($$select public.start_work_order('a3000000-0000-4000-8000-000000000001')$$, 'P0002', null, 'cannot start orders of A');

select * from finish();
rollback;
