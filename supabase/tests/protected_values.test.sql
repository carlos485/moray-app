begin;
select no_plan();

-- alice = ...a1, bob = ...b3
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'alice@example.com'),
  ('00000000-0000-0000-0000-0000000000b3', 'bob@example.com');

insert into public.collections (id, owner_id, name) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'Shared');
insert into public.collection_members (collection_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b3', 'editor');
insert into public.variables (id, collection_id, key, is_secret, is_protected) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'api_key', true, true),
  ('50000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'token', true, false);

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

-- Protected values ---------------------------------------------------------------------------

select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000001","base_rev":0,
    "data":{"value_ciphertext":"\\x0102030405","nonce":"\\x0a0b0c"}}]'),
  'applied',
  'an encrypted value is stored for a protected variable'
);
select is(
  (select value_ciphertext from public.user_secret_values where variable_id = '50000000-0000-0000-0000-000000000001'),
  '\x0102030405'::bytea,
  'the ciphertext is stored as sent'
);
select is(
  pg_temp.push_status(format('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000001",
    "base_rev":%s,"data":{"value":"plain-text"}}]',
    (select rev from public.user_secret_values where variable_id = '50000000-0000-0000-0000-000000000001'))::jsonb),
  'invalid',
  'a protected variable rejects a plaintext value'
);
select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000002","base_rev":0,
    "data":{"value":"plain","value_ciphertext":"\\x01","nonce":"\\x02"}}]'),
  'invalid',
  'a value cannot be text and ciphertext at once'
);
select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000002","base_rev":0,
    "data":{"value_ciphertext":"\\x01"}}]'),
  'invalid',
  'ciphertext needs its nonce'
);
select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000002","base_rev":0,
    "data":{"value":"plain-secret"}}]'),
  'applied',
  'a plain secret variable still takes a text value'
);

-- Isolation ----------------------------------------------------------------------------------

select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');
select is(
  (select count(*) from public.user_secret_values),
  0::bigint,
  'another member never sees the ciphertext of someone else'
);
select is(
  pg_temp.push_status('[{"table":"user_secret_values","op":"upsert","id":"50000000-0000-0000-0000-000000000001","base_rev":0,
    "data":{"value_ciphertext":"\\x99","nonce":"\\x98"}}]'),
  'applied',
  'each member keeps their own encrypted value for the same variable'
);
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select is(
  (select value_ciphertext from public.user_secret_values where variable_id = '50000000-0000-0000-0000-000000000001'),
  '\x0102030405'::bytea,
  'the first member value is untouched by the second'
);

-- Custom variables ---------------------------------------------------------------------------

select is(
  pg_temp.push_status('[{"table":"custom_variables","op":"upsert","id":"60000000-0000-0000-0000-000000000001","base_rev":0,
    "data":{"key":"pwd","value":"","value_ciphertext":"\\x0102","nonce":"\\x03","is_secret":true,"is_protected":true,"enabled":true}}]'),
  'applied',
  'a protected custom variable stores ciphertext'
);
select is(
  pg_temp.push_status('[{"table":"custom_variables","op":"upsert","id":"60000000-0000-0000-0000-000000000002","base_rev":0,
    "data":{"key":"pwd2","value":"plain","is_secret":true,"is_protected":true,"enabled":true}}]'),
  'invalid',
  'a protected custom variable rejects a plaintext value'
);

-- Vault --------------------------------------------------------------------------------------

select lives_ok(
  $$ insert into public.user_vault (user_id, kdf, wrapped_key, recovery_wrapped_key)
     values ('00000000-0000-0000-0000-0000000000a1', '{"algorithm":"argon2id"}', '\x01', '\x02') $$,
  'a user stores their vault record'
);
select lives_ok(
  $$ update public.user_vault set wrapped_key = '\x09' where user_id = '00000000-0000-0000-0000-0000000000a1' $$,
  'a user re-wraps their vault key when the master key changes'
);
select is(
  (select recovery_wrapped_key from public.user_vault where user_id = '00000000-0000-0000-0000-0000000000a1'),
  '\x02'::bytea,
  'the recovery copy stays as it was'
);
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');
select is((select count(*) from public.user_vault), 0::bigint, 'no one reads the vault record of someone else');
update public.user_vault set wrapped_key = 'ÿ';
delete from public.user_vault;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select is(
  (select wrapped_key from public.user_vault where user_id = '00000000-0000-0000-0000-0000000000a1'),
  '	'::bytea,
  'no one overwrites or deletes the vault record of someone else'
);
delete from public.user_vault;
select is((select count(*) from public.user_vault), 0::bigint, 'resetting the vault deletes the record');

select * from finish();
rollback;
