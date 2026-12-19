begin;
select no_plan();

-- owner = ...a1, viewer = ...b3, stranger = ...c4
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@example.com'),
  ('00000000-0000-0000-0000-0000000000b3', 'viewer@example.com'),
  ('00000000-0000-0000-0000-0000000000c4', 'stranger@example.com');

insert into public.collections (id, owner_id, name) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Shared');
insert into public.collection_members (collection_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b3', 'viewer');
insert into public.variables (id, collection_id, key, is_secret) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'token', true);

create function pg_temp.act_as(user_id uuid) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

create function pg_temp.push_status(changes jsonb) returns text language sql as $$
  select public.push_changes(changes) -> 'results' -> 0 ->> 'status';
$$;

-- Writing ----------------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');

select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000001","base_rev":0,
    "data":{"value":"owner-secret","user_id":"00000000-0000-0000-0000-0000000000c4","rev":99999}}]'),
  'applied',
  'a secret is stored under the variable id'
);
select is(
  (select user_id from public.user_secret_values where variable_id = '50000000-0000-0000-0000-000000000001'),
  '00000000-0000-0000-0000-0000000000a1'::uuid,
  'the secret always belongs to the caller, whatever the client sent'
);
select ok(
  (select rev from public.user_secret_values where variable_id = '50000000-0000-0000-0000-000000000001') < 99999,
  'rev comes from the server'
);

select is(
  pg_temp.push_status(format('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000001","base_rev":%s,
    "data":{"value":"owner-secret-2"}}]',
    (select rev from public.user_secret_values where variable_id = '50000000-0000-0000-0000-000000000001'))::jsonb),
  'applied',
  'an update with the current rev applies'
);
select is(
  (select value from public.user_secret_values where variable_id = '50000000-0000-0000-0000-000000000001'),
  'owner-secret-2',
  'the update changed the value'
);
select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000001","base_rev":1,
    "data":{"value":"stale"}}]'),
  'conflict',
  'an update with a stale rev is a conflict'
);
select is(
  public.push_changes('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000001","base_rev":1,
    "data":{"value":"stale"}}]') -> 'results' -> 0 -> 'server_row' ->> 'value',
  'owner-secret-2',
  'the conflict carries the server value and leaves it untouched'
);
select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"delete","id":"50000000-0000-0000-0000-000000000001","base_rev":1}]'),
  'invalid',
  'clients cannot delete secret values'
);
select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-0000000000ee","base_rev":0,
    "data":{"value":"orphan"}}]'),
  'forbidden',
  'a secret for a variable the user cannot see is rejected by RLS before any foreign key'
);

-- Shared variable, separate secrets ----------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');
select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000001","base_rev":0,
    "data":{"value":"viewer-secret"}}]'),
  'applied',
  'a viewer stores their own secret for a shared variable'
);
select is(
  (select count(*) from public.user_secret_values),
  1::bigint,
  'the viewer reads only their own secret'
);
select is(
  public.pull_changes(0) -> 'rows' -> 'user_secret_values' -> 0 ->> 'value',
  'viewer-secret',
  'pull returns the caller''s secret'
);
select is(
  jsonb_array_length(public.pull_changes(0) -> 'rows' -> 'user_secret_values'),
  1,
  'pull never returns another user''s secret'
);
select ok(
  (public.list_versions() -> 'versions') @> '[{"table": "user_secret_values", "id": "50000000-0000-0000-0000-000000000001"}]',
  'list_versions includes the caller''s secret'
);
select is(
  public.fetch_rows('{"user_secret_values":["50000000-0000-0000-0000-000000000001"]}') -> 'user_secret_values' -> 0 ->> 'value',
  'viewer-secret',
  'fetch_rows returns the caller''s secret'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select is(
  public.pull_changes(0) -> 'rows' -> 'user_secret_values' -> 0 ->> 'value',
  'owner-secret-2',
  'each user pulls their own value for the same variable'
);

-- Strangers --------------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000c4');
select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000001","base_rev":0,
    "data":{"value":"stranger"}}]'),
  'forbidden',
  'a user who cannot see the variable cannot store a secret for it'
);
select is(
  jsonb_array_length(public.pull_changes(0) -> 'rows' -> 'user_secret_values'),
  0,
  'a stranger pulls no secrets'
);

reset role;
select is(
  (select count(*) from public.user_secret_values),
  2::bigint,
  'only the two legitimate secrets exist'
);

select * from finish();
rollback;
