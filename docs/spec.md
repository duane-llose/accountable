# Spec: Accountable

This file describes Accountable as it stands today: the problem it solves, what it does and how it's built. It is the authority on how the product behaves. A change edits this file on its own branch, so that once the change is merged, this file describes the product with that change in it. Each change's intent and plan are kept in `docs/changes/<branch name>/` as a record of that change.

The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`) and the [visual design](#visual-design) below. The chosen mockup, `docs/mockups/a-harbor.html`, shows the dashboard and pipeline as this spec describes them.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

**Who uses it:** one salesperson at a small B2B company that sells software and services, using Accountable on their own computer every day. The rest of the sales team joins later. No other systems are involved.

**Five sections:**

| Section | What it's for |
|---|---|
| Dashboard | The landing page: how sales are going at a glance, and the follow-ups coming up or overdue |
| Organizations | The companies we do business with, each with its contacts, its deals and a combined timeline |
| Contacts | The people we deal with, including leads and customers, each with a timeline |
| Deals | The potential sales, each with its stage, value, close date and timeline |
| Pipeline | The deals as cards on a board, one column per stage, moved by dragging |

**Four kinds of record:**

- **Organization:** a company we do business with. It has many contacts and many deals.
- **Contact:** a person we deal with, optionally at an organization (some leads are individuals), with a status of lead, qualified or customer. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal:** a potential sale, with an organization (required), an optional main contact, a stage, a value in US dollars, a probability of close and an expected or actual close date. The stages are New, Qualified, Proposal, Negotiation, Won and Lost.
- **Activity:** a note, call or email with a contact, a deal or both, optionally with a follow-up date that shows on the dashboard until it's marked done.

The requirements below say exactly how each of these behaves.

## Constraints

- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use (R47, decision 4).
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before (R41).
- One documented command resets the data to the sample data (R42).
- It works in the current versions of Google Chrome and Microsoft Edge (R46).
- It stays fast with up to about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities: pages open, and searches and sorting respond, with no noticeable wait (R45).
- It is light mode only, designed for a laptop or desktop screen (R3).

## Decisions

These are choices the product makes where the problem alone doesn't settle the answer. Each stands as built, and a change that alters one edits it here.

1. **Six stages, five brand colors.** The brand gives five colors for things side by side, and the pipeline has six stages. The four open stages use Sea Green, Marigold, Coral and Cerulean, in the brand's order. Won uses Midnight and Lost uses Sea Mist, so the closed columns look settled. Raspberry stays free for alerts, such as late deals and overdue follow-ups.
2. **The brand colors fail contrast in places.**
   - Sea Green, Marigold and Coral are below 3:1 on white, so they can't be used as text, thin chart lines or small marks.
   - White text on Cerulean (3.96:1) or Raspberry (3.62:1) is below the 4.5:1 that small text needs.
   - So the bright colors fill surfaces such as badges, pills, bars and buttons with Midnight text. Darker shades defined in this spec are used for text, chart lines and the white-text buttons. The palette tables below give the values.
3. **Fonts and no internet.** The brand fonts come from Google Fonts, but the app works offline. The fonts are installed as npm packages (`@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono`) and bundled with the app, so they never load from Google.
4. **"One command" on a fresh computer.**
   - Node and uv have to be installed once by hand. `docs/STATUS.md` lists them as prerequisites.
   - `npm run dev` runs a small Node script with no dependencies of its own. The script installs anything missing (`npm install`, `uv sync`), then starts both servers and opens the browser on the dashboard.
5. **The Won and Lost columns would grow forever.** With 2,000 deals, most of them closed, the board would get slow and hard to use.
   - The Won and Lost columns show only the deals closed in the last 90 days, with a note and a link to the full list in Deals.
   - Each closed column's totals cover the cards it shows.
   - The open columns show every open deal.
6. **The funnel needs stage history.** "How much value reaches each stage" can't be worked out from each deal's current stage, because a lost deal doesn't record how far it got.
   - Every stage change is stored in its own table, `stage_changes`, which also supplies the "Moved from X to Y" timeline entries.
   - The funnel covers deals created in the last 12 months. A deal counts toward a stage if it ever reached that stage or a later one. Lost doesn't count as later.
7. **Stage-change entries are not activities.** They are created by the system, can't be edited or deleted on their own, and are deleted with their deal. They appear in timelines and in recent activity next to activities, with their own look.
8. **Where a follow-up is marked done.** In both places: a checkbox on the dashboard's follow-up list and another on the activity in any timeline.
9. **An activity's links are fixed when it's logged.** If a deal's main contact changes later, the deal's earlier activities stay linked to the contact they had. An activity logged on a contact isn't linked to any deal automatically, but its form lets you pick one.
10. **A deal's main contact.** The main contact picker lists the contacts at the deal's organization, plus contacts with no organization. The backend accepts any contact, so a contact who later moves to another organization doesn't break the deal.
11. **A deal reopened from Won or Lost.** If a deal moves back to an open stage, it takes that stage's probability, and its close date stays as it was until it's edited.
12. **No undo when a card is dragged to Won or Lost.** A wrong drop is fixed by dragging the card back, and both moves stay in the timeline. The close date has to be corrected by hand.
13. **Money is always shown with its currency.**
   - Amounts are shown as `$12,500`, with the dollar sign. Charts and tiles abbreviate to `$12.5k`.
   - Value columns and form fields are labeled "Value (USD)".
   - The API carries money in cents (`value_cents`, `expected_cents`), and the UI shows whole dollars.
14. **Today.** "Today" means the date on the computer running the app, both for close dates and for whether a deal or follow-up is late. The tests set the date themselves.
15. **Sample dates are relative to the reset.** The sample data is placed around the day it's created. Months later without a reset, the follow-ups in it will all be overdue. `npm run seed` brings it back up to date.

## Requirements

Each requirement has an ID so tests and status notes can refer to it.

### Navigation and layout

- **R1** A sidebar on the left links to the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. The current section is highlighted. The dashboard is at `/` and the app opens on it.
- **R2** Every record page has its own URL, so a refresh or the browser's back button returns to the same place: `/organizations/:id`, `/contacts/:id` and `/deals/:id`. An unknown address shows a "Page not found" page inside the app's layout, and a page that fails to draw shows the app's own "Something went wrong" page, never the router's developer page.
- **R3** The layout is designed for screens 1280px wide and up. It still works down to 1024px.

### Tables (Organizations, Contacts, Deals)

- **R4** Each table has a search box, columns that sort when their heading is clicked, an Add button, and edit and delete actions on every row. Clicking a row's name opens its record page.
- **R5** Search matches any part of the fields below, ignoring case, and updates as you type, about 200 ms after the last key:
  - organizations: name, website, industry
  - contacts: first name, last name, email, job title, organization name
  - deals: name, organization name, main contact name

  A search of several words finds the records where every word matches one of those fields, so "Nadia Kerr" finds the contact whose first name is Nadia and last name is Kerr.
- **R6** Clicking a column heading sorts by it: ascending, then descending. The default sort is by name for organizations and contacts, and by close date for deals.
- **R7** Each table shows 50 rows a page, with page controls and a row count ("1–50 of 4,812"). Searching, sorting and paging are done on the server.
- **R8** The table columns are:
  - **Organizations:** Name, Industry, Website, Contacts (count), Open deals (count), Open pipeline (USD).
  - **Contacts:** Name, Organization, Job title, Status, Email, Phone. The Contacts table also has a status filter: All, Lead, Qualified or Customer.
  - **Deals:** Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date. The Deals table also has a filter: All, Open, Won or Lost.
- **R9** A deal still open after its close date is late. Its close date is shown in Raspberry text with a "Late" badge, in the Deals table and on its pipeline card.
- **R10** Search, sort, filter and page are kept in the URL's query string, so a refresh keeps them.

### Forms

- **R11** Records are added and edited in a dialog. The same form is used for adding and editing. Required fields are marked, and errors show under each field when Save is clicked.
- **R12** The fields of each record are:
  - **Organization:** name (required), website, industry (pick from the list or type a new one), notes.
  - **Contact:** first name (required), last name (required), email (must be valid if given), phone, job title, organization (optional, searchable picker), status (required, Lead by default).
  - **Deal:**
    - name (required)
    - organization (required, searchable picker)
    - main contact (optional, picker as in decision 10)
    - stage (required, New by default)
    - value in USD (required, whole dollars, 0 or more)
    - probability (0 to 100; filled with the stage's probability, and editable)
    - close date (required)
  - **Activity:** type (Note, Call or Email; Note by default), contact and/or deal (at least one), description (required), when it happened (date and time, now by default), follow-up date (optional).
- **R13** In the deal form, changing the stage resets the probability to that stage's probability. Choosing Won or Lost sets the close date to today. Both can then be changed by hand.
- **R14** A record opened from another record's page starts with that record filled in. For example, "Add contact" on an organization's page picks that organization.

### Deleting

- **R15** Delete always asks first, in a dialog that names the record and says what will happen to linked records, with real counts:
  - **Organization:** "Its 4 contacts will be kept, with no organization. Its 3 deals will be deleted, with 12 activities linked only to them."
  - **Contact:** "Their 2 deals will be kept, with no main contact. 9 activities linked only to them will be deleted."
  - **Deal:** "8 activities linked only to this deal will be deleted. Activities also linked to a contact are kept."
  - **Activity:** "This activity will be deleted."

  When a count is zero, its sentence is left out.
- **R16** The delete rules, carried out in a single transaction:
  - Deleting an organization sets its contacts' organization to none and deletes its deals.
  - Deleting a contact sets its deals' main contact to none.
  - Deleting a deal also deletes its stage changes.
  - After any delete, activities linked to neither a contact nor a deal are deleted.
- **R17** After a record is deleted from its own page, the app goes back to that record's table.

### Record pages

- **R18** Every record page has a header with the record's name, its key facts and Edit and Delete buttons, and a timeline beside the details.
- **R19** The organization page shows:
  - its details (website as a link that opens in a new tab, industry and notes)
  - a list of its contacts, with an Add contact button
  - a list of its deals with their stages and values, with an Add deal button
  - a timeline of every activity and stage change on its contacts and deals
- **R20** The contact page shows:
  - details (organization as a link, status, email as a `mailto:` link, phone, job title)
  - their deals
  - their timeline, with a Log activity button. It holds the activities linked to them. Stage changes belong to deals, so they show on the deal's and the organization's timelines and not on the contact's; the contact's deals are listed on the same page.
- **R21** The deal page shows:
  - details (organization and main contact as links, stage, value, probability, expected revenue, close date, and a Late badge if it applies)
  - a stage control to move the deal without going to the pipeline
  - the deal's timeline, with a Log activity button
- **R22** Timelines show newest first, by when the entry happened. Each entry shows its type icon, its description, when it happened and which contact or deal it's linked to (if that isn't the page you're on). It also shows its follow-up date, with a checkbox to mark it done. Activities have Edit and Delete. Timelines load 30 entries at a time, with a "Show more" button.

### Activities and follow-ups

- **R23** An activity is linked to a contact, a deal or both. An activity logged from a deal page is linked to the deal and to its main contact, if it has one (R12 and decision 9).
- **R24** A follow-up is an activity with a follow-up date that isn't done.
  - It is **overdue** if the date is before today.
  - It is **due today** if the date is today.
  - It is **upcoming** if the date falls in the next 7 days.
- **R25** Marking a follow-up done, from the dashboard or a timeline, takes it off the dashboard right away. It can be unmarked from the timeline.

### Pipeline

- **R26** The board has six columns in this order: New, Qualified, Proposal, Negotiation, Won, Lost. Each column header shows:
  - the stage name
  - the number of deals
  - their total value
  - their expected revenue (the sum of value times probability)
- **R27** Above the columns, the board shows the open pipeline: the number of open deals, their total value and their expected revenue. Won and Lost don't count toward it.
- **R28** Each card shows:
  - the deal name
  - the organization
  - the value
  - the close date, with the Late badge if it applies (R9)
  - the main contact's name, if it has one

  Clicking a card opens the deal.
- **R29** Dragging a card works as follows:
  - Dragging a card to another column changes the deal's stage and its probability. It adds a stage change to the deal's timeline.
  - Dropping on Won or Lost also sets the close date to today.
  - A card can be dropped at any position in any column, including its own, and it stays there after a refresh.
  - Totals update the moment the card lands, before the server replies. If the server refuses, the card goes back and an error message appears.
- **R30** Each column ends with an Add deal button that opens the deal form at that stage. The new deal is placed at the bottom of the column, where the button is.
- **R31** Cards can also be moved with the keyboard: Space to pick up, the arrow keys to move, Space to drop and Escape to cancel.
- **R32** The Won and Lost columns show the deals closed in the last 90 days (decision 5), with a "See all in Deals" link.

### Dashboard

- **R33** The dashboard's header shows today's date and two buttons: Log activity (the activity form, with the contact and deal to pick) and Add deal. Below it, four tiles:
  - **Open pipeline**: the total value of open deals, with their count.
  - **Expected revenue**: the open deals' value times their probability.
  - **Won this month**: the value won so far this month, with the number of deals and last month's total. A month-to-date figure isn't compared as a percentage, since early in the month it always looks like a drop.
  - **Follow-ups due**: the number overdue, in Raspberry text when it is above zero, with the numbers due today and in the next 7 days.
- **R34** **Revenue won by month**: a line chart covering the last 12 months, ending with the current month. Won deals are counted in the month of their close date. The current month is drawn with a dashed segment and labeled "so far", and the highest month is labeled with its value.
- **R35** **Deals won by month**: a bar chart of the number of deals won, for the same 12 months. The current month's bar is lighter, since the month isn't over, and the highest months and the current month are labeled with their counts.
- **R36** **Open pipeline by stage**: one horizontal bar split into the four open stages, each segment sized by its total value. Under the bar, each stage shows its color, name, number of deals, value and expected revenue. Clicking a stage opens the pipeline. Below that, two figures: the number and value of late open deals, and the value of open deals expected to close this month.
- **R37** **Sales funnel**: one bar for each stage, New through Won, showing the value of deals that reached that stage (decision 6). The bars get narrower toward Won. Each row has the stage name on the left, a centred bar, and on the right its value and number of deals, with the share of the previous stage's value that reached it ("77% of previous").
- **R38** **Follow-ups**: grouped under Overdue, Due today and Next 7 days, each heading with its count. Each row has a checkbox to mark it done, its description, a link to its deal or contact with the activity's type icon, and its date as a badge. Past about 12 rows the list scrolls, so long lists don't stretch the page.
- **R39** **Recent activity**: the 7 newest activities and stage changes. Each shows its type icon, a title ("Call with Nadia Kerr" or "Moved from Proposal to Negotiation"), the deal or contact it's linked to as a link, the first line of its description and when it happened.
- **R40** Every chart has a hover tooltip with exact figures (on the revenue chart, the month, its revenue and its number of deals) and a "View as table" toggle. Figures update after any change without a refresh.

### Data, commands and quality

- **R41** All data is kept in a SQLite file, `data/accountable.db`. When the backend starts and the file doesn't exist, it is created and filled with the sample data.
- **R42** `npm run seed` replaces the data with fresh sample data. It refuses to run while the app is running (it checks whether the backend's port is in use), to avoid a half-reset database.
- **R43** Sample data:
  - It is generated from a fixed random seed, with dates set around the day it runs. All names are made up, with no real companies or people.
  - It contains about 30 organizations across 8 industries, 120 contacts and 80 deals.
  - Contacts:
    - about 40% leads, 25% qualified and 35% customers
    - mostly managers and directors
    - a few with no organization
  - Deals:
    - worth $5k to $150k
    - at every stage
    - won and lost across each of the past 12 months
    - open deals expected to close in the next 4 months
    - 5 open deals already late
  - Activities:
    - about 400, mostly linked to a contact and a deal
    - follow-ups: 4 overdue, 2 due today and 6 in the next 7 days
  - Each deal has a full stage history, so the funnel and timelines look real.
- **R44** A larger data set, at the scale in [Constraints](#constraints), can be generated for performance checks: `npm run seed -- --large`. It is the same code with bigger numbers.
- **R45** Performance, with the large data set on an ordinary laptop:
  - every API call in normal use answers within 300 ms
  - table pages render within 100 ms of their data arriving
  - the dashboard loads within 1 second
  - a drag on the pipeline responds within one frame
- **R46** The app works in current Chrome and Edge, with no errors or warnings in the console.
- **R47** The app never needs the internet: no fonts, scripts or images are loaded from other sites.
- **R48** The interface text follows the brand's tone: plain business English, short labels, no jargon, no exclamation marks and no emojis.
- **R49** `npm run check` gates every change: formatting, lint, a cyclomatic complexity of at most 15 per function, types, no secrets in the repo, and every test suite with at least 80% unit test coverage. It fails if any of them fails.
- **R50** Hooks hold the gate between full checks. A git pre-commit hook formats the staged files and refuses the commit on a lint, type or secret finding, without running the tests. For the coding agent, `npm run check:quick` runs when it finishes a turn and sends any failure back to it, once per turn, and no agent tool may edit `.env`.
- **R51** GitHub Actions runs the same gate on every push to any branch: gitleaks over the whole history first, so a leaked secret fails the run at once, then `npm run check`. It needs no secrets.

## Design

### Architecture

```
browser  --(JSON over /api)-->  FastAPI backend  --(SQLAlchemy Core)-->  data/accountable.db
React + Vite dev server proxies /api to the backend
```

- The backend runs on `127.0.0.1:8000` and the frontend on `127.0.0.1:5173`. Vite proxies `/api` to the backend, so the browser only ever talks to one origin.
- Both servers listen only on 127.0.0.1, so nothing is reachable from other computers.
- The backend answers only requests addressed to `127.0.0.1`, `localhost` or `[::1]` (by their `Host` header) and refuses others with a 400. This stops a web page that points its own domain at 127.0.0.1 (DNS rebinding) from reading or changing the data through the browser.
- The backend holds all the business rules: delete rules, probabilities, close dates, stage history and positions. The frontend displays data and never works out rules of its own, except for the instant pipeline totals (R29), which use the same formula.

### Repository layout

```
package.json            root scripts; frontend/ and e2e/ as workspaces
pyproject.toml, uv.lock backend dependencies
scripts/dev.mjs         first-run install, then starts both servers (decision 4)
scripts/seed.mjs        refuses while the backend's port is in use, then runs the backend seed
scripts/test.mjs        every suite, then a summary (see Commands)
scripts/check.mjs       every check and suite, then a summary (see Commands)
scripts/steps.mjs       runs steps and summarizes them, and lists the test suites
.gitleaks.toml          gitleaks' default rules, skipping git-ignored files
lefthook.yml            the git pre-commit hook (R50); `npm install` installs it
.github/workflows/ci.yml  CI on every push (R51)
.claude/settings.json   the coding agent's hooks (R50), with their scripts in .claude/hooks/
scripts/gen-api.mjs     writes the OpenAPI schema and generates frontend/src/api/schema.d.ts
scripts/lib.mjs         small helpers the scripts share (Node built-ins only)
backend/
  accountable/
    main.py             FastAPI app, routers, Host check, startup (create and seed if new)
    db.py               engine, metadata, tables, indexes, SQLite pragmas
    deps.py             one connection and transaction per request
    errors.py           the { detail } and { detail, errors } error shapes
    rules.py            stages, probabilities, statuses, activity types, late, open, expected revenue
    schemas.py          Pydantic request and response models
    services/           organizations, contacts, deals, activities, timeline, pipeline,
                        dashboard, search_options, cleanup (unlinked activities), common
    routers/            one per resource, thin: validate, call the service, return;
                        testing.py is registered only when ACCOUNTABLE_TEST=1
    seed.py, seed_names.py  sample and large data generation, made-up names
    clock.py            today() and now(), so tests can fix the date
  tests/
