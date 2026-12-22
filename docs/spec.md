# Build "Honeypot", a cybersecurity tower defense for iPhone

You are building a complete single-player mobile game with me. I approved the design below. Read this whole file before you do anything, then follow "How to work".

---

## 1. The game in short

I own one small server in a dark, unknown network. Malware travels along the cables towards my Core. I place **agents** (living programs, my collectible characters) on the network to stop it, farm fragments and modules, upgrade my agents, and scan the dark to discover new nodes, secrets and more agents.

**What it must feel like**
- Active: I make decisions during a battle, not only before it.
- Generous: a meaningful upgrade every 2 to 3 battles.
- Curious: there is always something strange at the edge of the map.
- Clear: I always know what to do next.

**What would make it a failure, even if it works**
- I don't know what to do or where to go.
- Something stops me from playing: lives, energy, cooldown timers between battles, streaks, missed daily rewards.
- It becomes a slow grind (my complaint about Idle Heroes).
- It looks like a generic AI-made web page, or like my other game Nightfab (a neon cyberpunk city).

**Not wanted:** shop, ads, real-money anything, accounts, PvP, analytics, online requirement, typed terminal commands.

---

## 2. Setup: plugins and skills

Check which of these are installed. If one is missing, give me the exact command and wait for me to run it. All are in the official marketplace.

```
/plugin install superpowers@claude-plugins-official
/plugin install frontend-design@claude-plugins-official
/plugin install typescript-lsp@claude-plugins-official
/plugin install playwright@claude-plugins-official
```

If a plugin is not found, have me run `/plugin marketplace update claude-plugins-official` and retry. After installing, `/reload-plugins`. The TypeScript plugin may also need its language server installed (`npm install -g typescript-language-server typescript`).

**When to use each**

| Moment | Use |
|---|---|
| Start of the project | superpowers `brainstorming` only for real gaps or contradictions in this file. The design is already approved: do not reopen it. Then `writing-plans` |
| Each milestone | `executing-plans`, one plan per milestone |
| Simulation, economy, loot, saves | `test-driven-development` |
| Any bug | `systematic-debugging` before you try a fix |
| Before the first screen, and for each new screen | `frontend-design`, following section 9 |
| Checking screens | Playwright, at iPhone size |
| Finding or renaming code | the TypeScript language server, instead of reading whole files |
| End of each milestone | `verification-before-completion`, then one `requesting-code-review` pass |

**Keep token usage low**
- Don't start subagents, except for the one review at the end of each milestone.
- Read only the parts of files you need. Don't reprint files or long logs.
- Keep `CLAUDE.md` under 80 lines: commands, structure, conventions, current milestone.
- Put game content in data files, so adding an agent never means touching the engine.
- Take screenshots only when a screen has changed.

---

## 3. Battles

A battle takes 3 to 5 minutes and has about 8 waves.

**The field:** a network graph of nodes and cables. Malware enters at one or more entry points and follows the cables to my Core. Some nodes are **sockets**, where agents can stand. Branches and loops matter, because some agents change the route.

**My squad:** I bring up to 6 different agents. Early in the game I have 3 slots, and exploring unlocks the others.

**Bandwidth** is the battle currency. I start with some, and gain it over time and from kills. I spend it to:
- **Deploy** an agent on a socket.
- **Overclock** a deployed agent (3 levels, for this battle only).

**What I do during a wave**
- **Trigger abilities:** each agent has one active ability that I aim with a drag or a tap. It recharges in 10 to 30 seconds.
- **Reroute:** move an agent to another free socket. It goes offline for 2 seconds while moving, then can't move again for 8 seconds.
- **Pause at any time** and still give orders. Offer 1x and 2x speed.
- While I aim an ability, time slows down.

Winning only by placing agents should be possible in easy zones. Harder zones should reward good timing.

**Before a battle** I see the enemy types, the possible drops and a recommended power. The recommendation informs me and never blocks me.

**Losing** costs nothing. I keep half of the fragments I earned, see what got through, and get one concrete suggestion. Retry is one tap.

