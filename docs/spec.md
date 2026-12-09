# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that can be built and tested. The intent stays the source of truth for *what* and *why*; this document says *how*. The stack is the one in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`).

---

## Concerns

Points where the intent was ambiguous, where two sources pulled against each other, or where the build carries a risk. **All 15 resolutions were accepted by the product owner on 2026-12-06**, and `docs/intent.md` and `docs/TECH_STACK.md` have been updated to match. This spec follows them.

| # | Concern | Resolution (accepted) |
|---|---------|---------------------|
| C1 | **Six stages, five brand colours.** The brand gives five colours for things side by side, but the pipeline has six stages. Raspberry is also the alert colour, which the late-deal marker needs. | Open stages use the four brand colours in order: New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean. Won uses Midnight, Lost uses a neutral slate (`#8FA3AA`). Raspberry is kept only for alerts: late deals, overdue follow-ups, destructive buttons. |
| C2 | **Brand colours fail contrast for small text.** Sea Green (1.9:1), Marigold (1.6:1) and Coral (2.4:1) on white are far below the 4.5:1 needed for body text. White text on Cerulean (3.96:1) and on Raspberry (3.62:1) is also below 4.5:1. | Use the bright colours as fills (bars, chips, chart series) with Midnight text. For coloured *text* on light surfaces, use darkened variants (see Design tokens), all ≥ 4.8:1. Buttons and badges with white text on Cerulean or Raspberry use semibold text at 14px or larger, or the darkened variant. |
| C3 | **No internet, but fonts come from Google Fonts.** Loading fonts from Google's CDN breaks the "works offline" constraint. | Bundle the three fonts with the `@fontsource` npm packages so they ship with the app. |
| C4 | **Manual probability and a stage change in the same save.** The intent says a hand-set probability is kept until the stage changes, but not what happens when the user edits both stage and probability in one form. | If the stage changes and the probability field was left as it was, the deal takes the new stage's usual probability. If the user also changed the probability in that same save, their value wins. Moving a card on the board always applies the usual probability. |
| C5 | **Reopening a closed deal.** Moving to Won or Lost sets the close date to today. Moving back to an open stage is not covered. | The close date is left as it is (it becomes the expected close date again). If it's in the past the deal shows as late, which prompts the user to set a new date. |
| C6 | **Main contact when organizations change.** The rule says a deal's main contact must belong to the deal's organization, but not what happens when either side moves. | Changing a deal's organization clears its main contact if they no longer match (the form warns before saving). Moving a contact to another organization clears it as main contact on deals of the old organization; the edit dialog says how many deals are affected. A deal with no organization can only have a main contact who also has no organization. |
| C7 | **Are stage-change entries activities?** The intent says activities can be edited and deleted, and that stage changes appear in the timeline "by itself". | Stage changes are stored as their own record (`deal_stage_change`), shown in the timeline and recent activity with their own icon, and can't be edited or deleted. This also keeps a reliable stage history for the funnel (C8). They are deleted with their deal. |
| C8 | **What "value reaching each stage" means for the funnel.** A deal now at Negotiation passed through Proposal; a Lost deal may have got as far as Proposal. | Each funnel step shows the total value of deals that have *reached* that stage or a later one, using the stage history. A Lost deal counts up to the furthest open stage it reached. Won is the last step. Lost is not a step; it's shown next to the funnel as a separate figure. Sample data includes stage history so the funnel looks right from the first start. |
| C9 | **Activities on a deal show in the main contact's timeline.** If the main contact changes, should old activities move with it? | It's worked out when the timeline is read, not stored: a contact's timeline shows activities on that contact plus activities on deals where they are *currently* the main contact. |
| C10 | **"Today" and time zones.** Late deals, overdue follow-ups and the 12-month window all depend on "today". | The browser and the backend run on the same computer, so "today" is the computer's local date. Dates without a time (close date, follow-up date) are stored as `YYYY-MM-DD`; the activity time is stored as a local date-time. |
| C11 | **"Money is always shown with its currency".** The `$` sign alone is shared by many currencies. | Show amounts as `$48,200` in tables and cards, and label headings and KPI tiles with USD (e.g. "Open pipeline (USD)"). Large dashboard figures may use compact form, `$1.2M`, with the full amount on hover. |
| C12 | **Search and sort with a few thousand records.** Server-side paging adds a lot of work. | Load each list in full and search, sort and filter in the browser with TanStack Table, with row virtualisation. A few thousand rows is well within this. An e2e test seeds 3,000 of each record to check it stays quick. |
| C13 | **Card order on the board.** Cards must stay where they are dropped, after a refresh. | Each deal stores a `position` (a fractional number). A drop sets it between its neighbours'. When numbers get too close the column is renumbered on the server. |
| C14 | **Sample data dates go stale.** Fixed dates would make "late" and "overdue" wrong a month later. | The seed works out every date relative to the day it runs, so a fresh seed always has deals won in recent months, deals due soon, a few late deals and some overdue follow-ups. |
| C15 | **End-to-end tests need Google Chrome installed.** | Document this in `docs/STATUS.md`. Playwright uses `channel: "chrome"`. |

