# Plan: building the Accountable MVP

This plan turns `docs/spec.md` into a build. It assumes the spec's 15 concerns stand as written. Requirement IDs (R1 to R48) and success criteria (SC1 to SC9, from `docs/intent.md`) are used throughout so the work and the tests can be traced back.

## Files that change

Nothing exists yet apart from the docs, so almost every file is new. `README.md` is the course's guide and is left alone. `docs/intent.md` and `docs/spec.md` don't change unless a decision below changes the spec.

### Root

| File | Change |
|---|---|
| `package.json` | New. Workspaces `frontend` and `e2e`; scripts `dev`, `test`, `test:unit`, `test:backend`, `test:e2e`, `seed`, `gen:api` |
| `package-lock.json` | New, generated |
| `pyproject.toml`, `uv.lock`, `.python-version` | New. Python 3.12; FastAPI, Uvicorn, SQLAlchemy, Pydantic; dev group with pytest and httpx. The package lives in `backend/accountable`; pytest's `pythonpath` and `testpaths` point at `backend/` |
| `scripts/dev.mjs` | New. Node built-ins only: installs what's missing (`npm install`, `uv sync`), starts both servers through concurrently, waits for the port, opens the browser on `/` (concern 4) |
| `scripts/gen-api.mjs` | New. Writes the backend's OpenAPI description to a file (no server needed), then runs `openapi-typescript` on it to produce `frontend/src/api/schema.d.ts` |
| `scripts/seed.mjs` | New. Refuses if port 8000 is in use (R42), otherwise runs `uv run python -m accountable.seed`, passing `--large` through (R44) |
| `data/.gitkeep` | New, so the folder exists; `*.db` is already ignored by `.gitignore` |
| `.gitignore` | No change needed (it already ignores `*.db`, WAL files, `node_modules/`, `.venv/` and Playwright output) |

### Backend (`backend/`)

The Python code lives in `backend/accountable/`, a package that uv installs from the `pyproject.toml` at the repo root. Its tests live in `backend/tests/`.

