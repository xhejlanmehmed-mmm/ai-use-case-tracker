# CLAUDE.md — AI Use-Case Tracker

Guidance for Claude Code (and human contributors) working in this repository.
**Status:** the database schema (`supabase/migrations/`) is implemented and applied. The
frontend foundation exists (Vite + React + TypeScript + Tailwind shell, Supabase client,
config-missing screen) and **email + password authentication is implemented** (sign up,
log in, log out, department step, profile/role loading). **Employee use cases are
implemented** (submit, list own, edit, delete; `src/features/use-cases/`). **Manager review is
implemented** (`src/features/review/`: all submissions with submitter, filters, status + comment;
shown only to managers via `src/routes/SignedInApp.tsx`). **Analytics is
implemented** (`src/features/analytics/`: total hours saved, by department / tool / status, plain
Tailwind bars, no chart library). Items marked "planned" describe future work.
Update this file when a decision changes.

## 1. Project purpose and architecture

**Purpose.** Employees submit AI use cases (title, problem, AI tool, department,
hours saved per week). Managers review every submission, set a status, leave a
comment, and view analytics (e.g. total hours saved, by department / tool / status).

**Architecture in plain words (for beginners).**

```
 Browser (React app, built by Vite)
        │   supabase-js, using only the public anon/publishable key
        ▼
 Supabase
   ├─ Auth      → who is logged in (email + password)
   └─ Postgres  → the data, guarded by Row Level Security (RLS)
        ▲
 Netlify serves the built static files (HTML/JS/CSS) from the main branch
```

- There is **no custom backend server**. The React app talks directly to Supabase.
- Because the browser is untrusted, **the database enforces all permissions**
  (RLS policies and triggers). Frontend checks only improve the user experience
  (hiding buttons); they are never the security boundary.
- The app is a single-page app (SPA): one HTML page, React Router switches views.

## 2. Technology stack

| Concern | Choice |
|---|---|
| Build tool | Vite |
| UI | React + TypeScript (strict) |
| Styling | Tailwind CSS |
| Backend / DB | Supabase (PostgreSQL) via `@supabase/supabase-js` |
| Auth | Supabase Auth, email + password |
| Hosting | Netlify (static hosting of the Vite build) |
| Source control | GitHub (`xhejlanmehmed-mmm/ai-use-case-tracker`) |

Testing (dev dependencies only): Vitest, jsdom, React Testing Library (`@testing-library/react`,
`user-event`). Tests live next to the code as `*.test.ts(x)`; `src/test/` holds the Supabase fake.
The fake does not enforce RLS: permissions are tested by `supabase/tests/security_tests.sql`.
Libraries still to be decided when needed (propose in the feature PR, keep minimal): React Router.

## 3. Planned folder structure

```
/
├─ CLAUDE.md                  This file
├─ README.md                  Human-facing setup guide (planned)
├─ .env.example               Variable NAMES only, no values (planned)
├─ netlify.toml               Build command, publish dir, SPA redirect (planned)
├─ index.html                 Vite entry page
├─ package.json
├─ vite.config.ts, tsconfig*.json, tailwind config, eslint config
├─ .claude/
│  └─ skills/
│     └─ <skill-name>/SKILL.md   Custom project skills (see §8)
├─ supabase/
│  ├─ migrations/             Timestamped .sql files: schema, triggers, RLS policies
│  └─ tests/                  SQL security tests (run manually, never applied as migrations)
└─ src/
   ├─ main.tsx                App entry point
   ├─ App.tsx                 Router and layout
   ├─ lib/supabase.ts         The ONE place the Supabase client is created
   ├─ types/                  Shared TypeScript types (Role, Status, UseCase, ...)
   ├─ context/                Auth/session provider (current user + role)
   ├─ components/             Small reusable UI pieces (buttons, form fields, tables)
   ├─ features/
   │  ├─ auth/                Sign up / sign in / sign out
   │  ├─ use-cases/           Employee: submit + list own use cases
   │  ├─ review/              Manager: list all, set status, add comment
   │  └─ analytics/           Manager: charts and totals
   └─ routes/                 Route guards (e.g. manager-only pages)
```

Rule of thumb: UI in `components/`, a screen or workflow in `features/<name>/`,
all Supabase calls in small functions inside the relevant feature (never scattered
inside JSX), and the client itself only in `lib/supabase.ts`.

## 4. Database tables and relationships

Required table names: `departments`, `profiles`, `use_cases` (schema `public`).
The approved design (implemented in `supabase/migrations/`):

