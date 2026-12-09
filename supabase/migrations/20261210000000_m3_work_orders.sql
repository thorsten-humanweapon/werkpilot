-- M3 – Work orders & procedures (SPEC 4.4, 4.5, W7, SPEC 8).
-- Notes, time entries, procedure templates (PR-001), procedures on work orders with the
-- release lock, start/stopwatch, completion automation (asset status, request done) and report path.
-- Execution state (status, timer, step results) changes only through the functions below.

create type public.time_entry_source as enum ('timer', 'manual', 'ai');
create type public.procedure_field_type as enum ('check', 'number', 'text', 'photo', 'signature');
create type public.procedure_status as enum ('locked', 'open', 'done');
create type public.check_result as enum ('ok', 'not_ok', 'na');

-- Readable numbers with configurable width: tg_argv[1] (default 6) → PR-001 for templates.
create or replace function public.assign_readable_number()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_prefix text := tg_argv[0];
  v_width int := coalesce(nullif(tg_argv[1], '')::int, 6);
begin
  new.number := v_prefix || '-' || lpad(public.next_number_for(new.workspace_id, tg_table_name)::text, v_width, '0');
  return new;
end $$;

-- A reopened work order sends its request back from „done“ to „approved“.
create or replace function public.guard_work_request()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'new' then
      raise exception 'Neue Meldungen beginnen im Status „neu“.' using errcode = '23514';
    end if;
    return new;
  end if;
  if new.workspace_id is distinct from old.workspace_id or new.number is distinct from old.number
     or new.asset_id is distinct from old.asset_id then
    raise exception 'Workspace, Nummer und Anlage einer Meldung sind unveränderlich.' using errcode = '23514';
  end if;
  if new.status is distinct from old.status and not (
       (old.status = 'new' and new.status in ('approved', 'rejected'))
    or (old.status = 'approved' and new.status = 'done')
    or (old.status = 'done' and new.status = 'approved')) then
    raise exception 'Statuswechsel von „%“ nach „%“ ist nicht erlaubt.', old.status, new.status using errcode = '23514';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.work_order_notes (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  work_order_id uuid not null,
  body          text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null default auth.uid(),
  foreign key (work_order_id, workspace_id) references public.work_orders (id, workspace_id) on delete cascade
);
create index work_order_notes_wo_idx on public.work_order_notes (work_order_id, created_at desc);

create table public.time_entries (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  work_order_id uuid not null,
  user_id       uuid not null,
  started_at    timestamptz not null,
  ended_at      timestamptz not null,
  minutes       integer not null check (minutes between 1 and 100000),
  source        public.time_entry_source not null default 'manual',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null default auth.uid(),
  check (ended_at >= started_at),
  foreign key (work_order_id, workspace_id) references public.work_orders (id, workspace_id) on delete cascade,
  foreign key (user_id, workspace_id) references public.profiles (id, workspace_id) on delete cascade
);
create index time_entries_wo_idx on public.time_entries (work_order_id, started_at);
create index time_entries_user_idx on public.time_entries (workspace_id, user_id, started_at desc);

create table public.procedure_templates (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  number       text not null default '', -- set by trigger assign_number (PR-001)
  name         text not null check (char_length(btrim(name)) between 1 and 200),
  description  text check (char_length(description) <= 2000),
  is_release   boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  unique (id, workspace_id),
  unique (workspace_id, number)
);

create table public.procedure_template_steps (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  template_id  uuid not null,
  position     integer not null check (position >= 0),
  title        text not null check (char_length(btrim(title)) between 1 and 300),
  instruction  text check (char_length(instruction) <= 2000),
  field_type   public.procedure_field_type not null default 'check',
  unit         text check (char_length(unit) <= 20),
  required     boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  unique (template_id, position),
  check (unit is null or field_type = 'number'),
  foreign key (template_id, workspace_id) references public.procedure_templates (id, workspace_id) on delete cascade
);

create table public.work_order_procedures (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  work_order_id uuid not null,
  name          text not null check (char_length(btrim(name)) between 1 and 200),
  template_id   uuid,
  position      integer not null check (position >= 0),
  is_release    boolean not null default false,
  status        public.procedure_status not null default 'open',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null default auth.uid(),
  unique (id, workspace_id),
  foreign key (work_order_id, workspace_id) references public.work_orders (id, workspace_id) on delete cascade,
  foreign key (template_id, workspace_id) references public.procedure_templates (id, workspace_id) on delete set null (template_id)
);
create index work_order_procedures_wo_idx on public.work_order_procedures (work_order_id, position);

