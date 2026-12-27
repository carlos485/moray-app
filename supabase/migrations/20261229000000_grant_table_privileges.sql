-- New cloud projects no longer expose tables to the API roles by default, so every privilege the
-- row level security policies rely on has to be granted explicitly. Nothing is granted to anon.
grant select, update on public.profiles to authenticated;

grant select, insert, update, delete on
  public.collections,
  public.collection_members,
  public.collection_invitations,
  public.folders,
  public.environments,
  public.endpoints,
  public.variables,
  public.custom_variables,
  public.custom_variable_targets,
  public.user_secret_values,
  public.user_vault
to authenticated;

-- Accounts created before the schema existed never went through the on_auth_user_created trigger.
insert into public.profiles (id, email, display_name, avatar_url)
select
  account.id,
  account.email,
  coalesce(
    account.raw_user_meta_data ->> 'full_name',
    account.raw_user_meta_data ->> 'name',
    split_part(account.email, '@', 1)
  ),
  account.raw_user_meta_data ->> 'avatar_url'
from auth.users account
on conflict (id) do nothing;