---

## 1. Scope

In scope: the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), the four kinds of record, the business rules, sample data, the three npm commands and the tests described in the intent.

Out of scope (from the intent): sign-in and multiple users, dark mode, phone layouts, AI, integrations, other currencies, extra reports, tags and custom fields, editable stages, import and export.

---

## 2. Requirements

Requirement IDs are used by the tests. "Must" items are needed for the MVP to be done.

### 2.1 General

- **R-GEN-1** One command, `npm run dev`, starts the backend and frontend together and prints the URL to open. The app opens on the Dashboard.
- **R-GEN-2** On first start, if the database file doesn't exist, it is created and filled with sample data.
- **R-GEN-3** `npm run seed` deletes all data and reloads the sample data.
- **R-GEN-4** Every change is saved to the database as soon as it's made. Nothing is held only in the browser.
- **R-GEN-5** The app works with no internet connection (fonts and libraries are bundled).
- **R-GEN-6** Lists of up to 3,000 records load in under 1 second and search, sort and filter in under 100 ms on a typical laptop.
- **R-GEN-7** No errors in the browser console during normal use.

### 2.2 Tables (Organizations, Contacts, Deals)

- **R-TBL-1** Each table has a search box that matches any visible text column, case-insensitive, as the user types.
- **R-TBL-2** Clicking a column heading sorts by it; clicking again reverses; a third click clears. The sort column shows an arrow.
- **R-TBL-3** Each table has an "Add" button that opens a form in a side panel.
- **R-TBL-4** Each row has Edit and Delete actions (in a row menu). Clicking a row opens the record's page.
- **R-TBL-5** Delete opens a confirm dialog that names the record and says what happens to linked records, with counts (see R-DEL).
- **R-TBL-6** An empty search shows "No matches" with a button to clear the search.

### 2.3 Organizations

- **R-ORG-1** Fields: name (required), website, industry, notes.
- **R-ORG-2** Table columns: Name, Industry, Website, Contacts (count), Open deals (count), Open value (USD).
- **R-ORG-3** Organization page: details, its contacts (table), its deals (table), with Add contact and Add deal buttons that preset the organization.

### 2.4 Contacts

- **R-CON-1** Fields: name (required), email (validated if given), phone, job title, organization, status (lead, qualified, customer; default lead).
- **R-CON-2** Table columns: Name, Organization, Job title, Email, Phone, Status. A status filter (All, Lead, Qualified, Customer) sits next to the search box, with a count on each option.
- **R-CON-3** Contact page: details, a link to the organization, deals where they are the main contact, and a timeline (R-ACT-4). A "Log activity" button.

### 2.5 Deals

