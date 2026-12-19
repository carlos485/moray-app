begin;
select no_plan();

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
insert into public.endpoints (id, collection_id, name, method, url) values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'List', 'GET', '/items'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Hidden', 'GET', '/hidden');

create function pg_temp.act_as(user_id uuid) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

-- Status of the first result of a push.
create function pg_temp.push_status(changes jsonb) returns text language sql as $$
  select public.push_changes(changes) -> 'results' -> 0 ->> 'status';
$$;

create function pg_temp.endpoint_rev(endpoint_id uuid) returns bigint language sql as $$
  select rev from public.endpoints where id = endpoint_id;
$$;

-- Push as owner ----------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');

select is(
  pg_temp.push_status('[{"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-0000000000a1","base_rev":null,
    "data":{"collection_id":"10000000-0000-0000-0000-000000000001","name":"Created","method":"POST","url":"/c",
            "rev":999999,"updated_by":"00000000-0000-0000-0000-0000000000c4"}}]'),
  'applied',
  'a new row is inserted'
);
select is(
  (select updated_by from public.endpoints where id = '40000000-0000-0000-0000-0000000000a1'),
  '00000000-0000-0000-0000-0000000000a1'::uuid,
  'server-owned columns sent by the client are ignored'
);
select ok(pg_temp.endpoint_rev('40000000-0000-0000-0000-0000000000a1') < 999999, 'rev comes from the server');

select is(
  (public.push_changes(format('[{"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-0000000000a1","base_rev":%s,
    "data":{"name":"Renamed"}}]', pg_temp.endpoint_rev('40000000-0000-0000-0000-0000000000a1'))::jsonb)
    -> 'results' -> 0 ->> 'rev')::bigint,
  pg_temp.endpoint_rev('40000000-0000-0000-0000-0000000000a1'),
  'an update with the current rev applies and returns the new rev'
);
select is(
  (select name from public.endpoints where id = '40000000-0000-0000-0000-0000000000a1'),
  'Renamed',
  'the update changed the row'
);

select is(
  pg_temp.push_status('[{"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-0000000000a1","base_rev":1,
    "data":{"name":"Stale"}}]'),
  'conflict',
  'an update with a stale rev is a conflict'
);
select is(
  public.push_changes('[{"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-0000000000a1","base_rev":1,
    "data":{"name":"Stale"}}]') -> 'results' -> 0 -> 'server_row' ->> 'name',
  'Renamed',
  'the conflict carries the server row and leaves it untouched'
);

select is(
  pg_temp.push_status(format('[{"table":"endpoints","op":"delete","id":"40000000-0000-0000-0000-0000000000a1","base_rev":%s}]',
    pg_temp.endpoint_rev('40000000-0000-0000-0000-0000000000a1'))::jsonb),
  'applied',
  'a delete is applied'
);
select isnt(
  (select deleted_at from public.endpoints where id = '40000000-0000-0000-0000-0000000000a1'),
  null,
  'a delete is logical: the row stays with deleted_at'
);
select is(
  pg_temp.push_status('[{"table":"endpoints","op":"delete","id":"40000000-0000-0000-0000-0000000000ff","base_rev":null}]'),
  'applied',
  'deleting a row the server never saw is a no-op'
);

select is(
  pg_temp.push_status('[{"table":"collections","op":"upsert","id":"10000000-0000-0000-0000-000000000009","base_rev":null,
    "data":{"name":"Mine","owner_id":"00000000-0000-0000-0000-0000000000c4"}}]'),
  'applied',
  'a collection can be created'
);
select is(
  (select owner_id from public.collections where id = '10000000-0000-0000-0000-000000000009'),
  '00000000-0000-0000-0000-0000000000a1'::uuid,
  'the owner is always the caller, whatever the client sent'
);

select is(
  pg_temp.push_status('[{"table":"users","op":"upsert","id":"40000000-0000-0000-0000-0000000000a1","base_rev":null,"data":{}}]'),
  'invalid',
  'unknown tables are rejected'
);
select is(
  pg_temp.push_status('[{"table":"variables","op":"upsert","id":"50000000-0000-0000-0000-0000000000a1","base_rev":null,
    "data":{"collection_id":"10000000-0000-0000-0000-000000000001","key":"token","value":"plain","is_secret":true}}]'),
  'invalid',
  'a secret variable cannot carry its value to the server'
);
select is(
  pg_temp.push_status('[{"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-000000000002","base_rev":null,
    "data":{"collection_id":"10000000-0000-0000-0000-000000000001","name":"Steal","method":"GET","url":"/s"}}]'),
  'forbidden',
  'an id that belongs to a row the user cannot see is forbidden'
);

-- A batch applies what it can ---------------------------------------------------------------

