begin;
select no_plan();

-- Fixtures (created as the table owner, which bypasses RLS) ---------------------------------
-- owner = ...a1, editor = ...e2, viewer = ...b3, stranger = ...c4

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@example.com'),
  ('00000000-0000-0000-0000-0000000000e2', 'editor@example.com'),
  ('00000000-0000-0000-0000-0000000000b3', 'viewer@example.com'),
  ('00000000-0000-0000-0000-0000000000c4', 'stranger@example.com');

insert into public.collections (id, owner_id, name) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Shared'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c4', 'Private');

insert into public.collection_members (collection_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e2', 'editor'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b3', 'viewer');

insert into public.folders (id, collection_id, name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Folder'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Other folder');
insert into public.environments (id, collection_id, name) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Prod');
insert into public.endpoints (id, collection_id, name, method, url) values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'List', 'GET', '/items');
insert into public.variables (id, collection_id, key, value) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'host', 'x');
insert into public.variables (id, collection_id, key, is_secret) values
  ('50000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'token', true);

create function pg_temp.act_as(user_id uuid) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

-- Server-owned columns ---------------------------------------------------------------------

select ok(
  (select min(rev) from public.endpoints) > 0,
  'rev is assigned from the global sequence on insert'
);

select lives_ok(
  $$ update public.endpoints set name = 'Renamed' where id = '40000000-0000-0000-0000-000000000001' $$,
  'an endpoint can be updated'
);
select ok(
  (select rev from public.endpoints where id = '40000000-0000-0000-0000-000000000001')
    > (select rev from public.folders where id = '20000000-0000-0000-0000-000000000002'),
  'rev increases with every write across tables'
);

-- Owner ------------------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');

select is((select count(*) from public.collections), 1::bigint, 'owner sees only collections they can access');
select is((select count(*) from public.endpoints), 1::bigint, 'owner reads endpoints');
select lives_ok(
  $$ insert into public.endpoints (id, collection_id, name, method, url, rev, updated_by)
     values ('40000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000001', 'New', 'POST', '/x', 999999, '00000000-0000-0000-0000-0000000000c4') $$,
  'owner inserts an endpoint'
);
select is(
  (select updated_by from public.endpoints where id = '40000000-0000-0000-0000-000000000009'),
  '00000000-0000-0000-0000-0000000000a1'::uuid,
  'updated_by is the caller, whatever the client sent'
);
select ok(
  (select rev from public.endpoints where id = '40000000-0000-0000-0000-000000000009') < 999999,
  'rev is assigned by the server, whatever the client sent'
);
select lives_ok(
  $$ update public.collections set name = 'Shared v2' where id = '10000000-0000-0000-0000-000000000001' $$,
  'owner renames the collection'
);
select throws_ok(
  $$ update public.collections set owner_id = '00000000-0000-0000-0000-0000000000e2' where id = '10000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'ownership cannot be transferred'
);
select throws_ok(
  $$ insert into public.collections (id, owner_id, name) values ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000e2', 'Forged') $$,
  '42501', null, 'a collection cannot be created for someone else'
);
select lives_ok(
  $$ insert into public.collection_invitations (collection_id, email, role, invited_by)
     values ('10000000-0000-0000-0000-000000000001', 'new@example.com', 'viewer', '00000000-0000-0000-0000-0000000000a1') $$,
  'owner invites by email'
);
select is((select count(*) from public.collection_members), 2::bigint, 'owner lists members');

-- Editor -----------------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');

select is((select count(*) from public.collections), 1::bigint, 'editor sees the shared collection');
select lives_ok(
  $$ insert into public.endpoints (id, collection_id, name, method, url)
     values ('40000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000001', 'By editor', 'GET', '/e') $$,
  'editor inserts an endpoint'
);
select lives_ok(
  $$ update public.environments set name = 'Staging' where id = '30000000-0000-0000-0000-000000000001' $$,
  'editor updates an environment'
);
select lives_ok(
  $$ update public.collections set description = 'edited' where id = '10000000-0000-0000-0000-000000000001' $$,
  'editor edits the collection'
);
select throws_ok(
  $$ update public.collections set deleted_at = now() where id = '10000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'editor cannot delete the collection'
);
select throws_ok(
  $$ insert into public.collection_members (collection_id, user_id, role)
     values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c4', 'viewer') $$,
  '42501', null, 'editor cannot add members'
);
select throws_ok(
  $$ insert into public.collection_invitations (collection_id, email, role, invited_by)
     values ('10000000-0000-0000-0000-000000000001', 'x@example.com', 'viewer', '00000000-0000-0000-0000-0000000000e2') $$,
  '42501', null, 'editor cannot invite'
);
select is((select count(*) from public.collection_members), 1::bigint, 'editor only sees their own membership');
select is(
  (select updated_by from public.environments where id = '30000000-0000-0000-0000-000000000001'),
  '00000000-0000-0000-0000-0000000000e2'::uuid,
  'updated_by records the editor'
);
select throws_ok(
  $$ update public.endpoints set collection_id = '10000000-0000-0000-0000-000000000002' where id = '40000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'content cannot move to another collection'
);

-- Viewer -----------------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');

select is((select count(*) from public.endpoints), 3::bigint, 'viewer reads every endpoint');
select throws_ok(
  $$ insert into public.endpoints (id, collection_id, name, method, url)
     values ('40000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000001', 'Nope', 'GET', '/n') $$,
  '42501', null, 'viewer cannot insert an endpoint'
);
update public.endpoints set name = 'Hacked' where id = '40000000-0000-0000-0000-000000000001';
update public.collections set name = 'Hacked';
delete from public.endpoints;
select is((select count(*) from public.endpoints where name = 'Hacked'), 0::bigint, 'viewer updates change nothing');
select is((select count(*) from public.endpoints), 3::bigint, 'viewer deletes remove nothing');
select is((select count(*) from public.collections where name = 'Hacked'), 0::bigint, 'viewer cannot rename the collection');

-- Per-user secret values -------------------------------------------------------------------

select lives_ok(
  $$ insert into public.user_secret_values (user_id, variable_id, value)
     values ('00000000-0000-0000-0000-0000000000b3', '50000000-0000-0000-0000-000000000002', 'viewer-secret') $$,
  'viewer stores their own secret for a shared variable'
);
select throws_ok(
  $$ insert into public.user_secret_values (user_id, variable_id, value)
     values ('00000000-0000-0000-0000-0000000000e2', '50000000-0000-0000-0000-000000000002', 'forged') $$,
  '42501', null, 'a secret cannot be written for another user'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select lives_ok(
  $$ insert into public.user_secret_values (user_id, variable_id, value)
     values ('00000000-0000-0000-0000-0000000000e2', '50000000-0000-0000-0000-000000000002', 'editor-secret') $$,
  'editor stores their own secret'
);
select is((select count(*) from public.user_secret_values), 1::bigint, 'users never read each other''s secrets');

-- Viewer leaves the collection -------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');
delete from public.collection_members where user_id = '00000000-0000-0000-0000-0000000000b3';
select is((select count(*) from public.collections), 0::bigint, 'a member who leaves loses access');

-- Stranger ---------------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000c4');

select is((select count(*) from public.collections), 1::bigint, 'stranger only sees their own collection');
select is((select count(*) from public.endpoints), 0::bigint, 'stranger reads no endpoints of others');
select is((select count(*) from public.variables), 0::bigint, 'stranger reads no variables of others');
select throws_ok(
  $$ insert into public.endpoints (id, collection_id, name, method, url)
     values ('40000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000001', 'Nope', 'GET', '/n') $$,
  '42501', null, 'stranger cannot write into a collection they cannot see'
);

-- Custom variables -------------------------------------------------------------------------

select lives_ok(
  $$ insert into public.custom_variables (id, user_id, key, value)
     values ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c4', 'mine', 'v') $$,
  'a user creates a custom variable'
);
select throws_ok(
  $$ insert into public.custom_variables (id, user_id, key, value)
     values ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'forged', 'v') $$,
  '42501', null, 'a custom variable cannot be created for someone else'
);
select lives_ok(
  $$ insert into public.custom_variable_targets (id, custom_variable_id, kind, collection_id)
     values ('70000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'collection', '10000000-0000-0000-0000-000000000002') $$,
  'a target may point at a collection the user can access'
);
select throws_ok(
  $$ insert into public.custom_variable_targets (id, custom_variable_id, kind, collection_id)
     values ('70000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000001', 'collection', '10000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'a target cannot point at a collection the user cannot access'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select is((select count(*) from public.custom_variables), 0::bigint, 'custom variables are private to their user');
select is((select count(*) from public.custom_variable_targets), 0::bigint, 'targets are private to their user');

-- Vault ------------------------------------------------------------------------------------

select lives_ok(
  $$ insert into public.user_vault (user_id, kdf, wrapped_key)
     values ('00000000-0000-0000-0000-0000000000a1', '{}', '\x00') $$,
  'a user creates their own vault'
);
select throws_ok(
  $$ insert into public.user_vault (user_id, kdf, wrapped_key)
     values ('00000000-0000-0000-0000-0000000000c4', '{}', '\x00') $$,
  '42501', null, 'a vault cannot be created for someone else'
);
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c4');
select is((select count(*) from public.user_vault), 0::bigint, 'vaults are private to their user');

-- Data integrity ---------------------------------------------------------------------------

reset role;
set constraints all immediate;

select throws_ok(
  $$ insert into public.variables (id, collection_id, key, value, is_secret)
     values ('50000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000001', 'leak', 'plain', true) $$,
  '23514', null, 'a secret variable cannot store its value on the server'
);
select throws_ok(
  $$ insert into public.endpoints (id, collection_id, folder_id, name, method, url)
     values ('40000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'Cross', 'GET', '/c') $$,
  '23503', null, 'an endpoint cannot live in a folder of another collection'
);
select throws_ok(
  $$ insert into public.variables (id, collection_id, key) values
     ('50000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000001', 'host') $$,
  '23505', null, 'variable keys are unique per collection and environment'
);

-- Anonymous users --------------------------------------------------------------------------

set local role anon;
select throws_ok(
  'select count(*) from public.collections', '42501', null, 'anonymous users read no collections'
);
select throws_ok(
  'select count(*) from public.endpoints', '42501', null, 'anonymous users read no endpoints'
);

select * from finish();
rollback;
