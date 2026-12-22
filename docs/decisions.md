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