- **R-DEAL-1** Fields: name (required), organization, main contact, stage (required, default New), value in USD (required, ≥ 0), probability of close (0–100%), close date.
- **R-DEAL-2** The main contact picker lists only contacts of the selected organization (C6). It is disabled until an organization is chosen, unless contacts without an organization exist.
- **R-DEAL-3** Table columns: Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date.
- **R-DEAL-4** A late deal (open stage, close date before today) shows a Raspberry "Late" badge in the Close date cell, and the date text in dark Raspberry.
- **R-DEAL-5** Deal page: details, stage as a step indicator, links to organization and main contact, and a timeline. A "Log activity" button.

### 2.6 Business rules

- **R-RULE-1** Usual probability: New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0.
- **R-RULE-2** On a stage change, probability becomes the new stage's usual value, except as in C4.
- **R-RULE-3** On a change to Won or Lost, close date becomes today. It stays editable.
- **R-RULE-4** Every stage change creates a stage-change entry ("Moved from Proposal to Negotiation") with the time, shown in the deal timeline, the main contact's timeline and the dashboard's recent activity.
- **R-RULE-5** Expected revenue of a deal = value × probability. Won and Lost deals are left out of open totals and expected revenue.
- **R-RULE-6** Rules are enforced on the backend. The frontend repeats them only to show the result straight away.

### 2.7 Deleting

- **R-DEL-1** Organization: its contacts and deals are kept with no organization. Dialog: "3 contacts and 2 deals will be kept without an organization."
- **R-DEL-2** Contact: its activities are deleted; deals where it is the main contact are kept with no main contact. Dialog gives both counts.
- **R-DEL-3** Deal: its activities and stage-change entries are deleted. Dialog gives the count.
- **R-DEL-4** Activity: deleted after a short confirm.

### 2.8 Activities

- **R-ACT-1** Fields: type (note, call, email; required), linked to exactly one contact or one deal, description (required), date and time it happened (required, default now), follow-up date (optional), done (default false).
- **R-ACT-2** Activities can be logged from a contact page or a deal page, and edited or deleted from any timeline.
- **R-ACT-3** A follow-up can be marked done from the timeline and from the dashboard.
- **R-ACT-4** Timelines are newest first. A contact's timeline includes activities on deals where they are the main contact (C9), each labelled with the deal's name.

### 2.9 Pipeline

- **R-PIPE-1** All six stages are on the board, in order: four open-stage columns, with Won and Lost as panels in a side column (see 4.4). Each open column header shows the stage name, the number of deals, the total value and the expected revenue; Won and Lost show their count and total value.
- **R-PIPE-2** A header above the board shows total value and expected revenue of open deals.
- **R-PIPE-3** Dragging a card to another column changes its stage (and so probability and, for Won and Lost, close date). Dragging within a column changes its place. The card stays where it is dropped, after a refresh.
- **R-PIPE-4** Totals update as soon as the card is dropped (optimistic update). If the save fails, the card goes back and a message says so.
- **R-PIPE-5** Each column has a "+" button that opens the deal form with that stage preset.
- **R-PIPE-6** Cards show name, organization, value, probability and close date. Late cards show the Late badge and a Raspberry dot.
- **R-PIPE-7** A search box above the board filters cards (totals then reflect the filtered cards, and say so).

### 2.10 Dashboard

- **R-DASH-1** Key figures: Open pipeline (USD), Expected revenue (USD), Won this month (USD and count, in the greeting), Revenue won over the last 12 months, and Win rate over the last 12 months (won ÷ (won + lost) by count).
- **R-DASH-2** Line chart: revenue won per month, last 12 months including this one, by close date.
- **R-DASH-3** Bar chart: deals won (and lost) per month, same 12 months.
- **R-DASH-4** Pipeline visual: a funnel of value reaching each stage (C8), in stage colours, with Lost shown beside it.
- **R-DASH-5** Open pipeline by stage: a donut of open value per stage, with a table of value and expected revenue per stage.
- **R-DASH-6** Follow-ups: two lists, Overdue and Coming up (next 14 days), each item with type, description, related record (linked), date, and a "Done" button.
- **R-DASH-7** Recent activity: last 15 activities and stage changes, newest first, each linked to its record.
- **R-DASH-8** All figures are computed by the backend from current data and refetched whenever the dashboard is opened or data changes.

