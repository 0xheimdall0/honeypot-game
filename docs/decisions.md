# Decisions

`docs/spec.md` is the approved design. Where this file differs, this file wins.

## Approved by the player, 2026-12-22

1. **One of each agent per battle.** No duplicate deployments. Early networks are small, and overclocking is the main Bandwidth cost.
2. **Agents can be damaged.** At zero integrity an agent goes offline for about 10 seconds, then reboots on its socket. Never lost; nothing carries over after the battle.
3. **A longer game with room to grow.** The game must last multiple days and be easy to expand, even if it is harder and takes longer to farm. (This replaces the suggested 5 to 7 hour story.)
4. **Offline loot is capped.** A full 24 hours gives about 6 wins' worth of Cycles and Scrap. No fragments or Signals. (Replaces "about 25% of active play".)
5. **Echo replays count as wins** in "first agent at rank 5 in 20 to 25 wins".

## How decision 3 is applied (my numbers, to be proved by the economy bot)

| Target | Value |
|---|---|
| Main story | 8 to 12 hours, as in the spec |
| Extra wins needed in a row, regions 1 and 2 | at most 2, as in the spec |
| Extra wins needed in a row, regions 3 to 5 | at most 4 (the spec said 2) |
| Everything: stars, threat levels, all agents, strong builds | 40 hours or more |

- Later zones are harder. Good timing and good builds reduce the extra wins needed.
- Unchanged: a meaningful upgrade every 2 to 3 battles, and no energy, lives, timers or streaks.
- Regions, zones, agents, enemies, sets and endless networks are data. Adding one must not need engine changes or break an old save.

## Small choices

- Git commits use the GitHub no-reply address, because the repo may be public.
- App identifier: `dev.heimdall.honeypot`. It must never change, or updates would lose the save.

## Look (approved by the player on 2026-12-22)

- Ice white is my network, red is threats. Family accents: firewall amber, hunter lime, decoy lilac, crypto teal, ghost blue.
- Gemunu Libre for titles and numbers, Atkinson Hyperlegible Next for text. Both SIL Open Font License, in `design/fonts/`.
- An ability's target is exactly under the finger, since 0.3.1. Before, it started on a suggestion and moved 1.6 times as far, so dragging onto a target missed it. A short drag that stays below the Core uses the suggestion.
- The Core sits low, near the thumb. Its range rings run off the screen, and the controls sit on one of them.
- First agents, working names: Lintel (firewall), Tine (hunter), Murmur (decoy), Hasp (crypto), Vesper (ghost).
- Each rank adds a doorway to Lintel. The other agents will grow in their own way.
- The first release tag comes only after this branch is merged into `main` and pushed: the release job reads its files from `main`.

## Battle rules added while building M1 (found with the automatic players)

- Ransomware drains the agent it locks. Otherwise it could lock everyone, Hasp included, and the battle would never end.
- Worms held by Lintel don't copy themselves. Otherwise Lintel made worms worse.
- Each wave is 9.5% tougher than the one before.
- The first enemies arrive after 5 seconds, so there is time to place an agent.
- Orders given while paused happen at once, so the player sees them.
- Tapping an agent's button, then a target, works like dragging.

## Growth, saves and loot, added while building M2

- Six short zones in a row stand in for the map until M3. Their names and enemies may change.
- A lost battle still gives part of the fragments: half of a win's, times the share of waves cleared, rounded down. (The plan rounded up, but then giving up after one wave earned fragments faster than winning.) Ending a battle early counts as a loss.
- A battle left halfway resumes from the start of its wave. Rewards are paid once.
- The hint about what is new appears one system at a time: levels, then modules, then ranks.
- Shields grow with the integrity of the agent that gives them. Lintel with Keystone can't be moved.
- Rarity is shown by one to four marks, not by a color, because color already means something.
- Chip numbers changed after measuring. **Lantern** marked everything for 15% and stopped shooting, which was much worse than no chip: it now marks for 50% and shoots for half. **Guardian** gained little from faster shields: they are now also twice as big, and it slows half as much instead of not at all.
- High levels cost more than planned, so the story lasts long enough. Cycles per win were raised in the early zones, so nobody waits there.
- The story estimate (8.1 hours, 95 battles) comes from an automatic player on a sketch of 40 zones. It assumes 4.7 minutes per battle with everything around it, which nobody has measured yet.

## Map, squad and places, added while building M3

