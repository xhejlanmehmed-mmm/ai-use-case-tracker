-- =============================================================================
-- Migration 4 of 5: table privileges (GRANT / REVOKE)
--
-- Two separate gates protect a table in Postgres:
--   1. GRANTS  - may this database role touch this table / column at all?
--   2. RLS     - which rows may it touch? (migration 5)
-- Both must allow an action for it to succeed.
--
-- Supabase gives anon and authenticated broad privileges on new tables by
-- default. We remove everything first, then grant the minimum back.
-- Every logged-in user (employee or manager) connects as the SAME database
-- role, `authenticated`, so grants cannot tell managers from employees; that
-- distinction is made by RLS + the guard trigger.
-- =============================================================================

revoke all on table public.departments from public, anon, authenticated;
revoke all on table public.profiles    from public, anon, authenticated;
revoke all on table public.use_cases   from public, anon, authenticated;

-- departments: read-only for logged-in users. anon gets nothing.
grant select on public.departments to authenticated;

-- profiles: read; update ONLY full_name and department_id.
-- `role`, `id` and `created_at` are deliberately missing, so
-- PATCH /profiles {"role":"manager"} fails with "permission denied for column role".
-- No INSERT (profiles are created only by the signup trigger) and no DELETE.
grant select on public.profiles to authenticated;
grant update (full_name, department_id) on public.profiles to authenticated;

-- use_cases:
--   SELECT / DELETE: whole rows (RLS decides which rows).
--   INSERT: only the user-supplied columns. status and manager_comment are NOT
--           insertable, so they always get their defaults (Idea / NULL). id and
--           the timestamps also come from defaults.
--   UPDATE: content columns plus status/manager_comment (managers need these;
--           the guard trigger rejects them from non-managers). user_id, id,
--           created_at and updated_at are NOT updatable by API callers.
grant select, delete on public.use_cases to authenticated;
grant insert (user_id, title, problem, ai_tool, department_id, hours_saved_per_week)
  on public.use_cases to authenticated;
grant update (title, problem, ai_tool, department_id, hours_saved_per_week,
              status, manager_comment)
  on public.use_cases to authenticated;