---

## 3. Architecture

```
Browser (React + Vite, :5173)  ──/api──▶  FastAPI (:8000)  ──SQLAlchemy Core──▶  SQLite file
```

- In development Vite proxies `/api` to the backend, so the browser sees one origin.
- `npm run dev` uses `concurrently` to run `uv run uvicorn backend.app.main:app --reload --port 8000` and `npm --workspace frontend run dev`.
- `npm run seed` runs `uv run python -m backend.app.seed --reset`.
- `npm test` runs backend tests (pytest), frontend tests (Vitest), then e2e (Playwright), and fails on any failure.
- The database path comes from `ACCOUNTABLE_DB` (default `data/accountable.db`, git-ignored). Tests set it to a temporary file.

### 3.1 Libraries

| Need | Library |
|------|---------|
| Routing | React Router |
| Server data, caching, optimistic updates | TanStack Query |
| Tables (search, sort, filter) | TanStack Table + TanStack Virtual |
| Forms and validation | React Hook Form + Zod |
| Dialogs, menus, select, popover, toast | Radix UI primitives |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Dates | date-fns |
| Icons | Lucide |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Backend | FastAPI, Pydantic v2, SQLAlchemy Core, Uvicorn |
| Tests | pytest + httpx, Vitest + Testing Library, `@playwright/test` |

### 3.2 Backend layout

```
backend/app/
  main.py          FastAPI app, routers, startup (create tables, seed if new)
  db.py            engine, metadata, table definitions
  schemas.py       Pydantic request/response models
  rules.py         stage probabilities, late check, close-date rule, funnel maths
  routers/         organizations.py, contacts.py, deals.py, activities.py, dashboard.py, pipeline.py
  seed.py          sample data, dates relative to today
backend/tests/
```

### 3.3 Data model

All ids are integers. Timestamps are ISO strings in local time.

**organization**: `id`, `name` (not null), `website`, `industry`, `notes`, `created_at`, `updated_at`

**contact**: `id`, `name` (not null), `email`, `phone`, `job_title`, `organization_id` (FK, `ON DELETE SET NULL`), `status` (`lead` | `qualified` | `customer`), `created_at`, `updated_at`

**deal**: `id`, `name` (not null), `organization_id` (FK, set null), `main_contact_id` (FK, set null), `stage` (`new` | `qualified` | `proposal` | `negotiation` | `won` | `lost`), `value` (integer cents, ≥ 0), `probability` (integer 0–100), `close_date` (date), `position` (real), `created_at`, `updated_at`

**activity**: `id`, `type` (`note` | `call` | `email`), `contact_id` (FK, cascade), `deal_id` (FK, cascade), check: exactly one of `contact_id`, `deal_id` is set; `description` (not null), `occurred_at` (not null), `follow_up_date`, `done` (bool, default false), `created_at`, `updated_at`

**deal_stage_change**: `id`, `deal_id` (FK, cascade), `from_stage` (null for a new deal), `to_stage`, `changed_at`

Indexes on every foreign key, on `deal(stage, position)` and on `activity(follow_up_date, done)`. SQLite foreign keys are switched on per connection (`PRAGMA foreign_keys=ON`).

Money is stored in cents to avoid rounding errors, and sent to the frontend as cents.

### 3.4 API

All under `/api`. JSON in and out. Validation errors return 422 with field messages the form can show.

