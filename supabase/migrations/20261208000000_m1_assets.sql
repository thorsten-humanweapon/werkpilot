-- M1 – Assets (SPEC 4.2): asset types, hierarchical assets with floor plans and QR tokens,
-- asset notes, full text search, CSV import and a per-workspace storage bucket.

create type public.asset_category as enum ('location', 'asset');
create type public.asset_status as enum ('in_operation', 'restricted', 'stopped');

-- Admins and planners maintain master data (assets, asset types); technicians read.
create or replace function public.app_can_manage_masterdata()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.app_role() in ('admin', 'planner'), false)
$$;

-- 16 random characters from an unambiguous alphabet (no 0/O, 1/l/I) for public QR URLs.
create or replace function public.generate_qr_token()
returns text language plpgsql volatile set search_path = '' as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  v_bytes bytea := extensions.gen_random_bytes(16);
  v_token text := '';
begin
  for i in 0..15 loop
    v_token := v_token || substr(v_alphabet, (get_byte(v_bytes, i) % length(v_alphabet)) + 1, 1);
  end loop;
  return v_token;
end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.asset_types (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  icon         text check (char_length(icon) <= 40),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  unique (id, workspace_id)
);
create unique index asset_types_name_idx on public.asset_types (workspace_id, lower(name));

create table public.assets (
  id                   uuid primary key default gen_random_uuid(),
  workspace_id         uuid not null references public.workspaces (id) on delete cascade,
  number               text not null check (char_length(number) between 1 and 40 and number !~ '\s'),
  name                 text not null check (char_length(name) between 1 and 120),
  asset_type_id        uuid,
  parent_id            uuid,
  category             public.asset_category not null default 'asset',
  status               public.asset_status not null default 'in_operation',
  criticality          smallint not null default 1 check (criticality between 1 and 4),
  responsible_group_id uuid,
  manufacturer         text check (char_length(manufacturer) <= 120),
  model                text check (char_length(model) <= 120),
  serial_number        text check (char_length(serial_number) <= 120),
  year_built           smallint check (year_built between 1900 and 2100),
  image_url            text,
  floorplan_image_url  text,
  floorplan_x          numeric(5,2) check (floorplan_x between 0 and 100),
  floorplan_y          numeric(5,2) check (floorplan_y between 0 and 100),
  qr_token             text not null unique default public.generate_qr_token() check (qr_token ~ '^[A-Za-z0-9]{16}$'),
  custom_fields        jsonb not null default '{}'::jsonb check (jsonb_typeof(custom_fields) = 'object'),
  search               tsvector generated always as (
                         setweight(to_tsvector('german'::regconfig, number || ' ' || replace(number, '-', ' ') || ' ' || name), 'A') ||
                         setweight(to_tsvector('german'::regconfig,
                           coalesce(manufacturer, '') || ' ' || coalesce(model, '') || ' ' || coalesce(serial_number, '')), 'B')
                       ) stored,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references auth.users (id) on delete set null default auth.uid(),
  unique (id, workspace_id),
  check ((floorplan_x is null) = (floorplan_y is null)),
  -- Composite FKs keep the whole hierarchy, type and group inside one workspace.
  -- parent FK is NO ACTION: an asset with children cannot be deleted (SPEC 4.2),
  -- while deleting a whole workspace still cascades through the tree.
  foreign key (parent_id, workspace_id) references public.assets (id, workspace_id),
  foreign key (asset_type_id, workspace_id) references public.asset_types (id, workspace_id) on delete set null (asset_type_id),
  foreign key (responsible_group_id, workspace_id) references public.user_groups (id, workspace_id) on delete set null (responsible_group_id)
);
create unique index assets_number_idx on public.assets (workspace_id, lower(number));
create index assets_parent_idx on public.assets (workspace_id, parent_id);
create index assets_search_idx on public.assets using gin (search);

