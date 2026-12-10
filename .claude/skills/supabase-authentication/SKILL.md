---
name: supabase-authentication
description: Use when building or changing sign-up, login, logout, session handling, profile loading, department selection, or any role-dependent UI in the AI Use-Case Tracker. Encodes this project's Supabase Auth conventions and security rules.
---

# Supabase authentication in this project

Authentication is Supabase Auth with **email + password** only. The database, not the
browser, decides what a user may do (RLS + triggers). The frontend only reflects it.

## Where things live

| Concern | File / folder |
|---|---|
| The only Supabase client | `src/lib/supabase.ts` (`requireSupabase()` below the config gate) |
| Env validation (URL, anon key, secret-key guard) | `src/lib/supabase-config.ts` |
| Session + profile state | `src/context/` (`AuthProvider`, `useAuth`) |
| Calls to Supabase Auth / `profiles` / `departments` | `src/features/auth/*-api.ts` (never inline in JSX) |
| Turning Supabase errors into friendly text | `src/features/auth/auth-errors.ts` |
| Form validation (pure functions) | `src/features/auth/validation.ts` |

## Sign-up rules

- Send **only** `full_name` as signup metadata. **Never** send, read, or accept `role`
  (or anything role-like) from the form or from `user_metadata`.
- The DB trigger `handle_new_user()` creates the profile with role `employee`. Do not try
  to create or upsert profiles from the client; there is no INSERT grant and that is intended.
- `anon` cannot read `departments`. So the department is chosen **after** the account exists,
  while logged in (`DepartmentSetup`), by updating `profiles.department_id` for the
  user's own row. Never hardcode department names; always load them from the table.
- With email confirmation on, `signUp` returns **no session**: show "check your email"
  and do not pretend the user is logged in. With it off, a session is returned.
  Handle both. Do not reveal whether an email is already registered beyond what Supabase returns.

## Session and profile rules

- Use `onAuthStateChange` as the single source of truth for the session. Inside its
  callback only set state; **never `await` another Supabase call there** (it can deadlock).
  Load the profile in a separate effect keyed by user id.
- The role comes **only** from the `profiles` table (`select ... from profiles`). Never trust
  `user_metadata` / `app_metadata` or any client-side flag for authorization.
- Ignore a loaded profile whose `id` differs from the current user id (prevents showing the
  previous user's data after switching accounts).
- Role-based UI (hiding buttons/pages) is a convenience only. Every rule must also hold in the DB.
- The profile UPDATE grant allows only `full_name` and `department_id`. Never add UI that edits `role`.

## Errors and UX

- Map Supabase `error.code` to friendly messages in `auth-errors.ts`; fall back to `error.message`.
  Wrong password and unknown email must give the same message ("Incorrect email or password.").
- Every async action needs loading, error, and (where relevant) empty states.
- Disable the form while submitting; announce errors with `role="alert"`; tie field errors to
  inputs with `aria-invalid` and `aria-describedby`.
- Use `autoComplete` correctly (`email`, `current-password`, `new-password`).

## Security checklist (run before every commit on auth code)

- [ ] No `service_role` / `sb_secret_` key anywhere; only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- [ ] `.env` is git-ignored (`git check-ignore .env`); `.env.example` has names only.
- [ ] No `console.log` of passwords, tokens, sessions, or keys; error text never echoes secrets.
- [ ] No role in signup metadata; no code path writes `role`.
- [ ] No change to `supabase/migrations/` (database changes are a separate, approved PR).
- [ ] `npm run typecheck`, `npm run lint`, `npm run build` pass.
- [ ] `git diff` reviewed for accidental secrets.

## Manual test script (needs a real Supabase project and a human)

1. Sign up with a new email -> either "check your email" (confirmation on) or the department step.
2. Choose a department -> home screen shows name, department, role `Employee`.
3. Log out, log in with a wrong password -> friendly error. Log in correctly -> home screen.
4. Reload the page -> still logged in. Log out -> back to the login form.
5. Break `.env` (remove the URL) -> the "Setup needed" screen appears instead of a crash.
