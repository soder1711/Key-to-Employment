# Task Portal

Static HTML frontend + Cloudflare Worker API backed by Cloudflare D1. Employees and administrators view weekly work, plan schedules, and review completed work.

## Who it is for

**Employees** — view their own weekly tasks, schedules, points, and monthly progress against goals.

**Administrators** — define the recurring weekly timetable, assign employees to dated sessions on the planning board, manage programmes (task types), set employee-month goals, review staff records, and run quarterly reports.

## Why it is useful

It centralises weekly work planning and completion tracking in one place. Employees always know what is due and how much they have earned; administrators get a single source of truth for scheduling, assignments, and reporting, with traceable links from monthly and quarterly totals back to the underlying sessions.

## Users & features

- **My week** — signed-in employee's tasks/sessions for the week: status, due dates, points, monthly progress vs goal
- **Weekly schedule** — dated schedule; admins switch to recurring timetable and manage rules
- **Planning board** — week's sessions by day + assignees; admins create one-off sessions, assign/remove employees; multiple employees per session
- **Monthly summary** — completed points vs monthly goal; three parts of month; totals link to sessions; admins set employee-month goals or restore default
  - ![Monthly summary demo](frontend/docs/monthly-summary-demo.png)
- **Quarterly report** — admins select employee, year, quarter; monthly points, goals, quarter totals; trace to sessions
  - ![Quarterly report demo](frontend/docs/quarterly-report-demo.png)
- **History** — search staff/record/date range; paginated results
- **Staff** — admins review/edit employee records; deactivate/reactivate accounts
- **Programmes** — admins create/edit task types (category, points, times); hide types; existing sessions retained

## How it works

1. Google sign-in → Worker verifies session, determines employee vs admin role
2. Frontend calls Worker API; Worker checks permissions; reads/writes D1 (no direct browser-to-D1)
3. Admins define recurring timetable + assign people to dated occurrences (planning board); one-off sessions supported
4. Session status/points feed monthly & quarterly reports; totals link to underlying sessions (traceable)

Detailed authentication flow: [authentication-flow.md](authentication-flow.md) — browser → Worker → Google OAuth → D1 → session cookie → API requests.

### Diagram

```mermaid
flowchart LR
    Employee[Employee] --> Site[Website frontend]
    Admin[Administrator] --> Site
    Site -->|sign-in and feature requests| Worker[Cloudflare Worker API]
    Worker -->|during Google sign-in| Google[Google OAuth]
    Worker <-->|authorized reads and writes| DB[(Cloudflare D1)]
    DB -->|sessions and assignments| Schedule[My week, weekly schedule, planning board]
    DB -->|completed points and goals| Reports[Monthly and quarterly reports]
    DB -->|dated records| History[Schedule history]
```
### API flow

1. Unauthenticated → `/auth/google`
2. Google callback `/auth/google/callback` → encrypted session cookie
3. Authenticated requests use cookie for tasks/schedule
4. Admin-only routes for task/schedule management

> The Worker restricts CORS to `FRONTEND_URL`, and authorization is enforced by the Worker rather than the frontend.

### Security & distinctions

- Worker enforces access on management actions (not just UI-hidden)
- Recurring timetable = when; assignment/status/notes belong to each dated occurrence
- CORS restricted to FRONTEND_URL

## Suggested presentation walkthrough

Reports-only preview: `node frontend/dev-server.mjs` → `http://127.0.0.1:4173/?demo=1`. Monthly/quarterly reports only, sample data, no auth.

Full workflow (configured deployment + admin account): **Weekly timetable** → **Planning board** (dated assignments) → **My week** → **Monthly summary** → **Quarterly report**. Avoid showing real employee information publicly.

## Project layout

- `frontend/` — static HTML/CSS/JS → GitHub Pages
- `worker/` — Worker API: OAuth, sessions, D1 queries
- `schema/` — D1 init + seed SQL
- [APIDOC.md](APIDOC.md) — HTTP endpoint reference
- [doc/index.html](doc/index.html) — Generated interactive API documentation
- `.github/workflows/` — frontend + Worker GitHub Actions deploys


## Weekly timetable

- Source of truth for recurring work
- Add recurring entries: weekday, task type, time, planned points, start + optional end dates
- Rules = fixed occurrences, no default assignee
- Series has stable series ID; reads expand into dated occurrences (no session rows created)
- “This and future” edits: explicit cutoff date; preserves exceptions from cutoff onward
- Editing from dated occurrence: date = default cutoff; past cutoff updates credited points for completed recurring sessions (status/notes/assignments preserved)
- Stale scheduled rows hidden as active; completed records stay as history
- Badges: **Weekly** / **Weekly - Modified** / **Weekly - Old** (current, overridden, superseded)
- Session rows = one dated occurrence (shared status, points, occurrence-only notes)
- Assignments = separate links; none = unassigned; multiple = shared; each assignee gets full points on completion
- Estimated points (all assigned completed) shown separately from earned points
- Completing projected occurrence creates session record; viewing week does not
- Copied/manual sessions = one-offs
- Legacy weekly template upgrade: dated copies before rule's effective date stay one-offs; only active-rule occurrences marked weekly