select is(
  (select array_agg(result ->> 'status' order by ordinality)
     from jsonb_array_elements(public.push_changes('[
       {"table":"folders","op":"upsert","id":"20000000-0000-0000-0000-0000000000b1","base_rev":null,
        "data":{"collection_id":"10000000-0000-0000-0000-000000000001","name":"New folder"}},
       {"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-0000000000b2","base_rev":null,
        "data":{"collection_id":"10000000-0000-0000-0000-000000000001","folder_id":"20000000-0000-0000-0000-0000000000b1","name":"In folder","method":"GET","url":"/f"}},
       {"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-0000000000b3","base_rev":null,
        "data":{"collection_id":"10000000-0000-0000-0000-000000000001","folder_id":"20000000-0000-0000-0000-0000000000ee","name":"Orphan","method":"GET","url":"/o"}},
       {"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-0000000000b4","base_rev":null,
        "data":{"collection_id":"10000000-0000-0000-0000-000000000001","name":"After failure","method":"GET","url":"/a"}}
     ]') -> 'results') with ordinality as r(result, ordinality)),
  array['applied', 'applied', 'invalid', 'applied'],
  'a folder and its child apply in order, a broken reference fails alone and later changes still apply'
);

select throws_ok(
  $$ select public.push_changes('{"not":"an array"}') $$,
  '22023', null, 'a payload that is not an array is rejected'
);

-- Roles ------------------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');
select is(
  pg_temp.push_status(format('[{"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-000000000001","base_rev":%s,
    "data":{"name":"Viewer edit"}}]', pg_temp.endpoint_rev('40000000-0000-0000-0000-000000000001'))::jsonb),
  'forbidden',
  'a viewer cannot edit even with the current rev'
);
select is(
  pg_temp.push_status('[{"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-0000000000c1","base_rev":null,
    "data":{"collection_id":"10000000-0000-0000-0000-000000000001","name":"Viewer new","method":"GET","url":"/v"}}]'),
  'forbidden',
  'a viewer cannot create content'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select is(
  pg_temp.push_status(format('[{"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-000000000001","base_rev":%s,
    "data":{"name":"Editor edit"}}]', pg_temp.endpoint_rev('40000000-0000-0000-0000-000000000001'))::jsonb),
  'applied',
  'an editor can edit'
);
select is(
  pg_temp.push_status(format('[{"table":"collections","op":"delete","id":"10000000-0000-0000-0000-000000000001","base_rev":%s}]',
    (select rev from public.collections where id = '10000000-0000-0000-0000-000000000001'))::jsonb),
  'forbidden',
  'an editor cannot delete the collection'
);

select pg_temp.act_as('00000000-0000-0000-0000-0000000000c4');
select is(
  pg_temp.push_status('[{"table":"endpoints","op":"upsert","id":"40000000-0000-0000-0000-0000000000d1","base_rev":null,
    "data":{"collection_id":"10000000-0000-0000-0000-000000000001","name":"Stranger","method":"GET","url":"/s"}}]'),
  'forbidden',
  'a stranger cannot write into a collection they cannot see'
);

-- Pull -------------------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');

select is(
  jsonb_array_length(public.pull_changes(0) -> 'rows' -> 'collections'),
  1,
  'pull returns only collections the user can reach'
);
select ok(
  (public.pull_changes(0) -> 'rows' -> 'endpoints') @> '[{"name": "Editor edit"}]',
  'pull returns content of an accessible collection'
);
select is(
  (select count(*) from jsonb_array_elements(public.pull_changes(0) -> 'rows' -> 'endpoints') e where e ->> 'name' = 'Hidden'),
  0::bigint,
  'pull never returns content of collections the user cannot reach'
);
select is(
  public.pull_changes(0) -> 'access' -> 0 ->> 'role',
  'viewer',
  'pull reports the role per accessible collection'
);
select ok(
  (select bool_or(e ->> 'id' = '40000000-0000-0000-0000-0000000000a1' and e ->> 'deleted_at' is not null)
     from jsonb_array_elements(public.pull_changes(0) -> 'rows' -> 'endpoints') e),
  'pull includes logically deleted rows so deletions reach other devices'
);

select is(
  jsonb_array_length(public.pull_changes((public.pull_changes(0) ->> 'cutoff_rev')::bigint) -> 'rows' -> 'endpoints'),
  0,
  'pulling from the last cutoff returns nothing new'
);

-- Paging
select is(
  (public.pull_changes(0, 2) ->> 'has_more')::boolean,
  true,
  'a small page reports that more rows remain'
);
select is(
  (select count(*) from jsonb_array_elements(public.pull_changes(0, 2) -> 'rows' -> 'endpoints'))
  + (select count(*) from jsonb_array_elements(public.pull_changes(0, 2) -> 'rows' -> 'collections')),
  2::bigint,
  'a page holds at most max_rows rows across tables'
);
select is(
  (public.pull_changes(0, 1000) ->> 'has_more')::boolean,
  false,
  'a page that fits everything has no more'
);

-- Revoked access: the collection disappears from the access list
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
delete from public.collection_members where user_id = '00000000-0000-0000-0000-0000000000b3';
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');
select is(
  jsonb_array_length(public.pull_changes(0) -> 'access'),
  0,
  'after revocation the collection leaves the access list'
);

-- Reconciliation ---------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e2');
select ok(
  (public.list_versions() -> 'versions') @> '[{"table": "endpoints", "id": "40000000-0000-0000-0000-000000000001"}]',
  'list_versions lists every visible row'
);
select is(
  (select count(*) from jsonb_array_elements(public.list_versions() -> 'versions') v where v ->> 'id' = '40000000-0000-0000-0000-000000000002'),
  0::bigint,
  'list_versions hides rows of other collections'
);
select is(
  public.fetch_rows('{"endpoints":["40000000-0000-0000-0000-000000000001","40000000-0000-0000-0000-000000000002"]}')
    -> 'endpoints' -> 0 ->> 'name',
  'Editor edit',
  'fetch_rows returns requested rows the user can see'
);
select is(
  jsonb_array_length(public.fetch_rows('{"endpoints":["40000000-0000-0000-0000-000000000002"]}') -> 'endpoints'),
  0,
  'fetch_rows never returns rows the user cannot see'
);

-- Anonymous users cannot call the RPCs -----------------------------------------------------

reset role;
set local role anon;
select throws_ok($$ select public.pull_changes(0) $$, '42501', null, 'anon cannot pull');
select throws_ok($$ select public.push_changes('[]') $$, '42501', null, 'anon cannot push');

select * from finish();
rollback;