| File | Purpose |
|---|---|
| `backend/accountable/__init__.py` | Package marker and app version |
| `backend/accountable/main.py` | FastAPI app, routers, 422 and 404 error shape, a catch-all handler that logs unexpected errors to the terminal and returns `{ "detail": "Something went wrong." }` with a 500, startup: create tables and seed when the database file is new (R41). Registers a test-only reset route only when `ACCOUNTABLE_TEST=1` |
| `backend/accountable/db.py` | Engine from `ACCOUNTABLE_DB` (default `data/accountable.db`), `foreign_keys=ON` and WAL on every connection, the four tables, check constraints and indexes from the spec |
| `backend/accountable/clock.py` | `today()` and `now()`; `ACCOUNTABLE_TODAY` fixes the date for end-to-end runs, and pytest patches it directly |
| `backend/accountable/rules.py` | New beside the spec's layout: the one place for stages, their order and probabilities, statuses, activity types, "is late", "is open" and expected revenue |
| `backend/accountable/schemas.py` | Pydantic request and response models with field validation |
| `backend/accountable/services/organizations.py` | List (counts and open pipeline), get, create, update, delete, delete impact |
| `backend/accountable/services/contacts.py` | The same for contacts, with the status filter |
| `backend/accountable/services/deals.py` | The same for deals, plus `change_stage()` (the single path for every stage change), `move()` and position maths with renumbering |
| `backend/accountable/services/activities.py` | Create (with the deal's main contact linked, R23), update, mark done, delete, follow-up groups (R24) |
| `backend/accountable/services/timeline.py` | New beside the spec's layout: one query that merges activities and stage changes for an organization, contact or deal, with the cursor (R22) |
| `backend/accountable/services/pipeline.py` | Columns, cards, column totals, open totals, the 90-day window for Won and Lost (R26 to R32) |
| `backend/accountable/services/dashboard.py` | Tiles, 12 monthly points, pipeline by stage, late and closing-this-month figures, funnel, recent activity, all as SQL aggregates (R33 to R39) |
| `backend/accountable/services/cleanup.py` | Deletes activities left with no links, used inside every delete transaction (R16) |
| `backend/accountable/routers/*.py` | `meta`, `organizations`, `contacts`, `deals`, `activities`, `pipeline`, `dashboard`, `search_options`, `testing` (test-only reset) |
| `backend/accountable/seed.py` | Sample and large data from a fixed random seed, dates relative to `today()` (R43, R44); runnable as `python -m accountable.seed [--large]` |
| `backend/accountable/seed_names.py` | Made-up company names, people's names, job titles and industries |
| `backend/tests/conftest.py` | Temporary database per test, fixed clock, `TestClient`, small record builders |
| `backend/tests/test_*.py` | See Proof |

### Frontend (`frontend/`)

The React app lives in `frontend/`, an npm workspace of the root `package.json`. Its unit tests sit next to the files they test, as `*.test.ts(x)`.

| File | Purpose |
|---|---|
| `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/tsconfig.node.json`, `frontend/index.html` | Vite and React with TypeScript; `test:unit` runs `tsc --noEmit` before Vitest, so a type error fails `npm test`; dev server on 127.0.0.1:5173 with `/api` proxied to 127.0.0.1:8000; Vitest with jsdom |
| `frontend/src/main.tsx` | Fonts (Fontsource imports), styles, QueryClient, router, Sonner toaster |
| `frontend/src/test/setup.ts` | Testing Library matchers, fixed system time helper |
| `frontend/src/styles/tokens.css`, `frontend/src/styles/global.css` | Every color, radius, shadow and type size from the spec as custom properties; base styles and focus ring |
| `frontend/src/app/router.tsx`, `frontend/src/app/Layout.tsx`, `frontend/src/app/Sidebar.tsx` | Routes `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline` (R1, R2) |
| `frontend/src/api/client.ts` | Typed fetch, error mapping (422 to field errors, network failure to "Couldn't reach the server...") |
| `frontend/src/api/schema.d.ts` | Generated by `npm run gen:api` from the backend, never edited by hand, and committed |
| `frontend/src/api/types.ts` | Short names for the generated types (`Deal`, `Contact`, ...), so a backend change that the frontend doesn't match fails the type check |
| `frontend/src/api/keys.ts`, `frontend/src/api/hooks.ts` | Query keys, query hooks, mutations, and one invalidation map saying what each change refreshes (R40). Every mutation that fails shows an error message and refetches what it changed, so the screen never keeps a change the server refused |
| `frontend/src/lib/format.ts` | Money (`$12,500`, `$12.5k`), dates, times, percentages with `Intl` |
| `frontend/src/lib/pipelineTotals.ts` | Column and open totals from cards, the same formula as the backend (R29) |
| `frontend/src/lib/pipelineMove.ts` | Pure function that applies a move to the cached board, used for the optimistic update and its rollback |
| `frontend/src/lib/deleteWording.ts` | Builds the delete dialog's sentences from impact counts (R15) |
| `frontend/src/lib/useUrlState.ts` | Search, sort, filter and page in the query string (R10) |
| `frontend/src/components/` | `Button`, `IconButton` (with tooltip), `Panel`, `PageHeader`, `Badge` (stage, status, Late), `Money`, `DataTable` (TanStack Table, server mode, sticky headings, sort arrows), `SearchBox` (200 ms debounce), `Pagination`, `RecordDialog` (Radix Dialog, asks before closing with changes), `ConfirmDelete`, `EntityPicker` (Radix popover combobox on `/search-options`), `Timeline`, `TimelineEntry`, `FollowUpCheckbox`, `Skeleton`, `EmptyState`, `ErrorState` ("not found" with a link back to the table, or "couldn't load" with Retry), `PageErrorBoundary` (one around each page, so a crash shows `ErrorState` instead of a blank app), `ChartPanel` (title, note, "View as table" toggle) |
| `frontend/src/features/organizations/` | `OrganizationsPage`, `OrganizationPage`, `OrganizationForm` |
| `frontend/src/features/contacts/` | `ContactsPage` (status filter), `ContactPage`, `ContactForm` |
| `frontend/src/features/deals/` | `DealsPage` (state filter, Late badge), `DealPage`, `DealForm` (stage to probability and close date, R13), `StageControl` |
| `frontend/src/features/activities/` | `ActivityForm`, `LogActivityButton` |
| `frontend/src/features/pipeline/` | `PipelinePage`, `OpenTotals`, `Board`, `Column`, `DealCard`, `usePipelineMove` (dnd-kit pointer and keyboard sensors, optimistic move) |
| `frontend/src/features/dashboard/` | `DashboardPage`, `Tiles`, `RevenueChart`, `DealsWonChart`, `PipelineByStage`, `Funnel`, `FollowUps`, `RecentActivity` |
| `frontend/src/**/*.test.ts(x)` | See Proof |

### End to end (`e2e/`)

| File | Purpose |
|---|---|
| `e2e/package.json` | `@playwright/test` |
| `e2e/playwright.config.ts` | Starts its own backend on 127.0.0.1:8001 and Vite on 127.0.0.1:5174 with `ACCOUNTABLE_DB` in a temp folder, `ACCOUNTABLE_TEST=1` and `ACCOUNTABLE_TODAY` fixed. `workers: 1` and `fullyParallel: false`, because every file shares that one database and resets it when it starts. Projects: Chrome (`channel: 'chrome'`), and Edge (`channel: 'msedge'`) only where Edge is installed |
| `e2e/fixtures.ts` | Resets the database once per test file; fails a test on any console error or warning; fails on any request that leaves 127.0.0.1 (R46, R47) |
| `e2e/helpers/drag.ts` | Drags a pipeline card with real mouse steps so dnd-kit's sensor activates |
| `e2e/tests/*.spec.ts` | See Proof |

### Docs

| File | Change |
|---|---|
| `docs/plan.md` | This file |
| `docs/STATUS.md` | Updated at the end of every phase; at the end it says how to run the app, lists Node and uv as prerequisites, and the three commands |

## Order of work

Each phase ends with `npm test` passing, `docs/STATUS.md` updated and a commit. A fresh session can pick up at any phase boundary. Tests are written in the same phase as the code they cover, not saved for the end. Whenever a phase changes the API, it ends by running `npm run gen:api` and committing the new types.

### Phase 1: Skeleton and commands

1. Root `package.json` with workspaces, `pyproject.toml` with uv, `frontend/` from the Vite React TypeScript template, `e2e/` with Playwright.
2. Backend: `main.py`, `db.py` with the engine and pragmas, `clock.py`, `rules.py`, `GET /api/meta`, and the error handling: 422, 404 and the catch-all 500, all as `{ "detail": ... }`.
3. Frontend: tokens, fonts, layout and sidebar with the five routes as empty pages, the API client and QueryClient. The sidebar's foot shows the version from `/api/meta`.
4. `scripts/gen-api.mjs`, with the types for `/api/meta` generated and used by the sidebar.
5. `scripts/dev.mjs` and `scripts/seed.mjs` (seed is a stub until Phase 4, but the port check is real).
6. `npm test` runs the type check and Vitest, pytest and Playwright in that order. It runs all three even when one fails, prints a summary, and exits 1 if any failed. One real test in each layer: format a dollar amount, `GET /api/meta`, the dashboard route loads with no console errors.

Done when `npm run dev` on a clean checkout installs, starts both servers and opens the browser on an empty, branded shell.

### Phase 2: Data model, CRUD and deletes (backend)

1. The four tables, constraints and indexes in `db.py`.
2. Schemas and services for organizations, contacts and deals: create, read, update, list with search, sort, filter and paging (R5 to R8, R12).
3. `change_stage()` used by deal create and update: probability, close date on Won and Lost, the `stage_changes` row, keeping a hand-set probability (R13, concerns 11 and 12).
4. Activities: create, update, mark done, delete; linking the deal's main contact (R23).
5. Delete rules in single transactions with `cleanup.py`, and the delete-impact endpoints (R15, R16).
6. `GET /api/search-options/...` for the pickers.

### Phase 3: Positions, timelines, follow-ups, pipeline (backend)

1. Positions: new deals at the bottom, `POST /deals/{id}/move` with midpoint, top and bottom rules, and renumbering below 1e-6.
2. `timeline.py` for organizations, contacts and deals, newest first, cursor paging by `(occurred_at, id)`.
3. `GET /api/follow-ups` with overdue, due today and next 7 days.
4. `GET /api/pipeline` with columns, cards, column totals, open totals and the 90-day window.

### Phase 4: Dashboard, seed data and speed (backend)

1. `GET /api/dashboard`: tiles, 12 monthly points (empty months as zero), pipeline by stage, late open deals, value closing this month, funnel from `stage_changes` (concern 6), 7 newest timeline entries.
2. `seed.py`: the sample data set exactly as R43 describes, with full stage histories and follow-ups placed around `today()`. Startup seeds a new database. `npm run seed` resets it.
3. `--large` data set at the intent's scale, and the backend performance test. Fix any slow query here, before the frontend is built on top of it.

### Phase 5: Frontend foundations

1. Shared components: buttons, panels, badges, `Money`, `DataTable`, `SearchBox`, `Pagination`, `RecordDialog`, `ConfirmDelete`, `EntityPicker`, `Skeleton`, `EmptyState`, `ErrorState`, `PageErrorBoundary`, toasts.
2. `format.ts`, `deleteWording.ts`, `useUrlState.ts`, the query hooks and the invalidation map.
3. Visual check of the components against the brand skill and the spec's palette, type and layout sections.

### Phase 6: Tables, forms and deleting

1. Organizations, Contacts and Deals tables with search, sort, filters, paging and URL state (R4 to R10).
2. Forms in dialogs with field errors from Zod and from the server's 422 (R11 to R14).
3. Delete flow with impact wording and the return to the table (R15 to R17).
4. End-to-end specs for adding, finding, sorting, editing and deleting in the three tables.
5. Screenshots of the three tables, a form and a delete dialog compared with mockup A and the brand skill, and fixes.

### Phase 7: Record pages, timelines and activities

1. Record pages with header, details, linked records and timeline (R18 to R22).
2. Log activity, edit and delete activities, follow-up checkboxes, and the deal page's stage control (R21, R23 to R25).
3. End-to-end specs for the record pages and activities.
4. Screenshots of the three record pages compared with mockup A and the brand skill, and fixes.

### Phase 8: Pipeline board

1. Board, columns, cards and open totals from `/api/pipeline` (R26 to R28, R32).
2. dnd-kit with sortable columns, drop marker, tilt and lift while dragging, keyboard moves (R29, R31).
3. Optimistic move with `pipelineMove.ts` and `pipelineTotals.ts`, rollback and error message on failure.
4. Add deal at the foot of each column (R30).
5. End-to-end specs for the pipeline.
6. Screenshots of the board, at rest and mid-drag, compared with mockup A, and fixes.

### Phase 9: Dashboard

1. Header, four tiles, revenue line chart, deals-won bar chart, pipeline by stage, funnel, follow-ups, recent activity, laid out on the 12-column grid (R33 to R39).
2. Tooltips and "View as table" on every chart (R40).
3. Check that every mutation refreshes the dashboard without a reload.
4. End-to-end spec for the dashboard.
5. Screenshots of the dashboard compared with mockup A, and fixes.

### Phase 10: Finish and prove

1. Edge project in Playwright, where Edge is installed.
2. Performance pass in the browser with `npm run seed -- --large`: table render, dashboard load and drag response (R45).
3. A final visual pass over every screen together, for consistency between them (each was already compared with mockup A in its own phase).
4. The by-hand walkthrough in SC8, then `npm run seed` to put the sample data back.
5. Final `docs/STATUS.md`: how to run, prerequisites, commands, what's done, known gaps.

## Risks

| Risk | What could go wrong | How the plan handles it |
|---|---|---|
| Foreign keys off | SQLite ignores `ON DELETE` rules unless `foreign_keys=ON` is set on every connection, so cascades would silently not happen | Set it in a connection event in `db.py`, and a test asserts the pragma is on and that each cascade happens |
| Delete order | The check constraint on activities fails if a delete leaves an activity with no links before it's cleaned up | `cleanup.py` removes would-be orphans first, inside the same transaction; a test forces a failure mid-delete and checks nothing changed |
| Dates and time zones | "Today" in UTC and local time differ near midnight; month buckets go wrong at year ends; the browser and backend disagree on today | `clock.py` is the only source of today and uses local time; times stored in UTC; dashboard tests run with today on 1 January and on the last day of a month; end-to-end runs fix both the backend date and the browser's clock |
| Funnel meaning | Deals that skip stages, move backwards or are lost could be counted wrongly | Count each deal at the furthest open stage it ever reached plus every earlier one, Won only if it's won; tests with skipped, reversed and lost histories |
| Drag and drop in tests | Playwright's simple `dragTo` often doesn't trigger dnd-kit's pointer sensor, giving flaky tests | `helpers/drag.ts` moves the mouse in steps past the activation distance; keyboard moves are tested as well |
| Optimistic move | The board and its totals drift from the server, or don't roll back | The move is a pure function with unit tests; the board refetches after every move settles; an end-to-end test forces a 500 and checks the rollback |
| Position precision | Repeated drops between the same two cards exhaust float precision | Renumber the column below a 1e-6 gap; a test drops 60 times into the same gap and checks the order |
| Speed at scale | The organizations list (counts and open pipeline per row), `LIKE` search over joins, and the organization timeline across all its contacts and deals get slow at 20,000 activities | Phase 4 builds the large data set and the 300 ms performance test before any frontend work; indexes from the spec; subqueries instead of loading rows into Python |
| Console warnings | Recharts warns about zero-sized containers, Radix warns about dialogs without descriptions, React warns about keys; any of these breaks R46 | The end-to-end fixture fails on any console error or warning from the first phase, so they're fixed as they appear |
| Stale figures | A mutation that forgets to refresh the dashboard or pipeline leaves old numbers on screen | One invalidation map in `hooks.ts`; end-to-end tests check the dashboard after a deal is won and after a follow-up is logged |
| One command on every OS | Windows needs `npm.cmd` and `shell: true`; uv or Node may be missing; a port may be taken | `dev.mjs` uses Node built-ins, checks prerequisites and ports with plain messages. Only Linux can be tested here, so Mac and Windows are a known gap to note in `STATUS.md` |
| The test reset route | A route that wipes the database must never exist in normal use | Registered only when `ACCOUNTABLE_TEST=1`; a pytest test checks it returns 404 without that variable |
| Offline | A library or font quietly loads something from the internet | Fonts from Fontsource; the end-to-end fixture fails on any request that leaves 127.0.0.1 |
| Visual quality | "Visually stunning" and "follows the brand" can't be proved by assertions | Each screen is compared with mockup A by eye in the phase that builds it, Phase 10 checks them together, and SC8's walkthrough is required before calling it done |
| Size of the build | A long build can hit usage limits partway | The largest piece, the screens for tables and record pages, is split across Phases 6 and 7. Phases are commit points with `STATUS.md` updated, so a fresh session can carry on |
| Open concerns | The plan assumes the spec's 15 concerns as written | If any is changed, the affected phase and tests are updated before that phase starts |

## Proof

`npm test` runs all of the tests below, and fails if any fails. Every test runs against its own database and a fixed date, never `data/accountable.db`.

### Backend unit tests (pytest, `backend/tests/`)

| File | What it proves |
|---|---|
| `backend/tests/test_meta.py` | Stages in order with probabilities 10, 25, 50, 75, 100, 0; statuses, activity types and industries |
| `backend/tests/test_db.py` | `foreign_keys` and WAL are on; the check constraints reject a bad status, stage and an activity with no links; data written by one app instance is read by a new one on the same file (restart, SC2) |
| `backend/tests/test_organizations.py` | Create, read with contacts and deals, update, 404; name required gives a 422 on that field; list columns including counts and open pipeline; search by name, website and industry, partial and case-insensitive; sort on every column both ways; 50 a page with the right total |
| `backend/tests/test_contacts.py` | Names required, email checked, Lead by default, organization optional; search across first and last name, email, job title and organization name; status filter; default sort by name |
| `backend/tests/test_deals.py` | Organization required, value 0 or more, probability 0 to 100; a new deal takes its stage's probability unless one is given; creation adds "created at" stage change; new deals at the bottom of their column; open, won and lost filters; search by name, organization and contact; default sort by close date; late flag and expected revenue rounding |
| `backend/tests/test_stage_changes.py` | A stage change sets the new probability; stage and probability in one request keeps the given probability; a hand-set probability survives edits that don't change the stage; Won and Lost set close date to today; reopening keeps the close date and takes the open stage's probability; every change adds one history row; saving without a stage change adds none |
| `backend/tests/test_positions.py` | Drop between two cards gives the midpoint; top is minus 1024, bottom plus 1024; drop into an empty column; move within the same column; 60 drops into one gap trigger renumbering and keep the order; a move to a new column applies the stage rules; neighbours from another column are refused |
| `backend/tests/test_deletes.py` | Organization: contacts kept with no organization, deals and their stage changes deleted, activities linked only to those deals deleted, activities also linked to a kept contact kept. Contact: deals kept with no main contact, activities linked only to them deleted, shared ones kept. Deal: stage changes and deal-only activities deleted, shared ones kept. Activity: deleted. Each impact count matches what the delete then does. A failure mid-delete leaves everything as it was |
| `backend/tests/test_activities.py` | At least one link required; logging on a deal links its main contact; changing a deal's main contact later leaves earlier activities alone; edit; mark done and undo |
| `backend/tests/test_timeline.py` | Contact, deal and organization timelines contain activities and stage changes, newest first; an activity linked to both a contact and a deal of the same organization appears once; cursor paging of 30 with equal timestamps has no gaps or repeats; each entry names its linked record |
| `backend/tests/test_follow_ups.py` | Overdue, due today and next 7 days with boundaries at yesterday, today, day 7 and day 8; done and dateless activities left out |
| `backend/tests/test_pipeline.py` | Six columns in order; each column's count, total value and expected revenue; open totals leave out Won and Lost; Won and Lost show deals closed within 90 days, not 91; cards in position order with late flag and main contact name |
| `backend/tests/test_dashboard.py` | On a small fixed data set, every figure equals a hand-computed value: the four tiles, last month's won total, 12 monthly points with empty months as zero and won deals in their close date's month, pipeline by stage, late open deals, value closing this month, funnel values, counts and "% of previous" with skipped and lost histories, the 7 newest entries. Repeated with today on 1 January and on 31 March |
| `backend/tests/test_seed.py` | Same output twice from the fixed seed; about 30 organizations in 8 industries, 120 contacts, 80 deals and 400 activities; status mix; a few contacts with no organization; every stage present; won and lost deals in each of the last 12 months; 5 late open deals; follow-ups 4 overdue, 2 due today, 6 in the next 7 days; values from $5k to $150k; every deal's history ends at its current stage; a new database is seeded on startup and an existing one is not |
| `backend/tests/test_errors.py` | 404, 422 and unexpected 500 bodies all have the documented `{ "detail": ... }` shape, and the 500 is logged; the test reset route is absent without `ACCOUNTABLE_TEST=1` |
| `backend/tests/test_hosts.py` | Requests addressed to `127.0.0.1`, `localhost` or `[::1]`, with or without a port, are answered; any other `Host` header, including an empty one, gets a 400 with the `{ "detail": ... }` shape and changes nothing |
| `backend/tests/test_performance.py` | With the large data set (about 1,000 organizations, 5,000 contacts, 2,000 deals, 20,000 activities): each table's list call with search and sort, the dashboard, the pipeline, and an organization timeline answer within 300 ms (R45) |

### Frontend unit tests (Vitest, `frontend/src/`)

| File | What it proves |
|---|---|
| `frontend/src/lib/format.test.ts` | `$12,500`; `$950`, `$12.5k`, `$1.2M` abbreviations; dates and times in local time; percentages |
| `frontend/src/lib/pipelineTotals.test.ts` | Column and open totals from cards; Won and Lost excluded from open totals; rounding matches the backend |
| `frontend/src/lib/pipelineMove.test.ts` | Moving a card within and across columns updates order, stage and probability in the cached board; rollback restores it exactly |
| `frontend/src/lib/deleteWording.test.ts` | The wording for each record type, singular and plural, with zero-count sentences left out |
| `frontend/src/lib/useUrlState.test.ts` | Search, sort, filter and page round-trip through the query string |
| `frontend/src/api/client.test.ts` | A 422 becomes field errors; a network failure becomes "Couldn't reach the server. Is Accountable still running?" |
| `frontend/src/features/deals/DealForm.test.tsx` | Changing the stage resets the probability; Won or Lost sets today's close date; a hand-set probability stays until the stage changes; required fields show errors on Save; value must be a whole number, 0 or more |
| `frontend/src/features/contacts/ContactForm.test.tsx` | Names required, email checked, Lead by default, organization prefilled when opened from an organization |
| `frontend/src/features/activities/ActivityForm.test.tsx` | Contact or deal required; Note and now by default; deal prefilled from a deal page |
| `frontend/src/components/Timeline.test.tsx` | Activity and stage-change entries ("Deal created at New", "Moved from Proposal to Negotiation"); the linked record shown only when it isn't the current page; overdue and due-soon follow-up badges; the checkbox calls the mutation; Show more loads the next page |
| `frontend/src/components/Badge.test.tsx` | Every stage, status and Late badge carries its word and the colors from the spec |
| `frontend/src/components/RecordDialog.test.tsx` | Escape closes an untouched dialog, and asks first when something was typed |
| `frontend/src/components/ErrorState.test.tsx` | A 404 shows "not found" with a link back; another failure shows "couldn't load" and Retry refetches; a page that throws while rendering shows `ErrorState`, not a blank screen |

### End-to-end tests (Playwright, `e2e/tests/`, Chrome, and Edge where installed)

Every test fails on a console error or warning, or on a request that leaves 127.0.0.1.

| File | What it proves |
|---|---|
| `e2e/tests/smoke.spec.ts` | The app opens on the dashboard; every section shows sample data; the sidebar marks the current section; record URLs survive a refresh and Back (SC1, R1, R2, R46, R47) |
| `e2e/tests/organizations.spec.ts` | Add, search, sort, edit, delete, each still right after a refresh; the record page lists contacts, deals and the timeline of both; "Add contact" there starts with the organization picked; deleting shows the real counts, keeps the contacts with no organization and removes the deals (SC2, SC3, R15 to R19) |
| `e2e/tests/contacts.spec.ts` | Add a lead, a qualified contact and a customer; search, sort, edit, delete; the status filter; filter and search survive a refresh; the contact page shows the organization and timeline (SC2, SC3) |
| `e2e/tests/deals.spec.ts` | Add, search, sort, edit, delete; the Open, Won and Lost filter; a late deal shows its Late badge; the stage control on the deal page moves it and adds a timeline entry; opening a deleted deal's URL shows "not found" with a link back to Deals (SC2, R9, R21) |
| `e2e/tests/pipeline.spec.ts` | Drag a card to another column: stage and probability change on the board and in the deals list, column and open totals change before the server replies, and it holds after a refresh. Drag within a column, higher and lower: the place holds after a refresh. Drag to Won: close date is today and the card leaves the open totals. Add a deal in a column: it starts at that stage at the bottom. Late cards stand out. Keyboard move. A refused move rolls back with an error message (SC4, R26 to R32) |
| `e2e/tests/activities.spec.ts` | Log an activity with a follow-up on a deal: it shows in the deal's and the main contact's timelines, newest first, and on the dashboard; mark it done and it leaves the dashboard; edit and delete it; a stage change shows in the timeline and in recent activity (SC5, R22 to R25) |
| `e2e/tests/dashboard.spec.ts` | Tile figures match `/api/dashboard`; marking a deal won raises "Won this month" and the current month's chart point without a reload; a new follow-up appears in the right group; each chart has a tooltip and a working "View as table" (SC6, SC7, R33 to R40) |

### Checks outside `npm test`

| Check | How |
|---|---|
| One command (SC1) | On a fresh clone, `npm run dev` installs, starts and opens the dashboard with sample data |
| Reset (R42) | `npm run seed` refuses while the app runs, and restores the sample data when it doesn't |
| Speed in the browser (R45, SC9) | With `npm run seed -- --large`: tables render within 100 ms of their data, the dashboard within 1 second, and drags keep up with the mouse, measured with Playwright traces |
| Look (SC7) | Screenshots of every screen compared with `docs/mockups/a-harbor.html` and the brand skill |
| The walkthrough (SC8) | Every section and action used by hand in Chrome as a salesperson would, every screen checked by eye, the console clear |