**Three stars, easy to finish but hard to perfect:**
1. Win.
2. The Core takes no damage.
3. A challenge specific to this zone, for example "win with 4 agents" or "never let the worm copy itself".

### Agent families

| Family | Role | Good against |
|---|---|---|
| Firewall | Blocks and holds enemies on a cable | Swarms, fast enemies |
| Hunter | Direct damage | Heavy single targets |
| Decoy | Lures and changes routes | Worms, targeted attacks |
| Crypto | Shields allies, removes locks, slows | Ransomware, spyware |
| Ghost | Reveals hidden things, marks targets for bonus damage | Trojans, rootkits |

Two or more agents of the same family give a small team bonus; four give a big one. Mixed teams must stay viable.

### Enemies: they behave like the real thing

- **Worm:** copies itself if it stays alive too long.
- **Trojan:** looks like harmless traffic until it is revealed or hits something.
- **Ransomware:** locks an agent until I free it or kill the enemy.
- **Botnet:** a large, weak swarm. Killing its controller weakens the rest.
- **Spyware:** steals Bandwidth, and gives it back when it dies.
- **Rootkit:** invisible to everyone except Ghost agents.
- **Logic bomb:** explodes when it dies or when its counter ends, so where I kill it matters.
- **Spoofer:** copies the look of another enemy type.

Add 3 story bosses, each built around one readable idea.

Introduce enemies one at a time. Each gets a short **codex** entry: what it does in the game, plus one or two correct sentences about the real threat. Keep this conceptual: no real attack instructions, code, or real victims.

---

## 4. Agents

**Living programs:** abstract glowing beings made of geometric shapes, lines and fragments of code. No humans, animals or robots. Each needs:
- a silhouette I can recognize at 40 pixels, without relying on color;
- an idle movement, an attack and an ability effect;
- a name, a personality, and a few lines of dialogue.

**15 main agents**, 3 per family, are found at fixed places on the map: rescued, repaired, convinced or won. Each has a small story moment. Exploration is the only way to get them.

### Progression

- **Level 1 to 40**, paid with **Cycles**.
- **Rank 1 to 5**, by merging **family fragments**. No duplicate agents are ever needed. Each rank visibly changes the agent. Rank 3 improves the active ability and rank 5 adds a new passive.
- **Core chip** at level 15: choose one of two paths that change how the agent plays. I can switch freely outside battles.
- **3 module slots:** Input, Process, Output.
- **Full refund:** I can reset an agent and get everything back. No penalty for experimenting.

### Variants: the lucky draw

- **Intercept** is the draw. It costs **Signals**, earned only by playing.
- Each main agent has 2 variants: a different look with one ability changed. Variants are **alternatives, not stronger versions**.
- A variant shares the level, rank and modules of its main agent, so I never have to start over.
- I can only draw variants of agents I have already found.
- No duplicates: a variant I own leaves the pool.
- Results without a variant give modules or fragments that are actually useful.
- A variant is guaranteed at least every 10 draws. Show the real odds and the counter on screen.
- When the pool is empty, say so, and let me exchange Signals for something useful.
- Make the draw exciting, under 4 seconds, and skippable.

---

## 5. Modules (the items)

- Four rarities: common, rare, epic, legendary.
- Each has one main stat and up to 3 extra stats, depending on rarity.
- **6 sets.** Two pieces give a small bonus, three give one that **changes behavior**. Examples:
  - *Overflow:* decoys explode when their shield breaks.
  - *Packet Loss:* slowed enemies sometimes go backwards.
  - *Zero Trust:* enemies are revealed when they pass a firewall.
- Upgrade from +0 to +10 with **Scrap**. Upgrades never fail.
- I can change one extra stat, and keep the old one if I prefer it.
- Recycling a module refunds everything spent on it.
- Comfort: compare side by side, auto-equip, save several builds per agent, lock favorites, mass recycle with a filter.

Perfecting builds is one of my main reasons to keep playing. Aim for many strong combinations rather than one best answer, and explain each stat in plain words when I tap it.

---

