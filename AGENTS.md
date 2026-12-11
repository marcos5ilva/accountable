# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today, and it is the authority on what Accountable does
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards; follow them in every change
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: what to check when reviewing code
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, with that change's `intent.md` (what the change is for) and `plan.md` (how it will be built)

Only read the folder for the current change: the one named after the branch you are on (`git branch --show-current`). The other folders under `docs/changes/` are history; don't read them or work from them. When a change alters what the product does, update `docs/spec.md` so it describes the product as it stands after the change.

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before calling any piece of work finished, and fix failures until it passes. It runs every suite and exits non-zero if any test fails:

- `npm run test:backend`: pytest, the backend unit and API tests (`backend/tests/`)
- `npm run test:frontend`: Vitest, the frontend unit and component tests (`frontend/src/**/*.test.ts(x)`)
- `npm run test:e2e`: Playwright end-to-end tests in the installed Chrome (`e2e/`)
- `npm run test:perf`: Playwright performance test with 3,000 records of each kind (`e2e/perf.spec.ts`)

The tests use temporary databases, so they never touch `data/accountable.db` and can run while `npm run dev` is open. Screenshots of every screen land in `test-results/screens/`.
