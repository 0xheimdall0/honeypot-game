# M4: Reasons to return. Implementation Plan

> **For agentic workers:** use superpowers:executing-plans, inline. The spec forbids subagents except the one review at the end. TDD for `sim/`, `economy/` and saves. Steps use checkboxes.

**Goal:** after the story so far, there is always something worth playing for: harder versions, endless battles, new looks with a changed ability, and a clear way to what I'm missing.

**Architecture:** every system is a pure function on the save in `economy/`, with its numbers in `content/balance.ts`. Endless uses the normal battle with waves made by a pure function, so the rules stay the same everywhere. A variant only swaps one ability.

**Tech stack:** as M3. No new packages.

**Spec:** `docs/spec.md` sections 4 (variants), 6, 8. `docs/decisions.md` takes priority.

## Global constraints

- All earlier constraints stay: exact seeded battles, numbers and words in `content/`, 44-point targets, 13-point text, reduced motion, no lives, energy, timers or streaks, nothing for real money.
- **Calm screens** (feedback on 0.3.0): one main thing per screen. Choices that are rarely needed go behind one button. A system the player hasn't unlocked is not shown at all.
- "Drag to" means the target is under the finger. Every gesture a text describes is tested the way the text says it.
- New systems unlock one at a time, each with one sentence and by doing.
- Saves from 0.3.0 keep everything. The app identifier never changes.
- The story solution goes only in `docs/story-spoilers.md`.
- Not in M4: regions 3 to 5, agents beyond the current 5, sound.

## What the player gets

| System | Opens | In one line |
|---|---|---|
| Replay | first zone with 3 stars | Full loot of that zone at once, for 1 Replay. A battle won by hand gives 2, at most 30 |
| Tracking | after Relay 5 | Pin one upgrade. The map marks where to get what is missing |
| Threat levels | after Relay 7 | Levels 2 and 3 of a won zone: tougher, better loot, own stars. Never needed for the story |
| Intercept | first 10 Signals, after Relay 7 | The draw for variants |
| Offline loot | after Relay 7 | Cycles and Scrap while away. 24 hours give about 6 wins' worth |
| Endless | after the boss of region 2 | Three networks, waves without end |

**Names:** the spec calls the instant replay "Echo". Murmur's ability already has that name, so the game says **Replay**.

**Offline loot:** the spec says agents I'm not using collect. With 5 agents and 5 squad places nobody would be free, so all found agents collect while the app is closed.

**Signals:** 1 for each battle won by hand, 1 for each new star, 3 for the first win on a threat level, 5 for a new endless record at every 10th wave. Stars already earned in 0.3.0 are paid once. A draw costs 10. Odds: variant 20%, otherwise a rare or better module or 8 fragments of the family that has the fewest. A variant at the latest on the 10th draw. With no variants left, 10 Signals buy an epic module.

## Variants: a different look, one ability changed

| Agent | Variant | Its ability instead |
|---|---|---|
| Tine | Rake | A wide, short fan instead of a line |
| Tine | Spire | Hits only the toughest enemy in the line, three times as hard |
| Lintel | Sluice | The cable stays open but slows by 60%, twice as long |
| Lintel | Recoil | Throws everything on the cable back to its start, seals nothing |
| Vesper | Vigil | Reveals everything on the field, marks nothing |
| Vesper | Needle | Marks one enemy, for twice the bonus |
| Murmur | Chorus | Two Echoes, each half as long |
| Murmur | Static | The Echo hurts enemies near it, but lasts half as long |
| Hasp | Skeleton | Frees every locked agent, shields nobody |
| Hasp | Bulwark | Shields everyone for 40%, frees nobody |

Numbers are starting points. The builds bot must show each variant within 12% of its main agent over all zones, better in some and worse in others. Rank 3 improves the variant's ability in the same spirit: each gets one line of its own.

## Endless

- Three networks of their own. Waves come from a seeded budget that grows, spent on enemies already met, so combinations change and not only health.
- After every 5 waves: a choice of 1 in 3 modifiers for this run. 12 modifiers, at least 5 with a drawback.
- The run has its own place in the save, next to a story battle, and resumes from the start of its wave.
- Loot is paid with the checkpoint after every 5 waves, in the same save. Losing takes nothing away.
- Per network: the best wave and the squad that did it.

## Review focus

- The phone's clock is moved forward, back, or changes time zone: offline loot never exceeds a day, is never negative, and is never paid twice.
- Closing the app during a draw, a Replay or a modifier choice: it happened fully or not at all, and the same choice comes back.
- A variant is worn in a stored battle and switched outside: the battle goes on as it was.
- An endless run of 60 or more waves: no slowdown, no save too large for the phone, no number overflowing its place.
- The tracked upgrade is reached, or its agent is reset: the pin goes away by itself.

---

### Task 1: Save, Signals and Replay

**Files:** `src/economy/{types,migrations,loot,replay}.ts`, `src/content/balance.ts`, `src/ui/{brief,panels}.ts`; tests `tests/unit/economy/replay.test.ts`, `tests/unit/store.test.ts`

**Produces:** save version 3 adds `signals: number`, `replays: number`, `variants: { owned: VariantId[]; worn: Partial<Record<AgentId, VariantId>>; dry: number }`, `track: Track | null`, `away: { since: number }`, `run: EndlessRun | null`, `records: Record<string, { wave: number; squad: AgentId[] }>`; `ZoneSave.levels: [Level, Level]` for threat 2 and 3; `replay(save, zone, level): { save; loot } | null`.

