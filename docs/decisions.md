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
