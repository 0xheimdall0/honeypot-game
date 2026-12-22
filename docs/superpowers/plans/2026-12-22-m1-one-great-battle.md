# M1: One great battle. Implementation Plan

> **For agentic workers:** use superpowers:executing-plans, inline. The spec forbids subagents except the one review at the end. TDD for everything in `sim/`. Steps use checkboxes.

**Goal:** one battle on one network that is fun with simple content: 5 agents, 4 enemies, 8 waves, 3 to 5 minutes.

**Architecture:** `sim/` is a pure, seeded state machine stepped 30 times a second. The app feeds it orders and draws its state; it never changes the state itself. PixiJS draws the field, HTML the controls. All numbers live in `content/balance.ts`.

**Tech stack:** as M0. No new library.

**Spec:** `docs/spec.md` sections 3, 4, 9, 10. `docs/decisions.md` takes priority. Look: `design/stills/battle.html`.

## Global constraints

- Same seed and same orders give exactly the same battle. In `sim/`: no `Math.random`, dates, DOM or PixiJS, and only `+ - * /` and `Math.sqrt/min/max/floor/abs`, because other functions can differ between browsers.
- Battle state is plain JSON, so M2 can save it.
- Pause accepts orders. Speeds 1x and 2x. Aiming slows time to 25%.
- One of each agent. An agent at zero integrity is offline 10 s, then reboots on its socket. Never lost.
- Reroute: offline 2 s, then no new move for 8 s. Losing costs nothing. Retry is one tap.
- Touch targets 44 points, text 13 points, main actions in the lower half, portrait, safe areas.
- All visible text in `src/content/text.ts`. Red only for threats. Shapes as well as color.
- Not in M1: levels, ranks, modules, loot, saves, map, sound, haptics.

## Battle rules (first numbers; tuned in Task 6)

**Network "Old Mail Relay":** 2 entries, 7 sockets, 1 loop, at least 2 routes from each entry. All 5 agents are available, to test them together. (The real game starts with 3 slots.)

**Bandwidth:** start 120, +4 per second, plus kills. Deploy 50 to 90. Overclock 60, 110, 180.

| Agent | On its own | Ability (recharge) |
|---|---|---|
| Lintel, firewall | Holds up to 3 enemies at its node; they hit it | **Seal:** drag to a cable; nothing passes for 4 s (20 s) |
| Tine, hunter | Strong shots at one target | **Lance:** drag a line; heavy damage to everything on it (14 s) |
| Murmur, decoy | Enemies prefer routes through it | **Echo:** put a false Core on a node for 6 s; enemies turn to it (22 s) |
| Hasp, crypto | Slows nearby enemies, slowly shields nearby agents | **Unlock:** tap an agent; frees it and gives a full shield (16 s) |
| Vesper, ghost | Reveals nearby Trojans, marks targets for +30% damage | **Sweep:** drag a circle; reveals and marks all inside for 6 s (18 s) |

Overclock raises each agent's own job: hold count, damage, lure strength, slow, or range.

| Enemy | Behavior | Core damage |
|---|---|---|
| Worm | Copies itself after 8 s alive, at most 60 on the field | 2 |
| Botnet | Weak swarm. When its controller dies, drones lose half their speed and damage | drone 1, controller 3 |
| Trojan | Looks like harmless traffic until revealed, held, or it hits something. Real harmless traffic also passes | 4 |
| Ransomware | Attaches to the first agent it meets and locks it until freed or killed | 3 |

Core integrity 20. Waves 1 and 2 worms, 3 botnet, 4 mix, 5 Trojans, 6 ransomware, 7 mix, 8 everything. The next wave is shown before it comes.

**Stars:** win; Core undamaged; no worm copies itself.

**Touch:** drag an agent from the dock to a socket to deploy. Drag a deployed agent's dial to aim: the target moves 1.6 times as far as the thumb, so the top of the screen is reachable. Drag an agent on the field to reroute. Tap it to overclock.

## Review focus

1. A finger lifted outside the screen, a second finger, or an incoming call while aiming: the aim is canceled, nothing is spent, time returns to normal (Task 4).
2. The app goes to the background mid-wave: the battle pauses and stays paused on return (Task 4).
3. Orders that became invalid (socket taken, not enough Bandwidth, agent locked): refused with a visible reason, never spent (Task 2).
4. The ransomware dies, or its agent goes offline, while locking: no agent stays locked forever (Task 3).
5. All routes sealed or a false Core on a dead end: enemies wait or turn back, and never get stuck after it ends (Task 3).

### Task 1: Deterministic core

**Files:** `src/sim/{types,rng,graph,battle}.ts`, `src/content/{balance,networks,enemies,agents,text}.ts`, `tests/unit/{battle,content}.test.ts`

