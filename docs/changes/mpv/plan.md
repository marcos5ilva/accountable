# Plan: building the Accountable MVP

This plan turns `docs/spec.md` into a build. `docs/intent.md` says *what* and *why*, `docs/spec.md` says *how*, and this document says *in what order* and *how we'll know it works*. Requirement IDs (R-GEN-1, R-PIPE-3, …) and concern IDs (C1–C15) refer to `docs/spec.md`.

The repo has no application code yet, so almost every file below is new.

---

## 1. Files that change

### Root

| File | Change |
|---|---|
| `package.json` | New. npm workspaces (`frontend`), scripts `dev`, `test`, `seed`, plus `test:backend`, `test:frontend`, `test:e2e`, `test:perf`. Dev dependencies: `concurrently`, `@playwright/test`. |
| `package-lock.json` | New, generated. |
| `pyproject.toml` | New. Python 3.12, FastAPI, Uvicorn, SQLAlchemy, Pydantic v2; dev group with pytest, httpx. |
| `uv.lock` | New, generated. |
| `playwright.config.ts` | New. `channel: "chrome"`, `webServer` that starts the backend and frontend on their own ports with `ACCOUNTABLE_DB` pointing at a temporary file. |
| `scripts/` | New, small cross-platform Node helpers if needed (e.g. `scripts/e2e-server.mjs` to make a temp DB path and start both servers), so nothing relies on shell syntax that breaks on Windows. |
| `.gitignore` | Add `data/` (the default DB folder). `*.db` is already ignored. |

### Backend (`backend/`)

| File | Change |
|---|---|
| `backend/__init__.py`, `backend/app/__init__.py` | New, empty. |
| `backend/app/main.py` | New. FastAPI app, `/api` routers, startup: create tables, seed if the DB is new (R-GEN-2). |
| `backend/app/db.py` | New. Engine from `ACCOUNTABLE_DB` (default `data/accountable.db`), `PRAGMA foreign_keys=ON` per connection, table definitions for `organization`, `contact`, `deal`, `activity`, `deal_stage_change`, indexes (spec 3.3). |
| `backend/app/clock.py` | New. One `today()` / `now()` function, overridable in tests, so every date rule reads the same clock (C10). |
| `backend/app/rules.py` | New. Pure functions: stage probabilities, `apply_stage_change` (R-RULE-2/3, C4, C5), `is_late`, expected revenue, funnel maths (C8), position between neighbours and renumbering (C13). No database access. |
| `backend/app/schemas.py` | New. Pydantic request and response models, field validation (required fields, email, value ≥ 0, probability 0–100, activity linked to exactly one record). |
| `backend/app/routers/organizations.py` | New. List with counts and open value, CRUD, `delete-impact`. |
| `backend/app/routers/contacts.py` | New. List, CRUD, `delete-impact`, `timeline` (C9). PATCH that changes organization clears mismatched main-contact links (C6). |
| `backend/app/routers/deals.py` | New. List with names, expected revenue, `is_late`; CRUD applying rules and writing stage-change rows; main-contact check (C6); `delete-impact`; `timeline`. |
| `backend/app/routers/pipeline.py` | New. `POST /deals/{id}/move`: stage and/or position in one transaction. |
| `backend/app/routers/activities.py` | New. Create, edit, delete, mark done. |
| `backend/app/routers/dashboard.py` | New. One `GET /dashboard` with KPIs, 12-month series, funnel, stage totals, follow-ups, recent activity. |
| `backend/app/queries.py` | New (if routers get crowded). Shared SQLAlchemy Core queries: timelines, dashboard aggregates. |
| `backend/app/seed.py` | New. Sample data from a fixed random seed, all dates relative to `today()` (C14), consistent stage history; `--reset` flag for `npm run seed`; `--perf N` option for the performance test. |
| `backend/tests/conftest.py` | New. Temp DB per test, frozen clock, `TestClient`, small factory helpers. |
| `backend/tests/test_*.py` | New. See Proof. |

### Frontend (`frontend/`)