frontend/
  src/
    app/                router, layout, sidebar, query client
    api/                typed fetch client, generated schema types, query keys, TanStack Query hooks
    features/           dashboard, organizations, contacts, deals, pipeline, activities,
                        records (shared record-page parts), errors (not found, error page)
    components/         DataTable, RecordDialog, ConfirmDelete, Timeline, TipLayer, Money, Badge, ...
    lib/                formatting, delete wording, pipeline totals and moves, URL state, stages
    styles/             tokens.css, global.css, components.css
    test/               Vitest setup and render helpers
e2e/
  playwright.config.ts
  fixtures.ts, helpers/
  tests/
data/                   accountable.db (ignored by git)
```

### Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data, caching, optimistic updates | TanStack Query |
| Tables | TanStack Table (server-side mode) |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Charts | Recharts |
| Dialogs, menus, popovers, comboboxes, checkboxes | Radix UI primitives |
| Forms and validation | React Hook Form with Zod |
| Icons | lucide-react |
| Messages ("Deal saved") | Sonner |
| Fonts | Fontsource packages (decision 3) |
| Running both servers | concurrently |
| Backend | FastAPI, Uvicorn, SQLAlchemy Core, Pydantic |
| Tests | Vitest with Testing Library, pytest with FastAPI's TestClient, Playwright Test |
| Coverage | Vitest's v8 coverage, pytest-cov |
| Formatting and lint | Prettier, ESLint (typescript-eslint, React Hooks, jsx-a11y), ruff |
| Type checks | tsc, ty |
| Secrets | gitleaks |

Dates are input with the browser's own date and time fields, which work well in Chrome and Edge. Money and dates are formatted with `Intl`.

### Data model

All tables have an integer `id` primary key and `created_at` and `updated_at` timestamps. Times are stored in UTC and shown in the computer's local time. Dates without a time, such as close and follow-up dates, are stored as `YYYY-MM-DD`. SQLite runs with `foreign_keys=ON` and WAL mode.

**organizations**

| Column | Type | Notes |
|---|---|---|
| name | text, required | |
| website | text | |
| industry | text | |
| notes | text | |

**contacts**

| Column | Type | Notes |
|---|---|---|
| first_name, last_name | text, required | |
| email, phone, job_title | text | |
| organization_id | FK organizations, nullable | `ON DELETE SET NULL` |
| status | text, required | `lead`, `qualified` or `customer` (check constraint) |

**deals**

| Column | Type | Notes |
|---|---|---|
| name | text, required | |
| organization_id | FK organizations, required | `ON DELETE CASCADE` |
| contact_id | FK contacts, nullable | main contact, `ON DELETE SET NULL` |
| stage | text, required | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| value_cents | integer, required | 0 or more; whole dollars in the UI |
| probability | integer, required | 0 to 100 |
| close_date | date, required | expected, or actual once closed |
| position | real, required | order within the stage's column |

**activities**

| Column | Type | Notes |
|---|---|---|
| type | text, required | `note`, `call` or `email` |
| contact_id | FK contacts, nullable | `ON DELETE SET NULL` |
| deal_id | FK deals, nullable | `ON DELETE SET NULL` |
| description | text, required | |
| occurred_at | datetime, required | |
| follow_up_date | date, nullable | |
| follow_up_done | boolean, required | false by default |

There is a check constraint that `contact_id` or `deal_id` is set. Because a delete can leave both empty for a moment, the delete service first removes the activities that would be left with no links, then deletes the record, all in one transaction (R16).

**stage_changes**

| Column | Type | Notes |
|---|---|---|
| deal_id | FK deals, required | `ON DELETE CASCADE` |
| from_stage | text, nullable | none when the deal is created |
| to_stage | text, required | |
| changed_at | datetime, required | |

A deal's creation is stored as a stage change with no `from_stage`, and the timeline shows it as "Deal created at New". Every later stage change is shown as "Moved from Proposal to Negotiation".

**Indexes**

- `contacts(organization_id)`, `contacts(status)`, `contacts(last_name, first_name)`
- `deals(organization_id)`, `deals(contact_id)`, `deals(stage, position)`, `deals(close_date)`
- `activities(contact_id, occurred_at)`, `activities(deal_id, occurred_at)`, `activities(follow_up_date) WHERE follow_up_done = 0`
- `stage_changes(deal_id, changed_at)`
- `organizations(name)`

At the intended scale, searching with `LIKE '%term%'` over these tables is fast enough without full-text search.

### Business rules in the backend

- **Stage probabilities:** New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0. They are defined in one place in the backend and served to the frontend from `GET /api/meta`, which also lists the stages, statuses, activity types and known industries.
- **Changing stage**, whether from a form, the deal page's stage control or a pipeline drag, goes through one service function. It:
  - sets the new stage
  - sets the stage's probability, unless the request also sets a probability by hand at the same time (from the deal form)
  - sets the close date to today if the new stage is Won or Lost
  - adds a `stage_changes` row
- **Positions:**
  - A dropped card's position is halfway between its new neighbours' positions.
  - At the top of a column, it is the top card's position minus 1024. At the bottom, it is the bottom card's position plus 1024.
  - If two neighbours end up closer than 1e-6, the whole column is renumbered in steps of 1024, in the same transaction.
  - New deals go to the bottom of their column.
- **Late:** the stage is open and `close_date < today`. This is computed when queried, never stored.
- **Expected revenue:** `value_cents * probability / 100`, rounded to the nearest dollar for display.

### API

All under `/api`, JSON in and out. Every list call returns `{ "items": [...], "total": n }`. Errors return `{ "detail": "..." }` with a clear message. A 422 response includes errors for each field, which the forms show under the field.

| Method and path | Purpose |
|---|---|
| `GET /meta` | Stages with probabilities, statuses, activity types, industries |
| `GET /organizations?search&sort&order&page&page_size` | Organizations table, with counts and open pipeline |
| `POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | Create, read (with its contacts and deals), update, delete |
| `GET /organizations/{id}/delete-impact` | Counts for the delete warning |
| `GET /organizations/{id}/timeline?before&limit` | Timeline of activities and stage changes |
| `GET /contacts?search&status&sort&order&page&page_size` | Contacts table |
| `POST /contacts`, `GET/PATCH/DELETE /contacts/{id}`, `GET /contacts/{id}/delete-impact`, `GET /contacts/{id}/timeline` | As above |
| `GET /deals?search&state&sort&order&page&page_size` | Deals table (`state` is open, won or lost) |
| `POST /deals`, `GET/PATCH/DELETE /deals/{id}`, `GET /deals/{id}/delete-impact`, `GET /deals/{id}/timeline` | As above |
| `POST /deals/{id}/move` | Body `{ stage, before_id?, after_id? }`. Changes stage and position, and returns the deal |
| `GET /pipeline` | Columns with cards and totals, plus the open totals (R26 to R32) |
| `POST /activities`, `PATCH/DELETE /activities/{id}` | Log, edit (including marking a follow-up done) and delete activities |
| `GET /follow-ups` | Overdue, due today and next 7 days, not done |
| `GET /dashboard` | Tiles, 12 monthly points, open pipeline by stage, late open deals, value closing this month, funnel, recent activity |
| `GET /search-options/{organizations,contacts}?q` | The first 20 matches for the form pickers |