**Produces:** `createBattle(def: BattleDef, seed: number): BattleState`; `step(state: BattleState, orders: readonly Order[]): BattleEvent[]` (one tick, 1/30 s, changes `state`); `Order` = `deploy {agent, node}` | `overclock {agent}` | `reroute {agent, node}` | `ability {agent, x, y}`; `hashState(state): string`.

- [ ] Tests: two runs of 3000 ticks with the same seed and orders give the same hash; a JSON round trip at tick 1000 gives the same final hash; a different seed gives another; Bandwidth is 120 at tick 0 and 160 after 300 ticks; an unopposed enemy reaches the Core and removes its listed damage; Core at 0 emits `lost`; after wave 8 with no enemies left, `won`.
- [ ] Content tests: every entry reaches the Core by 2 routes; every id used in a wave exists; every id has a text.
- [ ] Implement, pass, commit.

### Task 2: Agents and orders

**Files:** `src/sim/{agents,orders}.ts`, `tests/unit/agents.test.ts`

**Produces:** refused orders emit `{ type: 'refused', order, reason }`, with reason `bandwidth | occupied | locked | moving | cooldown | offline | invalid`.

- [ ] Tests: deploy spends its cost once; a second deploy of the same agent is refused; overclock costs 60, 110, 180, then is refused; reroute is offline for 60 ticks and refused for the next 240; zero integrity is offline for 300 ticks, then back; each refusal leaves Bandwidth unchanged; Lintel holds 3 and the fourth passes; Tine hits only in range; Hasp slows; Vesper's mark adds 30%.
- [ ] Implement, pass, commit.

### Task 3: Enemies and abilities

**Files:** `src/sim/{enemies,abilities}.ts`, `tests/unit/{enemies,abilities}.test.ts`

- [ ] Enemy tests: a worm copies at tick 240 and never above 60; drones halve speed and damage when the controller dies; agents ignore a hidden Trojan, and attack it once revealed or held; ransomware locks, and the lock ends on kill, Unlock, or its agent going offline.
- [ ] Ability tests: one per ability with the values above; recharge starts on use; an empty Lance still recharges; enemies move again when Seal or Echo ends, also when every route was sealed.
- [ ] Implement, pass, commit.

### Task 4: Field, controls and time

**Files:** `src/app/{loop,input}.ts`, `src/render/{field,shapes}.ts`, `src/ui/{hud,panel}.ts`, `src/main.ts`, `tests/unit/loop.test.ts`, `tests/e2e/battle.spec.ts`

**Produces:** `createLoop(state, onEvents)` with `setSpeed(0 | 1 | 2)`, `setAiming(boolean)`, `queue(order)`, `advance(realMs): number` (blend between ticks, 0 to 1).

- [ ] Loop tests: 1000 ms gives 30 ticks at 1x, 60 at 2x, 7 or 8 while aiming, 0 when paused; an order queued during pause runs on the next tick; a 60 s gap adds at most 3 ticks.
- [ ] Draw the field as in the still: rings, cables, sockets, agents, 4 enemy shapes, Core. Show hits, holds, locks, reveals and ability effects. Reuse drawn objects, for 150 enemies.
- [ ] Controls: dock, Bandwidth, pause, speed, wave and next wave, agent panel, visible refusal reasons.
- [ ] Browser tests at both sizes: deploy by drag; aim slows time, and a canceled aim spends nothing; hiding the page pauses; every control is at least 44x44 and inside the safe area.
- [ ] Look at screenshots, fix, commit.

### Task 5: Start, end and learning by doing

**Files:** `src/ui/{briefing,result,hints}.ts`, `tests/e2e/flow.spec.ts`

- [ ] Briefing: enemy types with one line each, and Start.
- [ ] Hints: one line at a time, gone once done: deploy, overclock, ability, reroute. Not repeated on retry.
- [ ] Result: stars, what got through, one concrete suggestion chosen from the enemy that did most Core damage, and Retry in one tap.
- [ ] Browser tests: win and lose screens, retry starts a fresh battle, hints appear in order. Look at screenshots. Commit.

### Task 6: Is it fun? Balance and speed

**Files:** `tests/bots/{placement,active}.ts`, `tests/unit/balance.test.ts`, `src/content/balance.ts`

- [ ] Two automatic players, 20 seeds each. Tune until: battles last 3 to 5 minutes; placement only wins 40 to 70%; good ability timing wins at least 90%; each agent, when left out, lowers the win rate or the Core left; no single agent alone wins.
- [ ] Print the results as a short table.
- [ ] A temporary "Speed test" button on the briefing: 150 enemies and a frame counter, for the iPhone check. Removed after M1.
- [ ] Play full battles in the browser, fix what feels slow or unclear. Commit.

### Close

- [ ] All checks, `verification-before-completion`, one `requesting-code-review` pass, fix real problems.
- [ ] With the player's go-ahead: merge, push and publish 0.1.0.
- [ ] Summary under 200 words, then stop.
