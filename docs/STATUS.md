All ten phases of `docs/changes/mvp/plan.md` are done. The app is complete against `docs/spec.md`, with the known gaps listed at the end.

## How to run

Prerequisites: Node 24 or later, and [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 itself). Nothing else, and no internet once dependencies are installed.

| Command | What it does |
|---|---|
| `npm run dev` | Installs anything missing (`npm install`, `uv sync`), starts the API on port 8000 and the app on 5173, and opens the dashboard. The first start creates `data/accountable.db` with sample data. |
| `npm run seed` | Resets the database to fresh sample data. Stop the app first; it refuses while port 8000 is in use. |
| `npm run seed -- --large` | Loads the performance data set: 1,000 organizations, 5,000 contacts, 2,000 deals, 20,000 activities. |
| `npm run check` | Prettier, ESLint, tsc, ruff, ty and gitleaks, then `npm test`. Fails if any step fails. `npm run check:quick` leaves out the end-to-end tests. Needs [gitleaks](https://github.com/gitleaks/gitleaks) installed. |
| `npm run format` | Fixes the formatting, frontend and backend. |
| `npm test` | Every suite: typecheck and Vitest, pytest, then typecheck and Playwright. It runs all three even if one fails, prints a summary, and exits 1 if any failed (a stray `.only` counts). None of them touch `data/accountable.db`. |
| `npm run gen:api` | Regenerates the frontend's API types from the backend's OpenAPI schema, after an API change. |

The first `npm test` on a new machine needs Playwright's browser: `npx playwright install chromium`.

## Done

- **Phase 1, skeleton and commands:** root `package.json` with `frontend` and `e2e` workspaces, `pyproject.toml` with uv, the FastAPI app with `{ "detail": ... }` errors (422 adds `errors` per field), the branded shell, and the commands above.
- **Phase 2, data model, CRUD and deletes:** the four tables with check constraints and indexes, `foreign_keys` and WAL on every connection; organizations, contacts and deals with search, sort, filter and paging; `change_stage()` as the single path for stage changes; activities; delete rules in one transaction with delete-impact counts; picker options.
- **Phase 3, positions, timelines, follow-ups, pipeline:** `POST /deals/{id}/move` with midpoint, top and bottom rules and renumbering; timelines with cursor paging; `GET /follow-ups`; `GET /pipeline` with the 90-day window for Won and Lost.
- **Phase 4, dashboard API, seed data and speed:** `GET /dashboard` with every figure computed in SQL; the sample and large data sets.
- **Phase 5, frontend foundations:** brand tokens and fonts, the API client with typed errors, query keys with one invalidation map, URL state for tables, and the shared components.
- **Phase 6, tables, forms and deleting:** Organizations, Contacts and Deals tables with search, sort, filters, paging and URL state; forms in dialogs with field and server errors; the delete flow with impact wording.
- **Phase 7, record pages, timelines and activities:** organization, contact and deal pages with details, linked records and a timeline; logging, editing and deleting activities; follow-up checkboxes; the deal page's stage control.
- **Phase 8, pipeline board:** six columns with totals; the open pipeline above them; drag and drop by mouse or keyboard, shown at once and rolled back with an error message if the server refuses; Add deal in each column.
- **Phase 9, dashboard:** the four tiles; revenue and deals won by month; the open pipeline by stage; the sales funnel; follow-ups by group with checkboxes; recent activity. Every chart has a tooltip with exact figures and a "View as table" toggle, and every change refreshes the dashboard without a reload.
- **Phase 10, finish and prove:**
  - Performance pass on the large data set, with these fixes:
    - Recent activity takes each kind's newest entries from its index before merging.
    - Follow-ups use the partial index of open follow-ups (dashboard query 99 ms to 24 ms).
    - Icon buttons share one tooltip layer (`TipLayer`) instead of a Radix tooltip each.
    - The pipeline's columns and cards are memoized, columns are the only drop targets, and the drop line is drawn by a card's `data-drop` attribute rather than an inserted element. Moving within a column went from redrawing all 1,392 cards on every change of place to redrawing about two.
  - A "Page not found" page for unknown addresses, and an app-level error page in place of React Router's developer page.
  - The walkthrough (SC8) of every section and action, a visual pass over every screen together, and `npm run seed` afterwards.
- **Mockup comparison:** the dashboard and pipeline, screenshotted at the mockup's width beside `docs/mockups/a-harbor.html`, then brought into line:
  - Dashboard: panels in a row share its height, soft date badges use the sans like every other badge, notes and Log activity use the file-text icon, and the revenue line sits in from the plot's edges with a dot on the labelled high point.
  - Pipeline: the mockup's column and card spacing, mono "Expected" figures, the 90-day note's link weight, the open totals' sizes, and the dragged card's tilt.
- **Docs reorganized for future changes (`harness` branch):** the MVP's `intent.md` and `plan.md` moved to `docs/changes/mvp/`. `docs/spec.md` now describes the whole product as it stands, with the problem statement, constraints and out-of-scope list brought in from the intent, its concerns recast as decisions, and the repository layout, commands and test setup brought up to date with the code. `AGENTS.md` says to read the spec first and only the current change's folder. `docs/REVIEW.md` flags code the spec doesn't describe. `AGENTS.md` points to `docs/STANDARDS.md`, and `docs/REVIEW.md` checks each change against it. No code changed.
- **Quality checks (`harness` branch):** `npm run check`, `npm run check:quick` and `npm run format` (spec R49 and Commands). Turning them on found these problems, all fixed with no rule weakened and no suppressions:
  - Formatting: Prettier reformatted 69 frontend files and ruff 34 backend files. Lines are up to 100 characters.
  - ESLint: setting state in effects (`EntityPicker`, `RecordDialog`, `SearchBox`), writing refs during render (`SearchBox`, `Board`), a variable reassigned during render (`PipelineByStage`), two functions over complexity 15 (`DealForm`, `deleteWording`), and four accessibility findings. The open pipeline's segments are now real buttons in a list, so screen readers announce them as buttons. The funnel's rows are no longer Tab stops; like the other charts, its tip shows on hover and "View as table" gives the figures. TanStack Table moved to v9, whose `useTable` works with the React Compiler rules. Three old `eslint-disable` comments went too, replaced by `useEffectEvent`.
  - ruff and ty: nested `if`s and `with`s, unused imports, `itertools.pairwise`, PEP 695 generics, new IDs read with `RETURNING` instead of a possibly empty `inserted_primary_key`, and type fixes for the sort maps, the funnel stages, the timeline entry and a test fixture.
  - A bug: after a keyboard drop on the pipeline, screen readers heard "dropped in its place" instead of the column and place. Fixed, with a test.
  - Frontend unit coverage went from 45% to 98% of statements (95% of branches), with tests for every page, the dashboard, the pipeline board, the app shell and the API hooks. Backend coverage is 96% of lines and branches.
- **Tests:** 173 pytest tests, 278 Vitest tests and 39 Playwright tests, all passing.
- **Harness, hooks (R50):** a lefthook pre-commit hook (format staged files, then lint, types and gitleaks, no tests), and two Claude Code hooks in `.claude/settings.json`: `npm run check:quick` on Stop, blocking once per turn, and a PreToolUse guard that refuses edits to `.env`. Tested by staging badly formatted, lint-failing, type-failing and secret-holding files, and by feeding sample hook events to the two scripts.
- **Harness, CI (R51):** `.github/workflows/ci.yml`, one `check` job on every push: gitleaks first, then `npm run check`, uploading the Playwright report on failure. Tested locally: the gitleaks install script (checksum and binary), the scan passing on this repo and failing on a throwaway repo with a fake token, and a `CI=1` Playwright run writing the HTML report. Not yet run on GitHub.

## Performance on the large data set

Measured on a production build in Playwright's Chromium, on a 4-core machine that had another process using about two cores throughout:

| Requirement (R45) | Target | Measured |
|---|---|---|
| API calls | 300 ms | 8 to 140 ms through the dev proxy; the dashboard usually 35 to 60 ms |
| Table pages, data to rows | 100 ms | 43 to 118 ms, mostly under 100 |
| Dashboard load | 1 s | 480 to 700 ms |
| Pipeline drag | one frame | Moving within a column keeps up with the display (median 16.7 ms frames). See the known gaps. |

## Known gaps

- **Pipeline drag on the large data set:** picking up a card and crossing into another column each cause one slow frame (50 to 130 ms here) with 1,392 cards on the board. dnd-kit redraws every draggable when the column under the pointer changes. Removing that would need cards that aren't each a dnd-kit draggable, or a windowed board.
- Google Chrome and Microsoft Edge aren't installed on the development machine, so every browser test and check ran in Playwright's Chromium. The config adds Chrome and Edge projects automatically where they're installed.
- The OpenAPI schema still names FastAPI's default `HTTPValidationError` for 422 responses, though the API returns its own `{ detail, errors }` shape.
- The production build warns about a JavaScript chunk over 500 kB (1.25 MB, 371 kB gzipped). It loads from the local machine, so this has no visible effect.

## Review findings

From the review of the `mvp` branch against `docs/REVIEW.md`.

| # | Severity | Finding | Status |
|---|---|---|---|
| 1 | Important | The backend accepts any `Host` header, so a hostile web page could use DNS rebinding to read or change the data on port 8000 | Fixed: the backend refuses any other `Host` with a 400 (`main.py`), tested in `test_hosts.py` |
| 2 | Nit | Editing an activity sends back its time rounded to the second, which can reorder entries logged in the same second | Fixed: an edit leaves the time out unless it was changed, so the stored time is kept exactly |
| 3 | Nit | Two quick pipeline moves: the first one's refresh can briefly undo the second card's optimistic place | Fixed: only the last move to finish refreshes the board (`usePipelineMove.ts`), with a unit test |
| 4 | Nit | Contact timelines leave out their deals' stage changes; the choice was only in this file, not in `spec.md` | Fixed: recorded as a decision in `spec.md` R20 |
| 5 | Nit | `plan.md` says `npm test` stops at the first failure; it runs every suite and then fails | Fixed: `plan.md` and `spec.md` now describe what `npm test` does |
| 6 | Nit | Search needs every word to match somewhere, which R5 doesn't describe | Fixed: recorded in `spec.md` R5 |

## Notes

- ESLint stays on 9, the newest version `eslint-plugin-jsx-a11y` supports. typescript-eslint can't read TypeScript 7 yet, so the root `package.json` adds TypeScript 5.9 for ESLint alone; `tsc` still uses the frontend's TypeScript 7.
- Test-only helpers live in `frontend/src/test/`, which coverage leaves out, so the 80% measures app code.
- The end-to-end tests serve a production build (`vite build`, then `vite preview` on port 5174 with the same `/api` proxy), so they run alongside `npm run dev`. Their fixture fetches local requests through Playwright, because Chromium aborts page loads with `ERR_NETWORK_CHANGED` whenever a network interface comes or goes (Docker containers restarting, a VPN).
- The API is in cents (`value_cents`, `expected_cents`); the UI shows whole dollars. Contacts' timelines show their activities; stage changes appear on deal and organization timelines.
- Tests fix the date with `ACCOUNTABLE_TODAY=2026-06-15`; `npm run dev` uses the real date.
