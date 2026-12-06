# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

- `npm test` runs every suite: typecheck and Vitest, pytest, then typecheck and Playwright end to end. It runs all three even when one fails, prints a summary, and exits 1 if any failed. A stray `.only` fails it.
- Run `npm test` before you call a piece of work done, and fix failures until it passes.
- One suite at a time: `npm run test:unit`, `npm run test:backend`, `npm run test:e2e`.
- Tests never touch `data/accountable.db`. The first run on a new machine needs `npx playwright install chromium`.
