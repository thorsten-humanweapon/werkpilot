-- M0 – Foundation: workspaces (tenants), profiles, user groups, numbering, activity log, RLS.
-- Every tenant-owned table carries workspace_id; RLS restricts access to the caller's workspace.

create type public.user_role as enum ('admin', 'planner', 'technician');

-- ---------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.workspaces (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null check (char_length(name) between 1 and 120),
  locale              text not null default 'de',
  currency            char(3) not null default 'EUR',
  default_hourly_rate numeric(10,2) not null default 65 check (default_hourly_rate >= 0),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references auth.users (id) on delete set null default auth.uid()
);

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  full_name    text not null default '' check (char_length(full_name) <= 120),
  job_title    text check (char_length(job_title) <= 80),
  hourly_rate  numeric(10,2) check (hourly_rate >= 0),
  role         public.user_role not null default 'technician',
  avatar_url   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  unique (id, workspace_id)
);
create index profiles_workspace_idx on public.profiles (workspace_id);

create table public.user_groups (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  unique (workspace_id, name),
  unique (id, workspace_id)
);

-- Composite FKs guarantee group and user belong to the same workspace as the membership row.
create table public.user_group_members (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  group_id     uuid not null,
  user_id      uuid not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  unique (group_id, user_id),
  foreign key (group_id, workspace_id) references public.user_groups (id, workspace_id) on delete cascade,
  foreign key (user_id, workspace_id) references public.profiles (id, workspace_id) on delete cascade
);
create index user_group_members_user_idx on public.user_group_members (user_id);

-- Readable per-workspace numbers (WR-000001, WO-000001, …).
create table public.counters (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  entity       text not null,
  next_value   bigint not null default 1,
  primary key (workspace_id, entity)
);

create table public.activity_log (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  entity_type  text not null,
  entity_id    uuid not null,
  action       text not null check (action in ('insert', 'update', 'delete')),
  diff         jsonb,
  user_id      uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index activity_log_entity_idx on public.activity_log (workspace_id, entity_type, entity_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Session helpers (security definer, so RLS policies can call them without recursion)
-- ---------------------------------------------------------------------------
create or replace function public.app_workspace_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.workspace_id from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.app_role()
returns public.user_role language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.app_is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_role() = 'admin', false)
$$;

-- Atomically reserves the next number for an entity in the caller's workspace.
create or replace function public.next_number(p_entity text)
returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ws uuid := public.app_workspace_id();
  v_value bigint;
begin
  if v_ws is null then
    raise exception 'not a workspace member' using errcode = '42501';
  end if;
  insert into public.counters (workspace_id, entity) values (v_ws, p_entity)
    on conflict (workspace_id, entity) do nothing;
  select c.next_value into v_value from public.counters c
    where c.workspace_id = v_ws and c.entity = p_entity
    for update;
  update public.counters set next_value = v_value + 1
    where workspace_id = v_ws and entity = p_entity;
  return v_value;
end $$;

-- ---------------------------------------------------------------------------
-- Activity log trigger (writes for every mutation on tenant tables)
-- ---------------------------------------------------------------------------
create or replace function public.log_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb;
  v_diff jsonb;
  v_ws uuid;
begin
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
    v_diff := jsonb_build_object('old', v_row);
  elsif tg_op = 'INSERT' then
    v_row := to_jsonb(new);
    v_diff := jsonb_build_object('new', v_row);
  else
    v_row := to_jsonb(new);
    select jsonb_object_agg(n.key, jsonb_build_object('old', o.value, 'new', n.value))
      into v_diff
      from jsonb_each(v_row) n
      join jsonb_each(to_jsonb(old)) o using (key)
      where n.value is distinct from o.value and n.key <> 'updated_at';
    if v_diff is null then
      return new;
    end if;
  end if;
  v_ws := coalesce((v_row ->> 'workspace_id')::uuid, (v_row ->> 'id')::uuid);
  -- Skip when the workspace itself is being deleted (cascade).
  if tg_op = 'DELETE' and not exists (select 1 from public.workspaces w where w.id = v_ws) then
    return old;
  end if;
  insert into public.activity_log (workspace_id, entity_type, entity_id, action, diff, user_id)
  values (v_ws, tg_table_name, (v_row ->> 'id')::uuid, lower(tg_op), v_diff, auth.uid());
  return coalesce(new, old);
end $$;

-- ---------------------------------------------------------------------------
-- Profile guard: non-admins may edit only their own name/title/avatar.
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger language plpgsql as $$
begin
  if new.workspace_id is distinct from old.workspace_id and auth.role() = 'authenticated' then
    raise exception 'workspace_id cannot be changed' using errcode = '42501';
  end if;
  if auth.role() = 'authenticated' and not public.app_is_admin()
     and (new.role is distinct from old.role or new.hourly_rate is distinct from old.hourly_rate) then
    raise exception 'only admins may change role or hourly rate' using errcode = '42501';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- New auth user → profile (+ own workspace on self sign-up).
-- workspace_id/role for invited users come from raw_app_meta_data, which only the
-- service role can set; user-controlled raw_user_meta_data is never trusted for this.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_ws uuid := nullif(new.raw_app_meta_data ->> 'workspace_id', '')::uuid;
  v_role public.user_role := coalesce(nullif(new.raw_app_meta_data ->> 'role', '')::public.user_role, 'technician');
  v_name text := coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1));