- Two agents (Tine and Lintel) from the start. Vesper, Hasp and Murmur are found on the map, each just before the battle that needs it. The squad has 3 places, a 4th after Relay 7, a 5th after Deep Freeze.
- A practice with each agent, the briefing, the card behind a held button, and Help all use the same words about who does what.
- The game suggests a squad for each battle. It is a good one, not the only one: with a few extra levels, every battle can be won without any one agent, except the one the map has just given.
- Every kind of enemy arrives alone first. **Spyware** takes 3 Bandwidth a second and gives all of it back when destroyed. A **logic bomb** explodes when destroyed or after 14 seconds, and hurts everyone near, also other enemies. **The Collector**, the boss of region 2, heals from everything destroyed near it.
- The first battle has 5 short waves instead of 8, because only two agents play it.
- Squad power is the average of the squad, not of all agents.
- Places without a battle save the moment they are solved, before their last page is shown. The receiver can be visited again.
- Help opens over a paused battle. Practice is offered only from the map, so a battle is never left for it.
- Measured with automatic players: 28 battles through both regions, about 2 losses, never more than 2 extra wins in a row. The estimate for the whole story stays at 8.1 hours.

## Reasons to return, added while building M4

- New systems open one at a time along the map: Replay, tracking, threat levels, collecting while away, Intercept, Endless. The map tells about one, and it counts as heard when the player goes on.
- The spec's instant replay is called **Replay**, because Echo is already Murmur's ability. A win gives 2, as in the spec, so up to two of three wins can be Replays. The plan wanted at most half; the spec counts more.
- Threat levels are zones of their own (`relay1#2`), with their own stars, luck and drops.
- All agents found collect while away, not only those outside the squad: with five agents and five places nobody would be left. A full day brings 6 wins' worth of the best place, no more. Breaks under 10 minutes don't count.
- Intercept: 10 Signals, 20% for a variant and certain on the 10th draw, never one already owned. With none left, 10 Signals bring an epic module.
- A variant changes only the ability. In the same battles all ten are within 12% of the agent itself. Vigil marks at half strength, and Skeleton also wakes agents that are down, because less was a trap.
- Practices always show the agent's own ability.
- Endless runs in blocks of 5 waves. Loot is paid after each block, together with the choice of three, so closing the app never loses or doubles it. A run has its own place next to a story battle.
- An average squad after region 2 holds 19 to 23 waves. The next network opens at 10.
- Endless is a link on the map, and its main button once the story has nothing left, so the row below stays at five.

## The whole network, part 1, added while building M5

- M5 is three releases. Part 1 (0.5.0) brings region 3, Sleet, Cinder, Moth and Rime with two variants each, and the Rootkit.
- A new agent joins 3 levels below the average of the strongest agents, as many as fit in a squad, with matching ranks. Taking the chosen squad instead would give free levels to a squad of one. Reset goes back to that point and returns only what was paid.
- Two of a family in the squad: 6% more damage and integrity for both. All three (from part 2 on): 15%, and abilities 10% sooner.
- The squad has a 6th place after the fourth battle of region 3.
- From the sixth agent on, screens show only the squad. A tap on a place, or on "All", opens every agent by family. With up to five agents nothing changed.
- **Rootkit:** its cable trembles, but only a Ghost finds it. Until Moth is found, Vesper is the only one, so this is the one case where an agent can be required. Everyone has Vesper by then.
- Changed after building, because two sides were nearly the same as Sluice: **Smoke** slows by 40%, singes a little, and nobody can lock or copy in it. **Glaze** ices a cable, and everyone on it stops once.
- Changed after measuring: Freeze lasts 3.2 seconds, Crack and Light are a little weaker, and Moth's chip Glow keeps half of its trace. In the same battles the eight new variants are within 13% of the agent itself.
- What was decided about one place in region 1 is remembered in region 3. Nobody misses anything, whatever they chose.
- Endless brings Rootkits only to players who have met them. That is fixed when a run starts.
- Measured with automatic players: about 49 battles through all three regions, about 3 losses, never more than 4 extra wins in a row. At the recommended power a relaxed player wins 80 to 100% of the battles in region 3. The whole story is still estimated at 8 to 9 hours; regions 4 and 5 in it are a sketch.

## The whole network, part 2, added while building M5