- **departments**: `id` (uuid PK), `name` (text, not null, unique).
- **profiles**: one row per user. `id` (uuid PK, FK → `auth.users.id`, on delete cascade),
  `full_name` (text), `department_id` (uuid FK → `departments.id`, nullable,
  on delete set null), `role` (text, `'employee' | 'manager'`, not null, default
  `'employee'`), `created_at` (timestamptz).
- **use_cases**: `id` (uuid PK), `user_id` (uuid FK → `profiles.id`, not null, on delete
  cascade, defaults to `auth.uid()`), `title` (text, required), `problem` (text, required),
  `ai_tool` (text, not null, one of `ChatGPT | Claude | Copilot | Gemini | Other`),
  `department_id` (uuid FK → `departments.id`, **nullable**: the UI must handle NULL),
  `hours_saved_per_week` (numeric, not null, default 0, CHECK ≥ 0, no upper bound),
  `status` (text: `Idea | Testing | In use | Rejected`, default `Idea`),
  `manager_comment` (text, nullable), `created_at`, `updated_at` (timestamptz).

Relationships:
```
auth.users 1──1 profiles
departments 1──* profiles
departments 1──* use_cases
profiles    1──* use_cases   (the submitter)
```

A `profiles` row is created automatically by a trigger on `auth.users` insert.

## 5. Authentication and authorization rules

- Authentication: Supabase Auth, email + password only.
- Roles: `employee` and `manager`.
- **Every new user is always `employee`.** The signup trigger hard-codes it and
  ignores any role value sent from the client (including signup metadata).
- Nobody can change their own role. Role changes are done only by an admin through
  the Supabase dashboard / a reviewed migration, never from the app.
- The sign-up form sends **only** `full_name` as metadata; never a role. The app reads the
  role from the `profiles` table only, never from `user_metadata`.
- `anon` cannot read `departments`, so the department is chosen in a required step
  **right after** the account exists (`DepartmentSetup`), which updates the user's own
  `profiles.department_id`. The project requires email confirmation, so a new user
  sees "Check your email" first and picks a department after their first login.
- `VITE_SUPABASE_URL` is reduced to its origin (a pasted `.../rest/v1/` URL still works).
- The auth code follows `.claude/skills/supabase-authentication/SKILL.md`.

| Action | Employee | Manager |
|---|---|---|
| Read own use cases | yes | yes |
| Read other users' use cases | **no** | yes (all) |
| Insert use case | yes, only as self | yes, only as self |
| New use case starts as | status `Idea`, comment NULL (enforced by the database) | same |
| Edit / delete own use case | yes, at any status | yes (own rows) |
| Change `status` / `manager_comment` | **no** | **yes**, on any row including their own |
| Edit other fields of someone else's use case | no (cannot see it) | **no** (status and comment only) |
| Change any `role` | **no** | **no** (not from the app) |
| Read departments | yes | yes |
| Manage departments | no | decide in migration PR |

Database-level enforcement (all in `supabase/migrations/`):
1. RLS **enabled** on all three tables, with explicit policies. `anon` has no access to any table.
2. Default Supabase table privileges are **revoked** and replaced by minimal grants.
   Column-level grants make `role`, `id`, `created_at`, `updated_at` unwritable from the
   API, make `user_id` settable only at INSERT (and only to yourself), and keep
   `status` / `manager_comment` out of INSERT entirely.
3. Policies use `auth.uid()` and the `public.is_manager()` helper: `SECURITY DEFINER`,
   `search_path = ''`, no parameters, EXECUTE only for `authenticated`. It avoids
   recursive policies on `profiles`. The only other `SECURITY DEFINER` function is
   `public.handle_new_user()` (signup trigger, EXECUTE revoked from all API roles);
   the three trigger/guard functions are `SECURITY INVOKER`.
4. `BEFORE UPDATE` trigger on `profiles` rejects any change to `role` by an API caller
   (backstop in case grants are ever widened).
5. `BEFORE INSERT OR UPDATE` trigger on `use_cases`: every new row must have status
   `Idea` and NULL `manager_comment` (managers too); only managers may change `status` /
   `manager_comment`; a manager editing another user's row may change only those two columns.
6. `BEFORE UPDATE` trigger sets `updated_at`.
7. Every policy and trigger has a test in `supabase/tests/` (two employees + one manager).
   Run it against a development database only, never against production data.

## 6. Security requirements and coding conventions

**Security (non-negotiable)**
- Never put the Supabase `service_role` key in frontend code, config, docs, or Git.
  The frontend uses only the publishable/anon key.