## 6. Farming without the grind

- **Each zone shows exactly what it can drop**, with odds.
- **Tracking:** I pin an upgrade I want, and the map highlights where to get what is missing.
- **Guaranteed luck:** a rare or better module at the latest on the 6th win without one, counted per zone and shown.
- **Threat levels:** each zone can be replayed at 3 levels with better loot. They are optional and never needed for the story.
- **Instant replay:** a zone with 3 stars can be replayed instantly for full loot. It costs 1 **Echo**. Each battle I win by hand gives 2 Echoes, with a maximum of 30. This is not a timer: I can always play by hand, without limit.
- **Offline loot:** agents I'm not using collect while I'm away, up to 24 hours, at about 25% of what active play earns. Never show it as something I lost.

### Balance targets

Prove these with an automatic player (a simple bot in the tests) that plays through the economy:

| Target | Value |
|---|---|
| Meaningful upgrade | every 2 to 3 battles |
| First agent at rank 5 | 20 to 25 wins focused on it |
| Main story | 8 to 12 hours |
| Forced farming in the story | at most 2 extra wins in a row |
| Playing versus offline | playing always earns more per hour |

A "meaningful upgrade" is a new agent, a rank, a chip, an equipped set bonus, or at least 10% more power.

Put all numbers in one balance file. Print the bot's results as a short table at the end of each milestone that touches the economy.

---

## 7. Exploring

**One continuous map** of the network, covered in fog. I pan and zoom. Clearing a node lets me **scan** its neighbours, which reveals them with a radar sweep.

- **5 regions**, each with its own mood, enemies and visual detail.
- About **40 battle nodes** and **25 other nodes:** abandoned servers, caches, strange signals, agents in trouble, broken relays.
- Non-battle nodes contain small interactions: rebuild a corrupted image, tune a signal, reconnect a circuit, choose what to do with a program. They take 30 to 90 seconds, can't be failed permanently, and never ask me to type commands.

**Secrets:** hidden nodes, false dead ends, details in one region that explain something in another, and a few Easter eggs. Give hints through the world. A discreet counter per region tells me whether something is still hidden.

**The mystery:** something else lives in this network, and it was here before me. Invent the truth behind it, and pay it off at the end of region 5. Tell it in short messages and in what I find, never in walls of text. Write the full solution in `docs/story-spoilers.md` and **never reveal it to me** in chat, plans, commit messages or summaries.

**Never lost**
- One **Next lead** always pulses on the map, and a button brings me to it.
- When I open the game, one line reminds me where I was and what is next.
- New systems unlock one at a time, each taught by doing. No long tutorial texts.
- A help page explains every system and can be opened at any time.

---

## 8. Endless mode

It unlocks at the end of region 2.

- Waves without end on a few dedicated networks. How long does my network survive?
- Every 5 waves I choose 1 of 3 modifiers for this run, some with a drawback.
- I can stop and resume, and I keep everything I earned if I lose.
- Rewards for reaching new wave records, plus steady loot so it is always worth playing.
- Personal records per network, with the squad I used.
- Difficulty comes from new combinations, not only bigger health bars.

---

## 9. Look and sound

**Direction: a radar on black.** Imagine a precision instrument that detects living things in the dark.

- Near-black background, thin precise lines, sweeping scans, echoes that fade, light that reveals.
- Color is rare and always means something: one color for my network, one for threats, one accent per family. Use shapes as well as color.
- Empty space is part of the style. Darkness should feel deep, not empty.
- One distinctive typeface for titles and numbers, one very readable one for text. Bundle fonts with free licenses.
- Menus belong to the same instrument: no generic rounded cards, purple gradients, glass effects or emoji icons. Also no neon city, no falling green code, no hooded hackers.
- Upgrades, rank merges, rare drops and discoveries deserve real animation. Everything else is fast.

**Before building the real screens,** use `frontend-design` to make still versions of three: battle, map, agent page. Show me screenshots and wait for my opinion.

