-- M2 – Work requests (SPEC 4.3) incl. public QR reporting (W5), review → work order (W6).
-- Also creates the work order table (SPEC 4.4) and generic attachments (SPEC 4.8), because
-- approving a request already produces a work order. The work order UI follows in M3.

create type public.work_request_status as enum ('new', 'approved', 'rejected', 'done');
create type public.reported_asset_status as enum ('running', 'restricted', 'stopped');
create type public.failure_type as enum ('mechanical', 'electrical', 'software', 'other');
create type public.work_order_type as enum ('preventive', 'inspection', 'repair');
create type public.work_order_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.work_order_status as enum ('open', 'in_progress', 'done', 'cancelled');
create type public.work_order_source as enum ('manual', 'work_request', 'maintenance_plan');

-- Workspace setting for the public form (S15 „Meldeformular-Optionen“, SPEC 13: optional by default).
alter table public.workspaces add column request_email_required boolean not null default false;

-- Planners and admins review requests and plan work orders.
create or replace function public.app_can_plan()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_role() in ('admin', 'planner'), false)
$$;

-- ---------------------------------------------------------------------------
-- Numbering for an explicit workspace (public submissions have no session).
-- next_number() keeps its signature and delegates here.
-- ---------------------------------------------------------------------------
create or replace function public.next_number_for(p_workspace_id uuid, p_entity text)
returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare
  v_value bigint;
begin
  insert into public.counters (workspace_id, entity) values (p_workspace_id, p_entity)
    on conflict (workspace_id, entity) do nothing;
  select c.next_value into v_value from public.counters c
    where c.workspace_id = p_workspace_id and c.entity = p_entity
    for update;
  update public.counters set next_value = v_value + 1
    where workspace_id = p_workspace_id and entity = p_entity;
  return v_value;
end $$;

create or replace function public.next_number(p_entity text)
returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ws uuid := public.app_workspace_id();
begin
  if v_ws is null then
    raise exception 'not a workspace member' using errcode = '42501';
  end if;
  return public.next_number_for(v_ws, p_entity);
end $$;

-- Fills `number` on insert (WR-000001 / WO-000001), ignoring any client value.
create or replace function public.assign_readable_number()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_prefix text := tg_argv[0];
begin
  new.number := v_prefix || '-' || lpad(public.next_number_for(new.workspace_id, tg_table_name)::text, 6, '0');
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.work_requests (
  id                    uuid primary key default gen_random_uuid(),
  workspace_id          uuid not null references public.workspaces (id) on delete cascade,
  number                text not null default '', -- set by trigger assign_number
  asset_id              uuid not null,
  description           text not null check (char_length(btrim(description)) between 1 and 1000),
  reported_asset_status public.reported_asset_status not null,
  failure_types         public.failure_type[] not null default '{}'
                          check (cardinality(failure_types) between 1 and 4),
  status                public.work_request_status not null default 'new',
  reporter_email        text check (reporter_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(reporter_email) <= 254),
  reporter_user_id      uuid references public.profiles (id) on delete set null,
  work_order_id         uuid,
  rejection_reason      text check (char_length(rejection_reason) <= 500),
  decided_by            uuid references public.profiles (id) on delete set null,
  decided_at            timestamptz,
  search                tsvector generated always as (
                          setweight(to_tsvector('german'::regconfig, number || ' ' || replace(number, '-', ' ')), 'A') ||
                          setweight(to_tsvector('german'::regconfig, description), 'B')
                        ) stored,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references auth.users (id) on delete set null default auth.uid(),
  unique (id, workspace_id),
  unique (workspace_id, number),
  check ((status = 'rejected') = (rejection_reason is not null)),
  foreign key (asset_id, workspace_id) references public.assets (id, workspace_id) on delete cascade
);
create index work_requests_list_idx on public.work_requests (workspace_id, status, created_at desc);
create index work_requests_asset_idx on public.work_requests (asset_id, created_at desc);
create index work_requests_search_idx on public.work_requests using gin (search);

