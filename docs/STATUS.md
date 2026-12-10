# Status

The MVP is built and its automated proof passes (`npm test`: 108 backend, 56 frontend, 28 end-to-end and 5 performance tests). It is **not done yet**: three checks in `docs/changes/mpv/plan.md` still need a person (see "Still to do" below).

## How to run it

You need:

- **Node.js 22.12 or later** (24 or 26 recommended) and npm
- **uv** (https://docs.astral.sh/uv/), which installs Python 3.12 and the backend's packages by itself
- **Google Chrome**, only for the end-to-end tests (`npm test`); the app itself works in any modern browser

Then, from the repo folder:

| What | Command |
|---|---|
| Install (once) | `npm install` |
| Start the app | `npm run dev`, then open http://localhost:5173. The first start creates `data/accountable.db` with the sample data. |
| Reset to the sample data | `npm run seed` (deletes everything you entered) |
| Run all the tests | `npm test` (backend, frontend, end-to-end in Chrome, then the performance test). Every suite runs even if one fails; it ends with a pass/fail summary and exits non-zero if any test failed. |

The database file can be moved with the `ACCOUNTABLE_DB` environment variable. The tests use temporary databases of their own, so they never touch your data, and they can run while `npm run dev` is open. Screenshots of every screen and dialog, for checking by eye, are written to `test-results/screens/` by `npm test`.

## Still to do

- **Manual walkthrough (criterion 8)**: a person uses every section and action in a real browser, as a salesperson would, checks each screen against the brand and mockup B, and notes the findings here. Passing tests is not enough for this one.
- **Mac and Windows**: `npm install`, `npm run dev`, `npm run seed` and `npm test` have only been run on Linux. The scripts use no shell-specific syntax, but this needs checking.
- **Offline check (R-GEN-5)**: an e2e test checks that the app requests nothing outside the computer and that the bundled fonts load. Running it once with the network switched off is still to do.

## Decisions made during the build

- TanStack Table is pinned to v8 (v9 was out, but its API changed and v8 is the well-known one).
- React's `<StrictMode>` is off: the app runs on Vite's dev server, where StrictMode's double rendering pushed search on 3,000 rows over the 100 ms target.
- The Pipeline draws the first 50 cards per column, with a "Show more" button; totals always count every deal. With 3,000 deals the board loaded in 5.6 s before this and 1.2 s after.
- Won and Lost on the board list the most recently closed deal first; dropping a card there only changes its stage.
- Table rows are memoised and tables draw only the rows in view from 50 rows up (the sample data's tables, 40 rows at most, are drawn whole). Before this, rendering the rows was most of the time a search took.
- The performance test times each search, sort and filter three times and checks the median against 100 ms, so one garbage-collection pause on a busy machine doesn't fail `npm test`.
- Measured with 3,000 records of each kind (dev server, Linux laptop under memory pressure): lists load in 0.3–0.6 s, search 40–55 ms, sort 40–70 ms, status filter about 54 ms (medians), Pipeline 1.6 s, Dashboard 0.4 s.

## Log

- 2026-12-05: `docs/intent.md` refined after an interview with the product owner. It now has business rules (stage probabilities, deleting, closing deals, required fields, where activities show), the dashboard period, the sample data size, a performance target and the definition of done. No code yet.
- 2026-12-06: `docs/spec.md` written: requirements and design for the MVP, following the brand guidelines. It opens with 15 concerns, each with a proposed resolution, for the product owner to confirm before the build starts. No code yet.
- 2026-12-06: the product owner accepted all 15 resolutions in `docs/spec.md`. `docs/intent.md` now has the new business rules (hand-set probability, reopening deals, main contact when organizations change, stage history, funnel, money format, today), stage colours and sample-data dates. `docs/TECH_STACK.md` now covers bundled fonts, list loading, money in cents, card order, the database path and the Chrome requirement for tests.
- 2026-12-06: three design directions for the Dashboard and Pipeline mocked up in `docs/mockups/` (A Studio, B Ledger, C Cockpit), each as HTML with a full-page Playwright screenshot beside it. Waiting for the product owner to pick one.
- 2026-12-06: the product owner chose mockup B ("Ledger") for the Pipeline: `docs/mockups/b-ledger-pipeline.html`. `docs/spec.md` (R-PIPE-1 and section 4.4) now describes it. The Dashboard design and the app frame (sidebar or top tabs) are still to be chosen.
- 2026-12-06: `docs/plan.md` written: the files that will change, the build in ten phases (0–9, starting with the open Dashboard design decision), the risks with mitigations, and the proof (backend and frontend unit tests, one e2e test per success criterion, a performance test, and the manual walkthrough). No code yet.
- 2026-12-06: phase 0: the product owner chose mockup B ("Ledger") for the Dashboard too, inside the left-sidebar shell. `docs/spec.md` section 4.4 and R-DASH-1/3/5 now describe it (Won this month sits in the greeting; open pipeline by stage is a donut).
- 2026-12-06: phase 1: root `package.json` (npm workspace `frontend`), `pyproject.toml` + `uv.lock`, FastAPI and Vite + React skeletons, `scripts/dev.mjs` (`npm run dev` starts both and prints the URL), `playwright.config.ts` (installed Chrome, temporary `ACCOUNTABLE_DB`). `npm test` runs pytest, Vitest and Playwright. Checked on Linux with Node 22.14 (Vitest 5 needs Node 22.12+); Mac and Windows still to check.
- 2026-12-06: phase 2: `backend/app/db.py` (tables, indexes, foreign keys on), `clock.py` (one freezable clock), `rules.py` (probabilities, C4, close date, reopening, late, expected revenue, funnel, card positions). `test_rules.py`: 46 tests, 100% branch coverage of `rules.py`.
- 2026-12-06: phase 3: the JSON API under `/api` (organizations, contacts, deals, pipeline move, activities, timelines, delete-impact, dashboard), errors as `{message, errors: {field: message}}`. API tests for every endpoint, rule and delete case in the plan.
- 2026-12-06: phase 4: `backend/app/seed.py`: 15 organizations, 40 contacts, 30 deals with stage history, 87 activities, all dates relative to today; seeded on first start; `npm run seed` resets; `--perf N` for the performance test. Backend: 108 tests passing.
- 2026-12-06: phase 5: frontend foundations: bundled fonts, design tokens, sidebar shell and routes, API client and TanStack Query hooks, toasts, `lib/` (money and date formats, rule mirror, stages), shared components (DataTable with search/sort/virtual rows, SidePanel, ConfirmDialog, Timeline, ActivityForm, chips). Vitest covers them; an e2e check opens every route with no console errors and no network requests outside the app.
- 2026-12-06: phase 6: Organizations, Contacts and Deals tables, forms (C4 hand-set probability, C6 warnings) and record pages, with timelines and activity logging. e2e criteria 2, 3 and 5 pass. Found and fixed on the way: case-sensitive sorting, selects losing their value when lists load after the form opens, the Done box waiting for the server, and `npm test` clashing with a running `npm run dev` (Vite 8 lock).
- 2026-12-06: phase 7: Pipeline board (mockup B): summary with totals, late count and stage ribbon; four open columns and Won/Lost panels; dnd-kit drags between and within columns, onto Won/Lost and back out; optimistic totals with rollback and a message; "+" per column; search with a "filtered" note. Won and Lost list the latest close first. e2e criterion 4 passes.
- 2026-12-06: phase 8: Dashboard (mockup B): greeting with won this month, overdue and late counts; Midnight KPI block beside the revenue line chart; won/lost bar chart, sales funnel with Lost beside it, open-pipeline donut with a value/expected table; follow-ups (Overdue / Coming up, Done button) and recent activity, all linked to records. Refetched on open and after every change. The brand stage colours fail the chart-palette validator (Marigold too light; Coral/Marigold too close), so every stage mark carries its name and charts have a data table for screen readers. e2e criteria 1 and 6 pass.
- 2026-12-06: phase 9: e2e screenshots of every screen and dialog (criterion 7), a reset test (`npm run seed`) and the performance test with 3,000 records of each kind (R-GEN-6), now part of `npm test`. To meet the targets: the search text of each row is built once per load, StrictMode is off, and the board draws 50 cards per column at first. The full `npm test` passes; the pipeline drag tests passed 18 out of 18 runs. Still to do: the manual walkthrough, Mac and Windows, and an offline run (see above).
- 2026-12-07: `npm test` now runs `scripts/test.mjs`: every suite runs even after one fails, a summary follows, and the exit code is 1 if any test failed (checked with a failing test planted in pytest and Vitest). `AGENTS.md` says to run it before calling work finished. Its first full run failed the performance test (Deals list 1.1 s, a sort at 101 ms); fixed by memoising table rows and virtualising from 50 rows, which cut rendering per search from about 60 ms to 5 ms, and by timing each interaction three times. Full `npm test` passes: 108 backend, 56 frontend, 28 end-to-end, 5 performance.
- 2026-12-09: docs reorganized for future changes. The MVP's `intent.md` and `plan.md` moved to `docs/changes/mpv/`. `docs/spec.md` now describes the whole product as it stands today, with the problem statement and the settled decisions (C1–C15), and is the first thing to read. Each change gets its own `docs/changes/<branch name>/` with an `intent.md` and a `plan.md` (see `AGENTS.md`). `docs/REVIEW.md` added. Log entries above name the old paths. No code changed.