- Part 2 (0.6.0) brings region 4, Foil, Eddy, Splice and Bollard with two variants each, the Spoofer and a second boss.
- **Foil** keeps locks and theft from agents in range. **Eddy** sends every enemy back once, and a worm's timer for copies starts again. **Splice** repairs agents in range, but never itself or anyone who is locked. **Bollard** holds one enemy, and lets it go when a stronger kind comes, however worn down either is. Ransomware can't lock it. Its Anchor needs no aiming.
- Both bosses resist: they can't be held, pulled or sent back by a socket, and Freeze, Turn and Anchor work for a shorter time.
- **Spoofer:** looks like another enemy, with one thin cut through its shape. The first hit only takes off its mask, however heavy it is. A Ghost or passing an agent does it without wasting a hit. It never behaves like the one it looks like.
- Changed after measuring: all four newcomers hit harder than planned, and Bollard most, because it holds only one. Splice's Bridge also makes that agent stronger for 5 seconds. In the same battles all eight new variants are within 13% of the agent itself.
- Endless brings Spoofers only to players who have met them, fixed when a run starts. One of its networks is now shown as Downdraft, because its old name is needed elsewhere. Records stay.
- The frequency from region 1 has a second use. What was decided about one place in region 2 is remembered in region 4. Nobody misses anything.
- Measured with automatic players: about 75 battles through all four regions, about 10 losses, never more than 4 extra wins in a row. The automatic player keeps one squad while it catches up, as a person would. The whole story is still estimated at about 8 hours.

## The whole network, part 3, added while building M5

- Part 3 (0.7.0) brings region 5, Plumb and Wick with two variants each, the last boss, and the end of the story.
- **Plumb** (hunter) rarely shoots, but very hard, at the strongest enemy anywhere on the field. Its Deadline destroys an enemy with little left. A boss only takes a hit, a mask only comes off, and a hidden enemy can't be hit. **Wick** (ghost) finds everything hidden, far around it. Enemies in its Lamp take more damage.
- Every family now has three agents.
- The last boss resists like the other two. How it fights is only in the code and in Help, once it was met.
- The story ends with one decision and a last page, which can be read again from the map. Both answers are an ending, and neither costs anything. Afterwards the map counts the stars and hidden places still open, and Endless goes on.
- Someone who finished 0.6.0 goes on by scanning from its last battle. No new save version was needed.
- Region 5 needs better modules, not only levels: with levels and ranks alone, power ends at about 440, and the last battle recommends 576.
- A test asked whether a chip is a trap in one place only. Plumb's Counterweight is weak against crowds and strong against tough enemies, so chips are now measured in two places, as variants already were.
- Measured with automatic players, six runs through all 40 battles: 7.8 to 9.1 hours, 8.5 on average, and never more than 4 extra wins in a row. This counts 4.7 minutes for each battle with everything around it, which nobody has measured yet. The highest threat level of the last battle is won only by a completely finished squad, about half of the time.
- Fixed after the review: Hasp no longer refills the shield of an agent that is locked. With high levels and a low rank it could refill faster than ransomware drains, and such a battle never ended. Hasp's Unlock and its rank 3 still end locks.
- Fixed after the review: the last boss takes no aimed ability while it can't be hurt, a short strong mark no longer ends a longer weak one, and range counts for Plumb's power only with Short Line, because it reaches the whole field already.
- Until the last page was read once, it is the main button on the map, so closing the app early doesn't hide it.

## After 0.7.0

- Fixed: a double tap in a puzzle could zoom the whole app in. Capacitor only stops pinching, so the page itself now forbids zooming, on every screen. The iPhone's own Zoom in Accessibility still works.

## Sound, added after 0.7.1

- Asked for: calm background music and sound effects, like in Nightfab and The Tyrant's Sky. As there, the app makes every sound itself (`src/content/sound.ts`), so there are no files and no licenses.
- **Music:** eight slow chords with far pings, never exactly the same twice. A battle adds a quiet pattern, and danger adds a low pulse: threats near the Core, a boss, a hurt Core, a crowd. Hidden enemies don't change it, so it gives nothing away.
- **Effects:** one voice for each family, in the same scale as the music. Shots are very quiet and can't pile up. Hits on agents are silent.
- Two volumes in Settings: Off, Quiet, Normal, Loud. Both start at Normal. They belong to the phone, not to the save.
- Sound starts with the first touch, stops in the background, follows the silent switch and lets the player's own music go on.
- `node tests/bots/listen.mjs` writes the sound into files and measures it. The first version had music 10 dB louder than most effects.
- Vibration, also in the spec, wasn't asked for and isn't included.