create table public.work_orders (
  id                    uuid primary key default gen_random_uuid(),
  workspace_id          uuid not null references public.workspaces (id) on delete cascade,
  number                text not null default '', -- set by trigger assign_number
  subject               text not null check (char_length(btrim(subject)) between 1 and 200),
  description           text check (char_length(description) <= 10000),
  type                  public.work_order_type not null default 'repair',
  priority              public.work_order_priority not null default 'medium',
  status                public.work_order_status not null default 'open',
  asset_id              uuid,
  assigned_group_id     uuid,
  assigned_user_ids     uuid[] not null default '{}',
  start_date            date,
  due_date              date,
  estimated_minutes     integer check (estimated_minutes between 0 and 100000),
  source                public.work_order_source not null default 'manual',
  work_request_id       uuid,
  maintenance_plan_id   uuid, -- FK follows with maintenance plans (M5)
  started_at            timestamptz,
  completed_at          timestamptz,
  timer_running_since   timestamptz,
  reported_asset_status public.reported_asset_status,
  report_pdf_url        text,
  search                tsvector generated always as (
                          setweight(to_tsvector('german'::regconfig, number || ' ' || replace(number, '-', ' ') || ' ' || subject), 'A') ||
                          setweight(to_tsvector('german'::regconfig, coalesce(description, '')), 'B')
                        ) stored,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references auth.users (id) on delete set null default auth.uid(),
  unique (id, workspace_id),
  unique (workspace_id, number),
  check (due_date is null or start_date is null or due_date >= start_date),
  foreign key (asset_id, workspace_id) references public.assets (id, workspace_id) on delete set null (asset_id),
  foreign key (assigned_group_id, workspace_id) references public.user_groups (id, workspace_id) on delete set null (assigned_group_id),
  constraint work_orders_work_request_fkey
    foreign key (work_request_id, workspace_id) references public.work_requests (id, workspace_id) on delete set null (work_request_id)
);
create index work_orders_list_idx on public.work_orders (workspace_id, status, created_at desc);
create index work_orders_asset_idx on public.work_orders (asset_id, created_at desc);
create index work_orders_search_idx on public.work_orders using gin (search);

alter table public.work_requests
  add constraint work_requests_work_order_fkey foreign key (work_order_id, workspace_id) references public.work_orders (id, workspace_id) on delete set null (work_order_id);

-- Generic attachments (SPEC 4.8). Files live in the bucket `workspace-files` below `{workspace_id}/…`.
create table public.attachments (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  entity_type  text not null check (entity_type in ('work_request', 'work_order', 'asset')),
  entity_id    uuid not null,
  file_url     text not null,
  file_name    text not null check (char_length(file_name) between 1 and 255),
  mime         text not null check (char_length(mime) <= 120),
  size         bigint not null check (size between 0 and 20971520),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  check (split_part(file_url, '/', 1) = workspace_id::text)
);
create index attachments_entity_idx on public.attachments (workspace_id, entity_type, entity_id);

-- Rate limiting for the public endpoint (SPEC W5): one row per accepted or attempted submission.
-- Only hashes of IP addresses are stored (SPEC 10, DSGVO).
create table public.public_request_attempts (
  id         bigint generated always as identity primary key,
  ip_hash    text not null,
  qr_token   text not null,
  created_at timestamptz not null default now()
);
create index public_request_attempts_ip_idx on public.public_request_attempts (ip_hash, created_at desc);
create index public_request_attempts_token_idx on public.public_request_attempts (qr_token, created_at desc);

-- ---------------------------------------------------------------------------
-- Business rules (SPEC 8)
-- ---------------------------------------------------------------------------
-- work_request: new → approved | rejected; approved → done. Workspace, asset and number are fixed.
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
    or (old.status = 'approved' and new.status = 'done')) then
    raise exception 'Statuswechsel von „%“ nach „%“ ist nicht erlaubt.', old.status, new.status using errcode = '23514';
  end if;
  return new;