The timeline is paged with a cursor: `before` is the `occurred_at` and id of the last entry shown. This keeps paging fast at 20,000 activities. Every dashboard figure is computed with SQL aggregates, so the full data is never loaded into Python.

### Frontend behavior

- TanStack Query caches each call. Every change invalidates the queries it affects, so the tables, record pages, pipeline and dashboard always show current figures without a refresh (R40). For example, saving a deal refreshes deals, pipeline, dashboard and the related organization and contact.
- The pipeline move is optimistic: the card and totals move at once, the call is sent, and on failure the board rolls back and shows an error message (R29).
- Loading states use skeletons shaped like the content, never a blank page or a spinner over the whole screen. Empty states say what's missing and offer the Add button ("No deals yet. Add a deal").
- Messages confirm saves and deletes in a few words, such as "Deal saved" and "Contact deleted".
- Every control can be reached with the keyboard, and the focus ring is visible.

### Visual design

The reference is mockup A, Harbor: `docs/mockups/a-harbor.html`, with its screenshot `a-harbor.png`. Mockups B and C in the same folder were the alternatives that were not chosen. The mockup's sample figures are illustrations, and the build follows this section where they differ.

#### Palette and tokens

All colors live as CSS custom properties in `tokens.css`, and nothing else in the code uses raw hex values.

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels, cards, table, dialogs |
| `--ink` | `#073B4C` Midnight | Headings, body text |
| `--ink-muted` | `#4F6E78` | Secondary text, table headings, axis labels (5.5:1 on white) |
| `--sunken` | `#E4EBED` | Pipeline column background, row hover, input background |
| `--line` | `#E1E8EA` | Chart grid lines and row dividers only |
| `--sea-green` | `#06D6A0` | Primary buttons, current section, New stage, customer status (Midnight text) |
| `--marigold` | `#FFC145` | Qualified stage and qualified status (Midnight text) |
| `--coral` | `#F78C6B` | Proposal stage (Midnight text) |
| `--cerulean` | `#118AB2` | Negotiation stage in charts, the revenue line, drop marker, focus ring |
| `--raspberry` | `#EF476F` | Alerts: Late, overdue (as a fill) |
| `--sea-mist` | `#CDD8DB` | Lost stage, lead status (Midnight text) |

