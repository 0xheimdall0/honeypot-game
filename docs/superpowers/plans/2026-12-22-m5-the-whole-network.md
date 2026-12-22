# M5: The Whole Network. Implementation Plan

> **For agentic workers:** use superpowers:executing-plans, inline. The spec forbids subagents except the one review at the end of each part. TDD for `sim/`, `economy/` and saves. Steps use checkboxes.

**Goal:** the map reaches its end: regions 3 to 5, all 15 agents, every enemy, two more bosses, and the end of the story.

**Architecture:** the engine stays. An agent, enemy, network, zone or place is an entry in `content/` plus one small rule in `sim/`. What assumed one agent per family is changed first, so the later parts are mostly content.

**Tech stack:** as M4. No new packages.

**Spec:** `docs/spec.md` sections 3, 4, 7, 11. `docs/decisions.md` takes priority. The story is in `docs/story-spoilers.md`, for the builder only.

## Global constraints

- All earlier constraints stay: exact seeded battles, numbers and words in `content/`, 44-point targets, 13-point text, reduced motion, no lives, energy, timers or streaks, nothing for real money.
- **Calm screens**: one main thing per screen, rarely needed choices behind one button. This matters more with 15 agents.
- "Drag to" means the target is under the finger, and is tested by dragging.
- Saves from 0.4.0 keep everything, including a stored battle and an Endless run. The app identifier never changes.
- **No spoilers.** Names of the new regions, what their places mean, how agents are found, the ideas behind the bosses and the ending go only in `docs/story-spoilers.md`. Not in this plan, commits, test names or chat.
- Browser tests plant saves only through `noGame` and `withSave`.
- Not in M5: sound, and the final polish of animation and performance (M6).

## Three parts, each published and tested on the phone

M5 is about three times as large as M4. One release at the very end would mean one long wait, and no feedback on the new agents until everything depends on them.

| Part | Version | Battles | Other places | New agents | New enemy | Also |
|---|---|---|---|---|---|---|
| 1 | 0.5.0 | 8 | 4 | Cinder, Sleet, Rime, Moth | Rootkit | 6th squad place, family bonus, room for 15 agents |
| 2 | 0.6.0 | 8 | 4 | Foil, Eddy, Splice, Bollard | Spoofer | second boss |
| 3 | 0.7.0 | 8 | 4 | Plumb, Wick | none | last boss, the end, whole-story balance |
| Total with today | | 40 | 25 | 15 | all 8 | 3 bosses |

This file plans part 1 in detail. Parts 2 and 3 get their own detailed tasks once the part before has been played.

## Decisions for the player

1. **Three releases** instead of one.
2. **New agents join close to my level.** An agent found ten hours in would otherwise start at level 1 and never be used. It joins 3 levels below the squad's average, with the squad's average rank rounded down. A reset brings it back to that level, and refunds only what was really paid.
3. **Family bonus: 2 is small, 3 is big.** The spec says 4 for the big one, but there are 3 agents per family and one of each per battle. Two of a family: 6% more damage and integrity for those two. Three: 15%, and their abilities are ready 10% sooner.

## All ten agents at a glance

Color shows the family, so the outline must tell agents of one family apart at 40 pixels. All numbers are starting points for the bots.

| Agent | Family | What it does | Ability |
|---|---|---|---|
| Cinder | Firewall | Holds nobody. Whatever is on a cable next to it burns | Flare: a cable burns |
| Bollard | Firewall | Holds one single enemy, however strong, but no boss | Anchor: nothing near it moves for a moment |
| Sleet | Hunter | Quick, weak shots at the three nearest | Hail: hits everything in a circle for 3 seconds |
| Plumb | Hunter | Slow, very heavy shots across the whole field | Deadline: one enemy, destroyed at once when it is weak enough |
| Foil | Decoy | Takes locks and theft meant for others, and shrugs them off | Double: a copy of an agent fights along for 8 seconds |
| Eddy | Decoy | Sends each passing enemy back one cable, once | Turn: everything in a circle walks back for 3 seconds |
| Rime | Crypto | Every hit chills, and chilled enemies are slower | Freeze: everything in a circle stands still |
| Splice | Crypto | Repairs agents nearby | Restart: an agent is back at once, overclocked for a moment |
| Moth | Ghost | Its hits leave a trace that keeps hurting | Swarm: clings to one enemy, and jumps on when it falls |
| Wick | Ghost | Finds everything hidden, far around | Lamp: a light that stays. Enemies in it take more damage |

## Part 1: the four agents in detail

