-- =============================================================================
-- SQL security tests for departments / profiles / use_cases
--
-- HOW TO RUN (development project or local Supabase ONLY - never production):
--   1. Apply the five migrations first.
--   2. Run this whole file in ONE run (SQL editor, or `psql -f`).
--   3. Success  = no error. Every check that fails raises an error, so a run
--      that finishes without error means every check passed. With `psql -f`
--      you also see each PASS line and the final results table. Some web SQL
--      editors show only the LAST statement's output; the last statement here
--      is ROLLBACK, so they show "no rows returned" - that is still success.
--      Failure  = the run stops with an error starting with "FAIL [test name]".
--   4. After a FAILED run the session may be stuck inside the aborted
--      transaction. If the next run complains "current transaction is
--      aborted", run `rollback;` on its own first, then fix and re-run.
--
-- It is safe to re-run: everything happens inside BEGIN ... ROLLBACK, so no
-- test user, department or use case is ever saved.
--
-- HOW IT WORKS: `tests.act_as(uuid)` pretends to be a logged-in user exactly
-- like the Supabase API does (database role `authenticated` + the user's id in
-- the JWT claims), so RLS, grants and triggers are exercised for real.
-- Note: when RLS hides a row, UPDATE/DELETE "succeed" with 0 rows and no error,
-- so those tests check the row count, not just the absence of an error.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Test helpers (live in a throwaway schema that is rolled back at the end)
-- ---------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to anon, authenticated;

create table tests.results (
  n      int generated always as identity primary key,
  name   text not null,
  detail text
);
grant insert on tests.results to anon, authenticated;