Darker shades for text and fine lines (decision 2) are each 4.5:1 or better on white:

| Token | Value | Use |
|---|---|---|
| `--sea-green-text` | `#047A5C` | Positive changes ("+12% on last month") |
| `--marigold-text` | `#8A5B00` | Warnings, when text is needed |
| `--coral-text` | `#A8411C` | Rarely needed; kept for completeness |
| `--cerulean-text` | `#0E6F8F` | Links, Negotiation badge background with white text |
| `--raspberry-text` | `#C42752` | Late dates, overdue counts, delete button background with white text |

Chart colors were run through the dataviz palette validator against white:

- The open stages use `#05A57B`, `#E0A21F`, `#E25A3F` and `#118AB2` in that order. These are deeper shades of Sea Green, Marigold, Coral and Cerulean.
- They pass every check: lightness, chroma, colour-blind separation and the normal-vision floor.
- The Marigold shade is below 3:1 against white, so the stage segments it colors always carry visible labels.
- The brand's own Marigold and Coral sit too close together for a chart, so the Coral used in charts is shifted slightly toward red.
- The revenue line is Cerulean (`#118AB2`, 4:1 on white). The deals-won bars use the deep Sea Green (`#05A57B`). In the funnel, New to Negotiation use the four stage shades and Won uses Midnight.