end $$;

-- Asset status after approving a request: stopped/restricted reports set the asset; „running“ leaves it.
create or replace function public.asset_status_after_report(p_current public.asset_status, p_reported public.reported_asset_status)
returns public.asset_status language sql immutable set search_path = '' as $$
  select case p_reported
    when 'stopped' then 'stopped'::public.asset_status
    when 'restricted' then case when p_current = 'stopped' then p_current else 'restricted'::public.asset_status end
    else p_current
  end
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create trigger assign_number before insert on public.work_requests
  for each row execute function public.assign_readable_number('WR');
create trigger assign_number before insert on public.work_orders
  for each row execute function public.assign_readable_number('WO');
create trigger guard_work_request before insert or update on public.work_requests
  for each row execute function public.guard_work_request();

create trigger set_updated_at before update on public.work_requests for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.work_orders for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.attachments for each row execute function public.set_updated_at();

create trigger log_activity after insert or update or delete on public.work_requests for each row execute function public.log_activity();
create trigger log_activity after insert or update or delete on public.work_orders for each row execute function public.log_activity();
create trigger log_activity after insert or update or delete on public.attachments for each row execute function public.log_activity();

-- ---------------------------------------------------------------------------
-- Read model for the request list (S2). RLS of the caller applies.
-- ---------------------------------------------------------------------------
create view public.work_request_list with (security_invoker = true) as
select
  r.id, r.workspace_id, r.number, r.status, r.asset_id, r.reported_asset_status, r.failure_types,
  r.description, r.reporter_email, r.reporter_user_id, r.work_order_id, r.rejection_reason,
  r.created_at, r.updated_at,
  a.number as asset_number, a.name as asset_name, a.criticality as asset_criticality,
  wo.number as work_order_number,
  p.full_name as reporter_name,
  (select count(*) from public.attachments f
     where f.entity_type = 'work_request' and f.entity_id = r.id and f.workspace_id = r.workspace_id)::int as attachment_count
from public.work_requests r
join public.assets a on a.id = r.asset_id
left join public.work_orders wo on wo.id = r.work_order_id
left join public.profiles p on p.id = r.reporter_user_id;

create view public.work_order_list with (security_invoker = true) as
select
  w.id, w.workspace_id, w.number, w.subject, w.type, w.priority, w.status, w.asset_id,
  w.assigned_group_id, w.start_date, w.due_date, w.source, w.work_request_id, w.reported_asset_status,
  w.created_at, w.updated_at,
  a.number as asset_number, a.name as asset_name,
  g.name as group_name,
  r.number as work_request_number
from public.work_orders w
left join public.assets a on a.id = w.asset_id
left join public.user_groups g on g.id = w.assigned_group_id
left join public.work_requests r on r.id = w.work_request_id;