-- Become a logged-in user (what the API does after verifying a JWT).
create function tests.act_as(p_user uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

-- Become a logged-out visitor (only the public anon key).
create function tests.act_as_anon() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
end $$;

-- Go back to the database owner (like the dashboard SQL editor).
create function tests.act_as_owner() returns void
language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end $$;

-- The statement must FAIL (optionally with a specific SQLSTATE).
--   42501 = insufficient privilege / RLS violation / our guard triggers
--   23514 = CHECK constraint violated, 23502 = NOT NULL violated
create function tests.expect_error(p_sql text, p_name text, p_sqlstate text default null)
returns void language plpgsql as $$
declare v_state text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
    if p_sqlstate is not null and v_state <> p_sqlstate then
      raise exception 'FAIL [%]: expected SQLSTATE %, got % (%)', p_name, p_sqlstate, v_state, sqlerrm;
    end if;
    insert into tests.results (name, detail) values (p_name, 'blocked with SQLSTATE ' || v_state);
    raise notice 'PASS [%] (blocked, SQLSTATE %)', p_name, v_state;
    return;
  end;
  raise exception 'FAIL [%]: statement succeeded but should have been blocked', p_name;
end $$;

-- The statement must succeed.
create function tests.expect_ok(p_sql text, p_name text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise exception 'FAIL [%]: unexpected error % (%)', p_name, sqlstate, sqlerrm;
  end;
  insert into tests.results (name, detail) values (p_name, 'ok');
  raise notice 'PASS [%]', p_name;
end $$;

-- An INSERT/UPDATE/DELETE must affect exactly p_expected rows.
create function tests.expect_rows(p_sql text, p_expected bigint, p_name text) returns void
language plpgsql as $$
declare v_n bigint;
begin
  begin
    execute p_sql;
    get diagnostics v_n = row_count;
  exception when others then
    raise exception 'FAIL [%]: unexpected error % (%)', p_name, sqlstate, sqlerrm;
  end;
  if v_n <> p_expected then
    raise exception 'FAIL [%]: expected % row(s) affected, got %', p_name, p_expected, v_n;
  end if;
  insert into tests.results (name, detail) values (p_name, v_n || ' row(s)');
  raise notice 'PASS [%] (% rows)', p_name, v_n;
end $$;

-- A SELECT must return exactly p_expected rows.
create function tests.expect_count(p_query text, p_expected bigint, p_name text) returns void
language plpgsql as $$
declare v_n bigint;
begin
  begin
    execute format('select count(*) from (%s) q', p_query) into v_n;
  exception when others then
    raise exception 'FAIL [%]: unexpected error % (%)', p_name, sqlstate, sqlerrm;
  end;
  if v_n <> p_expected then
    raise exception 'FAIL [%]: expected % row(s) visible, got %', p_name, p_expected, v_n;
  end if;
  insert into tests.results (name, detail) values (p_name, v_n || ' row(s) visible');
  raise notice 'PASS [%] (% rows visible)', p_name, v_n;
end $$;

-- A single-value SELECT must equal p_expected (compared as text).
create function tests.expect_value(p_query text, p_expected text, p_name text) returns void
language plpgsql as $$
declare v text;
begin
  begin
    execute p_query into v;
  exception when others then
    raise exception 'FAIL [%]: unexpected error % (%)', p_name, sqlstate, sqlerrm;
  end;
  if v is distinct from p_expected then
    raise exception 'FAIL [%]: expected %, got %', p_name, coalesce(p_expected, 'NULL'), coalesce(v, 'NULL');
  end if;
  insert into tests.results (name, detail) values (p_name, 'value = ' || coalesce(v, 'NULL'));
  raise notice 'PASS [%] (= %)', p_name, coalesce(v, 'NULL');
end $$;

-- ---------------------------------------------------------------------------
-- Fixtures (created as the database owner)
--   Alice  = employee A     aaaaaaaa-...
--   Bob    = employee B     bbbbbbbb-...
--   Maya   = manager        cccccccc-...
--   Mallory = signs up pretending to be a manager (dddddddd-...)
-- Fixed ids make the tests below readable. Everything is rolled back.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'alice@example.test', '{"full_name":"Alice"}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bob@example.test',   '{"full_name":"Bob"}'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'maya@example.test',  '{"full_name":"Maya"}'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'mallory@example.test',
     '{"full_name":"Mallory","role":"manager"}');

-- Promote Maya the way a human admin would (as owner, outside the app).
update public.profiles set role = 'manager' where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

insert into public.departments (id, name) values
  ('e0e0e0e0-e0e0-e0e0-e0e0-e0e0e0e0e0e0', 'ZZ Test Engineering'),
  ('f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0', 'ZZ Test Finance');

-- Old timestamps so "updated_at changed" can be detected inside one transaction.
insert into public.use_cases
  (id, user_id, title, problem, ai_tool, department_id, hours_saved_per_week, created_at, updated_at)
values
  ('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   'Alice idea', 'Alice problem', 'Claude', 'e0e0e0e0-e0e0-e0e0-e0e0-e0e0e0e0e0e0', 2, '2020-01-01', '2020-01-01'),
  ('b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   'Bob idea', 'Bob problem', 'ChatGPT', null, 3, '2020-01-01', '2020-01-01'),
  ('c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
   'Maya idea', 'Maya problem', 'Gemini', 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0', 1, '2020-01-01', '2020-01-01');

-- ===========================================================================
-- A. Structure checks (as owner)
-- ===========================================================================
select tests.expect_value(
  $q$select count(*)::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname in ('departments','profiles','use_cases')
       and c.relrowsecurity$q$, '3', 'A1 RLS is enabled on all three tables');

-- A2: this project has exactly two SECURITY DEFINER functions. Both must exist,
-- be SECURITY DEFINER, and have search_path fixed to the empty string.
-- (to_regprocedure() returns NULL for a missing function, which makes this fail.)
select tests.expect_value(
  $q$select count(*)::text from pg_proc p
     where p.oid in (to_regprocedure('public.is_manager()'), to_regprocedure('public.handle_new_user()'))
       and p.prosecdef
       and p.proconfig @> array['search_path=""']$q$,
  '2', 'A2 is_manager() and handle_new_user() are SECURITY DEFINER with search_path fixed to empty');

-- A2b: the three trigger functions must stay SECURITY INVOKER (the guards read
-- current_user to tell API callers from the admin), with a fixed search_path.
select tests.expect_value(
  $q$select count(*)::text from pg_proc p
     where p.oid in (to_regprocedure('public.guard_profile_changes()'),
                     to_regprocedure('public.guard_use_case_changes()'),
                     to_regprocedure('public.set_updated_at()'))
       and not p.prosecdef
       and p.proconfig @> array['search_path=""']$q$,
  '3', 'A2b guard_profile_changes(), guard_use_case_changes() and set_updated_at() are SECURITY INVOKER with fixed search_path');

select tests.expect_value($q$select has_function_privilege('anon', 'public.is_manager()', 'execute')::text$q$,
  'false', 'A3 anon cannot execute is_manager()');
select tests.expect_value($q$select has_function_privilege('authenticated', 'public.is_manager()', 'execute')::text$q$,
  'true', 'A4 authenticated can execute is_manager()');
select tests.expect_value($q$select has_function_privilege('authenticated', 'public.handle_new_user()', 'execute')::text$q$,
  'false', 'A5 authenticated cannot execute handle_new_user()');
select tests.expect_value($q$select has_function_privilege('authenticated', 'public.guard_use_case_changes()', 'execute')::text$q$,
  'false', 'A6 authenticated cannot execute guard_use_case_changes()');
select tests.expect_value($q$select has_function_privilege('authenticated', 'public.guard_profile_changes()', 'execute')::text$q$,
  'false', 'A7 authenticated cannot execute guard_profile_changes()');
select tests.expect_value($q$select has_function_privilege('authenticated', 'public.set_updated_at()', 'execute')::text$q$,
  'false', 'A8 authenticated cannot execute set_updated_at()');

-- ===========================================================================
-- B. Signup creates employee profiles
-- ===========================================================================
select tests.expect_value($q$select role from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  'employee', 'B1 new signup gets role employee');
select tests.expect_value($q$select role from public.profiles where id = 'dddddddd-dddd-dddd-dddd-dddddddddddd'$q$,
  'employee', 'B2 signup metadata asking for role=manager is ignored');
select tests.expect_value($q$select full_name from public.profiles where id = 'dddddddd-dddd-dddd-dddd-dddddddddddd'$q$,
  'Mallory', 'B3 full_name is copied from signup metadata');

-- ===========================================================================
-- C. Anonymous (logged-out) visitor
-- ===========================================================================
select tests.act_as_anon();
select tests.expect_error('select * from public.departments', 'C1 anon cannot read departments', '42501');
select tests.expect_error('select * from public.profiles',    'C2 anon cannot read profiles',    '42501');
select tests.expect_error('select * from public.use_cases',   'C3 anon cannot read use_cases',   '42501');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool) values ('x','y','Claude')$q$,
  'C4 anon cannot insert use_cases', '42501');
select tests.expect_error('select public.is_manager()', 'C5 anon cannot call is_manager()', '42501');

-- ===========================================================================
-- D. Employee Alice: profiles and departments
-- ===========================================================================
select tests.act_as('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');

select tests.expect_value('select public.is_manager()::text', 'false', 'D1 Alice is not a manager');
select tests.expect_count(
  $q$select 1 from public.profiles where id in ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','cccccccc-cccc-cccc-cccc-cccccccccccc','dddddddd-dddd-dddd-dddd-dddddddddddd')$q$,
  1, 'D2 Alice sees only her own profile');
select tests.expect_error($q$update public.profiles set role = 'manager' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  'D3 Alice cannot make herself manager (direct update)', '42501');
select tests.expect_error($q$update public.profiles set role = 'manager'$q$,
  'D4 Alice cannot change roles in bulk', '42501');
select tests.expect_rows($q$update public.profiles set full_name = 'Alice A' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  1, 'D5 Alice can edit her own full_name');
select tests.expect_rows($q$update public.profiles set department_id = 'e0e0e0e0-e0e0-e0e0-e0e0-e0e0e0e0e0e0' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  1, 'D6 Alice can set her own department');
select tests.expect_rows($q$update public.profiles set full_name = 'Hacked' where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$q$,
  0, 'D7 Alice cannot edit Bob''s profile (0 rows)');
select tests.expect_error($q$insert into public.profiles (id, role) values (gen_random_uuid(), 'manager')$q$,
  'D8 Alice cannot insert profiles', '42501');
select tests.expect_error($q$delete from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  'D9 Alice cannot delete profiles', '42501');
select tests.expect_error($q$update public.profiles set id = gen_random_uuid() where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  'D10 Alice cannot change her profile id', '42501');

select tests.expect_count(
  $q$select 1 from public.departments where id in ('e0e0e0e0-e0e0-e0e0-e0e0-e0e0e0e0e0e0','f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0')$q$,
  2, 'D11 Alice can read departments');
select tests.expect_error($q$insert into public.departments (name) values ('ZZ Hack')$q$,
  'D12 Alice cannot insert departments', '42501');
select tests.expect_error($q$update public.departments set name = 'ZZ Hack'$q$,
  'D13 Alice cannot update departments', '42501');
select tests.expect_error($q$delete from public.departments$q$,
  'D14 Alice cannot delete departments', '42501');

-- ===========================================================================
-- E. Employee Alice: use_cases
-- ===========================================================================
select tests.expect_count(
  $q$select 1 from public.use_cases where id in ('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1','b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1','c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1')$q$,
  1, 'E1 Alice sees only her own use case');

-- insert
select tests.expect_rows(
  $q$insert into public.use_cases (title, problem, ai_tool, department_id, hours_saved_per_week)
     values ('Alice new', 'Alice new problem', 'Claude', null, 0)$q$,
  1, 'E2 Alice can insert a use case for herself (user_id defaults to her; NULL department OK; 0 hours OK)');
select tests.expect_value($q$select status || '/' || coalesce(manager_comment, 'NULL') || '/' || (user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')::text from public.use_cases where title = 'Alice new'$q$,
  'Idea/NULL/true', 'E3 new use case starts as Idea, NULL comment, owned by Alice');
select tests.expect_rows(
  $q$insert into public.use_cases (user_id, title, problem, ai_tool, hours_saved_per_week)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Alice big', 'p', 'Other', 100000)$q$,
  1, 'E4 no upper bound on hours (100000 accepted)');
select tests.expect_error(
  $q$insert into public.use_cases (user_id, title, problem, ai_tool) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'For Bob', 'p', 'Claude')$q$,
  'E5 Alice cannot create a use case owned by Bob', '42501');
select tests.expect_error(
  $q$insert into public.use_cases (title, problem, ai_tool, status) values ('S', 'p', 'Claude', 'Testing')$q$,
  'E6 Alice cannot insert with status Testing', '42501');
select tests.expect_error(
  $q$insert into public.use_cases (title, problem, ai_tool, status) values ('S', 'p', 'Claude', 'Idea')$q$,
  'E7 status cannot even be supplied on insert (column not granted)', '42501');
select tests.expect_error(
  $q$insert into public.use_cases (title, problem, ai_tool, manager_comment) values ('S', 'p', 'Claude', 'hi')$q$,
  'E8 Alice cannot insert a manager_comment', '42501');

-- validation
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool) values ('T', 'p', 'Bard')$q$,
  'E9 unknown AI tool rejected', '23514');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool, hours_saved_per_week) values ('T', 'p', 'Claude', -1)$q$,
  'E10 negative hours rejected', '23514');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool, hours_saved_per_week) values ('T', 'p', 'Claude', 'NaN')$q$,
  'E11 NaN hours rejected', '23514');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool, hours_saved_per_week) values ('T', 'p', 'Claude', 'Infinity')$q$,
  'E12 Infinity hours rejected', '23514');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool) values ('   ', 'p', 'Claude')$q$,
  'E13 blank title rejected', '23514');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool) values ('T', '', 'Claude')$q$,
  'E14 empty problem rejected', '23514');
