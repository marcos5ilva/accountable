# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before calling any piece of work finished, and fix failures until it passes. It runs every suite and exits non-zero if any test fails:

- `npm run test:backend`: pytest, the backend unit and API tests (`backend/tests/`)
- `npm run test:frontend`: Vitest, the frontend unit and component tests (`frontend/src/**/*.test.ts(x)`)
- `npm run test:e2e`: Playwright end-to-end tests in the installed Chrome (`e2e/`)
- `npm run test:perf`: Playwright performance test with 3,000 records of each kind (`e2e/perf.spec.ts`)

The tests use temporary databases, so they never touch `data/accountable.db` and can run while `npm run dev` is open. Screenshots of every screen land in `test-results/screens/`.
