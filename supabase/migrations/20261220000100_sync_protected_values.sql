-- Protected variables (SPEC §5.6): the server only ever stores their value encrypted.
-- The ciphertext travels through the same RPCs as plain secret values, in its own columns.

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

-- A value is either text or ciphertext with its nonce, never both and never half of one.
-- An empty text counts as no text: the local database stores '' where the server has null.
alter table public.user_secret_values
  add constraint user_secret_values_value_shape check (
    (value_ciphertext is null) = (nonce is null)
    and (coalesce(value, '') = '' or value_ciphertext is null)
  );

alter table public.custom_variables
  add constraint custom_variables_value_shape check (
    (value_ciphertext is null) = (nonce is null)
    and (coalesce(value, '') = '' or value_ciphertext is null)
  ),
  add constraint custom_variables_protected_is_encrypted check (
    not is_protected or coalesce(value, '') = ''
  );

-- A protected variable cannot have a plaintext value, whatever a client tries to send.
create function public.reject_plaintext_for_protected_variable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(new.value, '') <> ''
     and exists (
       select 1 from public.variables variable
       where variable.id = new.variable_id and variable.is_protected
     ) then
    raise exception 'a protected variable only accepts an encrypted value'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger user_secret_values_reject_plaintext
  before insert or update on public.user_secret_values
  for each row execute function public.reject_plaintext_for_protected_variable();

-- The vault record changes when the master key does.
create function public.touch_user_vault()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger user_vault_touch
  before update on public.user_vault
  for each row execute function public.touch_user_vault();