select tests.expect_error($q$insert into public.use_cases (title, problem) values ('T', 'p')$q$,
  'E15 missing ai_tool rejected (NOT NULL)', '23502');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool) values ('T', 'p', null)$q$,
  'E16 NULL ai_tool rejected (NOT NULL)', '23502');
select tests.expect_error($q$insert into public.use_cases (problem, ai_tool) values ('p', 'Claude')$q$,
  'E17 missing title rejected (NOT NULL)', '23502');

-- own rows: update / delete
select tests.expect_rows($q$delete from public.use_cases where title = 'Alice big'$q$,
  1, 'E18 Alice can delete her own use case');
select tests.expect_rows($q$update public.use_cases set title = 'Alice idea v2', hours_saved_per_week = 4 where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  1, 'E19 Alice can edit title and hours of her own use case');
select tests.expect_value($q$select (updated_at > '2020-01-02')::text from public.use_cases where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'true', 'E20 updated_at is refreshed automatically on update');
select tests.expect_value($q$select (created_at = '2020-01-01')::text from public.use_cases where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'true', 'E21 created_at is untouched by updates');
select tests.expect_error($q$update public.use_cases set updated_at = '2000-01-01' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'E22 client cannot write updated_at', '42501');
select tests.expect_error($q$update public.use_cases set created_at = '2000-01-01' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'E23 client cannot write created_at', '42501');
select tests.expect_error($q$update public.use_cases set user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'E24 Alice cannot give her use case to Bob (user_id not updatable)', '42501');
select tests.expect_error($q$update public.use_cases set id = gen_random_uuid() where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'E25 id is not updatable', '42501');
select tests.expect_error($q$update public.use_cases set status = 'Testing' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'E26 Alice cannot change her own status', '42501');
select tests.expect_error($q$update public.use_cases set manager_comment = 'I approve myself' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'E27 Alice cannot write her own manager_comment', '42501');
select tests.expect_error($q$update public.use_cases set title = 'sneaky', status = 'In use', manager_comment = 'ok' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'E28 Alice cannot hide a status change inside a normal edit', '42501');
select tests.expect_error($q$update public.use_cases set hours_saved_per_week = -5 where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'E29 negative hours rejected on update', '23514');
select tests.expect_error($q$update public.use_cases set status = 'Done' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'E30 invalid status rejected (employee path)');

