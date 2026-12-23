# Honeypot

Cybersecurity tower defense for iPhone, also runs in a PC browser. Offline, no server.
Design: `docs/spec.md`. `docs/decisions.md` overrides it. Last published: **0.8.0** (M5 complete, the whole story, and sound). Nothing further is planned yet.

## Commands
- `pnpm dev`: play in the browser
- `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`: run all three before a commit, in parallel
- `pnpm balance [report | zones | journey | builds | teams | tune | variants | endless | top]`: automatic players: one battle, zone difficulty, story length, sets and chips, best squads, how tough a zone should be, variants, endless runs. `ONLY=rime,moth` or `FROM=16` measures a part. `node tests/bots/watch.mjs`: screenshots of a bot's battle
- `node tests/bots/listen.mjs <folder>`: writes the sound to files and measures it (needs Edge)
- `pnpm build && pnpm exec cap sync ios`: refresh the iPhone project
- Release: raise `version` in `package.json`, push tag `vX.Y.Z`. See `docs/install-iphone.md`

## Structure
- `src/render/`, `src/ui/`: display only, no rules
- `src/sim/`: battle rules, pure code. `createBattle`, `step`, `applyOrder`. Fire, hail, ice and traces are in `effects.ts`. Only exact math, enforced by a test
- `src/app/`: time loop, touch, `store.ts` (saves: two copies with a checksum). Orders go through `loop.queue`. Sound: `sound.ts` (`sfx`, `mood`, volumes), `synth.ts` (Web Audio), `cues.ts` (what a battle sounds like). All sounds are numbers in `content/sound.ts`
- `src/content/`: game data, all numbers (`balance.ts`, `zones.ts`, `networks.ts`, `map.ts`, `puzzles.ts`, `variants.ts`, `endless.ts`) and words (`text.ts`, `growth-text.ts`, `story.ts`, `help.ts`)
- `src/economy/`: levels, ranks, modules, loot, saved battles, map, squad, puzzles, replay, tracking, Intercept, offline loot, endless runs. `news.ts` decides what opens when. Pure: takes a save, returns a new one. New save fields need a step in `migrations.ts`
- `tests/bots`: automatic players. `tests/unit` Vitest (the `balance-*` files take 1 to 2 minutes each), `tests/e2e` Playwright at iPhone sizes
- `design/`: still screens, never shipped

## Conventions
- TypeScript strict. TDD for simulation, economy, loot and saves.
- Story solution goes only in `docs/story-spoilers.md`. Never reveal it in chat, plans, commits or summaries.
- The repo may be public: no personal data. Commits use the GitHub no-reply address.
- App identifier `dev.heimdall.honeypot` never changes, or saves are lost.
- Color always has a meaning: ice is my network, red is threats, one accent per family.