| Method and path | Purpose |
|---|---|
| `GET /organizations` | All, with contact count, open deal count and open value |
| `POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | CRUD |
| `GET /organizations/{id}/delete-impact` | `{contacts, deals}` counts for the confirm dialog |
| `GET /contacts` | All, with organization name |
| `POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | CRUD. PATCH that changes organization clears mismatched main-contact links (C6) |
| `GET /contacts/{id}/delete-impact` | `{activities, deals}` |
| `GET /contacts/{id}/timeline` | Activities and stage changes, newest first (C9) |
| `GET /deals` | All, with organization and main contact names, expected revenue, `is_late` |
| `POST /deals`, `GET/PATCH/DELETE /deals/{id}` | CRUD. Applies R-RULE-2/3/4 and C4 on the server |
| `GET /deals/{id}/delete-impact` | `{activities}` |
| `GET /deals/{id}/timeline` | Activities and stage changes, newest first |
| `POST /deals/{id}/move` | `{stage, before_id?, after_id?}`: change stage and/or place on the board in one call |
| `POST /activities`, `PATCH/DELETE /activities/{id}` | CRUD, including marking done |
| `GET /dashboard` | KPIs, monthly series, funnel, stage totals, follow-ups, recent activity in one response |

### 3.5 Frontend layout

```
frontend/src/
  app/             router, query client, layout shell
  api/             typed fetch functions and TanStack Query hooks
  components/      DataTable, ConfirmDialog, SidePanel, Money, StageChip, LateBadge, Timeline, ActivityForm, KpiTile
  features/
    dashboard/  organizations/  contacts/  deals/  pipeline/
  lib/             rules.ts (mirror of stage probabilities), format.ts (money, dates)
  styles/          tokens.css, global.css
```

Routes: `/` Dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`.

---

## 4. Design

### 4.1 Design tokens

**Fonts**
- `--font-sans`: Instrument Sans, for headings, body and labels.
- `--font-serif`: Instrument Serif, used sparingly: the product name in the sidebar and the dashboard greeting line.
- `--font-mono`: JetBrains Mono, for money, percentages, counts, dates in tables, and ids. Use `font-variant-numeric: tabular-nums` so columns of numbers line up.

**Type scale** (px): 12 caption, 14 body and table, 16 lead, 20 section heading, 28 page title, 36 KPI figure. Headings weight 600, body 400.

**Colours**

| Token | Value | Use |
|---|---|---|
| `--bg` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels, cards, tables |
| `--ink` | `#073B4C` Midnight | Main text |
| `--ink-muted` | `#4A6670` | Secondary text (6.1:1 on white) |
| `--sea-green` | `#06D6A0` | Primary fills, primary button (Midnight text) |
| `--sea-green-ink` | `#037A5C` | Sea Green as text on light surfaces |
| `--marigold` | `#FFC145` | Fill |
| `--marigold-ink` | `#8A5A00` | Marigold as text |
| `--coral` | `#F78C6B` | Fill |
| `--coral-ink` | `#B5462A` | Coral as text |
| `--cerulean` | `#118AB2` | Information fill, links on hover |
| `--cerulean-ink` | `#0E7499` | Links and info text |
| `--raspberry` | `#EF476F` | Alerts: late, overdue, delete |
| `--raspberry-ink` | `#C62E55` | Alert text |
| `--slate` | `#8FA3AA` | Lost stage, disabled, chart grid |
| `--hairline` | `#E3EAEC` | Table row dividers only |

**Stage colours** (C1): New `--sea-green`, Qualified `--marigold`, Proposal `--coral`, Negotiation `--cerulean`, Won `--ink`, Lost `--slate`.

**Shape**: panels and cards have 12px radius, no outline, and a very soft shadow (`0 1px 2px rgba(7,59,76,.06), 0 4px 16px rgba(7,59,76,.04)`). Buttons and inputs 8px radius. Chips are full pills. No edge-only borders on panels and no line across the top of the page. Gradients only inside chart area fills, at low opacity.

**Spacing**: 4px grid; 24px page padding, 16px panel padding, 24px gaps between panels.

### 4.2 Shell