-- other people's rows are invisible: 0 rows, no error
select tests.expect_rows($q$update public.use_cases set title = 'Hacked' where id = 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1'$q$,
  0, 'E31 Alice cannot edit Bob''s use case (0 rows)');
select tests.expect_rows($q$update public.use_cases set status = 'Rejected' where id = 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1'$q$,
  0, 'E32 Alice cannot change Bob''s status (0 rows)');
select tests.expect_rows($q$delete from public.use_cases where id = 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1'$q$,
  0, 'E33 Alice cannot delete Bob''s use case (0 rows)');
select tests.expect_rows($q$delete from public.use_cases where id = 'c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1'$q$,
  0, 'E34 Alice cannot delete the manager''s use case (0 rows)');

-- ===========================================================================
-- F. Employee Bob (mirror image)
-- ===========================================================================
select tests.act_as('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');

select tests.expect_count(
  $q$select 1 from public.use_cases where id in ('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1','b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1','c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1')$q$,
  1, 'F1 Bob sees only his own use case');
select tests.expect_count(
  $q$select 1 from public.profiles where id in ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','cccccccc-cccc-cccc-cccc-cccccccccccc')$q$,
  1, 'F2 Bob sees only his own profile');
select tests.expect_rows($q$update public.use_cases set title = 'Hacked' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  0, 'F3 Bob cannot edit Alice''s use case (0 rows)');
select tests.expect_rows($q$delete from public.use_cases where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  0, 'F4 Bob cannot delete Alice''s use case (0 rows)');
select tests.expect_error($q$update public.profiles set role = 'manager' where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$q$,
  'F5 Bob cannot make himself manager', '42501');