| | Cinder | Sleet | Rime | Moth |
|---|---|---|---|---|
| Good against | drone, worm, spyware | drone, worm, spyware | ransomware, bomb, collector | rootkit, trojan, controller |
| Weak | single heavy enemies | heavy enemies, armor of late waves | does little damage alone | swarms |
| Works with | Lintel holds them in the fire | Rime keeps them in the hail | Sleet | Tine |
| Rank 3 | Flare also catches the cables at its far end, half as strong | Hail lasts 2 seconds longer | Frozen enemies take 20% more damage | Swarm jumps to two enemies |
| Rank 5 | Burning worms can't copy themselves | Each hit on the same enemy is 5% stronger, up to 50% | A fully chilled enemy stops for 1 second, once | A trace also shows what is hidden next to it |
| Chip a | Embers: burns 3 seconds longer after the cable | Downpour: six targets, weaker | Black Ice: chill spreads to neighbours | Gnaw: up to 3 traces on one enemy |
| Chip b | Hearth: holds one enemy, burns half as much | Focus: all shots at one target | Thaw: no chill, repairs agents nearby | Glow: no trace, finds hidden things 1.5 times as far |
| Variant 1 | Kiln: 4 times as hot, a third as long | Squall: the hail wanders along a cable, away from the Core | Glaze: a cable at half speed for 8 seconds | Beacon: a light that finds everything hidden, for 8 seconds |
| Variant 2 | Smoke: slows by 40% instead of burning | Icicle: one very heavy hit after 1.5 seconds | Shatter: hurts by how chilled they are, freezes nobody | Siphon: the swarm brings Bandwidth instead of damage |

**Rootkit:** invisible and untouchable for shots, unless a Ghost agent has it in range or it is marked. Lintel still holds it, and abilities that hit an area still hit it. So it's never unfair, the player always sees a cable tremble where it walks. It drops the disguise for good once found.

## Review focus

- An old save with levels, ranks and Signals: four new agents, a sixth place and 8 new variants appear without changing anything that was there.
- Resetting an agent that joined at level 20: no free Cycles or fragments, also after several resets.
- A stored battle or an Endless run from 0.4.0, played on in 0.5.0: same agents, same waves.
- A squad without a Ghost agent meets a Rootkit: hard, but the battle always ends and can be won with area abilities.
- 9 agents now and 15 later on the smallest iPhone: every button at least 44 points, no page that needs two fingers' worth of guessing.
- Tracking, Replay and the draw's "family with the fewest fragments" with several agents in a family.

---

### Task 1: More than one agent per family

**Files:** `src/sim/{types,loadout,agents}.ts`, `src/economy/{types,agents,migrations,power,squad,intercept,track}.ts`, `src/content/{balance,map}.ts`; tests `tests/unit/economy/family.test.ts`, `tests/unit/economy/squad.test.ts`

**Produces:** `AgentSave.joined: { level: number; rank: number }`; `joinAs(save): { level; rank }`; `FAMILY_BONUS: Record<2 | 3, { damage; hp; recharge }>`, applied in `loadout(save, agent)`; `BattleDef.loadouts` keeps it, so stored battles don't change; save version 4; `SLOT_NODES` gets one place in region 3.

- [ ] Tests: a real 0.4.0 save as fixture migrates with nothing lost (`joined` is level 1, rank 1 for the first five); joining, levelling, resetting twice gives back exactly what was paid; the bonus counts only the squad, and shows in power; no family trio is more than 10% better than the best mixed squad.
- [ ] `suggestSquad` with 15 agents: no fixed favorites (`ALWAYS`) by name but by role, a Ghost agent whenever a zone has Rootkits, under 5 ms.
- [ ] Build it. Commit.

### Task 2: Room for 15 agents

**Files:** `src/ui/{menu,agent,brief,endless,hud}.ts`, `src/style.css`; tests `tests/e2e/squad.spec.ts`, `tests/e2e/growth.spec.ts`

**Produces:** `rosterPage(menu, { chosen; pick; max? }): Screen`, all found agents grouped by family, 3 in a row, unknown ones not shown at all.

- [ ] Agent page: the row below shows the squad, and one button opens the roster. Before a battle: the squad only, and a tap on a place opens the roster for that place, with who is good against this zone first.
- [ ] Six agents in the battle's dock at 375 points: every target at least 44 points and no overlap.
- [ ] Use `frontend-design`. Tests with 5, 9 and 15 agents at both sizes. Look at screenshots. Commit.

### Task 3: Rootkit

**Files:** `src/sim/{enemies,damage,agents}.ts`, `src/render/{field,shapes}.ts`, `src/content/{balance,text,help}.ts`; test `tests/unit/enemies.test.ts`

**Produces:** `isHidden(e)` also covers a Rootkit; `EnemyKind` gains `rootkit`; a `tremble` drawn where it walks.

- [ ] Tests: no agent shoots at it before a Ghost has it in range; Vesper's Sweep, marks and `zeroTrust` find it; Lintel holds it; Lance and Seal hurt it; it stays found.
- [ ] Its look, its help entry with one or two correct sentences about the real threat. Commit.

