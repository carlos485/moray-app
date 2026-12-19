-- Sync schema (SPEC §11.1, §11.2). Every table has RLS enabled; policies are grouped per table.

-- Global, monotonically increasing revision shared by all syncable tables (SPEC §11.1).
create sequence public.rev_seq;

create function public.set_sync_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The server owns these columns: whatever the client sent is discarded.
  new.rev = nextval('public.rev_seq');
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

create function public.set_rev_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.rev = nextval('public.rev_seq');
  new.updated_at = now();
  return new;
end;
$$;

create function public.forbid_collection_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.collection_id is distinct from old.collection_id then
    raise exception 'collection_id cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- collections and membership
-- ---------------------------------------------------------------------------

create table public.collections (
  id uuid primary key,
  owner_id uuid not null references public.profiles (id),
  name text not null,
  description text not null default '',
  auth jsonb not null default '{"type": "none"}',
  rev bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz
);

create table public.collection_members (
  collection_id uuid not null references public.collections (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  added_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  primary key (collection_id, user_id)
);

create table public.collection_invitations (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  email text not null,
  role text not null check (role in ('editor', 'viewer')),
  invited_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create unique index collection_invitations_pending_email
  on public.collection_invitations (collection_id, lower(email))
  where accepted_at is null;

-- 'owner' | 'editor' | 'viewer' | null for the signed-in user. Soft-deleted collections keep
-- answering, so their deletion can still reach every member through sync.
create function public.collection_role(target_collection_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when collection.owner_id = auth.uid() then 'owner'
    else (
      select member.role
      from public.collection_members member
      where member.collection_id = collection.id and member.user_id = auth.uid()
    )
  end
  from public.collections collection
  where collection.id = target_collection_id;
$$;

create function public.guard_collection_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'owner_id cannot be changed' using errcode = '42501';
  end if;
  -- Editors may edit a collection but only its owner may delete or restore it.
  if new.deleted_at is distinct from old.deleted_at
     and public.collection_role(old.id) is distinct from 'owner'
     and auth.uid() is not null then
    raise exception 'only the owner can delete a collection' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger collections_guard_update
  before update on public.collections
  for each row execute function public.guard_collection_update();

create trigger collections_set_sync_columns
  before insert or update on public.collections
  for each row execute function public.set_sync_columns();

create index collections_by_rev on public.collections (rev);

alter table public.collections enable row level security;
alter table public.collection_members enable row level security;
alter table public.collection_invitations enable row level security;

-- `owner_id = auth.uid()` is checked directly because collection_role() cannot see a row
-- inserted by the same statement, which would make `insert ... returning` fail.
create policy collections_select
  on public.collections for select to authenticated
  using (owner_id = auth.uid() or public.collection_role(id) is not null);

create policy collections_insert
  on public.collections for insert to authenticated
  with check (owner_id = auth.uid());

create policy collections_update
  on public.collections for update to authenticated
  using (public.collection_role(id) in ('owner', 'editor'))
  with check (public.collection_role(id) in ('owner', 'editor'));

create policy collections_delete
  on public.collections for delete to authenticated
  using (public.collection_role(id) = 'owner');

create policy members_select
  on public.collection_members for select to authenticated
  using (user_id = auth.uid() or public.collection_role(collection_id) = 'owner');

create policy members_insert
  on public.collection_members for insert to authenticated
  with check (public.collection_role(collection_id) = 'owner');

create policy members_update
  on public.collection_members for update to authenticated
  using (public.collection_role(collection_id) = 'owner')
  with check (public.collection_role(collection_id) = 'owner');

-- Owners remove members; a member can remove themself (leave the collection).
create policy members_delete
  on public.collection_members for delete to authenticated
  using (user_id = auth.uid() or public.collection_role(collection_id) = 'owner');

create policy invitations_owner_all
  on public.collection_invitations for all to authenticated
  using (public.collection_role(collection_id) = 'owner')
  with check (public.collection_role(collection_id) = 'owner');

-- ---------------------------------------------------------------------------
-- collection content
-- ---------------------------------------------------------------------------

-- Composite keys let children reference parents of the *same* collection only. The foreign
-- keys are deferred so a push can send a folder and its children in any order.
create table public.folders (
  id uuid primary key,
  collection_id uuid not null references public.collections (id) on delete cascade,
  parent_id uuid,
  name text not null,
  sort_order integer not null default 0,
  rev bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  unique (id, collection_id),
  foreign key (parent_id, collection_id) references public.folders (id, collection_id)
    deferrable initially deferred
);

create table public.environments (
  id uuid primary key,
  collection_id uuid not null references public.collections (id) on delete cascade,
  name text not null,
  base_url text,
  auth jsonb,
  sort_order integer not null default 0,
  rev bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  unique (id, collection_id)
);

create table public.endpoints (
  id uuid primary key,
  collection_id uuid not null references public.collections (id) on delete cascade,
  folder_id uuid,
  name text not null,
  method text not null,
  url text not null,
  params jsonb not null default '[]',
  headers jsonb not null default '[]',
  body jsonb not null default '{"type": "none"}',
  auth jsonb not null default '{"type": "inherit"}',
  pre_script text not null default '',
  post_script text not null default '',
  sort_order integer not null default 0,
  rev bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  foreign key (folder_id, collection_id) references public.folders (id, collection_id)
    deferrable initially deferred
);

-- Secret values are never stored here: each user keeps their own in user_secret_values.
create table public.variables (
  id uuid primary key,
  collection_id uuid not null references public.collections (id) on delete cascade,
  environment_id uuid,
  key text not null,
  value text not null default '',
  is_secret boolean not null default false,
  is_protected boolean not null default false,
  enabled boolean not null default true,
  rev bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  check (not is_protected or is_secret),
  check (not is_secret or value = ''),
  foreign key (environment_id, collection_id) references public.environments (id, collection_id)
    deferrable initially deferred
);

create unique index variables_unique_key
  on public.variables (collection_id, coalesce(environment_id, '00000000-0000-0000-0000-000000000000'), key)
  where deleted_at is null;

do $$
declare
  content_table text;
begin
  foreach content_table in array array['folders', 'environments', 'endpoints', 'variables'] loop
    execute format('create index %I on public.%I (collection_id)', content_table || '_by_collection', content_table);
    execute format('create index %I on public.%I (rev)', content_table || '_by_rev', content_table);
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function public.set_sync_columns()',
      content_table || '_set_sync_columns', content_table);
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.forbid_collection_change()',
      content_table || '_forbid_collection_change', content_table);
    execute format('alter table public.%I enable row level security', content_table);
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.collection_role(collection_id) is not null)',
      content_table || '_select', content_table);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.collection_role(collection_id) in (''owner'', ''editor''))',
      content_table || '_insert', content_table);
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.collection_role(collection_id) in (''owner'', ''editor'')) with check (public.collection_role(collection_id) in (''owner'', ''editor''))',
      content_table || '_update', content_table);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.collection_role(collection_id) in (''owner'', ''editor''))',
      content_table || '_delete', content_table);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- per-user data