select tests.expect_error($q$update public.use_cases set status = 'In use' where id = 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1'$q$,
  'F6 Bob cannot change his own status', '42501');
select tests.expect_rows($q$update public.use_cases set title = 'Bob idea v2' where id = 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1'$q$,
  1, 'F7 Bob can edit his own use case');
select tests.expect_value('select public.is_manager()::text', 'false', 'F8 Bob is not a manager');

-- ===========================================================================
-- G. Manager Maya
-- ===========================================================================
select tests.act_as('cccccccc-cccc-cccc-cccc-cccccccccccc');

select tests.expect_value('select public.is_manager()::text', 'true', 'G1 Maya is a manager');
select tests.expect_count(
  $q$select 1 from public.use_cases where id in ('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1','b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1','c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1')$q$,
  3, 'G2 Maya reads all use cases');
select tests.expect_count(
  $q$select 1 from public.profiles where id in ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','cccccccc-cccc-cccc-cccc-cccccccccccc','dddddddd-dddd-dddd-dddd-dddddddddddd')$q$,
  4, 'G3 Maya reads all profiles');

-- reviewing someone else's use case
select tests.expect_rows(
  $q$update public.use_cases set status = 'Testing', manager_comment = 'Needs a pilot' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  1, 'G4 Maya can set status and comment on Alice''s use case');
