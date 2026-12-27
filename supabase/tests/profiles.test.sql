begin;
select plan(8);

select has_table('public', 'profiles', 'profiles table exists');
select row_eq(
  $$select relrowsecurity from pg_class where oid = 'public.profiles'::regclass$$,
  row (true),
  'RLS is enabled on profiles'
);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com', '{"full_name": "Ana"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'luis@example.com', '{}');

select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  'Ana',
  'trigger uses full_name from metadata'
);
select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000b2'),
  'luis',
  'trigger falls back to the email local part'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';

select is(
  (select count(*) from public.profiles),
  2::bigint,
  'a signed-in user can read every profile'
);

update public.profiles set display_name = 'Ana M.' where id = '00000000-0000-0000-0000-0000000000a1';
select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  'Ana M.',
  'a user can update their own profile'
);

update public.profiles set display_name = 'Hacked' where id = '00000000-0000-0000-0000-0000000000b2';
reset role;
select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000b2'),
  'luis',
  'a user cannot update another profile'
);

set local role anon;
select throws_ok(
  'select count(*) from public.profiles', '42501', null, 'anonymous users read no profiles'
);

select * from finish();
rollback;
