-- =============================================================================
-- Migration 5 of 5: Row Level Security policies
--
-- RLS decides WHICH ROWS a role may see or change. With RLS enabled, a row is
-- only reachable if some policy allows it. Several policies for the same
-- action are combined with OR.
--   USING       = which existing rows the action applies to
--   WITH CHECK  = what the new/changed row must look like
-- `(select auth.uid())` is written in a sub-select so Postgres evaluates it
-- once per query instead of once per row (a performance tip, same meaning).
-- All policies are `to authenticated`; anon has no grants and no policies.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- departments: every logged-in user can read all of them. No write policies.
-- ---------------------------------------------------------------------------
create policy departments_select_authenticated
  on public.departments
  for select to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- profiles: read your own, managers read all; update only your own.
-- No INSERT / DELETE policies (and no grants): the API cannot create or remove profiles.
-- (Column limits on UPDATE come from the grants; role changes are blocked twice.)
-- ---------------------------------------------------------------------------
create policy profiles_select_own
  on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_select_manager
  on public.profiles
  for select to authenticated
  using ((select public.is_manager()));

create policy profiles_update_own
  on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- use_cases
-- ---------------------------------------------------------------------------

-- Employees (and managers, as owners): their own rows.
create policy use_cases_select_own
  on public.use_cases
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy use_cases_insert_own
  on public.use_cases
  for insert to authenticated
  with check (user_id = (select auth.uid()));

-- USING + WITH CHECK both pin user_id, so a row can never be handed to someone else.
create policy use_cases_update_own
  on public.use_cases
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy use_cases_delete_own
  on public.use_cases
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Managers: read every row and update every row. WHICH COLUMNS they may change
-- on other people's rows (status and manager_comment only) is enforced by the
-- guard trigger and the column grants. Managers get no extra INSERT or DELETE.
create policy use_cases_select_manager
  on public.use_cases
  for select to authenticated
  using ((select public.is_manager()));

create policy use_cases_update_manager
  on public.use_cases
  for update to authenticated
  using ((select public.is_manager()))
  with check ((select public.is_manager()));