### Task 4: Cinder and Sleet

**Files:** `src/content/{balance,text,growth-text,variants,practice}.ts`, `src/sim/{abilities,agents,enemies}.ts`, `src/render/{shapes,field}.ts`; tests `tests/unit/agents-region3.test.ts`, `tests/e2e/drag-practice.spec.ts`

- [ ] One failing test each for: normal attack, ability, rank 3, rank 5, chip a, chip b, both variants. Then build it.
- [ ] 6 outlines (agent and 2 variants each), idle, attack and ability effect, aiming drawn as large as it really hits, also for variants. A practice for each, done by dragging in the test. Look at them side by side at 40 pixels in gray.
- [ ] Commit after each agent.

### Task 5: Rime and Moth

**Files and steps:** as Task 4.

- [ ] Rules to settle with a test: chill and Hasp's slow add up to at most 70%; the Collector can be frozen for a third of the time only; a trace still counts for the agent when Moth is offline.

### Task 6: Region 3

**Files:** `src/content/{networks,zones,map,story,puzzles}.ts`, `src/render/{map,pictures}.ts`, `docs/story-spoilers.md`; tests `tests/unit/content.test.ts`, `tests/unit/economy/map.test.ts`, `tests/e2e/places.spec.ts`

**Produces:** `RegionId` gains 3; 8 zones on 3 new networks; 4 places with the four known interactions; at least 1 hidden place; the four agents found along the way, each before the battle that needs it; the 6th squad place.

- [ ] First write the region's places, clues and links to earlier regions into the story file, and check them against "Clues that must stay true".
- [ ] Tests: the lead goes on from the end of region 2 also in an old save where everything was cleared; every place can be reached; choices from earlier regions are read; Rootkits arrive alone first.
- [ ] The region's own mood on the map, never red. Threat levels, Replay, Signals and offline loot work there without extra code. Look at screenshots. Commit.

### Task 7: What the new things touch

**Files:** `src/content/{endless,help}.ts`, `src/economy/endless.ts`, `src/ui/{intercept,map}.ts`; tests `tests/unit/economy/endless.test.ts`, `tests/e2e/intercept.spec.ts`

- [ ] Endless brings Rootkits only to players who have met them, decided when a run starts, so a run stays the same when resumed.
- [ ] The Intercept page shows sides of agents already found, for up to 15 agents without becoming a wall. Tracking names the agent, not only the family. Commit.

### Task 8: Balance

**Files:** `tests/bots/*`, `tests/unit/{economy-balance,balance-zones}.test.ts`

- [ ] The bots learn the new agents and layouts for the 3 networks. Tests: the 8 zones at recommended power are won 85 to 97% of the time by a casual player; no agent is in every best squad, none in no good one; each variant within 12% of its agent; at most 4 extra wins in a row; a real step forward every 3 battles or sooner; the story estimate stays between 8 and 12 hours with the real numbers of region 3.
- [ ] Each measuring run finishes in about a minute. Print the short table. Commit.

### Close of part 1

- [ ] All checks, `verification-before-completion`, one `requesting-code-review` pass, fix real problems.
- [ ] Update `docs/decisions.md` and `CLAUDE.md`. Summary under 200 words, then stop.
- [ ] With the player's go-ahead: merge, push and publish 0.5.0.

## Part 2 in detail (0.6.0)

Same way of working as part 1. All numbers are starting points for the bots.

| | Foil | Eddy | Splice | Bollard |
|---|---|---|---|---|
| Family | Decoy | Decoy | Crypto | Firewall |
| Does | Ransomware near it locks nobody, spyware near it steals nothing. Foil takes a hit instead | Sends whoever passes its socket back one cable, once each | Repairs agents nearby, but nobody who is locked | Holds one enemy, always the strongest that came. Not the boss. Ransomware is held, too |
| Good against | ransomware, spyware | trojan, bomb, worm, drone | bomb, controller | ransomware, trojan, rootkit, controller |
| Weak | Little damage alone | Stops nobody for good | Hardly any damage | Swarms walk past it |
| Works with | Tine | Sleet | Lintel | Cinder |
| Ability | Double: an agent attacks twice as often for 8 seconds | Turn: everything in a circle walks back for 3 seconds | Restart: an agent is back at once, with full integrity, and hits harder for 5 seconds | Anchor: nothing near Bollard moves for 3 seconds |
| Rank 3 | Double lasts 3 seconds longer | Turn lasts 1.5 seconds longer | Its ability is ready 5 seconds sooner | Anchor hurts whoever it stops |
| Rank 5 | Ransomware it fools loses half its integrity | Whoever it sends back is marked | Agents near it come back in half the time | What it holds does half the damage to it |
| Chip a | Scapegoat: takes half the damage of agents nearby | Whirlpool: sends back twice, hits half as hard | Solder: repairs only the most damaged one, three times as fast | Chain: holds two, hurts each half as much |
| Chip b | Understudy: Double is ready sooner, but Foil protects only itself | Riptide: hurts whoever it sends back, but no longer shoots | Live Wire: repairs nobody, agents nearby hit harder | Ballast: hits what it holds twice as hard, and shoots at nobody else |
| Variant 1 | Troupe: everyone attacks faster for a moment | Gyre: pulls a circle together to its middle | Patch: repairs everyone by a share | Capstan: pulls one enemy over and holds it |
| Variant 2 | Dummy: nothing can hurt or lock one agent for 6 seconds | Backwash: one enemy starts again at its entrance | Jumper: an agent's ability is ready at once | Mooring: a smaller Anchor, anywhere |

