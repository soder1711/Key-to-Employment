# Task Portal

A small employee task and schedule portal built with a static frontend and a Cloudflare Worker API.

## Presentation overview

Task Portal gives employees and administrators one place to see weekly work, plan staff schedules, and review completed work. It is designed around scheduled work sessions: sessions have a task type, date and time, status, and point value, and can be assigned to one or more employees. Completed sessions feed the monthly and quarterly reports.

### What users can do

| Area | What it does |
| --- | --- |
| **My week** | Shows the signed-in employee's assigned tasks and scheduled sessions for the week, including status, due date or time, progress or points, and monthly progress toward the goal. |
| **Weekly schedule** | Employees can switch between the dated schedule and a read-only weekly timetable showing recurring sessions and staff assignments. Administrators can also manage recurring timetable rules. |
| **Planning board** | Displays the selected week's sessions by day and the people assigned to them. Administrators can create one-off sessions and assign or remove employees; multiple employees can share a session. |
| **Monthly summary** | Compares completed points with the monthly goal, breaks activity into three parts of the month, and links totals to their underlying sessions. Administrators can set an employee-specific goal for a month or restore the shared default. |
| **Quarterly report** | Administrators select an employee, year, and quarter to review monthly completed points, goals, and quarter totals, with links to the sessions behind the numbers. |
| **History** | Lets signed-in users search schedule history by staff member, record, and date range, then browse the results by page. |
| **Staff** | Administrators can review employee records, edit staff details, and deactivate or reactivate accounts. |
| **Programmes** | Administrators can create or edit task types and their default category, points, and times, or hide a type from future selection. Existing sessions are retained. |

### How the website works

1. A user signs in with Google. The Cloudflare Worker verifies the session and determines whether the user is an employee or an administrator.
2. The frontend requests the user's tasks and schedule from the Worker. The Worker checks permissions and reads or updates the Cloudflare D1 database; the browser does not connect directly to the database.
3. Administrators define recurring work in the weekly timetable and assign people to dated occurrences in the planning board. They can also add one-off sessions. Employees see their assignments in **My week** and their dated schedule.
4. Session status and credited points contribute to the monthly and quarterly reports. Clicking report totals opens the dated sessions behind them, making the figures traceable.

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

Read the diagram from left to right: employees and administrators use the website, which sends requests to the Worker. Google OAuth is used when signing in; the Worker checks the user's session and permissions for protected API requests. The two-way arrow between the Worker and D1 represents both reading data and saving changes. The arrows from D1 show where schedule, report, and history information appears in the website. Administrators see additional management controls, while employees use the employee views described above.

The recurring timetable defines *when* a repeating session occurs; assignment, status, and notes belong to each *dated occurrence*. This lets administrators change one date without changing the recurring rule or other weeks. Access to management actions is enforced by the Worker, not just hidden in the interface.

### Suggested presentation walkthrough

