# AI Use-Case Tracker

Employees submit the ways they use AI at work (title, problem, AI tool, department, hours
saved per week). Managers review every submission, set a status, leave a comment, and see
analytics such as total hours saved by department, tool and status.

## Features

- **Accounts:** sign up, log in and log out with email + password. Everyone starts as an
  employee, and each new user picks a department after their first login.
- **Employees:** submit, edit and delete their own use cases, and see the status and comment
  a manager left.
- **Managers:** review all submissions (filter by status, department and text), set the
  status (`Idea`, `Testing`, `In use`, `Rejected`), comment, and view analytics.

## How it works

```
Browser (React app built by Vite)  ->  Supabase (Auth + Postgres with Row Level Security)
        ^
Netlify serves the built static files
```

There is no custom backend. The browser talks directly to Supabase with the public
(publishable) key, so **the database enforces every permission** through Row Level Security
(RLS) policies and triggers. Hiding a button in the UI is only a convenience.

| Part | Choice |
|---|---|
| Build tool | Vite |
| UI | React + TypeScript (strict), Tailwind CSS |
| Backend | Supabase (Auth, Postgres) via `@supabase/supabase-js` |
| Tests | Vitest + React Testing Library |
| Hosting | Netlify |

## Quick start

You need Node.js 20.19 or newer and a Supabase project that has the migrations applied.

```bash
npm install
cp .env.example .env     # then fill in the two values below (never commit .env)
npm run dev              # http://localhost:5173
```

Set these in `.env`. Both come from the Supabase dashboard under Project Settings, then API:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | the project URL, for example `https://<project>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | the **publishable** key (`sb_publishable_...`) |

Never use the `service_role` / secret key. It would give every visitor full access to the
database, and the app refuses to start with one. Only variables starting with `VITE_` reach
the browser, so never give a secret that prefix. If the variables are missing the app shows a
"Setup needed" screen instead of crashing.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | local dev server |
| `npm run build` | type-check and production build into `dist/` |
| `npm run preview` | serve the production build locally |
| `npm run lint` | lint with oxlint |
| `npm run typecheck` | type-check with `tsc -b` |
| `npm test` | run the tests once (`npm run test:watch` re-runs on change) |

Before opening a pull request, `npm run lint`, `npm run typecheck`, `npm test` and
`npm run build` must all pass.

## Project layout

```
src/
  lib/supabase.ts      the one place the Supabase client is created
  context/             session and profile (current user + role)
  features/
    auth/              sign up, log in, department step
    use-cases/         employee: submit, list, edit, delete
    review/            manager: all submissions, status and comment
    analytics/         manager: totals and breakdowns
  routes/              which screens a user sees (managers get extra tabs)
  components/          small reusable UI pieces
  test/                in-memory fake of Supabase used by the tests
supabase/
  migrations/          the database schema, triggers, grants and RLS policies
  tests/               SQL security tests (run by hand, never as migrations)
```

## Database

The schema lives in `supabase/migrations/` (tables `departments`, `profiles`, `use_cases`).
Migrations are append-only: never edit one that has been applied, add a new one. Apply them
with the Supabase CLI (`supabase db push`) or the dashboard SQL editor.

`supabase/tests/security_tests.sql` checks every policy and trigger with two employees and
one manager. Run it against a development database only, never against production data.

### Making someone a manager

Roles cannot be changed from the app, by design. An administrator promotes a user in the
Supabase SQL editor:

```sql
update public.profiles
set role = 'manager'
where id = (select id from auth.users where email = 'person@example.com');
```

## Deployment (Netlify)

`netlify.toml` sets the build command (`npm run build`), publish folder (`dist`), Node
version and the redirect that lets deep links like `/review` survive a refresh.

1. Import the GitHub repo in Netlify and deploy from `main`.
2. In Site configuration, then Environment variables, add `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY`. Vite bakes them in at build time, so redeploy after changing them.
3. In Supabase, under Authentication, then URL Configuration, set the Site URL to your Netlify
   address and add it to the Redirect URLs (keep `http://localhost:5173` for local work).
   Otherwise confirmation emails point to the wrong place.

## Contributing

Work happens on short-lived branches (`feature/...`, `fix/...`, `docs/...`) and merges into
`main` through a pull request, because `main` is deployed automatically. See `CLAUDE.md` for the
full rules, including the security requirements.