| File | Change |
|---|---|
| `frontend/package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `vitest.config.ts` (or in Vite config) | New. Vite proxy `/api` → backend port. |
| `frontend/src/main.tsx` | New. Imports `@fontsource` fonts, styles, mounts the app. |
| `frontend/src/app/` | New. `router.tsx` (routes in spec 3.5), `queryClient.ts`, `Layout.tsx` (sidebar shell, spec 4.2), toast provider. |
| `frontend/src/api/` | New. `client.ts` (fetch wrapper, 422 → field errors), `types.ts`, hooks per resource: `organizations.ts`, `contacts.ts`, `deals.ts`, `activities.ts`, `dashboard.ts`, `pipeline.ts` (with the optimistic move). |
| `frontend/src/lib/rules.ts` | New. Mirror of stage probabilities, late check, expected revenue, column totals (R-RULE-6). |
| `frontend/src/lib/format.ts` | New. `$48,200`, compact `$1.2M`, percentages, dates, relative time. |
| `frontend/src/lib/stages.ts` | New. Stage order, labels, colour tokens (C1). |
| `frontend/src/styles/tokens.css`, `global.css` | New. Design tokens from spec 4.1. |
| `frontend/src/components/` | New. `DataTable` (TanStack Table + Virtual, search, sort, row menu, empty state), `ConfirmDialog`, `SidePanel`, `Money`, `StageChip`, `StatusChip`, `LateBadge`, `Timeline`, `ActivityForm`, `KpiTile`, `Button`, form field helpers. |
| `frontend/src/features/organizations/` | New. List page, record page, form. |
| `frontend/src/features/contacts/` | New. List page with status filter, record page, form (with "N deals affected" warning, C6). |
| `frontend/src/features/deals/` | New. List page, record page with stage steps, form (organization-filtered contact picker, C4 dirty-probability handling, C6 warning). |
| `frontend/src/features/pipeline/` | New. `PipelinePage`, summary panel and ribbon, `Column`, `DealCard`, `ClosedPanel` (Won/Lost), dnd-kit wiring. |
| `frontend/src/features/dashboard/` | New. `DashboardPage`, KPI row, revenue line chart, won bar chart, funnel, open-by-stage bar, follow-ups, recent activity. |
| `frontend/src/**/*.test.ts(x)` | New. See Proof. |

### End-to-end (`e2e/`)

| File | Change |
|---|---|
| `e2e/fixtures.ts` | New. Fails any test whose page logs a console error or uncaught exception (criterion 8); helper to reseed the DB before a test. |
| `e2e/c1-start.spec.ts` … `e2e/c7-visual.spec.ts` | New. One file per success criterion. See Proof. |
| `e2e/perf.spec.ts` | New. 3,000 records of each kind (R-GEN-6). |
| `e2e/reset.spec.ts` | New. `npm run seed` brings back the sample data. |

### Docs

| File | Change |
|---|---|
| `docs/STATUS.md` | Updated at the end of each phase; at the end, says how to install, run, reset and test, and that Google Chrome is needed for e2e (C15). |
| `docs/spec.md` | Updated once the Dashboard design is chosen (see Risks), and if anything found during the build changes a requirement. |
| `README.md` | Not touched (it's the course's guide). |

---

## 2. Order of work

Each phase ends with its tests passing under `npm test` and a line in `docs/STATUS.md`. A phase doesn't start until the one before it is green.

### Phase 0: Decisions still open

- Product owner picks the Dashboard design (mockups A, B or C in `docs/mockups/`) and confirms the app frame (the spec says a left sidebar). Update `docs/spec.md` section 4.4.
- Nothing in phases 1–3 depends on this, so the backend can start in parallel; phase 8 can't.

### Phase 1: Skeleton and commands

1. Root `package.json` with workspaces and scripts; `pyproject.toml`; `uv sync`.
2. Empty FastAPI app with `GET /api/health`; Vite + React + TypeScript app showing "Accountable"; Vite proxy.
3. `npm run dev` starts both with `concurrently` and prints the URL (R-GEN-1).
4. One trivial test of each kind (pytest, Vitest, Playwright opening the page) wired into `npm test`, which fails if any fails.
5. Check the commands on Linux; note what still needs checking on Mac and Windows.

**Done when** `npm run dev` serves the page and `npm test` runs three green suites.

### Phase 2: Data model and business rules (backend)

1. `db.py` tables, indexes, foreign keys on; `clock.py`.
2. `rules.py` as pure functions, test-first: probabilities, C4, close date on Won/Lost, reopening (C5), late check, expected revenue, funnel (C8), position maths (C13).

**Done when** the rules unit tests pass with full branch coverage of `rules.py`.

### Phase 3: API (backend)

1. Schemas and validation (422 with field messages).
2. Organizations, contacts, deals, activities CRUD.
3. Stage-change rows on create and on every stage change; main-contact rule and clearing (C6).
4. Delete-impact endpoints and delete behaviour (R-DEL).
5. Timelines (C9).
6. `POST /deals/{id}/move` with renumbering.
7. `GET /dashboard`.

**Done when** API tests cover every endpoint, rule and delete case listed in Proof.

### Phase 4: Sample data

1. `seed.py`: 15 orgs, 40 contacts, 30 deals, ~80 activities, stage history, all relative to today, fixed random seed (spec section 5).
2. Seed on first start if the DB file is new (R-GEN-2); `npm run seed` resets (R-GEN-3).
3. `--perf` mode to generate 3,000 of each kind.

**Done when** seed tests pass for "today" set to several different dates.

### Phase 5: Frontend foundations

1. Fonts via `@fontsource`, `tokens.css`, `global.css`.
2. Layout shell with sidebar and routes (empty pages).
3. API client and TanStack Query setup, toasts.
4. `lib/format.ts`, `lib/rules.ts`, `lib/stages.ts` with unit tests.
5. Shared components: `DataTable`, `SidePanel`, `ConfirmDialog`, chips, `Money`, `LateBadge`, `KpiTile`.

**Done when** component and lib tests pass and every route renders the shell with no console errors.

### Phase 6: Organizations, Contacts, Deals

1. Organizations: table, add/edit form, delete with impact text, record page with its contacts and deals.
2. Contacts: table with status filter and counts, form, record page with organization link and deals.
3. Deals: table with late badge, form (organization-filtered contact picker, C4, C6 warning), record page with stage steps.
4. Activities and timelines: `Timeline`, `ActivityForm`, log/edit/delete/mark done on contact and deal pages; stage-change entries with their own icon.

**Done when** e2e criteria 2, 3 and 5 pass.

### Phase 7: Pipeline board

1. Summary panel with totals, late count and the stage ribbon (mockup B).
2. Four open columns and the Won/Lost side column, cards, late styling.
3. dnd-kit: move between columns, reorder within a column, drop on Won/Lost, drag back out to reopen.
4. Optimistic update of cards and totals, rollback with a toast on failure (R-PIPE-4).
5. "+" per column, search filter with "filtered" note on totals.

**Done when** e2e criterion 4 passes, including order surviving a reload.

### Phase 8: Dashboard

1. Build the chosen design (phase 0): greeting, KPI row, line chart, bar chart, funnel with Lost beside it, open-by-stage bar, follow-ups, recent activity, links to records.
2. Refetch on open and invalidate after any mutation (R-DASH-8).

**Done when** e2e criteria 1 and 6 pass and dashboard figures match the backend tests' known dataset.

### Phase 9: Finish and prove

1. Remaining e2e: criterion 7 screenshots, reset command, performance test.
2. Check the three commands on Mac and Windows (or in CI on those OSes), and offline (no network) with fonts still loading.
3. Manual walkthrough in a real browser (criterion 8), fix what it finds.
4. `docs/STATUS.md`: how to install, run, reset and test; Chrome needed for e2e; what's done.

**Done when** all eight success criteria in `docs/intent.md` are met.

---

## 3. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| **Dashboard design not chosen yet** (STATUS 2026-12-06). | Phase 8 blocked or rebuilt. | Phase 0 decision before phase 8; backend `/dashboard` is design-independent and built in phase 3. |
| **"Today" makes tests flaky.** Late, overdue, Won-this-month and the 12-month window all depend on the date; tests run near midnight or month end could fail. | Intermittent failures. | Single `clock.py` overridable in tests; backend tests freeze it, including month-end and year-end dates. Seed and e2e assertions are relative to today, never hard-coded dates. |
| **C4: telling "probability changed by hand" from "left as it was".** A PATCH that resends the old probability looks like a hand edit. | Wrong probability after a stage change. | Form sends `probability` only if that field is dirty; backend treats "stage changed and probability present and different from stored" as a hand edit. Covered by unit and API tests. |
| **Drag and drop across columns with dnd-kit** (sortable lists in several containers, plus Won/Lost panels as drop targets) is the most complex UI piece. | Cards jump, drops land in the wrong place, flaky e2e. | Follow dnd-kit's multiple-containers pattern; one `move` call carries stage and neighbour ids; e2e drags use Playwright mouse steps with small moves so dnd-kit's sensors fire. |
| **Fractional positions run out of precision** after many drops in one place. | Cards reorder unexpectedly. | Server renumbers the column when the gap gets below a threshold; unit test drops 100 times in the same gap. |
| **Optimistic updates racing with refetches.** | Totals flicker or show stale values. | TanStack Query `onMutate` cancels in-flight queries, snapshots, rolls back on error, invalidates on settle; Vitest test for rollback. |
| **Cross-platform commands** (`uv` on PATH, env vars, paths) break on Windows. | Criterion 1 fails for Windows users. | No shell-specific syntax in npm scripts; env vars set in Node helper scripts or Python defaults; `pathlib` for the DB path; check on Windows in phase 9. |
| **Console errors from libraries** (React key warnings, Recharts size warnings, act warnings) fail criterion 8. | e2e fails on noise. | Console-error fixture is on from phase 1, so issues are caught as they appear, not at the end. |
| **Performance with 3,000 rows of each kind**, especially `/organizations` aggregates, timelines and `/dashboard`. | R-GEN-6 missed. | Aggregates in SQL with indexes, no N+1 queries; virtualised tables; performance test with timings in phase 9 (run earlier if anything feels slow). |
| **Contrast of brand colours** (C2). | Hard-to-read text, brand check fails. | Only `*-ink` tokens for coloured text; check contrast of tokens once in phase 5. |
| **Seed consistency**: stage history must match current stage, Lost deals need a furthest stage, main contacts must belong to the deal's organization. | Funnel and timelines look wrong on first start. | Seed tests assert these invariants for several "today" dates. |
| **e2e tests sharing a database** change each other's data. | Order-dependent failures. | Each spec file reseeds before it runs (helper calling the seed), and e2e runs with one worker. |
| **Chrome not installed** on a machine running `npm test`. | e2e fails to start. | Documented in `docs/STATUS.md` (C15); Playwright's error names the missing channel. |
| **Timeline for a contact via deals** (C9) gets the label or the main-contact change wrong. | Activities show in the wrong place. | API tests for changing a deal's main contact and checking both timelines. |

---

## 4. Proof

`npm test` runs all of the following and fails if any test fails. Each test names the requirement it covers.

### Backend unit tests (pytest, `backend/tests/`)

**`test_rules.py`** (pure functions, no database)
- Usual probability for each of the six stages (R-RULE-1).
- Stage change with probability left as it was takes the new stage's probability (R-RULE-2).
- Stage and probability changed in the same save keeps the hand-set probability (C4).
- Probability changed without a stage change is kept.
- Move to Won or Lost sets close date to today (R-RULE-3); a hand-edited close date after that is kept.
- Reopening keeps the close date; a past date makes the deal late (C5).
- `is_late`: open stage with past date is late; today is not late; future is not late; Won/Lost never late; no close date never late.
- Expected revenue = value × probability, in cents, rounded consistently; Won and Lost excluded from open totals (R-RULE-5).
- Funnel: a deal at Negotiation counts in New through Negotiation; a Lost deal counts up to its furthest open stage; Won is the last step; Lost total separate (C8).
- Position between two neighbours, at the top, at the bottom, in an empty column; renumbering after 100 drops in the same gap keeps order (C13).

**`test_organizations.py`**
- Create, read, update, delete; name required (422 with field message).
- List includes contact count, open deal count and open value (R-ORG-2).
- Delete impact counts; after delete, contacts and deals remain with no organization (R-DEL-1).

**`test_contacts.py`**
- CRUD; name required; invalid email rejected, empty email allowed; status defaults to lead (R-CON-1).
- Delete impact counts; delete removes the contact's activities and clears main contact on its deals (R-DEL-2).
- Moving a contact to another organization clears them as main contact on the old organization's deals, and the response reports how many (C6).

**`test_deals.py`**
- CRUD; name, stage and value ≥ 0 required; probability outside 0–100 rejected (R-DEAL-1).
- Main contact must belong to the deal's organization; no-organization deal only accepts a no-organization contact (C6).
- Changing a deal's organization clears a mismatched main contact.
- Creating a deal writes a stage-change row with `from_stage` null; each stage change writes one row with the right from/to and time (R-RULE-4).
- PATCH applies R-RULE-2/3 and C4 on the server.
- List returns organization and contact names, expected revenue and `is_late` (R-DEAL-3, R-DEAL-4).
- Delete impact counts; delete removes its activities and stage-change rows (R-DEL-3).

**`test_pipeline.py`**
- Move within a column changes order only; no stage-change row.
- Move to another column changes stage, probability to the usual value even if it was hand-set, writes a stage-change row (R-PIPE-3).
- Move to Won/Lost sets close date to today; move back reopens (C5).
- Order is the same when the deals list is read again.
- Moving next to an unknown id, or a deal that doesn't exist, returns an error and changes nothing.

**`test_activities.py`**
- Create on a contact and on a deal; must link to exactly one (R-ACT-1); type, description and date required.
- Edit, delete, mark done (R-ACT-2, R-ACT-3).
- Stage-change entries can't be edited or deleted through the activities API (C7).

**`test_timelines.py`**
- Deal timeline: its activities and stage changes, newest first (R-ACT-4).
- Contact timeline: its own activities plus activities and stage changes of deals where they're currently main contact, labelled with the deal name; changing the deal's main contact moves those entries to the new contact (C9).

**`test_dashboard.py`** (small known dataset, frozen clock)
- Open pipeline, expected revenue, won this month (value and count), 12-month win rate (R-DASH-1).
- Revenue won and deals won per month for 12 months including the current one, empty months as zero, won deals 13 months ago left out (R-DASH-2, R-DASH-3).
- Funnel and Lost figure (R-DASH-4); open value and expected revenue per stage (R-DASH-5).
- Overdue and next-14-days follow-ups, done ones left out (R-DASH-6).
- Last 15 activities and stage changes, newest first (R-DASH-7).
- Figures change after a deal is marked Won and after a follow-up is added (R-DASH-8).

**`test_seed.py`**
- Counts and spread match spec section 5 (stages, statuses, industries, late deals, overdue and upcoming follow-ups).
- Every deal's stage history ends at its current stage; Lost deals have a furthest stage; main contacts belong to the deal's organization.
- Same output for the same "today"; dates move with "today" (run for three dates, including a month end) (C14).
- First start on a missing DB file creates and seeds it; an existing DB is not reseeded (R-GEN-2); `--reset` replaces all data (R-GEN-3).

### Frontend unit tests (Vitest + Testing Library, `frontend/src/**`)

- **`lib/format.test.ts`**: `$48,200`, `$0`, cents rounding, compact `$1.2M` / `$48.2K`, percentages, dates, relative time ("3 days ago").
- **`lib/rules.test.ts`**: mirror of the backend rules (probabilities, late, expected revenue, column and board totals) gives the same answers as the backend fixtures.
- **`components/DataTable.test.tsx`**: search matches any visible column, case-insensitive; sort asc, desc, clear with arrow shown (R-TBL-1, R-TBL-2); "No matches" with clear button (R-TBL-6); row menu Edit/Delete; row click navigates (R-TBL-4).
- **`components/ConfirmDialog.test.tsx`**: shows record name and impact sentence; Cancel does nothing; Delete calls the action (R-TBL-5).
- **`components/SidePanel.test.tsx`**: Escape closes; unsaved changes ask first.
- **`components/Timeline.test.tsx`**: newest first, icon per type, stage-change entries have no edit/delete, overdue follow-up styled as alert, Done checkbox calls the mutation.
- **`features/*/forms.test.tsx`**: required-field and email messages for each form; server 422 messages shown under the right field.
- **`features/deals/DealForm.test.tsx`**: contact picker lists only the chosen organization's contacts; changing organization clears a mismatched contact with a warning (C6); probability sent only when edited (C4).
- **`features/contacts/ContactForm.test.tsx`**: moving to another organization shows "N deals affected" (C6).
- **`features/contacts/ContactsPage.test.tsx`**: status filter with counts (R-CON-2).
- **`features/pipeline/usePipelineMove.test.ts`**: optimistic update moves the card and updates column and board totals at once; a failed save puts the card back and shows a toast (R-PIPE-4).
- **`features/pipeline/PipelinePage.test.tsx`**: late cards show badge and dot (R-PIPE-6); search filters cards and totals say "filtered" (R-PIPE-7); "+" opens the form with the stage set (R-PIPE-5).

### End-to-end tests (Playwright, installed Chrome, `e2e/`)

All tests start the app themselves on a temporary `ACCOUNTABLE_DB`, reseed before each file, and fail if the browser console logs an error or the page throws (criterion 8, R-GEN-7).

1. **`c1-start.spec.ts`**: open the app, land on the Dashboard; every section shows sample data (R-GEN-1, R-GEN-2).
2. **`c2-crud.spec.ts`**: for organizations, contacts and deals: add, search, sort by a column, edit, delete with the right dialog text; each change still there after reload and after restarting the backend (R-TBL, R-DEL, R-GEN-4).
3. **`c3-filter-links.spec.ts`**: contacts filtered by each status; organization page shows its contacts and deals; contact page shows its organization and deals; deal page links to both.
4. **`c4-pipeline.spec.ts`**: drag a card to another column, check stage and probability in the deals list; drag within a column and across, reload, order kept; column and board totals change on drop; drag to Won sets close date and leaves open totals; drag back out reopens; add a deal from a column's "+" at that stage; late cards show the badge.
5. **`c5-activities.spec.ts`**: log a note, call and email with follow-up on a contact and on a deal; timeline newest first; deal activity shows on the main contact's timeline with the deal name; a stage change adds "Moved from X to Y"; edit and delete an activity.
6. **`c6-dashboard.spec.ts`**: read the KPI figures, mark a deal Won, check Won this month and open pipeline change; add a follow-up due tomorrow, it shows in Coming up; mark it done from the dashboard, it disappears.
7. **`c7-visual.spec.ts`**: full-page screenshots of every screen and the dialogs into `test-results/screens/` for review by eye (criterion 7); line chart, bar chart and pipeline visual present on the dashboard.
8. **`reset.spec.ts`**: change some data, run `npm run seed`, sample data is back (R-GEN-3).
9. **`perf.spec.ts`**: seed 3,000 records of each kind; each list loads in under 1 s; search, sort and filter respond in under 100 ms; pipeline and dashboard load without errors (R-GEN-6).

### Not automated

- **Offline check**: run with the network off; fonts and every screen load (R-GEN-5).
- **Cross-platform check**: `npm run dev`, `npm run seed` and `npm test` on Mac and Windows.
- **Manual walkthrough** (criterion 8): a person uses every section and action as a salesperson would, checks each screen by eye against the brand and mockup B, and notes findings in `docs/STATUS.md`. Passing tests is necessary but not enough.
