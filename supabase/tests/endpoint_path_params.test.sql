begin;
select no_plan();

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@example.com');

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

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');

select pg_temp.push_status('[{"table":"collections","op":"upsert","id":"10000000-0000-0000-0000-000000000001","base_rev":0,
  "data":{"name":"Pagos"}}]');

select is(
  pg_temp.push_status('[{"table":"endpoints","op":"upsert","id":"30000000-0000-0000-0000-000000000001","base_rev":0,
    "data":{"collection_id":"10000000-0000-0000-0000-000000000001","name":"Pedidos","method":"GET","url":"/customers/:id",
    "path_params":[{"name":"id","value":"cus_1"}]}}]'),
  'applied',
  'an endpoint is pushed with its path params'
);
select is(
  (select path_params from public.endpoints where id = '30000000-0000-0000-0000-000000000001'),
  '[{"name":"id","value":"cus_1"}]'::jsonb,
  'the path params are stored'
);

select is(
  pg_temp.push_status('[{"table":"endpoints","op":"upsert","id":"30000000-0000-0000-0000-000000000002","base_rev":0,
    "data":{"collection_id":"10000000-0000-0000-0000-000000000001","name":"Sin ruta","method":"GET","url":"/health"}}]'),
  'applied',
  'an endpoint pushed without path params is accepted'
);
select is(
  (select path_params from public.endpoints where id = '30000000-0000-0000-0000-000000000002'),
  '[]'::jsonb,
  'the path params default to an empty list'
);

select * from finish();
rollback;