**Spoofer:** wears the look of another enemy, with one small flaw in the outline. The first hit only takes the mask off and does nothing else, so a heavy ability is wasted on it. A Ghost takes the mask off without wasting anything. Passing an agent does, too.

**Rules that must hold:** a battle always ends (nobody locked is repaired, no loop of sending back, no boss held forever); the boss resists Turn, Anchor and Gyre as it resists Freeze; saved battles from 0.5.0 go on unchanged; the order of random numbers in old battles stays the same.

- [ ] **Task 1:** Foil and Eddy. One failing test for each line of the table, then rules, words, outlines, aiming, practice.
- [ ] **Task 2:** Splice and Bollard, the same way.
- [ ] **Task 3:** Spoofer and the second boss: rules, looks, help entry with a true sentence.
- [ ] **Task 4:** Region 4: 3 networks, 8 battles, 4 places and a hidden one, the four agents before the battles that need them. Choices from earlier regions are read. The story file first.
- [ ] **Task 5:** Endless (Spoofers only for those who met them, fixed at the start of a run), Help, Signals and the roster with 13 agents.
- [ ] **Task 6:** Bots and balance, with the same limits as part 1. Short table.
- [ ] **Close:** as part 1. The player's go-ahead before 0.6.0 is published.

## Part 3 in detail (0.7.0)

Same way of working as part 2. All numbers are starting points for the bots.

| | Plumb | Wick |
|---|---|---|
| Family | Hunter | Ghost |
| Does | Slow, very heavy shots at the strongest enemy, anywhere on the field | Finds everything hidden, far around it |
| Good against | ransomware, controller, trojan, both bosses | rootkit, spoofer, trojan |
| Weak | Wastes its shots on swarms | Its own shots are very light |
| Works with | Wick | Plumb |
| Ability | Deadline: one enemy is destroyed at once when little of it is left. Otherwise it takes a heavy hit. A boss only takes the hit | Lamp: a light that stays. Enemies in it are found, and take more damage |
| Rank 3 | Ready again in half the time when it destroys someone | The light lasts longer |
| Rank 5 | What a shot has left over hits the next enemy nearby | Whoever Wick finds is marked |
| Chip a | Counterweight: shoots a third less often, hits more than twice as hard | Long Wick: finds everything on the whole field, all of it takes a little more damage, but never shoots |
| Chip b | Short Line: reaches only a part of the field, shoots much faster | Trimmed: reaches half as far, hits several times as hard |
| Variant 1 | Pendulum: hits the three strongest enemies | Flash: a large circle is found, and stands still for a moment |
| Variant 2 | Level: a line across the whole field hits everything on it | Candle: a light at one agent. It reaches farther and hits harder |

**Rules that must hold:** a masked or hidden enemy is never destroyed by Deadline; the last boss can always be beaten, also by a squad that can't reach every part of the field; a battle always ends; battles, runs and saves from 0.6.0 go on unchanged; everything can still be played after the end.

- [x] **Task 1:** Plumb and Wick. One failing test for each line of the table, then rules, words, outlines, aiming, practice.
- [x] **Task 2:** The last boss: rules, looks, help entry with a true sentence.
- [x] **Task 3:** Region 5: 3 networks, 8 battles, 4 places and a hidden one. Both agents before the battles that need them. Every open thread of the story is closed. The story file first, checked against "Clues that must stay true".
- [x] **Task 4:** The end: one decision, a quiet last page, and a map that says what can still be done. An older choice is remembered. It can be read again.
- [x] **Task 5:** Roster, Signals and Help with all 15 agents, 30 variants.
- [x] **Task 6:** The whole story with the bots: 8 to 12 hours, at most 4 extra wins in a row everywhere, 40 hours or more for everything (ranks, variants, stars, threat levels). Short table.
- [x] **Close:** as part 2. The player's go-ahead before 0.7.0 is published.
