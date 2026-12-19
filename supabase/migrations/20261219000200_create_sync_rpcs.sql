-- Sync RPCs (SPEC §12). All of them run as the caller (security invoker), so RLS decides what
-- each user can read and write.

-- Columns a client may set per table. Everything else (rev, updated_at, updated_by, owner_id,
-- user_id) is owned by the server. Returns null for tables that are not synced this way.
create function public.sync_columns(target_table text)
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
  end;
$$;

create function public.change_result(
  target_table text,
  row_id text,
  status text,
  new_rev bigint default null,
  server_row jsonb default null,
  detail text default null
)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'table', target_table,
    'id', row_id,
    'status', status,
    'rev', new_rev,
    'server_row', server_row,
    'detail', detail
  ));
$$;

-- Applies one change and reports its outcome: applied, conflict, forbidden or invalid.
-- A failure never aborts the other changes of the batch.
create function public.apply_change(change jsonb)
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
        payload := payload || jsonb_build_object('id', row_id);
        if target_table = 'collections' then
          payload := payload || jsonb_build_object('owner_id', auth.uid());
        elsif target_table = 'custom_variables' then
          payload := payload || jsonb_build_object('user_id', auth.uid());
        end if;
        select string_agg(format('%I', key), ', ') into column_list from jsonb_object_keys(payload) key;
        execute format(
          'insert into public.%1$I (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1) returning rev',
          target_table, column_list
        ) into new_rev using payload;
      elsif payload = '{}' then
        return public.change_result(target_table, row_id::text, 'applied', (current_row ->> 'rev')::bigint);
      else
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

-- changes: [{ table, op: 'upsert' | 'delete', id, base_rev, data }] in the order they must apply
-- (parents before children). Returns { results: [...] } in the same order.
create function public.push_changes(changes jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  change jsonb;
  results jsonb := '[]';
begin
  if jsonb_typeof(changes) is distinct from 'array' then
    raise exception 'changes must be a JSON array' using errcode = '22023';
  end if;

  -- Check references per statement, so a bad change is reported on its own row.
  set constraints all immediate;

  for change in select * from jsonb_array_elements(changes) loop
    results := results || jsonb_build_array(public.apply_change(change));
  end loop;
  return jsonb_build_object('results', results);
end;
$$;

create function public.visible_access()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('collection_id', collection.id, 'role', public.collection_role(collection.id))),
    '[]'
  )
  from public.collections collection;
$$;

-- Rows visible to the caller with rev > since_rev, oldest first, at most max_rows per call.
-- `access` lists every collection the caller can reach, so the client can drop the rest.
create function public.pull_changes(since_rev bigint, max_rows integer default 500)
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
  select coalesce(max(page.rev), since_rev), count(*)
    into cutoff_rev, page_size
    from (
      select rev from (
        (select rev from public.collections where rev > since_rev order by rev limit page_limit)
        union all (select rev from public.folders where rev > since_rev order by rev limit page_limit)
        union all (select rev from public.environments where rev > since_rev order by rev limit page_limit)
        union all (select rev from public.endpoints where rev > since_rev order by rev limit page_limit)
        union all (select rev from public.variables where rev > since_rev order by rev limit page_limit)
        union all (select rev from public.custom_variables where rev > since_rev order by rev limit page_limit)
        union all (select rev from public.custom_variable_targets where rev > since_rev order by rev limit page_limit)
      ) candidates
      order by rev
      limit page_limit
    ) page;

  foreach synced_table in array array[
    'collections', 'folders', 'environments', 'endpoints', 'variables',
    'custom_variables', 'custom_variable_targets'
  ] loop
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

-- (table, id, rev) of everything visible, tombstones included, for the full reconciliation.
create function public.list_versions()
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
  foreach synced_table in array array[
    'collections', 'folders', 'environments', 'endpoints', 'variables',
    'custom_variables', 'custom_variable_targets'
  ] loop
    execute format(
      'select coalesce(jsonb_agg(jsonb_build_object(''table'', %L, ''id'', t.id, ''rev'', t.rev)), ''[]'') from public.%I t',
      synced_table, synced_table
    ) into table_versions;
    versions := versions || table_versions;
  end loop;
  return jsonb_build_object('versions', versions, 'access', public.visible_access());
end;
$$;

-- requested: { "<table>": ["<id>", ...] } -> { "<table>": [row, ...] } for the rows that differ.
create function public.fetch_rows(requested jsonb)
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
  foreach synced_table in array array[
    'collections', 'folders', 'environments', 'endpoints', 'variables',
    'custom_variables', 'custom_variable_targets'
  ] loop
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

-- Supabase grants execute on new functions to anon by default; sync is for signed-in users only.
do $$
declare
  rpc text;
begin
  foreach rpc in array array[
    'sync_columns(text)', 'change_result(text, text, text, bigint, jsonb, text)',
    'apply_change(jsonb)', 'push_changes(jsonb)', 'visible_access()',
    'pull_changes(bigint, integer)', 'list_versions()', 'fetch_rows(jsonb)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', rpc);
    execute format('grant execute on function public.%s to authenticated', rpc);
  end loop;
end;
$$;