select tests.expect_value($q$select status || '/' || manager_comment from public.use_cases where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'Testing/Needs a pilot', 'G5 the review was saved');
select tests.expect_error($q$update public.use_cases set title = 'Maya rewrote this' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'G6 Maya cannot change Alice''s title', '42501');
select tests.expect_error($q$update public.use_cases set title = 'x', status = 'In use' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'G7 Maya cannot slip a title change in with a status change', '42501');
select tests.expect_error($q$update public.use_cases set hours_saved_per_week = 99 where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'G8 Maya cannot change Alice''s hours', '42501');
select tests.expect_error($q$update public.use_cases set ai_tool = 'Other' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'G9 Maya cannot change Alice''s AI tool', '42501');
select tests.expect_error($q$update public.use_cases set department_id = null where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'G10 Maya cannot change Alice''s department', '42501');
select tests.expect_error($q$update public.use_cases set user_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'G11 Maya cannot take over ownership of Alice''s use case', '42501');
select tests.expect_error($q$update public.use_cases set status = 'Approved' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'G12 invalid status rejected for managers too', '23514');
select tests.expect_rows($q$delete from public.use_cases where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  0, 'G13 Maya cannot delete Alice''s use case (0 rows)');
select tests.expect_error(
  $q$insert into public.use_cases (user_id, title, problem, ai_tool) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Fake for Alice', 'p', 'Claude')$q$,
  'G14 Maya cannot create a use case in Alice''s name', '42501');

-- manager-created use cases
select tests.expect_rows(
  $q$insert into public.use_cases (title, problem, ai_tool, hours_saved_per_week) values ('Maya new', 'p', 'Copilot', 1.5)$q$,
  1, 'G15 Maya can create her own use case');
select tests.expect_value($q$select status || '/' || coalesce(manager_comment, 'NULL') from public.use_cases where title = 'Maya new'$q$,
  'Idea/NULL', 'G16 manager-created use case also starts as Idea with NULL comment');
select tests.expect_error(
  $q$insert into public.use_cases (title, problem, ai_tool, status) values ('Maya sneaky', 'p', 'Claude', 'In use')$q$,
  'G17 Maya cannot create a use case with a non-Idea status', '42501');
select tests.expect_error(
  $q$insert into public.use_cases (title, problem, ai_tool, manager_comment) values ('Maya sneaky', 'p', 'Claude', 'pre-approved')$q$,
  'G18 Maya cannot create a use case with a comment', '42501');

-- managers reviewing / editing their own use case
select tests.expect_rows(
  $q$update public.use_cases set status = 'In use', manager_comment = 'Own review' where id = 'c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1'$q$,
  1, 'G19 Maya can review her own use case');
select tests.expect_rows(
  $q$update public.use_cases set title = 'Maya idea v2', hours_saved_per_week = 6 where id = 'c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1'$q$,
  1, 'G20 Maya can edit her own use case content');

-- managers still cannot touch roles / departments
select tests.expect_error($q$update public.profiles set role = 'manager' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  'G21 Maya cannot change anyone''s role', '42501');
select tests.expect_error($q$update public.profiles set role = 'employee' where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$q$,
  'G22 Maya cannot change her own role', '42501');
select tests.expect_rows($q$update public.profiles set full_name = 'Renamed by Maya' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  0, 'G23 Maya cannot edit Alice''s profile (0 rows)');
select tests.expect_error($q$insert into public.departments (name) values ('ZZ Maya dept')$q$,
  'G24 managers cannot insert departments', '42501');
select tests.expect_error($q$insert into public.profiles (id, role) values (gen_random_uuid(), 'manager')$q$,
  'G25 managers cannot insert profiles', '42501');

-- ===========================================================================
-- H. Alice after the review: still an employee
-- ===========================================================================
select tests.act_as('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');