- [ ] Tests: a real 0.3.0 save migrates with nothing lost and its stars paid once; Replay needs 3 stars and gives full loot, also the guaranteed luck; it gives no Replays and no Signals; never above 30.
- [ ] Build it, with one button in the briefing of a zone with 3 stars. Browser test, screenshots. Commit.

### Task 2: Threat levels

**Files:** `src/economy/{battles,loot,power}.ts`, `src/content/zones.ts`, `src/ui/brief.ts`; test `tests/unit/economy/threat.test.ts`

**Produces:** `THREAT: { tough: number; odds: Odds; cycles: number; scrap: number; fragments: number }[]`; `battleFor(save, zone, level = 0)`; `openLevels(save, zone): 1 | 2 | 3`.

- [ ] Tests: level 2 opens with a win, level 3 with a win on level 2; stars, luck and drops count per level; `lead` and `nextStep` never ask for a level above 1.
- [ ] The briefing shows levels only once open. Commit.

### Task 3: Tracking

**Files:** `src/economy/track.ts`, `src/ui/{agent,map}.ts`, `src/render/map.ts`; test `tests/unit/economy/track.test.ts`

**Produces:** `Track = { kind: 'rank'; agent: AgentId } | { kind: 'set'; set: SetId; slot: Slot }`; `sources(save, track): { zone: string; level: number }[]`, best first; `missing(save, track): number`.

- [ ] Tests: sources only name zones that can be played now and really drop it; the pin ends when reached.
- [ ] Pin from the agent page. The map marks the places, and the home line says how much is missing. Commit.

### Task 4: Variants and Intercept

**Files:** `src/content/variants.ts`, `src/sim/abilities.ts`, `src/economy/intercept.ts`, `src/ui/intercept.ts`, `src/ui/agent.ts`, `src/render/shapes.ts`; tests `tests/unit/variants.test.ts`, `tests/unit/economy/intercept.test.ts`, `tests/e2e/intercept.spec.ts`

**Produces:** `VARIANTS: Record<VariantId, { agent: AgentId; name; ability; aim; rank3 }>`; `Loadout.variant?: VariantId`; `intercept(save): { save; got: Draw } | null`; `wear(save, agent, variant | null): Result`.

- [ ] Tests: one failing test per ability and per rank 3 line; the pool holds only variants of agents found, never one twice; 100 000 seeded draws match the odds on screen; at the latest on the 10th; an empty pool offers the exchange.
- [ ] Use `frontend-design`: 10 shapes, each recognizable at 40 pixels without color and next to its main agent. The draw takes under 4 seconds and can be skipped. Look at screenshots. Commit.

### Task 5: Offline loot

**Files:** `src/economy/away.ts`, `src/app/store.ts`, `src/ui/map.ts`; test `tests/unit/economy/away.test.ts`

**Produces:** `collect(save, now: number): { save; cycles; scrap; hours } | null`.

- [ ] Tests: 24 hours give 6 wins' worth of the best zone won, 48 give the same; clocks that jump; collecting twice; under 10 minutes nothing is shown.
- [ ] One quiet line on opening: what was collected. Never what could have been. Commit.

### Task 6: Endless

**Files:** `src/content/{endless,networks}.ts`, `src/sim/{endless,battle}.ts`, `src/economy/endless.ts`, `src/ui/endless.ts`, `src/ui/hud.ts`; tests `tests/unit/endless.test.ts`, `tests/unit/economy/endless.test.ts`, `tests/e2e/endless.spec.ts`

**Produces:** `waveOf(network, seed, n): WaveGroup[]`; `MODIFIERS: Record<ModifierId, { text; good; bad? }>`; `offer(run): [ModifierId, ModifierId, ModifierId]`; `BattleDef.endless?: { seed: number; modifiers: ModifierId[] }`.

- [ ] Tests: the same seed gives the same run; reloading never changes the offer; every modifier does what its text says; loot is paid once per 5 waves; 60 waves stay under 2 ms a tick and 200 KB of save.
- [ ] Its place on the map, the choice screen, records with the squad. Check the three networks at both sizes. Commit.

### Task 7: Help and first use

**Files:** `src/content/help.ts`, `src/economy/next.ts`, `src/ui/map.ts`; tests `tests/e2e/help.spec.ts`, `tests/unit/economy/next.test.ts`

- [ ] Each new system appears in Help once it is open. Test: a random player never sees two systems open at the same moment. Commit.

### Task 8: Balance

**Files:** `tests/bots/{economy,builds,endless}.ts`, `tests/unit/economy-balance.test.ts`

- [ ] Tests: playing always earns more per hour than being away; Replays don't replace playing (at most half of all wins); a variant about every 20 to 30 battles; no variant always better or always worse; an average squad after region 2 reaches wave 15 to 25; the story targets of M3 still hold without any of these systems.
- [ ] Print the short table. Tune. Commit.

### Close

- [ ] All checks, `verification-before-completion`, one `requesting-code-review` pass, fix real problems.
- [ ] Update `docs/decisions.md` and `CLAUDE.md`. Summary under 200 words, then stop.
- [ ] With the player's go-ahead: merge, push and publish 0.4.0.