begin
  if v_ws is null then
    insert into public.workspaces (name, created_by)
      values (coalesce(nullif(new.raw_user_meta_data ->> 'workspace_name', ''), 'Mein Betrieb'), new.id)
      returning id into v_ws;
    v_role := 'admin';
  end if;
  insert into public.profiles (id, workspace_id, full_name, job_title, role, created_by)
    values (new.id, v_ws, v_name, nullif(new.raw_user_meta_data ->> 'job_title', ''), v_role, new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Triggers on tenant tables
-- ---------------------------------------------------------------------------
create trigger set_updated_at before update on public.workspaces for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.user_groups for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.user_group_members for each row execute function public.set_updated_at();

create trigger guard_profile_update before update on public.profiles for each row execute function public.guard_profile_update();

create trigger log_activity after insert or update or delete on public.workspaces for each row execute function public.log_activity();
create trigger log_activity after insert or update or delete on public.profiles for each row execute function public.log_activity();
create trigger log_activity after insert or update or delete on public.user_groups for each row execute function public.log_activity();
create trigger log_activity after insert or update or delete on public.user_group_members for each row execute function public.log_activity();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.workspaces enable row level security;
alter table public.profiles enable row level security;
alter table public.user_groups enable row level security;
alter table public.user_group_members enable row level security;
alter table public.counters enable row level security;
alter table public.activity_log enable row level security;

-- workspaces: members read, admins update. Creation only via sign-up trigger.
create policy workspaces_select on public.workspaces for select to authenticated
  using (id = public.app_workspace_id());
create policy workspaces_update on public.workspaces for update to authenticated
  using (id = public.app_workspace_id() and public.app_is_admin())
  with check (id = public.app_workspace_id());

-- profiles: members read colleagues; users update themselves, admins update everyone in the workspace.
create policy profiles_select on public.profiles for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy profiles_update on public.profiles for update to authenticated
  using (workspace_id = public.app_workspace_id() and (id = auth.uid() or public.app_is_admin()))
  with check (workspace_id = public.app_workspace_id());

-- user_groups / members: members read, admins write.
create policy user_groups_select on public.user_groups for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy user_groups_write on public.user_groups for all to authenticated
  using (workspace_id = public.app_workspace_id() and public.app_is_admin())
  with check (workspace_id = public.app_workspace_id() and public.app_is_admin());

create policy user_group_members_select on public.user_group_members for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy user_group_members_write on public.user_group_members for all to authenticated
  using (workspace_id = public.app_workspace_id() and public.app_is_admin())
  with check (workspace_id = public.app_workspace_id() and public.app_is_admin());

-- counters: no direct access (only through next_number()).
-- activity_log: read-only for members; rows are written by the trigger.
create policy activity_log_select on public.activity_log for select to authenticated
  using (workspace_id = public.app_workspace_id());

-- Anonymous visitors get nothing from these tables.
revoke all on public.workspaces, public.profiles, public.user_groups, public.user_group_members,
  public.counters, public.activity_log from anon;
revoke all on public.counters from authenticated;
revoke insert, update, delete on public.activity_log from authenticated;
revoke insert, delete on public.workspaces, public.profiles from authenticated;

revoke execute on function public.next_number(text) from public, anon;
grant execute on function public.next_number(text) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
