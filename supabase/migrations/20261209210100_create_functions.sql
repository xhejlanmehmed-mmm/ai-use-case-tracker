-- =============================================================================
-- Migration 2 of 5: functions
--
--   public.is_manager()             SECURITY DEFINER helper used by policies/triggers
--   public.handle_new_user()        SECURITY DEFINER, creates the profile on signup
--   public.set_updated_at()         trigger function (SECURITY INVOKER)
--   public.guard_profile_changes()  trigger function (SECURITY INVOKER) - role protection
--   public.guard_use_case_changes() trigger function (SECURITY INVOKER) - status/comment protection
--
-- Only the first two are SECURITY DEFINER (they run with their owner's rights).
-- The three trigger functions are deliberately SECURITY INVOKER.
--
-- Rules followed for ALL FIVE functions here:
--   * `set search_path = ''` and every object is schema-qualified, so nobody can
--     hijack the function by creating a look-alike object in another schema.
--   * Supabase grants EXECUTE on new functions to anon/authenticated by default.
--     We explicitly REVOKE that, then grant back only what is needed.
--   * Functions in the `public` schema are callable through the API (RPC), so
--     trigger-only functions must not be executable by API roles.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- is_manager(): is the CURRENT logged-in user a manager?
--
-- Why SECURITY DEFINER: policies on `profiles` that read `profiles` would call
-- themselves forever ("infinite recursion"). A definer function runs as its
-- owner (postgres, which bypasses RLS), so reading profiles inside it does not
-- trigger any policy.
--
-- Safe because: no parameters (it can only answer about the caller, so it can't
-- be used to look up other people's roles), returns only a boolean, fixed
-- search_path, and the role is read from the table, never from JWT metadata
-- that users can edit.
-- ---------------------------------------------------------------------------
create or replace function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'manager'
  );
$$;

revoke all on function public.is_manager() from public, anon, authenticated;
grant execute on function public.is_manager() to authenticated;

-- ---------------------------------------------------------------------------
-- handle_new_user(): runs right after a row is inserted into auth.users.
--
-- The role is hard-coded to 'employee'. We never read a role from the signup
-- data, because raw_user_meta_data is chosen by the person signing up.
-- Only a trimmed, length-limited full_name is copied (treated as plain text).
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 200), ''),
    'employee'
  );
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- set_updated_at(): keeps updated_at honest. Overwrites whatever the client sent.
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- guard_profile_changes(): backstop that blocks role changes by API callers.
--
-- The main protection is that API roles have no UPDATE privilege on the `role`
-- column (migration 4). This trigger is a second lock in case that grant is
-- ever widened by mistake.
--
-- This is SECURITY INVOKER on purpose: current_user must be the real caller.
-- Privileged roles (the dashboard SQL editor, migrations, service_role) pass,
-- so that a human admin can promote a manager. Any other role is restricted
-- ("fail closed": a new, unknown role gets the strict treatment).
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'The role of a profile cannot be changed from the application'
      using errcode = '42501';
  end if;

  if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'id and created_at of a profile cannot be changed'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_profile_changes() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- guard_use_case_changes(): column-level rules that RLS cannot express.
--
-- INSERT (everyone, managers included):
--     status must be 'Idea' and manager_comment must be NULL.
-- UPDATE:
--     * id, user_id, created_at are immutable.
--     * only a manager may change status or manager_comment.
--     * a manager editing SOMEONE ELSE'S row may change only status and
--       manager_comment (not title, problem, tool, department or hours).
--       On their own rows a manager is just an owner and may edit everything.
--
-- SECURITY INVOKER on purpose (see guard_profile_changes). It calls
-- public.is_manager(), which is itself safe to call from here.
-- ---------------------------------------------------------------------------
create or replace function public.guard_use_case_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'Idea' or new.manager_comment is not null then
      raise exception 'A new use case must start with status Idea and no manager comment'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- From here on: UPDATE
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.created_at is distinct from old.created_at then
    raise exception 'id, user_id and created_at of a use case cannot be changed'
      using errcode = '42501';
  end if;

  if (new.status is distinct from old.status
      or new.manager_comment is distinct from old.manager_comment)
     and not public.is_manager() then
    raise exception 'Only a manager can change status or manager_comment'
      using errcode = '42501';
  end if;

  if old.user_id is distinct from (select auth.uid())
     and (new.title is distinct from old.title
          or new.problem is distinct from old.problem
          or new.ai_tool is distinct from old.ai_tool
          or new.department_id is distinct from old.department_id
          or new.hours_saved_per_week is distinct from old.hours_saved_per_week) then
    raise exception 'Managers may change only status and manager_comment on other users'' use cases'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_use_case_changes() from public, anon, authenticated;