#### Type

- Instrument Sans for everything, with the following sizes and weights:
  - page titles 28/36 semibold
  - section and panel titles 16/24 semibold
  - body and table text 14/20 regular
  - labels and badges 12/16 medium
- JetBrains Mono, with tabular figures, for money, counts, percentages, dates in tables and IDs. Numbers in tables are right-aligned, so their digits line up.
- Instrument Serif appears in one place only: the sidebar's small "Sales CRM" caption under the wordmark. It is never used for data.

#### Layout

- **Sidebar:**
  - 232px wide, Midnight background, Sea Mist text and icons.
  - The wordmark "Accountable" is in Instrument Sans semibold.
  - The current section is a rounded Sea Green pill with Midnight text.
  - The foot of the sidebar shows "Local data" and the app's version, in small JetBrains Mono.
- **Main area:**
  - Content sits on the page background, with a maximum width of 1440px and 32px padding.
  - The page title, with a muted line under it (the date on the dashboard, a short hint on the pipeline), shares the top row with the page's actions on the right.
- **Panels:** white, 12px radius, no outline, and a soft shadow (`0 1px 2px rgb(7 59 76 / 6%), 0 8px 24px rgb(7 59 76 / 4%)`). There are no one-edge borders and no top rule on the page. Gradients are left out, except one subtle fill under the revenue line.
- **Buttons:**
  - Primary: Sea Green fill with Midnight text.
  - Secondary: white with Midnight text, on the panel shadow.
  - Destructive: `--raspberry-text` fill with white text.
  - All buttons have an 8px radius and are 36px tall.