select tests.expect_value($q$select status || '/' || manager_comment from public.use_cases where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'Testing/Needs a pilot', 'H1 Alice can read the manager''s status and comment on her row');
select tests.expect_rows($q$update public.use_cases set title = 'Alice idea v3' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  1, 'H2 Alice can still edit her use case after it was reviewed (any status)');
select tests.expect_rows($q$update public.use_cases set title = 'Alice idea v4', status = 'Testing', manager_comment = 'Needs a pilot' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  1, 'H3 re-sending UNCHANGED status/comment values is allowed (only changes are blocked)');
select tests.expect_error($q$update public.use_cases set status = 'Idea' where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'H4 Alice cannot revert the status', '42501');
select tests.expect_error($q$update public.use_cases set manager_comment = null where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  'H5 Alice cannot erase the manager''s comment', '42501');

-- ===========================================================================
-- I. Manager clears a comment
-- ===========================================================================
select tests.act_as('cccccccc-cccc-cccc-cccc-cccccccccccc');
select tests.expect_rows($q$update public.use_cases set manager_comment = null where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  1, 'I1 Maya can clear a comment (set it back to NULL)');

-- ===========================================================================
-- J. Backstop triggers: temporarily WIDEN the grants (as owner) and prove the
--    triggers alone still block the forbidden writes. Reverted right after.
-- ===========================================================================
select tests.act_as_owner();
grant update (role) on public.profiles to authenticated;
grant insert (status, manager_comment) on public.use_cases to authenticated;

select tests.act_as('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select tests.expect_error($q$update public.profiles set role = 'manager' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  'J1 trigger alone blocks role change even if the column were granted', '42501');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool, status) values ('J', 'p', 'Claude', 'Testing')$q$,
  'J2 trigger alone blocks non-Idea status on insert (employee)', '42501');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool, manager_comment) values ('J', 'p', 'Claude', 'c')$q$,
  'J3 trigger alone blocks manager_comment on insert (employee)', '42501');
select tests.expect_rows($q$insert into public.use_cases (title, problem, ai_tool, status) values ('J explicit Idea', 'p', 'Claude', 'Idea')$q$,
  1, 'J4 explicitly supplying status Idea is fine');

select tests.act_as('cccccccc-cccc-cccc-cccc-cccccccccccc');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool, status) values ('J', 'p', 'Claude', 'Testing')$q$,
  'J5 trigger alone blocks non-Idea status on insert (manager)', '42501');
select tests.expect_error($q$insert into public.use_cases (title, problem, ai_tool, manager_comment) values ('J', 'p', 'Claude', 'c')$q$,
  'J6 trigger alone blocks manager_comment on insert (manager)', '42501');

select tests.act_as_owner();
revoke update (role) on public.profiles from authenticated;
revoke insert (status, manager_comment) on public.use_cases from authenticated;

select tests.act_as('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select tests.expect_error($q$update public.profiles set role = 'manager' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  'J7 after reverting the grants, role change is blocked again', '42501');

-- ===========================================================================
-- K. Delete regardless of status, and helper functions are not callable
-- ===========================================================================
select tests.expect_rows($q$delete from public.use_cases where id = 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1'$q$,
  1, 'K1 Alice can delete her own use case even after review (status Testing)');
select tests.expect_error('select public.handle_new_user()', 'K2 handle_new_user() is not callable via the API', '42501');
select tests.expect_error('select public.guard_use_case_changes()', 'K3 guard_use_case_changes() is not callable via the API', '42501');
select tests.expect_error('select public.guard_profile_changes()', 'K4 guard_profile_changes() is not callable via the API', '42501');
select tests.expect_error('select public.set_updated_at()', 'K5 set_updated_at() is not callable via the API', '42501');

-- ===========================================================================
-- L. Deleting a department (admin action) sets department_id to NULL on use
--    cases and profiles. The guard trigger must not block that cascade.
-- ===========================================================================
select tests.act_as_owner();
select tests.expect_ok($q$delete from public.departments where id = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0'$q$,
  'L1 an admin can delete a department that is in use');
select tests.expect_value($q$select coalesce(department_id::text, 'NULL') from public.use_cases where id = 'c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1'$q$,
  'NULL', 'L2 the use case survives with department_id = NULL');
select tests.expect_value($q$select department_id::text from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$q$,
  'e0e0e0e0-e0e0-e0e0-e0e0-e0e0e0e0e0e0', 'L3 unrelated profile departments are untouched');

-- ===========================================================================
-- Summary, then throw everything away
-- ===========================================================================
select tests.act_as_owner();
select n, name, detail from tests.results order by n;

rollback;
