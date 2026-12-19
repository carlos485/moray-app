-- Per-user secret values travel through the same RPCs as everything else (SPEC phase 4).
-- Their row id is the id of the variable they belong to, so a client addresses a secret by the
-- variable id and never needs a surrogate key.

alter table public.user_secret_values
  add column id uuid generated always as (variable_id) stored;

create index user_secret_values_by_id on public.user_secret_values (id);

-- One list of the tables the sync RPCs move, instead of one copy per function.
create function public.synced_tables()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'collections', 'folders', 'environments', 'endpoints', 'variables',
    'custom_variables', 'custom_variable_targets', 'user_secret_values'
  ];
$$;

create or replace function public.sync_columns(target_table text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case target_table
    when 'collections' then array['id', 'name', 'description', 'auth', 'deleted_at']
    when 'folders' then array['id', 'collection_id', 'parent_id', 'name', 'sort_order', 'deleted_at']
    when 'environments' then array['id', 'collection_id', 'name', 'base_url', 'auth', 'sort_order', 'deleted_at']
    when 'endpoints' then array[
      'id', 'collection_id', 'folder_id', 'name', 'method', 'url', 'params', 'headers', 'body',
      'auth', 'pre_script', 'post_script', 'sort_order', 'deleted_at'
    ]
    when 'variables' then array[
      'id', 'collection_id', 'environment_id', 'key', 'value', 'is_secret', 'is_protected',
      'enabled', 'deleted_at'
    ]
    when 'custom_variables' then array['id', 'key', 'value', 'is_secret', 'is_protected', 'enabled', 'deleted_at']
    when 'custom_variable_targets' then array[
      'id', 'custom_variable_id', 'kind', 'collection_id', 'environment_id', 'deleted_at'
    ]
    when 'user_secret_values' then array['id', 'variable_id', 'value']
  end;
$$;

create or replace function public.apply_change(change jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  target_table text := change ->> 'table';
  operation text := change ->> 'op';
  allowed_columns text[] := public.sync_columns(change ->> 'table');
  row_id uuid;
  base_rev bigint;
  payload jsonb;
  column_list text;
  current_row jsonb;
  new_rev bigint;
  failed_constraint text;
begin
  if allowed_columns is null or operation is null or operation not in ('upsert', 'delete') then
    return public.change_result(target_table, change ->> 'id', 'invalid', detail => 'unknown table or operation');
  end if;
  -- Secret values have no tombstone: they go away with their variable.
  if target_table = 'user_secret_values' and operation = 'delete' then
    return public.change_result(target_table, change ->> 'id', 'invalid', detail => 'secret values are not deleted by clients');
  end if;

  begin
    row_id := (change ->> 'id')::uuid;
    base_rev := (change ->> 'base_rev')::bigint;

    execute format('select to_jsonb(t) from public.%I t where t.id = $1', target_table)
      into current_row using row_id;

    if current_row is null and operation = 'delete' then
      -- Never reached the server (or already gone for this user): nothing to delete.
      return public.change_result(target_table, row_id::text, 'applied');
    end if;

    if current_row is not null and (current_row ->> 'rev')::bigint is distinct from base_rev then
      return public.change_result(target_table, row_id::text, 'conflict', server_row => current_row);
    end if;

    if operation = 'delete' then
      execute format(
        'update public.%I t set deleted_at = now() where t.id = $1 and t.rev = $2 returning t.rev',
        target_table
      ) into new_rev using row_id, base_rev;
    else
      select coalesce(jsonb_object_agg(entry.key, entry.value), '{}')
        into payload
        from jsonb_each(coalesce(change -> 'data', '{}')) entry
        where entry.key = any (allowed_columns) and entry.key <> 'id';

      if current_row is null then
        if target_table = 'user_secret_values' then
          -- `id` is generated from variable_id, so the variable is named once, by the row id.
          payload := payload || jsonb_build_object('variable_id', row_id, 'user_id', auth.uid());
        else
          payload := payload || jsonb_build_object('id', row_id);
          if target_table = 'collections' then
            payload := payload || jsonb_build_object('owner_id', auth.uid());
          elsif target_table = 'custom_variables' then
            payload := payload || jsonb_build_object('user_id', auth.uid());
          end if;
        end if;
        select string_agg(format('%I', key), ', ') into column_list from jsonb_object_keys(payload) key;
        execute format(
          'insert into public.%1$I (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1) returning rev',
          target_table, column_list
        ) into new_rev using payload;
      else
        if target_table = 'user_secret_values' then
          payload := payload - 'variable_id';
        end if;
        if payload = '{}' then
          return public.change_result(target_table, row_id::text, 'applied', (current_row ->> 'rev')::bigint);
        end if;
        select string_agg(format('%I', key), ', ') into column_list from jsonb_object_keys(payload) key;
        execute format(
          'update public.%1$I t set (%2$s) = (select %2$s from jsonb_populate_record(null::public.%1$I, $1)) '
          'where t.id = $2 and t.rev = $3 returning t.rev',
          target_table, column_list
        ) into new_rev using payload, row_id, base_rev;
      end if;
    end if;

    if new_rev is not null then
      return public.change_result(target_table, row_id::text, 'applied', new_rev);
    end if;

    -- The update matched no row: either someone else wrote it meanwhile, or RLS hides it from writes.
    execute format('select to_jsonb(t) from public.%I t where t.id = $1', target_table)
      into current_row using row_id;
    if (current_row ->> 'rev')::bigint is distinct from base_rev then
      return public.change_result(target_table, row_id::text, 'conflict', server_row => current_row);
    end if;
    return public.change_result(target_table, row_id::text, 'forbidden', detail => 'not allowed to modify this row');
  exception
    when insufficient_privilege then
      return public.change_result(target_table, change ->> 'id', 'forbidden', detail => sqlerrm);
    when unique_violation then
      get stacked diagnostics failed_constraint = constraint_name;
      -- A clash on the primary key means the id belongs to a row this user cannot see.
      if failed_constraint like '%\_pkey' then
        return public.change_result(target_table, change ->> 'id', 'forbidden', detail => 'not allowed to use this id');
      end if;
      return public.change_result(target_table, change ->> 'id', 'invalid', detail => sqlerrm);
    when others then
      -- Reported to the caller per change instead of failing the whole batch.
      return public.change_result(target_table, change ->> 'id', 'invalid', detail => sqlerrm);
  end;
end;
$$;

create or replace function public.pull_changes(since_rev bigint, max_rows integer default 500)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  cutoff_rev bigint;
  page_size integer;
  page_limit integer := greatest(least(max_rows, 2000), 1);
  synced_table text;
  table_rows jsonb;
  all_rows jsonb := '{}';
begin
  execute format(
    'select coalesce(max(page.rev), $1), count(*) from (select rev from (%s) candidates order by rev limit $2) page',
    (select string_agg(
       format('(select rev from public.%I where rev > $1 order by rev limit $2)', synced), ' union all ')
     from unnest(public.synced_tables()) synced)
  ) into cutoff_rev, page_size using since_rev, page_limit;

  foreach synced_table in array public.synced_tables() loop
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t) order by t.rev), ''[]'') from public.%I t where t.rev > $1 and t.rev <= $2',
      synced_table
    ) into table_rows using since_rev, cutoff_rev;
    all_rows := all_rows || jsonb_build_object(synced_table, table_rows);
  end loop;

  return jsonb_build_object(
    'rows', all_rows,
    'access', public.visible_access(),
    'cutoff_rev', cutoff_rev,
    'has_more', page_size = page_limit
  );
end;
$$;

create or replace function public.list_versions()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  synced_table text;
  versions jsonb := '[]';
  table_versions jsonb;
begin
  foreach synced_table in array public.synced_tables() loop
    execute format(
      'select coalesce(jsonb_agg(jsonb_build_object(''table'', %L, ''id'', t.id, ''rev'', t.rev)), ''[]'') from public.%I t',
      synced_table, synced_table
    ) into table_versions;
    versions := versions || table_versions;
  end loop;
  return jsonb_build_object('versions', versions, 'access', public.visible_access());
end;
$$;

create or replace function public.fetch_rows(requested jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  synced_table text;
  table_rows jsonb;
  fetched jsonb := '{}';
begin
  foreach synced_table in array public.synced_tables() loop
    continue when requested -> synced_table is null;
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(t)), ''[]'') from public.%I t '
      'where t.id in (select jsonb_array_elements_text($1)::uuid)',
      synced_table
    ) into table_rows using requested -> synced_table;
    fetched := fetched || jsonb_build_object(synced_table, table_rows);
  end loop;
  return fetched;
end;
$$;

revoke execute on function public.synced_tables() from public, anon;
grant execute on function public.synced_tables() to authenticated;
