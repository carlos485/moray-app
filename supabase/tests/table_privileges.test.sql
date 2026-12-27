begin;
select no_plan();

select is_empty(
  $$
    select relname::text
    from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r'
      and not has_table_privilege('authenticated', oid, 'select')
  $$,
  'signed-in users can reach every table through row level security'
);

select is_empty(
  $$
    select relname::text
    from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r'
      and has_table_privilege('anon', oid, 'select, insert, update, delete')
  $$,
  'anonymous requests reach no table'
);

select ok(
  not has_table_privilege('authenticated', 'public.profiles', 'insert'),
  'profiles are created only by the sign-up trigger'
);

select * from finish();
rollback;
