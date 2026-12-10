-- =============================================================================
-- Migration 3 of 5: triggers
--
-- Wires the functions from migration 2 to the tables.
-- Triggers of the same kind fire in alphabetical order by name, so the numeric
-- prefix (_1_, _2_) makes the order explicit: guard first, then updated_at.
-- =============================================================================

-- A new Supabase Auth user automatically gets a profile with role 'employee'.
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- profiles: block role changes by API callers.
create trigger trg_profiles_1_guard
  before update on public.profiles
  for each row execute function public.guard_profile_changes();

-- use_cases: enforce initial status/comment and manager-only review columns.
create trigger trg_use_cases_1_guard
  before insert or update on public.use_cases
  for each row execute function public.guard_use_case_changes();

-- use_cases: always refresh updated_at on change.
create trigger trg_use_cases_2_set_updated_at
  before update on public.use_cases
  for each row execute function public.set_updated_at();