- **Badges:** 999px radius pills, 12px medium text, colored as follows.

  | Badge | Fill | Text |
  |---|---|---|
  | New | Sea Green | Midnight |
  | Qualified | Marigold | Midnight |
  | Proposal | Coral | Midnight |
  | Negotiation | `--cerulean-text` | white |
  | Won | Midnight | white |
  | Lost | Sea Mist | Midnight |
  | Lead | Sea Mist | Midnight |
  | Qualified (contact) | Marigold | Midnight |
  | Customer | Sea Green | Midnight |
  | Late | `--raspberry-text` | white |

  Status is never shown by color alone: every badge carries its word. Contact statuses run from neutral to green (Lead, Qualified, Customer), and Qualified shares Marigold with the Qualified stage.

#### Screens

- **Dashboard:**
  - A 12-column grid with 20px gaps, in four rows.
  - Row 1: the four tiles, 3 columns each. Each has a label above, a big figure in JetBrains Mono 32px, and a muted line below with the counts in JetBrains Mono.
  - Row 2: revenue won by month (line, 8 columns) and deals won by month (bars, 4 columns). The line has a subtle fill under it.
  - Row 3: open pipeline by stage (6 columns) and the sales funnel (6 columns). The pipeline bar is 40px tall, with a four-column legend under it and the late and closing-this-month figures in two small sunken boxes at the bottom.
  - Row 4: follow-ups (6 columns) and recent activity (6 columns). Follow-up dates are soft badges: Raspberry tint for overdue, Marigold tint for today, neutral for later. Recent activity icons sit in 28px circles, and stage changes have an outlined circle and muted text, so activities stand out.
  - Each panel's title has a short muted note on the right, such as "Last 12 months · USD" or "Tick to mark done".
  - Charts follow the dataviz rules:
    - 2px lines
    - bars with 4px rounded ends and 2px gaps
    - faint horizontal grid lines only
    - axis labels in `--ink-muted`
    - one y-axis per chart
    - no legends where direct labels name the series