### Finding and using the timetable

- **Schedule → Weekly timetable**: weekday-grouped columns, employees as rows; task/time/points + per-employee status; unassigned row; edit recurring defs or add recurring entry
- **Plan**: dated sessions all seven days; fixed tasks + one-offs; drag person on/off task to add/remove assignee for that date; assignment changes never affect recurring def or other dates
- Timezone: `Asia/Ho_Chi_Minh` (UTC+07:00); end time < start time = overnight session next day
- Programme defaults editable without rewriting stored session points/times
- Admin session details expose hide/delete per date
- **Dated schedule**: completion, actual notes, exceptions; empty cell click adds one-off
- Import/copy tools: setup shortcuts; finite repeat copies = separate one-offs
- Change dialog: before/after summary; **This and future** (default, effective date) or **Only this occurrence**; Go to date; Plan offers Today/This week
- **Series management → Stop weekly timetable**: ends all recurring from selected date; one-offs unaffected; completion/notes occurrence-only

### Smoke test (authenticated admin)

- Schedule groups recurring slots by weekday; shows employees + occurrence assignments; Plan opens all 7 days
- Assign 2 employees to one recurring occurrence from Plan; remove one; other weeks unchanged
- Complete occurrence → both assignees get full points; estimated ≠ actual
- Edit recurring rule from Schedule → verify effective date
- As employee: timetable controls absent
- Mobile: Vietnamese labels + horizontally scrollable grids
- (localhost demo does not preview timetable)

## Local setup

### Prerequisites
Prereqs: Node.js 20+, Wrangler, Cloudflare account + D1, Google OAuth client for Worker callback

From `worker/`:

```sh
wrangler d1 create task_portal
wrangler secret put SESSION_SECRET
wrangler secret put GOOGLE_CLIENT_SECRET
```

Update `worker/wrangler.toml` (D1 DB ID, `FRONTEND_URL`); keep secrets out of source control.

Local D1:

```sh
wrangler d1 execute task_portal --local --file=../schema/001_init.sql
wrangler d1 execute task_portal --local --file=../schema/schedule_schema.sql
wrangler d1 execute task_portal --local --file=../schema/seeds/002_seed.sql
wrangler d1 execute task_portal --local --file=../schema/seeds/schedule_seed.sql
wrangler dev
```

- `schema/` = canonical schema for new DBs; `schema/seeds/` = sample data
- `migrations/` = one-time upgrade scripts; apply only needed, numeric order, never rerun table-rebuild/ALTER migrations
- Order: `003` before `005`; `006_recurring_schedule_series.sql` after `005`; then `007_legacy_weekly_copies_are_one_offs.sql`; then `008_occurrence_assignments.sql`
- Fresh DB doesn't need migrations (canonical includes them)
- Verify target schema before applying; don't use `--remote` unless modifying production

## Demo reports without OAuth

`node frontend/dev-server.mjs` from repo root → `http://127.0.0.1:4173/?demo=1`. Sample monthly/quarterly data; click totals for session list. Localhost only, no Worker/live data; goal edits in-memory only. Shared monthly goal = 170 points; admin overrides per employee/month. Without `?demo=1`: normal auth flow.

## Deployment

- `frontend/` changes on `main` → GitHub Pages via `deploy.yml`
- `worker/` changes on `main` → Wrangler via `deploy-worker.yml`
- Worker deploy needs GitHub secret `CLOUDFLARE_API_TOKEN`
- Manual: `wrangler deploy --config wrangler.toml` from `worker/` (check account, D1 binding, frontend URL, secrets first)

## Validation

No build step for frontend. Tests:

- `node --experimental-default-type=module --test worker/tests/monthly-summary.test.mjs`
- `node --experimental-default-type=module --test worker/tests/report-management.test.mjs` (quarterly, programme edits, overnight sessions)
- `node --experimental-default-type=module --test worker/tests/recurrence.test.mjs worker/tests/schedule-edits.test.mjs worker/tests/occurrence-assignments.test.mjs`
- `node --test frontend/tests/timetable.test.mjs`
- `npm test` (Worker + frontend suites)
- `npm run test:e2e` (5 Playwright browser tests)
- `node --check` on changed JS
- Worker CI: isolated local D1 → legacy migration 007 → migration 008 → asserts stored/exception assignments preserved as occurrence links
- Review API routes + D1 bindings manually; smoke-test localhost demo + authenticated browser test
- Inspect `git diff`; exclude local Wrangler state/credentials

### AI use and human responsibility

- AI assisted coding/troubleshooting; project team made decisions.
- Meeting discussions and outcomes, requirements, project structure, architecture, and database design were determined by the project team. 
- AI-assisted code and owns final outcomes.


## Rating

Lecturers and clients, please rate our work here!

![alt text](qrcode_docs.google.com.png)

Thank you for listening!