-- ---------------------------------------------------------------------------

create table public.custom_variables (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  key text not null,
  value text,
  value_ciphertext bytea,
  nonce bytea,
  is_secret boolean not null default false,
  is_protected boolean not null default false,
  enabled boolean not null default true,
  rev bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  check (not is_protected or is_secret)
);

create table public.custom_variable_targets (
  id uuid primary key,
  custom_variable_id uuid not null references public.custom_variables (id) on delete cascade,
  kind text not null check (kind in ('all', 'collection', 'environment')),
  collection_id uuid references public.collections (id) on delete cascade,
  environment_id uuid references public.environments (id) on delete cascade,
  rev bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  check (
    (kind = 'all' and collection_id is null and environment_id is null)
    or (kind = 'collection' and collection_id is not null and environment_id is null)
    or (kind = 'environment' and environment_id is not null)
  )
);

create table public.user_secret_values (
  user_id uuid not null references public.profiles (id) on delete cascade,
  variable_id uuid not null references public.variables (id) on delete cascade,
  value text,
  value_ciphertext bytea,
  nonce bytea,
  rev bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, variable_id)
);

create table public.user_vault (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  kdf jsonb not null,
  wrapped_key bytea not null,
  recovery_wrapped_key bytea,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger custom_variables_set_sync_columns
  before insert or update on public.custom_variables
  for each row execute function public.set_sync_columns();
create trigger custom_variable_targets_set_sync_columns
  before insert or update on public.custom_variable_targets
  for each row execute function public.set_sync_columns();
create trigger user_secret_values_set_rev_columns
  before insert or update on public.user_secret_values
  for each row execute function public.set_rev_columns();

create index custom_variables_by_user on public.custom_variables (user_id);
create index custom_variables_by_rev on public.custom_variables (rev);
create index custom_variable_targets_by_variable on public.custom_variable_targets (custom_variable_id);
create index custom_variable_targets_by_rev on public.custom_variable_targets (rev);
create index user_secret_values_by_rev on public.user_secret_values (rev);

alter table public.custom_variables enable row level security;
alter table public.custom_variable_targets enable row level security;
alter table public.user_secret_values enable row level security;
alter table public.user_vault enable row level security;

create policy custom_variables_own
  on public.custom_variables for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- A target can only point at collections and environments the user can currently see.
create policy custom_variable_targets_own
  on public.custom_variable_targets for all to authenticated
  using (
    exists (
      select 1 from public.custom_variables custom_variable
      where custom_variable.id = custom_variable_id and custom_variable.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.custom_variables custom_variable
      where custom_variable.id = custom_variable_id and custom_variable.user_id = auth.uid()
    )
    and (collection_id is null or public.collection_role(collection_id) is not null)
    and (
      environment_id is null
      or exists (select 1 from public.environments environment where environment.id = environment_id)
    )
  );

create policy user_secret_values_own
  on public.user_secret_values for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.variables variable where variable.id = variable_id)
  );

create policy user_vault_own
  on public.user_vault for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