- **Tables:**
  - The search box and filters sit at the top left of the panel, and the Add button sits in the page header.
  - The column headings stay in place when the table scrolls. The sorted column shows an arrow.
  - Each row has Edit and Delete buttons at its right end. They are always visible and use small icon buttons with tooltips.
  - A thin `--line` divider separates rows.
- **Record pages:**
  - Header panel across the top.
  - Below it, two columns: details and linked records on the left (5/12), the timeline on the right (7/12).
  - Timeline entries have:
    - an icon in a 28px circle: note, call, email or stage change
    - the description
    - a muted line with the time and any linked record
    - the follow-up date as a small badge: Raspberry if overdue, Marigold if due soon
  - Stage-change entries are shorter and muted, so the activities stand out.
- **Pipeline:**
  - The header's hint reads "Drag a card to change its stage or its place in a column", with Add deal on the right.
  - The open totals sit in a slim panel above the board: open deals, total value and expected revenue in JetBrains Mono 20px, with "Won and Lost are not counted in these totals" on the right.
  - The six columns share the width equally, with 12px gaps and a minimum of 176px each, so they fit without scrolling from 1440px wide. On narrower windows the board scrolls sideways.
  - Column headers have the stage pill and the count ("14 deals") on one line, the total value in JetBrains Mono 15px under it, and "Expected $61.2k" under that. Won shows "Closed value" and Lost shows "Not counted" in its place, followed by the 90-day note and its link (R32).
  - Columns use the `--sunken` background with a 12px radius, and cards are white panels with 8px radius and a faint shadow.
  - A card has the deal name in semibold, the organization in muted text, then the value and close date on one row in JetBrains Mono, then the main contact's initials and name (or "No main contact"), with the Late badge at the end of that row when it applies. A late card's close date is in Raspberry text.
  - While a card is dragged, it tilts slightly and lifts with a larger shadow, and the drop position shows as a 2px Cerulean line between cards.
  - A colored edge is never used to mark a card.
- **Dialogs:** centred, 560px wide, white, 16px radius, with the title at the top, fields in one column, and Cancel and Save at the bottom right. Escape and Cancel close without saving, and if anything was typed, ask first.

#### Words

These follow the brand's tone (R48).

| Situation | Wording |
|---|---|
| Buttons | "Add deal", "Log activity", "Save", "Delete", "Cancel" |
| Pipeline hints | "Drag a card to change its stage or its place in a column" / "Won and Lost are not counted in these totals" / "Closed in the last 90 days · See all in Deals" |
| A deal with no main contact | "No main contact" |
| Empty dashboard follow-ups | "No follow-ups due." |
| Delete title | "Delete Larchmont Freight?" |
| Errors | "Couldn't save the deal. Check the fields marked below." / "Couldn't reach the server. Is Accountable still running?" |

### Commands

- `npm run dev`: the first-run install (decision 4), then the backend (`uv run uvicorn accountable.main:app --reload`) and Vite together through concurrently, then the browser opens at `http://127.0.0.1:5173`.
- `npm test`: typecheck and Vitest, then pytest, then typecheck and Playwright. It runs all three even when one fails, prints a summary, and exits with a failure if any of them failed. A stray `.only` counts as a failure. Vitest and pytest measure coverage, and each fails under 80% (Vitest on lines, statements, functions and branches; pytest on lines and branches together). `npm run test:unit`, `npm run test:backend` and `npm run test:e2e` run one suite each, without coverage.
- `npm run check`: every check, then `npm test`, with a summary at the end. It runs them all even when one fails, and exits with a failure if any failed:
  - Prettier and ESLint for the frontend: the recommended JavaScript, typescript-eslint, React Hooks and jsx-a11y rules, with the generated `schema.d.ts` left out
  - ruff format and ruff check for the backend, with ruff's default rules
  - ESLint's `complexity` and ruff's `C901` rules, each at a maximum cyclomatic complexity of 15 per function
  - tsc for the frontend and ty for the backend
  - gitleaks over the git history and over the files on disk. It uses the default rules and skips git-ignored files such as `.env`, `node_modules` and the database. It needs gitleaks installed.
