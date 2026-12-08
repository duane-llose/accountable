# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Each change has its own folder, `docs/changes/<branch name>/`, holding its `intent.md` and `plan.md`. Read only the folder for the current branch's change. The other folders are records of past changes; don't read them.

Update `docs/STATUS.md` when you finish a piece of work. If the work adds or changes behavior, update `docs/spec.md` in the same change, so it still describes the whole product.

## Testing

- `npm test` runs every suite: typecheck and Vitest, pytest, then typecheck and Playwright end to end. It runs all three even when one fails, prints a summary, and exits 1 if any failed. A stray `.only` fails it.
- Run `npm test` before you call a piece of work done, and fix failures until it passes.
- One suite at a time: `npm run test:unit`, `npm run test:backend`, `npm run test:e2e`.
- Tests never touch `data/accountable.db`. The first run on a new machine needs `npx playwright install chromium`.
