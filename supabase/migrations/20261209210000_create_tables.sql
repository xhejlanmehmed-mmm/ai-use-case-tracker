-- =============================================================================
-- Migration 1 of 5: tables, constraints, indexes, and "RLS switched on"
--
-- Creates: departments, profiles, use_cases
-- Does NOT yet: define any policy, grant, function or trigger (later migrations).
--
-- IMPORTANT: Row Level Security is enabled at the bottom of this file. With RLS
-- enabled and no policies yet, nobody except the table owner can read or write
-- rows. That is the safe default; migration 5 adds the allowed access.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- departments
-- ---------------------------------------------------------------------------
create table public.departments (
  id   uuid primary key default gen_random_uuid(),
  name text not null,
  constraint departments_name_key unique (name),
  constraint departments_name_valid check (char_length(btrim(name)) between 1 and 100)
);

comment on table public.departments is
  'Company departments. Readable by logged-in users; changed only via migrations or the dashboard.';

-- ---------------------------------------------------------------------------
-- profiles  (one row per Supabase Auth user; created by a trigger in migration 3)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name     text,
  department_id uuid references public.departments (id) on delete set null,
  role          text not null default 'employee',
  created_at    timestamptz not null default now(),
  constraint profiles_role_valid check (role in ('employee', 'manager')),
  constraint profiles_full_name_valid check (full_name is null or char_length(full_name) <= 200)
);

comment on table public.profiles is
  'App-level user data. role is the source of truth for authorization and is never user-editable.';

create index profiles_department_id_idx on public.profiles (department_id);

-- ---------------------------------------------------------------------------
-- use_cases
-- ---------------------------------------------------------------------------
create table public.use_cases (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid()
                         references public.profiles (id) on delete cascade,
  title                text not null,
  problem              text not null,
  ai_tool              text not null,
  department_id        uuid references public.departments (id) on delete set null, -- nullable on purpose
  -- Not null with default 0 so analytics never has to handle NULL hours.
  hours_saved_per_week numeric not null default 0,
  status               text not null default 'Idea',
  manager_comment      text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint use_cases_title_valid
    check (char_length(btrim(title)) between 1 and 200),
  constraint use_cases_problem_valid
    check (char_length(btrim(problem)) between 1 and 5000),
  constraint use_cases_ai_tool_valid
    check (ai_tool in ('ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other')),
  -- Only "0 or more" is required. The two extra comparisons reject the special
  -- numeric values NaN and Infinity, which would otherwise pass ">= 0" and
  -- poison sums/averages. They are NOT a business upper bound.
  constraint use_cases_hours_valid
    check (
      hours_saved_per_week >= 0
      and hours_saved_per_week <> 'NaN'::numeric
      and hours_saved_per_week <> 'Infinity'::numeric
    ),
  constraint use_cases_status_valid
    check (status in ('Idea', 'Testing', 'In use', 'Rejected')),
  constraint use_cases_manager_comment_valid
    check (manager_comment is null or char_length(manager_comment) <= 2000)
);

comment on table public.use_cases is
  'AI use cases submitted by users. status and manager_comment are manager-controlled (enforced by trigger).';

-- Indexes on foreign keys and on columns used by RLS checks and analytics.
create index use_cases_user_id_idx       on public.use_cases (user_id);
create index use_cases_department_id_idx on public.use_cases (department_id);
create index use_cases_status_idx        on public.use_cases (status);

-- ---------------------------------------------------------------------------
-- Turn Row Level Security ON for every table. Never leave a table without it.
-- ---------------------------------------------------------------------------
alter table public.departments enable row level security;
alter table public.profiles    enable row level security;
alter table public.use_cases   enable row level security;