- `npm run check:quick`: the same without the end-to-end tests.
- Hooks (R50), each skippable in an emergency (`git commit --no-verify`, or `/hooks` in Claude Code):
  - `lefthook.yml`, on `git commit`: Prettier on staged frontend files and ruff's import sorting and formatting on staged Python files, re-staging the result; then, in parallel, ESLint and ruff check on the staged files, tsc, ty, and `gitleaks protect --staged`. About 6 seconds.
  - `.claude/hooks/check-on-stop.mjs`, a Claude Code Stop hook: runs `npm run check:quick` and, if it fails, blocks the stop and hands the agent the summary and the end of each failed step's output. When the agent is already continuing because of this hook (`stop_hook_active`), it lets it stop, so it blocks at most once per turn.
  - `.claude/hooks/protect-env.mjs`, a Claude Code PreToolUse hook: refuses Edit, MultiEdit, Write and NotebookEdit on any file named `.env`, and any shell command that names a `.env` file. `.env.example` and the like stay editable.
- CI (R51), `.github/workflows/ci.yml`: one job, `check`, on Ubuntu. It installs gitleaks (a pinned release, checked against its published checksum) and runs `gitleaks git` over the full history, then installs Node 26 and the latest uv, runs `npm ci` and `uv sync --locked`, and runs `npm run check`. The end-to-end tests use the runner's own Google Chrome, and Microsoft Edge too, since the runner has it. Under `CI`, Playwright also writes an HTML report, which the job uploads with `e2e/test-results/` when the run fails.
- `npm run format`: Prettier for the frontend, and ruff's import sorting and formatting for the backend. Lines are up to 100 characters.
- `npm run seed`: resets `data/accountable.db` to fresh sample data. `npm run seed -- --large` loads the performance data set.
- `npm run gen:api`: regenerates the frontend's API types (`frontend/src/api/schema.d.ts`) from the backend's OpenAPI schema, after an API change.
- Environment variables:
  - `ACCOUNTABLE_DB` changes the database path. The tests set it to a temporary file, so they never touch `data/accountable.db`.
  - `ACCOUNTABLE_TODAY` (`YYYY-MM-DD`) fixes the date for end-to-end runs.
  - `ACCOUNTABLE_TEST=1` registers `POST /api/testing/reset`, which the end-to-end tests use to reset their database to the sample data. It is never registered otherwise.

### Testing

- **Backend (pytest)**, against a fresh temporary database each time, with `clock.today()` fixed:
  - each delete rule and its impact counts
  - stage changes: probability, close date on Won and Lost, history row, keeping a probability set by hand
  - positions and renumbering
  - search, sort and paging for each table
  - late deals and follow-up groups
  - every dashboard figure checked against hand-computed values on a small fixed data set
  - validation errors
  - a performance test: with the large data set, a list call, the dashboard and the pipeline each answer within 300 ms
- **Frontend (Vitest)**:
  - money and date formatting
  - the instant pipeline totals
  - form validation and the stage-to-probability behavior in the deal form
  - the delete dialog's wording from impact counts
  - rendering timeline entries
  - every page, the dashboard's tiles and charts, the pipeline board by keyboard and pointer, the app shell and the API hooks, against a stubbed API
- **End to end (Playwright with Chrome)**, against its own database in a temporary folder, reset to the sample data at the start of each test file, with the date fixed at 2026-06-15. The tests serve a production build (`vite build`, then `vite preview` on port 5174 with the same `/api` proxy) and their own backend on port 8001, so they run alongside `npm run dev`. Where Google Chrome isn't installed, they use Playwright's own Chromium. They cover:
  - start on the dashboard and check that sample data appears on every screen
  - add, search, sort, edit and delete for each table, then refresh and check that it held
  - filter contacts by status
  - drag a card across columns and within its column, and check the totals, the deals list and that it holds after a refresh
  - drag a card to Won, and check the close date and that it left the open totals
  - log an activity with a follow-up on a deal, and see it in the deal's and the main contact's timelines and on the dashboard; mark it done
  - delete an organization, and check the dialog's wording and the result
  - no console errors on any page during the run

  A second project in the Playwright config runs the same tests in Edge, where Edge is installed.
- **By hand**, before a change that affects the interface is called done: use every section and action it touches as a salesperson would, in a real browser, check each screen by eye against this design, and check the console for errors. Passing tests is necessary, but it isn't enough.

## Out of scope

Accountable does not have, today:

- sign-in, user accounts or several users sharing the same data, or a record of who did what
- access from any computer other than the one it runs on
- a dark mode or a layout for phones
- AI features
- email, calendar or phone integrations
- currencies other than US dollars
- reports beyond the dashboard
- tags or custom fields
- changing the pipeline stages
- importing or exporting data
- undo
- bulk actions on several rows
- saved filters
- a separate follow-ups page
- keyboard shortcuts other than those for drag and drop