create table public.asset_notes (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  asset_id     uuid not null,
  body         text not null check (char_length(body) between 1 and 5000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  foreign key (asset_id, workspace_id) references public.assets (id, workspace_id) on delete cascade
);
create index asset_notes_asset_idx on public.asset_notes (asset_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Hierarchy guard: no cycles; moving an asset drops its position in the old parent's plan.
-- ---------------------------------------------------------------------------
create or replace function public.guard_asset_hierarchy()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is not null and new.parent_id = new.id then
    raise exception 'Eine Anlage kann nicht sich selbst untergeordnet werden.' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and new.parent_id is distinct from old.parent_id then
    if new.parent_id is not null and exists (
      with recursive up as (
        select a.id, a.parent_id from public.assets a where a.id = new.parent_id
        union all
        select a.id, a.parent_id from public.assets a join up on a.id = up.parent_id
      )
      select 1 from up where up.id = new.id
    ) then
      raise exception 'Eine Anlage kann nicht unter eine ihrer eigenen Unteranlagen verschoben werden.' using errcode = '23514';
    end if;
    if new.floorplan_x is not distinct from old.floorplan_x and new.floorplan_y is not distinct from old.floorplan_y then
      new.floorplan_x := null;
      new.floorplan_y := null;
    end if;
  end if;
  return new;
end $$;

create trigger guard_asset_hierarchy before insert or update on public.assets
  for each row execute function public.guard_asset_hierarchy();

create trigger set_updated_at before update on public.asset_types for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.assets for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.asset_notes for each row execute function public.set_updated_at();

create trigger log_activity after insert or update or delete on public.asset_types for each row execute function public.log_activity();
create trigger log_activity after insert or update or delete on public.assets for each row execute function public.log_activity();
create trigger log_activity after insert or update or delete on public.asset_notes for each row execute function public.log_activity();

-- ---------------------------------------------------------------------------
-- Read model for lists: type, group and number of children (RLS of the caller applies).
-- ---------------------------------------------------------------------------
create view public.asset_list with (security_invoker = true) as
select
  a.id, a.workspace_id, a.number, a.name, a.asset_type_id, a.parent_id, a.category, a.status,
  a.criticality, a.responsible_group_id, a.manufacturer, a.model, a.serial_number, a.year_built,
  a.floorplan_x, a.floorplan_y, a.updated_at,
  t.name as type_name, t.icon as type_icon, g.name as group_name,
  (select count(*) from public.assets c where c.parent_id = a.id)::int as child_count
from public.assets a
left join public.asset_types t on t.id = a.asset_type_id
left join public.user_groups g on g.id = a.responsible_group_id;

-- Ancestors of an asset, root first (for breadcrumbs).
create or replace function public.asset_ancestors(p_asset_id uuid)
returns table (id uuid, number text, name text, depth int)
language sql stable security invoker set search_path = '' as $$
  with recursive up as (
    select a.id, a.number, a.name, a.parent_id, 0 as depth from public.assets a
      where a.id = (select parent_id from public.assets where id = p_asset_id)
    union all
    select a.id, a.number, a.name, a.parent_id, up.depth + 1 from public.assets a join up on a.id = up.parent_id
  )
  select up.id, up.number, up.name, up.depth from up order by up.depth desc
$$;

-- An asset and all of its descendants in tree order (for printing QR labels of a whole hall).
create or replace function public.asset_subtree(p_asset_id uuid)
returns table (id uuid, number text, name text, qr_token text, depth int)
language sql stable security invoker set search_path = '' as $$
  with recursive down as (
    select a.id, a.number, a.name, a.qr_token, 0 as depth, array[a.number] as path
      from public.assets a where a.id = p_asset_id
    union all
    select a.id, a.number, a.name, a.qr_token, down.depth + 1, down.path || a.number
      from public.assets a join down on a.parent_id = down.id
  )
  select down.id, down.number, down.name, down.qr_token, down.depth from down order by down.path
$$;

-- Builds a German prefix tsquery from free text: "abfüll lin" → 'abfull':* & 'lin':*
create or replace function public.prefix_tsquery(p_query text)
returns tsquery language sql immutable set search_path = '' as $$
  select case when count(*) = 0 then null
    else to_tsquery('german'::regconfig, string_agg(quote_literal(w) || ':*', ' & ')) end
  from regexp_split_to_table(lower(coalesce(p_query, '')), '[^[:alnum:]]+') as w
  where w <> ''
$$;

-- Global search over assets (SPEC W2: Postgres FTS, German). Falls back to substring matches
-- on number and name so that parts of compound words ("anlage" in "Abfüllanlage") are found.
create or replace function public.search_assets(p_query text, p_limit int default 20)
returns table (id uuid, number text, name text, status public.asset_status, category public.asset_category,
               type_name text, parent_name text, rank real)
language sql stable security invoker set search_path = '' as $$
  with q as (select public.prefix_tsquery(p_query) as tsq, trim(coalesce(p_query, '')) as raw)
  select a.id, a.number, a.name, a.status, a.category, t.name, p.name,
         (case when lower(a.number) = lower(q.raw) then 10 else 0 end
          + case when q.tsq is not null then ts_rank(a.search, q.tsq) else 0 end)::real as rank
  from public.assets a
  cross join q
  left join public.asset_types t on t.id = a.asset_type_id
  left join public.assets p on p.id = a.parent_id
  where q.raw <> ''
    and ((q.tsq is not null and a.search @@ q.tsq)
         or a.number ilike '%' || q.raw || '%'
         or a.name ilike '%' || q.raw || '%')
  order by rank desc, a.name
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;

-- CSV import (SPEC 11): rows are processed in the given order inside one transaction, so the file
-- is imported completely or not at all. Existing numbers are updated, new ones created. Missing
-- asset types are created; groups and parents must exist (parents may come earlier in the file).
create or replace function public.import_assets(p_rows jsonb)
returns jsonb language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_ws uuid := public.app_workspace_id();
  r jsonb;
  v_line int;
  v_type uuid;
  v_group uuid;
  v_parent uuid;
  v_id uuid;
  v_created int := 0;
  v_updated int := 0;
begin
  if v_ws is null or not public.app_can_manage_masterdata() then
    raise exception 'Keine Berechtigung für den Anlagen-Import.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) <> 'array' then
    raise exception 'rows must be a JSON array' using errcode = '22023';
  end if;

  for r in select value from jsonb_array_elements(p_rows) loop
    v_line := coalesce((r ->> 'line')::int, 0);
    v_type := null;
    v_group := null;
    v_parent := null;

    if coalesce(r ->> 'type', '') <> '' then
      select t.id into v_type from public.asset_types t
        where t.workspace_id = v_ws and lower(t.name) = lower(r ->> 'type');
      if v_type is null then
        insert into public.asset_types (workspace_id, name) values (v_ws, r ->> 'type') returning id into v_type;
      end if;
    end if;

    if coalesce(r ->> 'responsible_group', '') <> '' then
      select g.id into v_group from public.user_groups g
        where g.workspace_id = v_ws and lower(g.name) = lower(r ->> 'responsible_group');
      if v_group is null then
        raise exception 'Zeile %: Gruppe „%“ gibt es nicht.', v_line, r ->> 'responsible_group' using errcode = '22023';
      end if;
    end if;

    if coalesce(r ->> 'parent_number', '') <> '' then
      select a.id into v_parent from public.assets a
        where a.workspace_id = v_ws and lower(a.number) = lower(r ->> 'parent_number');
      if v_parent is null then
        raise exception 'Zeile %: Übergeordnete Anlage „%“ gibt es nicht.', v_line, r ->> 'parent_number' using errcode = '22023';
      end if;
    end if;

    select a.id into v_id from public.assets a where a.workspace_id = v_ws and lower(a.number) = lower(r ->> 'number');

    if v_id is null then
      insert into public.assets (workspace_id, number, name, asset_type_id, parent_id, category, status, criticality,
                                 responsible_group_id, manufacturer, model, serial_number, year_built)
      values (v_ws, r ->> 'number', r ->> 'name', v_type, v_parent,
              coalesce(nullif(r ->> 'category', ''), 'asset')::public.asset_category,
              coalesce(nullif(r ->> 'status', ''), 'in_operation')::public.asset_status,
              coalesce(nullif(r ->> 'criticality', '')::smallint, 1),
              v_group, nullif(r ->> 'manufacturer', ''), nullif(r ->> 'model', ''), nullif(r ->> 'serial_number', ''),
              nullif(r ->> 'year_built', '')::smallint);
      v_created := v_created + 1;
    else
      -- Only columns present in the file are touched; empty cells clear optional fields.
      update public.assets a set
        name = coalesce(nullif(r ->> 'name', ''), a.name),
        asset_type_id = case when r ? 'type' then v_type else a.asset_type_id end,
        parent_id = case when r ? 'parent_number' then v_parent else a.parent_id end,
        category = case when coalesce(r ->> 'category', '') <> '' then (r ->> 'category')::public.asset_category else a.category end,
        status = case when coalesce(r ->> 'status', '') <> '' then (r ->> 'status')::public.asset_status else a.status end,
        criticality = case when coalesce(r ->> 'criticality', '') <> '' then (r ->> 'criticality')::smallint else a.criticality end,
        responsible_group_id = case when r ? 'responsible_group' then v_group else a.responsible_group_id end,
        manufacturer = case when r ? 'manufacturer' then nullif(r ->> 'manufacturer', '') else a.manufacturer end,
        model = case when r ? 'model' then nullif(r ->> 'model', '') else a.model end,
        serial_number = case when r ? 'serial_number' then nullif(r ->> 'serial_number', '') else a.serial_number end,
        year_built = case when r ? 'year_built' then nullif(r ->> 'year_built', '')::smallint else a.year_built end
      where a.id = v_id;
      v_updated := v_updated + 1;
    end if;
  end loop;

  return jsonb_build_object('created', v_created, 'updated', v_updated);
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.asset_types enable row level security;
alter table public.assets enable row level security;
alter table public.asset_notes enable row level security;

create policy asset_types_select on public.asset_types for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy asset_types_write on public.asset_types for all to authenticated
  using (workspace_id = public.app_workspace_id() and public.app_can_manage_masterdata())
  with check (workspace_id = public.app_workspace_id() and public.app_can_manage_masterdata());

create policy assets_select on public.assets for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy assets_write on public.assets for all to authenticated
  using (workspace_id = public.app_workspace_id() and public.app_can_manage_masterdata())
  with check (workspace_id = public.app_workspace_id() and public.app_can_manage_masterdata());

-- Notes: every member reads and writes own notes; authors and admins edit/delete.
create policy asset_notes_select on public.asset_notes for select to authenticated
  using (workspace_id = public.app_workspace_id());
create policy asset_notes_insert on public.asset_notes for insert to authenticated
  with check (workspace_id = public.app_workspace_id() and created_by = auth.uid());
create policy asset_notes_update on public.asset_notes for update to authenticated
  using (workspace_id = public.app_workspace_id() and (created_by = auth.uid() or public.app_is_admin()))
  with check (workspace_id = public.app_workspace_id());
create policy asset_notes_delete on public.asset_notes for delete to authenticated
  using (workspace_id = public.app_workspace_id() and (created_by = auth.uid() or public.app_is_admin()));

revoke all on public.asset_types, public.assets, public.asset_notes, public.asset_list from anon;
revoke execute on function public.import_assets(jsonb) from public, anon;
grant execute on function public.import_assets(jsonb) to authenticated;
revoke execute on function public.search_assets(text, int) from public, anon;
grant execute on function public.search_assets(text, int) to authenticated;
revoke execute on function public.asset_ancestors(uuid) from public, anon;
revoke execute on function public.asset_subtree(uuid) from public, anon;
grant execute on function public.asset_subtree(uuid) to authenticated;
grant execute on function public.asset_ancestors(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: one private bucket, first path segment = workspace id (SPEC 10: paths per workspace).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('workspace-files', 'workspace-files', false, 20971520)
on conflict (id) do nothing;

create policy workspace_files_select on storage.objects for select to authenticated
  using (bucket_id = 'workspace-files' and (storage.foldername(name))[1] = public.app_workspace_id()::text);
create policy workspace_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'workspace-files' and (storage.foldername(name))[1] = public.app_workspace_id()::text);
create policy workspace_files_update on storage.objects for update to authenticated
  using (bucket_id = 'workspace-files' and (storage.foldername(name))[1] = public.app_workspace_id()::text);
create policy workspace_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'workspace-files' and (storage.foldername(name))[1] = public.app_workspace_id()::text);
