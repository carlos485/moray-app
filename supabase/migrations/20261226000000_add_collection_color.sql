-- A collection carries a color from the watercolor palette (shown on its card and tab).
-- The color travels through the same sync RPCs as the other collection columns.

alter table public.collections
  add column color text not null default 'siena'
  constraint collections_color_known check (color in ('siena', 'ocre', 'salvia', 'ultramar'));

create or replace function public.sync_columns(target_table text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case target_table
    when 'collections' then array['id', 'name', 'description', 'color', 'auth', 'deleted_at']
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
    when 'custom_variables' then array[
      'id', 'key', 'value', 'value_ciphertext', 'nonce', 'is_secret', 'is_protected', 'enabled',
      'deleted_at'
    ]
    when 'custom_variable_targets' then array[
      'id', 'custom_variable_id', 'kind', 'collection_id', 'environment_id', 'deleted_at'
    ]
    when 'user_secret_values' then array['id', 'variable_id', 'value', 'value_ciphertext', 'nonce']
  end;
$$;