- A fixed left sidebar, 232px, on white: the name "Accountable" in Instrument Serif at the top, then the five sections with Lucide icons (LayoutDashboard, Building2, Users, Handshake, KanbanSquare). The active item has a soft Sea Green tint behind it and Midnight text.
- The main area sits on `--bg`, with the page title (28px) and the page's main action (e.g. "Add deal") on one row at the top.
- Designed for 1280–1920px wide; tables and the board scroll sideways below 1280px.

### 4.3 Components

- **Primary button**: Sea Green fill, Midnight text, semibold. **Secondary**: white with Midnight text and a soft shadow. **Danger**: Raspberry fill, white semibold text.
- **Stage chip**: pill with a 10% tint of the stage colour, a solid dot in the stage colour, Midnight text.
- **Status chip** (contacts): Lead Cerulean tint, Qualified Marigold tint, Customer Sea Green tint; Midnight text.
- **Late badge**: Raspberry fill, white semibold 12px text "Late".
- **Money**: JetBrains Mono, `$48,200`, right-aligned in tables.
- **Side panel form**: slides in from the right, 480px, labels above fields, errors in `--raspberry-ink` under the field, Save and Cancel at the bottom. Escape closes; unsaved changes ask first.
- **Confirm dialog**: centred, title "Delete Northwind Traders?", one plain sentence on linked records, buttons "Cancel" and "Delete".
- **Toast**: bottom right, for saved, deleted and failed actions. Short text, e.g. "Deal saved".
- **Timeline**: vertical list, icon per type (StickyNote, Phone, Mail, ArrowRightLeft for stage changes), description, relative time ("3 days ago", full date on hover), follow-up line with date and Done checkbox. Overdue follow-ups show their date in `--raspberry-ink`.

### 4.4 Screens