-- ---------------------------------------------------------------------------
-- W6: approve (creates the work order, sets asset status) / reject. Atomic, planners and admins only.
-- ---------------------------------------------------------------------------
create or replace function public.approve_work_request(
  p_request_id uuid,
  p_subject text,
  p_description text,
  p_type public.work_order_type,
  p_priority public.work_order_priority,
  p_group_id uuid
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ws uuid := public.app_workspace_id();
  r public.work_requests%rowtype;
  v_wo uuid;
begin
  if v_ws is null or not public.app_can_plan() then
    raise exception 'Nur Planer und Admins dürfen Meldungen genehmigen.' using errcode = '42501';
  end if;
  select * into r from public.work_requests where id = p_request_id and workspace_id = v_ws for update;
  if not found then
    raise exception 'Meldung nicht gefunden.' using errcode = 'P0002';
  end if;
  if r.status <> 'new' then
    raise exception 'Die Meldung % wurde bereits bearbeitet.', r.number using errcode = '23514';
  end if;

  insert into public.work_orders (workspace_id, subject, description, type, priority, asset_id, assigned_group_id,
                                  source, work_request_id, reported_asset_status)
  values (v_ws, btrim(p_subject), nullif(btrim(coalesce(p_description, '')), ''), coalesce(p_type, 'repair'),
          coalesce(p_priority, 'medium'), r.asset_id, p_group_id, 'work_request', r.id, r.reported_asset_status)
  returning id into v_wo;

  update public.work_requests
     set status = 'approved', work_order_id = v_wo, decided_by = auth.uid(), decided_at = now()
   where id = r.id;

  update public.assets a
     set status = public.asset_status_after_report(a.status, r.reported_asset_status)
   where a.id = r.asset_id
     and a.status is distinct from public.asset_status_after_report(a.status, r.reported_asset_status);

  return v_wo;
end $$;

create or replace function public.reject_work_request(p_request_id uuid, p_reason text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ws uuid := public.app_workspace_id();
  v_reason text := btrim(coalesce(p_reason, ''));
  r public.work_requests%rowtype;
begin
  if v_ws is null or not public.app_can_plan() then
    raise exception 'Nur Planer und Admins dürfen Meldungen ablehnen.' using errcode = '42501';
  end if;
  if v_reason = '' then
    raise exception 'Bitte einen Grund angeben.' using errcode = '23514';
  end if;
  select * into r from public.work_requests where id = p_request_id and workspace_id = v_ws for update;
  if not found then
    raise exception 'Meldung nicht gefunden.' using errcode = 'P0002';
  end if;
  if r.status <> 'new' then
    raise exception 'Die Meldung % wurde bereits bearbeitet.', r.number using errcode = '23514';
  end if;
  update public.work_requests
     set status = 'rejected', rejection_reason = v_reason, decided_by = auth.uid(), decided_at = now()
   where id = r.id;
end $$;

-- ---------------------------------------------------------------------------
-- Public QR endpoint helpers. Only the service role (Edge Function `public-work-request`) may call them.
-- ---------------------------------------------------------------------------
-- P1: what an anonymous visitor may see about the asset behind a QR token.
create or replace function public.public_asset_by_token(p_token text)
returns table (id uuid, number text, name text, status public.asset_status, image_url text,
               workspace_name text, email_required boolean)
language sql stable security definer set search_path = '' as $$
  select a.id, a.number, a.name, a.status, a.image_url, w.name, w.request_email_required
  from public.assets a join public.workspaces w on w.id = a.workspace_id
  where a.qr_token = p_token
$$;

-- P2 submit: validates, rate-limits per IP hash and per token, inserts the request.
-- Returns the new request (id, number, workspace) or raises:
--   P0002 unknown token / asset mismatch · 54000 rate limit · 23514/22023 validation.
create or replace function public.submit_public_work_request(
  p_token text,
  p_asset_id uuid,
  p_ip_hash text,
  p_reported_asset_status text,
  p_failure_types text[],
  p_description text,
  p_email text,
  p_limit_per_ip int default 5,
  p_limit_per_token int default 30
) returns table (id uuid, number text, workspace_id uuid)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_asset record;
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_id uuid;
begin
  select a.id, a.workspace_id, w.request_email_required into v_asset
    from public.assets a join public.workspaces w on w.id = a.workspace_id
   where a.qr_token = p_token;
  if not found or (p_asset_id is not null and v_asset.id <> p_asset_id) then
    raise exception 'unknown asset' using errcode = 'P0002';
  end if;

  delete from public.public_request_attempts where created_at < now() - interval '1 day';
  if (select count(*) from public.public_request_attempts t
        where t.ip_hash = p_ip_hash and t.created_at > now() - interval '10 minutes') >= p_limit_per_ip
     or (select count(*) from public.public_request_attempts t
        where t.qr_token = p_token and t.created_at > now() - interval '1 hour') >= p_limit_per_token then
    raise exception 'rate limit' using errcode = '54000';
  end if;
  insert into public.public_request_attempts (ip_hash, qr_token) values (p_ip_hash, p_token);

  if v_asset.request_email_required and v_email is null then
    raise exception 'email required' using errcode = '22023';
  end if;
  if p_reported_asset_status is null or p_reported_asset_status not in ('running', 'restricted', 'stopped') then
    raise exception 'invalid asset status' using errcode = '22023';
  end if;
  if p_failure_types is null or cardinality(p_failure_types) = 0
     or not (p_failure_types <@ array['mechanical', 'electrical', 'software', 'other']) then
    raise exception 'invalid failure types' using errcode = '22023';
  end if;

  insert into public.work_requests (workspace_id, asset_id, description, reported_asset_status, failure_types,
                                    reporter_email, created_by)
  values (v_asset.workspace_id, v_asset.id, btrim(coalesce(p_description, '')),
          p_reported_asset_status::public.reported_asset_status,
          array(select u.f::public.failure_type from unnest(p_failure_types) with ordinality u(f, o) group by u.f order by min(u.o)),
          v_email, null)
  returning work_requests.id into v_id;

  return query select r.id, r.number, r.workspace_id from public.work_requests r where r.id = v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.work_requests enable row level security;
alter table public.work_orders enable row level security;
alter table public.attachments enable row level security;
alter table public.public_request_attempts enable row level security;

-- Requests: every member reads and reports (as themselves). Status changes only through
-- approve_/reject_work_request() (and the work order completion in M3), never by direct update.
create policy work_requests_select on public.work_requests for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy work_requests_insert on public.work_requests for insert to authenticated
  with check (workspace_id = public.app_workspace_id() and reporter_user_id = auth.uid() and status = 'new');

-- Work orders: members read; planners/admins write (execution rules follow in M3).
create policy work_orders_select on public.work_orders for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy work_orders_write on public.work_orders for all to authenticated
  using (workspace_id = public.app_workspace_id() and public.app_can_plan())
  with check (workspace_id = public.app_workspace_id() and public.app_can_plan());

-- Attachments: members read and add; uploader or admin deletes.
create policy attachments_select on public.attachments for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy attachments_insert on public.attachments for insert to authenticated
  with check (workspace_id = public.app_workspace_id() and created_by = auth.uid());
create policy attachments_delete on public.attachments for delete to authenticated
  using (workspace_id = public.app_workspace_id() and (created_by = auth.uid() or public.app_is_admin()));

-- public_request_attempts: no policies → only the service role.

revoke all on public.work_requests, public.work_orders, public.attachments, public.public_request_attempts,
  public.work_request_list, public.work_order_list from anon;
revoke all on public.public_request_attempts from authenticated;
revoke update, delete on public.work_requests from authenticated;

revoke execute on function public.next_number_for(uuid, text) from public, anon, authenticated;
revoke execute on function public.assign_readable_number() from public, anon, authenticated;
revoke execute on function public.approve_work_request(uuid, text, text, public.work_order_type, public.work_order_priority, uuid) from public, anon;
grant execute on function public.approve_work_request(uuid, text, text, public.work_order_type, public.work_order_priority, uuid) to authenticated;
revoke execute on function public.reject_work_request(uuid, text) from public, anon;
grant execute on function public.reject_work_request(uuid, text) to authenticated;
revoke execute on function public.public_asset_by_token(text) from public, anon, authenticated;
revoke execute on function public.submit_public_work_request(text, uuid, text, text, text[], text, text, int, int) from public, anon, authenticated;
grant execute on function public.public_asset_by_token(text) to service_role;
grant execute on function public.submit_public_work_request(text, uuid, text, text, text[], text, text, int, int) to service_role;