For a quick report-only preview, run the local demo described in [Preview workload reports without OAuth](#preview-workload-reports-without-oauth). Open **Monthly summary**, compare an employee's completed points with the goal, and open a total to show the underlying sessions. Then open **Quarterly report** and change the employee, year, or quarter.

The local demo uses sample data and only previews monthly and quarterly reports; it does not show the weekly schedule, planning board, staff directory, or live authentication. To present the complete workflow, use a configured deployment with an administrator account: show the **Weekly timetable**, move to **Planning board** to show dated assignments, and then follow the same work into **My week**, **Monthly summary**, and **Quarterly report**. Avoid displaying real employee information in a public presentation.

## Project layout

- `frontend/` — static HTML, CSS, and browser JavaScript deployed to GitHub Pages.
- `worker/` — the Cloudflare Worker API, including Google OAuth, sessions, and D1 queries.
- `schema/` — SQL used to initialize and seed the Cloudflare D1 database.
- [APIDOC.md](APIDOC.md) — Markdown HTTP endpoint reference for authentication, task, schedule, and admin APIs.
- [doc/index.html](doc/index.html) — Generated interactive API documentation.
- `.github/workflows/` — GitHub Actions workflows for frontend and Worker deployments.

## How it works

1. The frontend sends unauthenticated users to the Worker’s `/auth/google` route.
2. Google OAuth returns to `/auth/google/callback`; the Worker creates an encrypted session cookie.
3. Authenticated requests use that cookie to load the user’s tasks or schedule.
4. Admin-only routes allow authorized users to manage tasks and schedule sessions.

The Worker restricts CORS to `FRONTEND_URL`, and authorization is enforced by the Worker rather than the frontend.

## Weekly timetable

The admin weekly timetable is the source of truth for recurring work. Admins can add recurring entries directly for a weekday, task type, time, planned points, and explicit start and optional end dates. Rules define fixed occurrences and have no default assignee. Importing a displayed week is also available as a setup shortcut; it imports one-off sessions and leaves existing recurring series alone.

Each recurring entry has a stable series ID. Schedule and monthly-summary reads expand the effective-dated series into dated occurrences without creating database session rows. “This and future occurrences” edits take an explicit cutoff date and preserve occurrence exceptions from that date onward by default. When editing from a dated occurrence, its date is the default cutoff, including for past timetable occurrences; changing a rule from a past cutoff also updates credited points for completed recurring sessions from that date, while preserving status, notes, and assignments. Stale scheduled rows are not shown as active occurrences; completed records remain available as history. Admins can explicitly replace exceptions, modify or move a single occurrence, cancel an occurrence, or end a series from a date onward. The “Weekly”, “Weekly - Modified”, and “Weekly - Old” text badges identify current recurring, overridden, and superseded historical occurrences.

Session rows represent one actual dated occurrence, including its shared status, credited points, and occurrence-only notes. Employee assignments are separate links to that occurrence: no links means unassigned, and multiple links allow multiple employees without duplicating the task/session. Each assignee receives the full session points when it is completed. Estimated points assume all assigned sessions are completed and are shown separately from points earned. Completing a projected occurrence creates its session record; merely viewing a week does not. Copied/manual sessions remain one-offs. When upgrading legacy weekly templates, dated copies before the migrated rule's effective date stay one-offs; only occurrences linked to the active rule are marked weekly.

### Finding and using the timetable

- **Schedule** opens the selected week. Employees can switch between the dated schedule and a read-only **Weekly timetable** assignment matrix, which shows recurring tasks and their staff assignments but has no editing controls. Administrators open the same matrix with controls for editing recurring definitions; **Plan** opens dated sessions for all seven days of the selected week.
- **Weekly timetable** shows the selected week's fixed recurring task occurrences as weekday-grouped columns and employees as rows. Each occurrence column shows its task, time, points, and per-employee assignment status; the unassigned row identifies occurrences with no assignees. Employees can view this matrix but cannot edit it. Admins can click a task, time, or points to edit its recurring definition, or select **Add recurring entry** to create one. In the dated planning board, clicking a recurring task also opens its recurring definition by default. When saving an edit from a dated occurrence, choose whether it applies to this and future occurrences or only that occurrence. This is a dated assignment preview, not a historical timetable editor.
- **Plan** retains the dated-sessions view: each day's fixed tasks are the timetable occurrences returned for that date, alongside one-off sessions. Assignees come from the occurrence assignment links. Dragging a person onto a task adds them for that date; dragging them onto it again removes them. Multiple people can share one occurrence. Assignment changes never affect the recurring definition or another date. Completion remains shared on the occurrence. Existing future exceptions are preserved unless explicitly replaced. Cancelling a recurring-rule change makes no change.
- **Monthly summary** compares each employee's completed points with their monthly goal. Click an employee or monthly points total to inspect the dated sessions that make up the month.
- **Quarterly report** lets admins select an employee, year, and quarter to compare each month's credited points and target, with totals for the quarter. Click a month's points or the quarter total to trace it to sessions.
- **History** supports staff, record, and inclusive date-range filters, numbered pages, and previous/next navigation.
- Schedule and planning views display the schedule timezone (`Asia/Ho_Chi_Minh`, UTC+07:00). An end time earlier than a start time denotes an overnight session ending the following day.
- Programme defaults can be edited without rewriting stored session points or times. Admin session details expose the hide/delete action for the selected date.
- **Dated schedule** is for completion, actual notes, and exceptions. Clicking an empty cell adds a one-off session. **Import and copy tools** contains the optional setup shortcuts; finite repeat copies remain separate one-off sessions.
- Saving recurring edits opens a change dialog with a before/after summary. Choose **This and future occurrences** (default) with an effective date, or **Only this occurrence** when editing a dated task. When opened from a dated task, its occurrence date is the default effective date. Use **Go to** to pick a date; Plan also offers **Today** and **This week** shortcuts.
- End an individual series from its timetable rule or task details. **Series management** contains **Stop weekly timetable**, which ends all recurring entries from a selected date without affecting one-offs. Completion and actual notes remain occurrence-only.

For a browser smoke test with an authenticated admin, confirm Schedule groups this week's recurring task slots by weekday, shows employees and occurrence assignments, and Plan opens all seven dated days. Assign two employees to one recurring occurrence from Plan, remove one, and verify other weeks remain unchanged. Complete the occurrence and confirm both assigned employees receive its full points; estimated points should remain distinct from actual points earned. Then edit a recurring rule from Schedule and verify its effective date. Check the same task as an employee and confirm timetable controls are absent. Also check the Vietnamese labels and the horizontally scrollable grids on mobile. The localhost monthly-summary demo below does not preview the timetable.

## Local setup

### Prerequisites

- Node.js 20 or newer
- Wrangler (`npm install -g wrangler`)
- A Cloudflare account with a D1 database
- A Google OAuth client configured for the Worker callback URL

### Configure and initialize D1

From `worker/`, create the database and secrets:

```sh
wrangler d1 create task_portal
wrangler secret put SESSION_SECRET
wrangler secret put GOOGLE_CLIENT_SECRET
```

Update `worker/wrangler.toml` with the D1 database ID and frontend URL. Keep secrets out of source control.

For local development, initialize a local D1 copy:

```sh
wrangler d1 execute task_portal --local --file=../schema/001_init.sql
wrangler d1 execute task_portal --local --file=../schema/schedule_schema.sql
wrangler d1 execute task_portal --local --file=../schema/seeds/002_seed.sql
wrangler d1 execute task_portal --local --file=../schema/seeds/schedule_seed.sql
wrangler dev
```

`schema/` contains the current canonical schema for new databases; optional
sample data lives in `schema/seeds/`. The one-time upgrade scripts
for existing databases live in `migrations/`. Apply only migrations the target
database still needs, in numeric order, and never rerun a table-rebuild or
`ALTER TABLE` migration. In particular, apply migration `003` before `005` if
both are needed; apply migration `006_recurring_schedule_series.sql` after `005`
when upgrading an existing weekly-timetable database, then apply
`007_legacy_weekly_copies_are_one_offs.sql` to correct legacy copied sessions,
followed by `008_occurrence_assignments.sql` to move existing dated assignments to
occurrence links. It preserves assignments on stored sessions and modified exceptions;
recurring definitions become unassigned.
The current canonical schema already includes the changes from these
migrations, so a fresh database does not need them. Verify the target database's
existing schema before applying any migration, and do not use `--remote` unless
you intend to modify production data.

### Preview workload reports without OAuth

From the repository root, run:

```sh
node frontend/dev-server.mjs
```

Open `http://127.0.0.1:4173/?demo=1` to view sample monthly and quarterly report data. Click a monthly or quarterly points total to open its session list. The demo is limited to localhost and does not call the Worker or use live data; goal edits only affect in-memory sample data. The shared monthly goal is 170 points, with admin overrides scoped to an employee and month. Without `?demo=1`, the frontend follows the normal authentication flow.

## Deployment

- Changes under `frontend/` on `main` deploy automatically to GitHub Pages through `deploy.yml`.
- Changes under `worker/` on `main` deploy automatically with Wrangler through `deploy-worker.yml`.
- Worker deployment requires the GitHub `CLOUDFLARE_API_TOKEN` secret.

For a manual Worker deployment, run `wrangler deploy --config wrangler.toml` from `worker/` after checking the account, D1 binding, frontend URL, and secrets.

## Validation

There is no framework or build step for the frontend. Node's built-in test runner covers Worker and frontend logic, while Playwright covers browser behavior. Before submitting changes:

- Run `node --experimental-default-type=module --test worker/tests/monthly-summary.test.mjs`.
- Run `node --experimental-default-type=module --test worker/tests/report-management.test.mjs` for quarterly reports, programme edits, and overnight-session validation.
- Run `node --experimental-default-type=module --test worker/tests/recurrence.test.mjs worker/tests/schedule-edits.test.mjs worker/tests/occurrence-assignments.test.mjs` for recurrence and assignment regressions.
- Worker CI initializes an isolated Wrangler local D1, verifies legacy migration 007, then applies migration 008 and asserts that stored session and exception assignments are preserved as occurrence links. The Worker deployment waits for these tests to pass.
- Run `node --test frontend/tests/timetable.test.mjs` for timetable grouping, mode gating, and change-dialog behavior.
- Run `npm test` for the Worker and frontend test suites.
- Run `npm run test:e2e` for the 5 Playwright browser tests.
- Run `node --check` on changed JavaScript files.
- Review API routes and database bindings manually.
- Smoke-test the localhost demo and, when available, authenticated behavior in a browser.
- Inspect `git diff` and ensure local Wrangler state and credentials are not included.

### AI use and human responsibility

AI tools were used to assist with coding and troubleshooting; they did not determine project decisions. Meeting discussions and outcomes, requirements, project structure, architecture, and database design were determined by the project team. The team is responsible for reviewing and validating AI-assisted code and for all final project outcomes.