**Dashboard** (chosen design: mockup B, "Ledger", `docs/mockups/b-ledger-dashboard.html` and `.png`, chosen 2026-12-06, inside the left-sidebar shell of 4.2 rather than the mockup's top tabs)
- A greeting in Instrument Serif that carries Won this month: "Good morning. *$35,100* won so far this month." (the figure in `--sea-green-ink` italic, with the count on hover), then a muted line with today's date, the number of overdue follow-ups and the number of late deals.
- Hero panel: a Midnight block on the left with four stacked KPIs in mono (Revenue won, last 12 months; Open pipeline; Expected revenue; Win rate, 12 months), each with a small sub-line (deal counts, "value × probability of close", "16 won · 3 lost"); on the right the "Revenue won per month (USD)" line chart (Sea Green line, soft area fill, mono axis labels, tooltip with month and amount).
- Row of three: "Deals won and lost" bar chart per month (Sea Green won, slate lost); "Sales funnel (USD)" as centred bars narrowing by stage in stage colours with count and compact value, and "N deals lost along the way · $X" under it; "Open pipeline (USD)" donut in stage colours with the total in the centre and a table of value and expected revenue per stage.
- Row of two: "Follow-ups" with Overdue and Coming up tabs (Overdue count in Raspberry), each item with type icon, description, related deal or contact and organization (linked), date and a Done button; "Recent activity" with relative time, icon and the linked record.
- Every chart and list item links to the related records.

**Organizations, Contacts, Deals**
- One white panel holding a toolbar (search box, filters, count "42 contacts") and the table. Rows 48px, hairline dividers, header in 12px uppercase muted text. Row hover is a light `--bg` tint. Row actions appear in a "⋯" menu.

**Record pages**
- A header panel with name, key facts as label–value pairs, chips, and Edit and Delete buttons.
- Below, two columns: left (wider) the timeline with "Log activity"; right the linked records (organization, contacts, deals) as compact lists.

**Pipeline** (chosen design: mockup B, "Ledger", `docs/mockups/b-ledger-pipeline.html` and `.png`, chosen 2026-12-06)
- A white summary panel at the top: the page title "Pipeline" in Instrument Serif, then Open pipeline (USD), Expected revenue (USD) and Open deals with the late count in `--raspberry-ink`, then the search box and "Add deal" on the right.
- Under the figures, a ribbon of four segments, one per open stage, each as wide as its share of open value and filled in the stage colour, showing the stage name and its value.
- Four open-stage columns of equal width on the page background. Each has a header filled solid in its stage colour (Midnight text, white on Negotiation), with name, count and a "+" button, and under it a line with Value and Expected in mono.
- Cards are white, 12px radius, with name (semibold), organization (muted), value (mono, 16px), probability, and close date with a calendar icon. Late cards show a Raspberry dot top right, the close date in `--raspberry-ink` and the Late badge.
- Won and Lost sit in a 300px side column to the right, each as a white panel listing its deals (name, organization, value, close date), with the count and total value "not in open totals", and a dashed drop area ("Drop here to mark won" in `--sea-ink`, "Drop here to mark lost" in muted text). They are still drop targets and still list their deals, so all six stages are on the board as the intent requires. Cards in them can be dragged back to an open column to reopen a deal.
- While dragging, the card lifts with a stronger shadow and a placeholder shows where it will land; a drop area highlights when the card is over it.
- Each column and the Won and Lost lists draw their first 50 cards, with a "Show N more" button below; the totals always count every deal (added during the build so a board of 3,000 deals stays quick, R-GEN-6).
- Won and Lost list the most recently closed deal first; dropping a card on them changes only its stage.

### 4.5 Tone

Plain business English, short labels, no exclamation marks. Examples: "Add deal", "Log activity", "Mark done", "No follow-ups due", "Delete this contact? Their 4 activities will be deleted. 2 deals will be kept without a main contact."

---

## 5. Sample data

- 15 organizations across at least 6 industries (software, manufacturing, retail, healthcare, logistics, finance, hospitality).
- 40 contacts: roughly 15 leads, 12 qualified, 13 customers; a few with no organization.
- 30 deals: every stage represented; about 10 Won spread over the last 12 months, 4 Lost, 16 open, with 3 or 4 late; values from $2,000 to $180,000; some with hand-set probabilities.
- Stage history for every deal, consistent with its current stage.
- About 80 activities across contacts and deals, with about 6 follow-ups due in the next 14 days, about 4 overdue and some marked done.
- Generated from a fixed random seed so it's the same every run (apart from dates being relative to today).

---

## 6. Testing

**Backend (pytest)**: business rules (probabilities, C4, close date, late check, funnel, expected revenue), delete behaviour and counts, main-contact rule (C6), timelines (C9), board moves and renumbering, dashboard figures against a small known dataset, validation errors.

**Frontend (Vitest)**: money and date formatting, client-side rule mirror, DataTable search and sort, forms' validation messages, optimistic board update and rollback.

**End-to-end (Playwright, Chrome)**: one test per success criterion in the intent, using a temporary database seeded with sample data:
1. App loads on the dashboard with sample data on every screen.
2. Add, search, sort, edit and delete for each table; changes survive reload; delete dialog text; reset command restores data.
3. Contact status filter; linked records on record pages.
4. Drag between and within columns; stage and probability update in the deals list; order survives reload; totals update; add in column; late badge.
5. Log an activity with follow-up; timeline order; stage-change entry appears.
6. Dashboard figures change after marking a deal Won and adding a follow-up.
7. Visual check screenshots of each screen saved for review.
8. Each test fails if the browser console logs an error.

Plus a performance test that loads 3,000 records of each kind and checks R-GEN-6.

Criterion 8 also needs a person to walk through the app by eye; the e2e suite does not replace that.

---

## 7. Build order

1. Repo setup: root `package.json` with workspaces and scripts, `pyproject.toml`, Vite app, FastAPI app, `npm test` running an empty suite of each kind.
2. Database, rules and API with backend tests.
3. Seed data and `npm run seed`.
4. Shell, tokens, fonts, shared components.
5. Organizations, Contacts, Deals tables and record pages; activities and timelines.
6. Pipeline board.
7. Dashboard.
8. Full e2e suite, performance test, manual walkthrough, `docs/STATUS.md` updated with how to run it.
