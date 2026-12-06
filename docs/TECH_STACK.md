This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well. `docs/spec.md` lists the chosen libraries.

Decisions that follow from `docs/spec.md`:

- **Offline**: nothing is loaded from the internet at runtime. The brand fonts (Instrument Sans, Instrument Serif, JetBrains Mono) are bundled with the `@fontsource` npm packages, not loaded from Google Fonts.
- **Lists**: each table loads its full list from the API and searches, sorts and filters in the browser (TanStack Table, with row virtualisation). This is fast enough for a few thousand records of each kind.
- **Money** is stored and sent as whole US cents, to avoid rounding errors.
- **Pipeline order**: each deal stores a fractional `position`, so a dropped card keeps its place; the server renumbers a column when positions get too close.
- **Stage history** is kept in its own table, which feeds the timelines and the dashboard funnel.
- **Dates**: "today" is the local date of the computer the app runs on. Dates without a time are stored as `YYYY-MM-DD`.
- **Business rules** are enforced by the backend; the frontend repeats them only to show results straight away.
- **Database file**: its path comes from the `ACCOUNTABLE_DB` environment variable, defaulting to `data/accountable.db`, which is kept out of git.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running. Google Chrome must be installed for them (Playwright's `channel: "chrome"`), and `docs/STATUS.md` says so.

The tests use a database of their own (a temporary file set through `ACCOUNTABLE_DB`), so running them never changes your data. A performance test loads 3,000 records of each kind to check the app stays quick.
