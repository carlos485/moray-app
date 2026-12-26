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

select is(
  pg_temp.push_status('[{"table":"collections","op":"upsert","id":"10000000-0000-0000-0000-000000000001","base_rev":0,
    "data":{"name":"Pagos","color":"salvia"}}]'),
  'applied',
  'a collection is pushed with its color'
);
select is(
  (select color from public.collections where id = '10000000-0000-0000-0000-000000000001'),
  'salvia',
  'the color is stored'
);

select is(
  pg_temp.push_status('[{"table":"collections","op":"upsert","id":"10000000-0000-0000-0000-000000000002","base_rev":0,
    "data":{"name":"Sin color"}}]'),
  'applied',
  'a collection pushed without a color is accepted'
);
select is(
  (select color from public.collections where id = '10000000-0000-0000-0000-000000000002'),
  'siena',
  'the color defaults to siena'
);

select throws_ok(
  $$update public.collections set color = 'neon' where id = '10000000-0000-0000-0000-000000000001'$$,
  '23514',
  null,
  'a color outside the palette is rejected'
);

select * from finish();
rollback;
