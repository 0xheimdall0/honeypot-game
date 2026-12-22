# Honeypot

Cybersecurity tower defense for iPhone, also runs in a PC browser. Offline, no server.
Design: `docs/spec.md`. `docs/decisions.md` overrides it. Current milestone: **M2** (M1 approved as fun on the iPhone, 2026-12-22).

## Commands
- `pnpm dev`: play in the browser
- `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`: run all three before a commit, in parallel
- `pnpm balance`: automatic players and their results. `node tests/bots/watch.mjs`: screenshots of a bot's battle
- `pnpm build && pnpm exec cap sync ios`: refresh the iPhone project
- Release: raise `version` in `package.json`, push tag `vX.Y.Z`. See `docs/install-iphone.md`

## Structure
- `src/render/`, `src/ui/`: display only, no rules
- `src/sim/`: battle rules, pure code. `createBattle`, `step`, `applyOrder`. Only exact math, enforced by a test
- `src/app/`: time loop and touch. Orders go through `loop.queue`
- `src/content/`: game data and all numbers (`balance.ts`) and words (`text.ts`)
- `src/economy/`: from M2
- `tests/bots`: automatic players. `tests/unit` Vitest, `tests/e2e` Playwright at iPhone sizes
- `design/`: still screens, never shipped

## Conventions
- TypeScript strict. TDD for simulation, economy, loot and saves.
- Story solution goes only in `docs/story-spoilers.md`. Never reveal it in chat, plans, commits or summaries.
- The repo may be public: no personal data. Commits use the GitHub no-reply address.
- App identifier `dev.heimdall.honeypot` never changes, or saves are lost.
- Color always has a meaning: ice is my network, red is threats, one accent per family.