- Only variables prefixed `VITE_` reach the browser, so never prefix a secret with `VITE_`.
- `.env` and `.env.*` are git-ignored. `.env.example` is committed and contains
  **variable names only** (no values, no real project URL):
  ```
  VITE_SUPABASE_URL=
  VITE_SUPABASE_ANON_KEY=
  ```
- Never invent, guess, or hard-code credentials. If a value is needed, ask the user.
- Never disable RLS "temporarily", and never weaken a policy to make a feature work.
- Validate input in the UI for friendliness, but rely on DB constraints
  (NOT NULL, CHECK, FK) for integrity.
- No `dangerouslySetInnerHTML` with user content; React's default escaping handles the rest.
- Before every PR, check that the diff has no keys/tokens (`git diff --staged`).

**Coding conventions**
- TypeScript `strict`; no `any` without a comment explaining why.
- Function components and hooks; one component per file, `PascalCase.tsx`;
  hooks `useThing.ts`; other files `kebab-case.ts`.
- Tailwind utility classes for styling; no separate CSS files except the Tailwind entry.
- Handle loading, empty, and error states for every Supabase call; surface
  `error.message` in a user-friendly way and never swallow errors silently.
- Keep functions small; prefer clear names over comments; no dead code.
- Migrations are **append-only**: never edit a merged migration, add a new one.
  Name them `YYYYMMDDHHMMSS_short_description.sql`.

## 7. Commands

Prerequisite: Node.js 20.19 or newer and npm.

```bash
npm install            # install dependencies
cp .env.example .env   # then fill in values from your Supabase project (never commit .env)
npm run dev            # local dev server (Vite, default http://localhost:5173)
npm run build          # type-check + production build into dist/
npm run preview        # serve the production build locally
npm run lint           # oxlint (the linter shipped with the Vite template)
npm run typecheck      # tsc -b (project references)
npm test               # Vitest + React Testing Library (jsdom), against an in-memory fake of Supabase
npm run test:watch     # re-run tests on every change
```

Database changes: write SQL in `supabase/migrations/`; apply via Supabase CLI
(`supabase db push`) or the dashboard SQL editor **only after the user approves**.
Claude must not run SQL against any database without explicit approval.

Before opening a PR, all of these must pass: `npm run lint`, `npm run typecheck`,
`npm run build`, `npm test`.

## 8. Git workflow and custom skills

- `main` is always deployable. **Never commit directly to `main`.**
- One feature = one branch = one pull request. Branch names:
  `feature/<short-name>`, `fix/<short-name>`, `chore/<short-name>`, `docs/<short-name>`.
- Commit often, in small steps, with descriptive imperative messages
  (e.g. `Add RLS policy so employees read only their own use cases`).
- Flow: `git switch -c feature/x` → commits → `git push -u origin feature/x`
  → open a PR on GitHub → checks pass and the user reviews → merge (squash or
  merge commit) → delete branch → `git switch main && git pull`.
- PR description: what changed, why, how it was tested, and any migration or
  env-var impact. Claude opens PRs but never merges without the user's say-so.
- Never force-push to `main`; never rewrite history already on GitHub.
- Custom skills live in `.claude/skills/<skill-name>/SKILL.md`. At least one is
  required and must actually be used during development. Planned first skill:
  `rls-migration-review` (checklist to review any new migration for RLS enabled,
  role-escalation protection, status/manager_comment protection, no secrets).
  Other candidates: `new-feature-branch`, `pr-checklist`.
- Existing skill: `supabase-authentication` (sign-up/login/session/profile conventions and
  a security checklist). Read it before changing anything under `src/features/auth/` or `src/context/`.

## 9. Netlify deployment requirements

- Site is connected to the GitHub repo; production deploys from `main`; PRs get
  Deploy Previews.
- Build command: `npm run build`. Publish directory: `dist`. Set the Node
  version via `NODE_VERSION` env var or `.nvmrc` (LTS).
- Environment variables set in Netlify UI (not in Git): `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_ANON_KEY`. **No `service_role` key in Netlify's frontend build env.**
- SPA routing: `netlify.toml` (or `public/_redirects`) must rewrite all paths to
  `/index.html` with status 200 so deep links like `/review` work on refresh.
- Supabase Auth settings must list the Netlify production URL (and preview URL
  pattern) under Site URL / Redirect URLs.
- Because `main` is auto-deployed, a PR may only merge when build, lint, and
  tests pass.

## 10. Working rules for Claude in this repo

- Read this file first; ask before deviating from it.
- Do not implement beyond the feature requested for the current branch.
- Do not run SQL, create Supabase resources, or push/merge without approval.
- Never print or commit secrets; never create files containing real credentials.