**Sound:** quiet, electronic, tactile. Sonar pings, relays, soft hums. Generate the sounds in code or use CC0 files, and list the sources. Ambient music changes with danger. Separate volumes for music and effects.

**Phone comfort**
- Portrait, playable with one thumb, main actions in the lower half.
- Touch targets of at least 44 points, respect the notch and home bar.
- Haptics on hits, merges and discoveries, with an off switch.
- Reduced motion setting. No rapid full-screen flashes.
- Readable text at arm's length: at least 13 points.

Language: English. Keep all text in one place so French can be added later.

---

## 10. Technical choices

- **TypeScript** (strict), **Vite**, **PixiJS** for the battle and the map, HTML and CSS for menus. Choose a light UI library if it helps.
- **Capacitor** for the iPhone app. The same game must run in my PC browser.
- **pnpm**, **Vitest**, **Playwright**.
- Works **fully offline**. No server.

**Structure**
- `sim/`: battle rules. Pure code, no graphics, fixed time step, seeded randomness. The same seed and the same orders must give exactly the same battle.
- `economy/`: loot, upgrades, draws, offline gains. Pure code too.
- `content/`: agents, enemies, zones, modules, texts, as validated data.
- `render/` and `ui/`: display only, no rules.

**Saves**
- On the device, automatic after every change and when the app goes to the background.
- Versioned, with migrations. Keep the previous save as a backup.
- Export and import as a file in the settings, because reinstalling the app could erase it.
- Closing the app during a battle must let me resume at the current wave.
- A phone clock moved backwards must never break or reduce anything.

**Performance:** 60 fps on my iPhone with 150 enemies on screen, opening in under 3 seconds, and low battery use in menus.

### Installing on my iPhone

I have no Mac and no paid Apple account. I already did this for **Nightfab**:
1. GitHub Actions builds an **unsigned IPA** on a macOS runner.
2. I install and sign it with **SideStore** and a free Apple ID.

**Ask me for the path of the Nightfab repo** and reuse its workflow. If I don't have it, build a new one.
- Use a different app identifier from Nightfab.
- The repo may be public: no personal data, private addresses or keys.
- A free Apple account allows 3 sideloaded apps, and SideStore is one of them. With Nightfab and Honeypot, I'm at the limit.
- Signed apps expire after 7 days unless refreshed. Updating must keep my save.

---

## 11. Milestones

Stop after each one. Tell me what to test on my phone, then wait for my go-ahead.

**M0. On my phone first.** Project, tests, and a tiny app with one moving radar sweep, built by GitHub and installed on my iPhone. Then the three still screens for the visual direction.

**M1. One great battle.** One network, 5 agents (one per family), 4 enemies, deploy, overclock, abilities, reroute, pause, win and lose. *This is the most important milestone. If the battle isn't fun with simple content, we fix it here before going further.*

**M2. Growth.** Levels, ranks, chips, modules, sets, loot, refunds, saves, the economy bot.

**M3. The map.** Fog, scanning, regions 1 and 2, Next lead, non-battle nodes, first secrets, teaching as I play.

**M4. Reasons to return.** Endless mode, Intercepts and variants, tracking, Echoes, offline loot, threat levels.

**M5. The whole network.** Regions 3 to 5, all agents, enemies and bosses, the end of the story.

**M6. Polish.** Sound, animation, performance, balance from my feedback, full check on the phone.

---

## 12. How to work

1. Read this file. List the contradictions or gaps that would really change the game, at most 5 questions, each with your recommendation. If there are none, say so.
2. Write the plan for M0 only, and show it to me briefly. Plan each later milestone when we reach it.
3. Build in small steps, with a commit for each. Never commit with failing tests.
4. For small details, decide yourself and note it in `docs/decisions.md`. If it changes how the game plays, ask me.
5. Look at your own screenshots at iPhone size and fix what looks wrong before showing me.
6. Never say something works unless you ran it. You can't test on my iPhone, so give me a short list of what to check there.
7. Don't add features I didn't ask for. Suggest them at the end of a milestone.
8. End each milestone in under 200 words: what works, what I should test, what you're unsure about.

Start with step 1.