create table public.work_order_procedure_steps (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  procedure_id  uuid not null,
  work_order_id uuid not null,
  position      integer not null check (position >= 0),
  title         text not null check (char_length(btrim(title)) between 1 and 300),
  instruction   text check (char_length(instruction) <= 2000),
  field_type    public.procedure_field_type not null,
  unit          text check (char_length(unit) <= 20),
  required      boolean not null default true,
  check_result  public.check_result,
  number_value  numeric(14,4),
  text_value    text check (char_length(text_value) <= 2000),
  photo_url     text,
  signature_url text,
  signed_by     uuid references public.profiles (id) on delete set null,
  signed_at     timestamptz,
  completed_by  uuid references public.profiles (id) on delete set null,
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null default auth.uid(),
  unique (procedure_id, position),
  check (photo_url is null or split_part(photo_url, '/', 1) = workspace_id::text),
  check (signature_url is null or split_part(signature_url, '/', 1) = workspace_id::text),
  foreign key (procedure_id, workspace_id) references public.work_order_procedures (id, workspace_id) on delete cascade,
  foreign key (work_order_id, workspace_id) references public.work_orders (id, workspace_id) on delete cascade
);
create index work_order_procedure_steps_wo_idx on public.work_order_procedure_steps (work_order_id);

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------
-- Who may execute a work order: planners/admins always; technicians when assigned personally,
-- via the assigned group, or when nobody is assigned yet.
create or replace function public.app_can_execute_work_order(p_work_order_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.app_can_plan() or exists (
    select 1 from public.work_orders w
     where w.id = p_work_order_id and w.workspace_id = public.app_workspace_id()
       and (auth.uid() = any (w.assigned_user_ids)
         or exists (select 1 from public.user_group_members m where m.group_id = w.assigned_group_id and m.user_id = auth.uid())
         or (cardinality(w.assigned_user_ids) = 0 and w.assigned_group_id is null)))
$$;

-- ---------------------------------------------------------------------------
-- Guards for direct client writes (current_user = authenticated). The security definer
-- functions below run as the owner and are not affected.
-- ---------------------------------------------------------------------------
create or replace function public.guard_work_order()
returns trigger language plpgsql as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'open' or new.started_at is not null or new.completed_at is not null
       or new.timer_running_since is not null or new.report_pdf_url is not null
       or new.source <> 'manual' or new.work_request_id is not null or new.maintenance_plan_id is not null then
      raise exception 'Neue Aufträge beginnen offen und manuell.' using errcode = '23514';
    end if;
    return new;
  end if;
  if old.status in ('done', 'cancelled') then
    raise exception 'Der Auftrag % ist abgeschlossen und kann nicht mehr bearbeitet werden.', old.number using errcode = '23514';
  end if;
  if new.workspace_id is distinct from old.workspace_id or new.number is distinct from old.number
     or new.status is distinct from old.status or new.started_at is distinct from old.started_at
     or new.completed_at is distinct from old.completed_at or new.timer_running_since is distinct from old.timer_running_since
     or new.report_pdf_url is distinct from old.report_pdf_url or new.source is distinct from old.source
     or new.work_request_id is distinct from old.work_request_id or new.maintenance_plan_id is distinct from old.maintenance_plan_id
     or new.reported_asset_status is distinct from old.reported_asset_status then
    raise exception 'Status, Zeiten und Herkunft eines Auftrags ändern sich nur über Start, Pause und Abschluss.' using errcode = '23514';
  end if;
  return new;
end $$;

-- Notes and time entries only while the work order is open or in progress.
-- Not security definer: current_user must stay the caller's role.
create or replace function public.guard_work_order_child()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_status public.work_order_status;
begin
  if current_user <> 'authenticated' then
    return coalesce(new, old);
  end if;
  select w.status into v_status from public.work_orders w where w.id = coalesce(new.work_order_id, old.work_order_id);
  if v_status in ('done', 'cancelled') then
    raise exception 'Der Auftrag ist abgeschlossen.' using errcode = '23514';
  end if;
  return coalesce(new, old);
end $$;

-- ---------------------------------------------------------------------------
-- Domain logic (mirrors packages/shared/src/workOrders.ts)
-- ---------------------------------------------------------------------------
create or replace function public.procedure_step_filled(s public.work_order_procedure_steps)
returns boolean language sql immutable set search_path = '' as $$
  select case s.field_type
    when 'check' then s.check_result is not null
    when 'number' then s.number_value is not null
    when 'text' then coalesce(btrim(s.text_value), '') <> ''
    when 'photo' then s.photo_url is not null
    when 'signature' then s.signature_url is not null
  end
$$;

-- Recomputes procedure states of a work order: a procedure is done when all required steps
-- are filled (all steps if none is required); release procedures stay locked until every
-- other procedure is done (SPEC 4.5).
create or replace function public.refresh_procedure_states(p_work_order_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_others_done boolean;
begin
  with filled as (
    select p.id,
           coalesce(bool_and(public.procedure_step_filled(s)) filter (where s.required), bool_and(public.procedure_step_filled(s)), true) as ok
      from public.work_order_procedures p
      left join public.work_order_procedure_steps s on s.procedure_id = p.id
     where p.work_order_id = p_work_order_id
     group by p.id
  )
  update public.work_order_procedures p
     set status = case when f.ok then 'done'::public.procedure_status else 'open'::public.procedure_status end
    from filled f
   where f.id = p.id and not p.is_release
     and p.status is distinct from (case when f.ok then 'done'::public.procedure_status else 'open'::public.procedure_status end);

  select coalesce(bool_and(p.status = 'done'), true) into v_others_done
    from public.work_order_procedures p where p.work_order_id = p_work_order_id and not p.is_release;

  with filled as (
    select p.id,
           coalesce(bool_and(public.procedure_step_filled(s)) filter (where s.required), bool_and(public.procedure_step_filled(s)), true) as ok
      from public.work_order_procedures p
      left join public.work_order_procedure_steps s on s.procedure_id = p.id
     where p.work_order_id = p_work_order_id and p.is_release
     group by p.id
  ), target as (
    select f.id, case when not v_others_done then 'locked'::public.procedure_status
                      when f.ok then 'done'::public.procedure_status
                      else 'open'::public.procedure_status end as status
      from filled f
  )
  update public.work_order_procedures p set status = t.status
    from target t where t.id = p.id and p.status is distinct from t.status;
end $$;

-- What still blocks completion (empty = may complete). SPEC 8: all required steps filled and
-- every release procedure signed.
create or replace function public.work_order_completion_blockers(p_work_order_id uuid)
returns text[] language sql stable security definer set search_path = '' as $$
  select array_remove(array[
    case when exists (
      select 1 from public.work_order_procedure_steps s
       where s.work_order_id = p_work_order_id and s.required and not public.procedure_step_filled(s))
      then 'required_steps' end,
    case when exists (
      select 1 from public.work_order_procedures p
       where p.work_order_id = p_work_order_id and p.is_release
         and not exists (select 1 from public.work_order_procedure_steps s
                          where s.procedure_id = p.id and s.field_type = 'signature' and s.signature_url is not null))
      then 'release_signature' end
  ], null)
$$;

-- SPEC 8: completing the order returns the asset to in_operation unless another open order still
-- reports it stopped (or restricted).
create or replace function public.asset_status_after_completion(p_asset_id uuid, p_work_order_id uuid)
returns public.asset_status language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.work_orders w where w.asset_id = p_asset_id and w.id <> p_work_order_id
                   and w.status in ('open', 'in_progress') and w.reported_asset_status = 'stopped') then 'stopped'::public.asset_status
    when exists (select 1 from public.work_orders w where w.asset_id = p_asset_id and w.id <> p_work_order_id
                   and w.status in ('open', 'in_progress') and w.reported_asset_status = 'restricted') then 'restricted'::public.asset_status
    else 'in_operation'::public.asset_status
  end
$$;

-- Stops a running stopwatch and books the time for the current user (source timer).
create or replace function public.stop_work_order_timer(p_work_order_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  w public.work_orders%rowtype;
  v_user uuid := auth.uid();
begin
  select * into w from public.work_orders where id = p_work_order_id;
  if w.timer_running_since is null then
    return;
  end if;
  if v_user is not null and exists (select 1 from public.profiles p where p.id = v_user and p.workspace_id = w.workspace_id) then
    insert into public.time_entries (workspace_id, work_order_id, user_id, started_at, ended_at, minutes, source, created_by)
    values (w.workspace_id, w.id, v_user, w.timer_running_since, now(),
            greatest(1, round(extract(epoch from now() - w.timer_running_since) / 60)::int), 'timer', v_user);
  end if;
  update public.work_orders set timer_running_since = null where id = w.id;
end $$;

create or replace function public.lock_executable_work_order(p_work_order_id uuid)
returns public.work_orders language plpgsql volatile security definer set search_path = '' as $$
declare
  w public.work_orders%rowtype;
begin
  select * into w from public.work_orders where id = p_work_order_id and workspace_id = public.app_workspace_id() for update;
  if not found then
    raise exception 'Auftrag nicht gefunden.' using errcode = 'P0002';
  end if;
  if not public.app_can_execute_work_order(p_work_order_id) then
    raise exception 'Du bist diesem Auftrag nicht zugewiesen.' using errcode = '42501';
  end if;
  return w;
end $$;

-- Internal: completion automation (W7). Caller has checked permission and blockers.
create or replace function public.finish_work_order(p_work_order_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  w public.work_orders%rowtype;
  v_next public.asset_status;
begin
  perform public.stop_work_order_timer(p_work_order_id);
  update public.work_orders set status = 'done', completed_at = now(), timer_running_since = null
   where id = p_work_order_id returning * into w;

  if w.asset_id is not null and w.reported_asset_status in ('stopped', 'restricted') then
    v_next := public.asset_status_after_completion(w.asset_id, w.id);
    update public.assets set status = v_next where id = w.asset_id and status is distinct from v_next;
  end if;

  if w.work_request_id is not null then
    update public.work_requests set status = 'done' where id = w.work_request_id and status = 'approved';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Execution API (called by the web app; all checks happen here)
-- ---------------------------------------------------------------------------
-- Start (open → in_progress) or resume the stopwatch.
create or replace function public.start_work_order(p_work_order_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  w public.work_orders%rowtype := public.lock_executable_work_order(p_work_order_id);
begin
  if w.status not in ('open', 'in_progress') then
    raise exception 'Der Auftrag % ist abgeschlossen.', w.number using errcode = '23514';
  end if;
  if w.timer_running_since is not null then
    return;
  end if;
  update public.work_orders
     set status = 'in_progress', started_at = coalesce(started_at, now()), timer_running_since = now()
   where id = w.id;
end $$;

create or replace function public.pause_work_order(p_work_order_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  w public.work_orders%rowtype := public.lock_executable_work_order(p_work_order_id);
begin
  if w.status <> 'in_progress' then
    raise exception 'Der Auftrag % läuft nicht.', w.number using errcode = '23514';
  end if;
  perform public.stop_work_order_timer(w.id);
end $$;

create or replace function public.complete_work_order(p_work_order_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  w public.work_orders%rowtype := public.lock_executable_work_order(p_work_order_id);
  v_blockers text[];
begin
  if w.status <> 'in_progress' then
    raise exception 'Starte den Auftrag, bevor du ihn abschließt.' using errcode = '23514';
  end if;
  v_blockers := public.work_order_completion_blockers(w.id);
  if 'required_steps' = any (v_blockers) then
    raise exception 'Es sind noch Pflichtschritte offen.' using errcode = '23514';
  end if;
  if 'release_signature' = any (v_blockers) then
    raise exception 'Die Freigabe ist noch nicht unterschrieben.' using errcode = '23514';
  end if;
  perform public.finish_work_order(w.id);
end $$;

create or replace function public.cancel_work_order(p_work_order_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  w public.work_orders%rowtype;
begin
  if not public.app_can_plan() then
    raise exception 'Nur Planer und Admins dürfen Aufträge abbrechen.' using errcode = '42501';
  end if;
  w := public.lock_executable_work_order(p_work_order_id);
  if w.status not in ('open', 'in_progress') then
    raise exception 'Der Auftrag % ist bereits abgeschlossen.', w.number using errcode = '23514';
  end if;
  perform public.stop_work_order_timer(w.id);
  update public.work_orders set status = 'cancelled', timer_running_since = null where id = w.id;
end $$;

-- Admins may reopen a finished order (SPEC 8, logged). The request goes back to approved.
create or replace function public.reopen_work_order(p_work_order_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  w public.work_orders%rowtype;
begin
  if not public.app_is_admin() then
    raise exception 'Nur Admins dürfen Aufträge wieder öffnen.' using errcode = '42501';
  end if;
  w := public.lock_executable_work_order(p_work_order_id);
  if w.status not in ('done', 'cancelled') then
    raise exception 'Der Auftrag % ist nicht abgeschlossen.', w.number using errcode = '23514';
  end if;
  update public.work_orders
     set status = case when w.status = 'done' or w.started_at is not null then 'in_progress'::public.work_order_status else 'open'::public.work_order_status end,
         completed_at = null, report_pdf_url = null
   where id = w.id;
  if w.work_request_id is not null then
    update public.work_requests set status = 'approved' where id = w.work_request_id and status = 'done';
  end if;
end $$;

-- Stores the generated report (W7) on a finished order.
create or replace function public.set_work_order_report(p_work_order_id uuid, p_path text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  w public.work_orders%rowtype := public.lock_executable_work_order(p_work_order_id);
begin
  if w.status <> 'done' then
    raise exception 'Der Bericht entsteht erst beim Abschluss.' using errcode = '23514';
  end if;
  if split_part(p_path, '/', 1) <> w.workspace_id::text then
    raise exception 'invalid path' using errcode = '22023';
  end if;
  update public.work_orders set report_pdf_url = p_path where id = w.id;
end $$;

-- Copies a template (with all steps) onto the work order.
create or replace function public.attach_procedure_template(p_work_order_id uuid, p_template_id uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  w public.work_orders%rowtype := public.lock_executable_work_order(p_work_order_id);
  t public.procedure_templates%rowtype;
  v_id uuid;
begin
  if w.status not in ('open', 'in_progress') then
    raise exception 'Der Auftrag % ist abgeschlossen.', w.number using errcode = '23514';
  end if;
  select * into t from public.procedure_templates where id = p_template_id and workspace_id = w.workspace_id;
  if not found then
    raise exception 'Vorlage nicht gefunden.' using errcode = 'P0002';
  end if;
  insert into public.work_order_procedures (workspace_id, work_order_id, name, template_id, position, is_release, created_by)
  values (w.workspace_id, w.id, t.number || ' · ' || t.name, t.id,
          coalesce((select max(position) + 1 from public.work_order_procedures where work_order_id = w.id), 0),
          t.is_release, auth.uid())
  returning id into v_id;
  insert into public.work_order_procedure_steps (workspace_id, procedure_id, work_order_id, position, title, instruction,
                                                 field_type, unit, required, created_by)
  select w.workspace_id, v_id, w.id, s.position, s.title, s.instruction, s.field_type, s.unit,
         s.required or s.field_type = 'signature' and t.is_release, auth.uid()
    from public.procedure_template_steps s where s.template_id = t.id order by s.position;
  perform public.refresh_procedure_states(w.id);
  return v_id;
end $$;

-- Removes a procedure that has no results yet.
create or replace function public.remove_work_order_procedure(p_procedure_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_wo uuid;
  w public.work_orders%rowtype;
begin
  select work_order_id into v_wo from public.work_order_procedures where id = p_procedure_id and workspace_id = public.app_workspace_id();
  if v_wo is null then
    raise exception 'Anweisung nicht gefunden.' using errcode = 'P0002';
  end if;
  w := public.lock_executable_work_order(v_wo);
  if w.status not in ('open', 'in_progress') then
    raise exception 'Der Auftrag % ist abgeschlossen.', w.number using errcode = '23514';
  end if;
  if exists (select 1 from public.work_order_procedure_steps s where s.procedure_id = p_procedure_id and s.completed_at is not null) then
    raise exception 'Bereits ausgefüllte Anweisungen können nicht entfernt werden.' using errcode = '23514';
  end if;
  delete from public.work_order_procedures where id = p_procedure_id;
  perform public.refresh_procedure_states(w.id);
end $$;

-- Moves a procedure one place up (-1) or down (+1).
create or replace function public.move_work_order_procedure(p_procedure_id uuid, p_direction int)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  p public.work_order_procedures%rowtype;
  n public.work_order_procedures%rowtype;
begin
  select * into p from public.work_order_procedures where id = p_procedure_id and workspace_id = public.app_workspace_id();
  if not found then
    raise exception 'Anweisung nicht gefunden.' using errcode = 'P0002';
  end if;
  perform public.lock_executable_work_order(p.work_order_id);
  select * into n from public.work_order_procedures
   where work_order_id = p.work_order_id
     and case when p_direction < 0 then position < p.position else position > p.position end
   order by case when p_direction < 0 then -position else position end
   limit 1;
  if not found then
    return;
  end if;
  update public.work_order_procedures set position = n.position where id = p.id;
  update public.work_order_procedures set position = p.position where id = n.id;
end $$;

-- Saves one step result. Requires a started order and an unlocked procedure. When the order
-- has a release procedure and nothing blocks completion any more (signature given), the order
-- completes automatically. Returns the order status afterwards.
create or replace function public.save_procedure_step(
  p_step_id uuid,
  p_check_result text default null,
  p_number_value numeric default null,
  p_text_value text default null,
  p_file_path text default null,
  p_clear boolean default false
) returns public.work_order_status
language plpgsql volatile security definer set search_path = '' as $$
declare
  s public.work_order_procedure_steps%rowtype;
  v_proc public.work_order_procedures%rowtype;
  w public.work_orders%rowtype;
  v_has_value boolean;
  v_text text := nullif(btrim(coalesce(p_text_value, '')), '');
begin
  select * into s from public.work_order_procedure_steps where id = p_step_id and workspace_id = public.app_workspace_id();
  if not found then
    raise exception 'Schritt nicht gefunden.' using errcode = 'P0002';
  end if;
  w := public.lock_executable_work_order(s.work_order_id);
  if w.status <> 'in_progress' then
    raise exception 'Starte den Auftrag, bevor du die Anweisung ausfüllst.' using errcode = '23514';
  end if;
  select * into v_proc from public.work_order_procedures where id = s.procedure_id;
  if v_proc.status = 'locked' then
    raise exception 'Die Freigabe ist erst möglich, wenn alle anderen Anweisungen erledigt sind.' using errcode = '23514';
  end if;
  if p_file_path is not null and split_part(p_file_path, '/', 1) <> w.workspace_id::text then
    raise exception 'invalid path' using errcode = '22023';
  end if;
  if p_check_result is not null and p_check_result not in ('ok', 'not_ok', 'na') then
    raise exception 'invalid check result' using errcode = '22023';
  end if;

  if p_clear then
    update public.work_order_procedure_steps
       set check_result = null, number_value = null, text_value = null, photo_url = null, signature_url = null,
           signed_by = null, signed_at = null, completed_by = null, completed_at = null
     where id = s.id;
  else
    v_has_value := case s.field_type
      when 'check' then p_check_result is not null
      when 'number' then p_number_value is not null
      when 'text' then v_text is not null
      else p_file_path is not null
    end;
    if not v_has_value then
      raise exception 'Bitte einen Wert angeben.' using errcode = '22023';
    end if;
    update public.work_order_procedure_steps
       set check_result  = case when s.field_type = 'check' then p_check_result::public.check_result else check_result end,
           number_value  = case when s.field_type = 'number' then p_number_value else number_value end,
           text_value    = case when s.field_type = 'text' then v_text else text_value end,
           photo_url     = case when s.field_type = 'photo' then p_file_path else photo_url end,
           signature_url = case when s.field_type = 'signature' then p_file_path else signature_url end,
           signed_by     = case when s.field_type = 'signature' then auth.uid() else signed_by end,
           signed_at     = case when s.field_type = 'signature' then now() else signed_at end,
           completed_by  = auth.uid(),
           completed_at  = now()
     where id = s.id;
  end if;

  perform public.refresh_procedure_states(w.id);

  if not p_clear
     and exists (select 1 from public.work_order_procedures p where p.work_order_id = w.id and p.is_release)
     and cardinality(public.work_order_completion_blockers(w.id)) = 0 then
    perform public.finish_work_order(w.id);
    return 'done';
  end if;
  return w.status;
end $$;

-- Creates or replaces a template with all its steps (S12 editor). Planners and admins only.
-- p_steps: [{title, instruction, field_type, unit, required}, …] in order.
create or replace function public.save_procedure_template(
  p_id uuid,
  p_name text,
  p_description text,
  p_is_release boolean,
  p_steps jsonb
) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ws uuid := public.app_workspace_id();
  v_id uuid := p_id;
begin
  if v_ws is null or not public.app_can_plan() then
    raise exception 'Nur Planer und Admins dürfen Vorlagen bearbeiten.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_steps) <> 'array' or jsonb_array_length(p_steps) = 0 then
    raise exception 'Eine Anweisung braucht mindestens einen Schritt.' using errcode = '23514';
  end if;
  if coalesce(p_is_release, false) and not exists (
       select 1 from jsonb_array_elements(p_steps) e where e ->> 'field_type' = 'signature') then
    raise exception 'Eine Freigabe-Checkliste braucht einen Unterschrift-Schritt.' using errcode = '23514';
  end if;

  if v_id is null then
    insert into public.procedure_templates (workspace_id, name, description, is_release)
    values (v_ws, btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), coalesce(p_is_release, false))
    returning id into v_id;
  else
    update public.procedure_templates
       set name = btrim(p_name), description = nullif(btrim(coalesce(p_description, '')), ''), is_release = coalesce(p_is_release, false)
     where id = v_id and workspace_id = v_ws;
    if not found then
      raise exception 'Vorlage nicht gefunden.' using errcode = 'P0002';
    end if;
    delete from public.procedure_template_steps where template_id = v_id;
  end if;

  insert into public.procedure_template_steps (workspace_id, template_id, position, title, instruction, field_type, unit, required)
  select v_ws, v_id, (e.ord - 1)::int, btrim(e.value ->> 'title'),
         nullif(btrim(coalesce(e.value ->> 'instruction', '')), ''),
         (e.value ->> 'field_type')::public.procedure_field_type,
         case when e.value ->> 'field_type' = 'number' then nullif(btrim(coalesce(e.value ->> 'unit', '')), '') end,
         coalesce((e.value ->> 'required')::boolean, true) or (e.value ->> 'field_type' = 'signature' and coalesce(p_is_release, false))
    from jsonb_array_elements(p_steps) with ordinality e(value, ord);
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create trigger assign_number before insert on public.procedure_templates
  for each row execute function public.assign_readable_number('PR', '3');
create trigger guard_work_order before insert or update on public.work_orders
  for each row execute function public.guard_work_order();
create trigger guard_work_order_child before insert or update or delete on public.work_order_notes
  for each row execute function public.guard_work_order_child();
create trigger guard_work_order_child before insert or update or delete on public.time_entries
  for each row execute function public.guard_work_order_child();

create trigger set_updated_at before update on public.work_order_notes for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.time_entries for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.procedure_templates for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.procedure_template_steps for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.work_order_procedures for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.work_order_procedure_steps for each row execute function public.set_updated_at();

create trigger log_activity after insert or update or delete on public.work_order_notes for each row execute function public.log_activity();
create trigger log_activity after insert or update or delete on public.time_entries for each row execute function public.log_activity();
create trigger log_activity after insert or update or delete on public.procedure_templates for each row execute function public.log_activity();
create trigger log_activity after insert or update or delete on public.work_order_procedures for each row execute function public.log_activity();
create trigger log_activity after update on public.work_order_procedure_steps for each row execute function public.log_activity();

-- ---------------------------------------------------------------------------
-- Read models
-- ---------------------------------------------------------------------------
create or replace view public.work_order_list with (security_invoker = true) as
select
  w.id, w.workspace_id, w.number, w.subject, w.type, w.priority, w.status, w.asset_id,
  w.assigned_group_id, w.start_date, w.due_date, w.source, w.work_request_id, w.reported_asset_status,
  w.created_at, w.updated_at,
  a.number as asset_number, a.name as asset_name,
  g.name as group_name,
  r.number as work_request_number,
  w.assigned_user_ids, w.estimated_minutes, w.started_at, w.completed_at, w.timer_running_since,
  (select coalesce(array_agg(p.full_name order by p.full_name), '{}') from public.profiles p where p.id = any (w.assigned_user_ids)) as assignee_names,
  (select coalesce(sum(t.minutes), 0) from public.time_entries t where t.work_order_id = w.id)::int as booked_minutes
from public.work_orders w
left join public.assets a on a.id = w.asset_id
left join public.user_groups g on g.id = w.assigned_group_id
left join public.work_requests r on r.id = w.work_request_id;

create view public.procedure_template_list with (security_invoker = true) as
select t.id, t.workspace_id, t.number, t.name, t.description, t.is_release, t.created_at, t.updated_at,
       (select count(*) from public.procedure_template_steps s where s.template_id = t.id)::int as step_count,
       (select count(*) from public.work_order_procedures p where p.template_id = t.id)::int as usage_count
from public.procedure_templates t;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.work_order_notes enable row level security;
alter table public.time_entries enable row level security;
alter table public.procedure_templates enable row level security;
alter table public.procedure_template_steps enable row level security;
alter table public.work_order_procedures enable row level security;
alter table public.work_order_procedure_steps enable row level security;

create policy work_order_notes_select on public.work_order_notes for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy work_order_notes_insert on public.work_order_notes for insert to authenticated
  with check (workspace_id = public.app_workspace_id() and created_by = auth.uid());
create policy work_order_notes_delete on public.work_order_notes for delete to authenticated
  using (workspace_id = public.app_workspace_id() and (created_by = auth.uid() or public.app_is_admin()));

-- Time: everyone sees; executors book for themselves, planners for anyone; delete own or as planner.
create policy time_entries_select on public.time_entries for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy time_entries_insert on public.time_entries for insert to authenticated
  with check (workspace_id = public.app_workspace_id() and created_by = auth.uid()
              and (public.app_can_plan() or (user_id = auth.uid() and public.app_can_execute_work_order(work_order_id))));
create policy time_entries_delete on public.time_entries for delete to authenticated
  using (workspace_id = public.app_workspace_id() and (user_id = auth.uid() or public.app_can_plan()));

create policy procedure_templates_select on public.procedure_templates for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy procedure_templates_delete on public.procedure_templates for delete to authenticated
  using (workspace_id = public.app_workspace_id() and public.app_can_plan());
create policy procedure_template_steps_select on public.procedure_template_steps for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy work_order_procedures_select on public.work_order_procedures for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy work_order_procedure_steps_select on public.work_order_procedure_steps for select to authenticated
  using (workspace_id = public.app_workspace_id());

revoke all on public.work_order_notes, public.time_entries, public.procedure_templates, public.procedure_template_steps,
  public.work_order_procedures, public.work_order_procedure_steps, public.procedure_template_list from anon;
revoke update on public.work_order_notes, public.time_entries from authenticated;
revoke insert, update on public.procedure_templates from authenticated;
revoke insert, update, delete on public.procedure_template_steps, public.work_order_procedures,
  public.work_order_procedure_steps from authenticated;

-- Internal helpers: not callable through the API.
revoke execute on function public.refresh_procedure_states(uuid) from public, anon, authenticated;
revoke execute on function public.stop_work_order_timer(uuid) from public, anon, authenticated;
revoke execute on function public.finish_work_order(uuid) from public, anon, authenticated;
revoke execute on function public.lock_executable_work_order(uuid) from public, anon, authenticated;
revoke execute on function public.asset_status_after_completion(uuid, uuid) from public, anon, authenticated;

-- API for signed-in members (each function checks role/assignment itself).
revoke execute on function public.app_can_execute_work_order(uuid) from public, anon;
revoke execute on function public.work_order_completion_blockers(uuid) from public, anon;
revoke execute on function public.start_work_order(uuid) from public, anon;
revoke execute on function public.pause_work_order(uuid) from public, anon;
revoke execute on function public.complete_work_order(uuid) from public, anon;
revoke execute on function public.cancel_work_order(uuid) from public, anon;
revoke execute on function public.reopen_work_order(uuid) from public, anon;
revoke execute on function public.set_work_order_report(uuid, text) from public, anon;
revoke execute on function public.attach_procedure_template(uuid, uuid) from public, anon;
revoke execute on function public.remove_work_order_procedure(uuid) from public, anon;
revoke execute on function public.move_work_order_procedure(uuid, int) from public, anon;
revoke execute on function public.save_procedure_step(uuid, text, numeric, text, text, boolean) from public, anon;
revoke execute on function public.save_procedure_template(uuid, text, text, boolean, jsonb) from public, anon;
grant execute on function public.app_can_execute_work_order(uuid), public.work_order_completion_blockers(uuid),
  public.start_work_order(uuid), public.pause_work_order(uuid), public.complete_work_order(uuid),
  public.cancel_work_order(uuid), public.reopen_work_order(uuid), public.set_work_order_report(uuid, text),
  public.attach_procedure_template(uuid, uuid), public.remove_work_order_procedure(uuid),
  public.move_work_order_procedure(uuid, int), public.save_procedure_step(uuid, text, numeric, text, text, boolean),
  public.save_procedure_template(uuid, text, text, boolean, jsonb) to authenticated;
