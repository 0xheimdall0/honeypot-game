# M0: On my phone first. Implementation Plan

> **For agentic workers:** use superpowers:executing-plans, inline. The spec forbids subagents except the one review at the end of the milestone. Steps use checkboxes.

**Goal:** a tiny app with one moving radar sweep, built by GitHub and installed on the iPhone, then three still screens for the visual direction.

**Architecture:** a Vite page draws the sweep with PixiJS from a pure, tested function. Capacitor wraps the built files. GitHub Actions builds an unsigned IPA, which the player signs with SideStore. The stills are separate static pages and never ship in the app.

**Tech stack:** TypeScript, Vite, PixiJS, Capacitor, pnpm, Vitest, Playwright.

**Spec:** `docs/spec.md`, with `docs/decisions.md` taking priority.

## Global constraints

- TypeScript strict. Fully offline: no request leaves the app, and fonts are bundled.
- Portrait. Touch targets at least 44 points, text at least 13 points, notch and home bar respected.
- App identifier `dev.heimdall.honeypot`, matching the style of Nightfab (`dev.heimdall.nightfab`) but different.
- The repo may be public: no personal data, private addresses or keys, including in commit authors.
- Never commit with failing tests. `CLAUDE.md` stays under 80 lines.
- No battle, economy or save code in M0.

## Review focus

1. Phone returns from the background after a long time: the sweep continues, without a jump or freeze (Task 1).
2. Reduced motion is on: a still radar, no rotation (Task 2).
3. No network: the app opens normally (Task 2).
4. Notch and small screens: nothing is cut off at 375x667 or 393x852 (Task 2).
5. An IPA that builds but lacks the web files: CI fails instead of shipping a black screen (Task 3).

### Task 1: Project and sweep logic

**Files:** `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `CLAUDE.md`, `src/render/sweep.ts`, `tests/unit/sweep.test.ts`

**Produces:** `advanceSweep(angle: number, dtMs: number): number` (radians, in [0, 2π)) and `echoAlpha(sweep: number, target: number): number` (0 to 1). One turn takes 4000 ms. `dtMs` is clamped to 0..100.

- [ ] Initialise git with the no-reply identity, set for this repo only. Install dependencies and commit the lockfile.
- [ ] Write failing tests:
```ts
expect(advanceSweep(0, 100)).toBeCloseTo(Math.PI / 20)
expect(advanceSweep(2 * Math.PI - 0.01, 100)).toBeLessThan(2 * Math.PI)
expect(advanceSweep(1, 3_600_000)).toBeCloseTo(1 + Math.PI / 20) // back from background
expect(advanceSweep(1, -50)).toBe(1)                            // clock moved back
expect(echoAlpha(1, 1)).toBe(1)
expect(echoAlpha(2, 1)).toBeLessThan(echoAlpha(1.5, 1))         // fades after the sweep
```
- [ ] Run `pnpm test` (fails), implement, run again (passes).
- [ ] Add scripts `dev`, `build`, `test`, `test:e2e`, `typecheck`. Write `CLAUDE.md`. Commit.

### Task 2: The radar on screen

**Files:** `index.html`, `src/main.ts`, `src/render/radar.ts`, `src/style.css`, `playwright.config.ts`, `tests/e2e/radar.spec.ts`

**Consumes:** Task 1 functions. **Produces:** `mountRadar(host: HTMLElement, opts: { reducedMotion: MediaQueryList }): Promise<void>`. It sets `host.dataset.angle` each frame, for the tests.

- [ ] Write failing Playwright tests at 375x667 and 393x852: canvas fills the viewport with no scrolling; angle changes over 500 ms; with `reducedMotion: 'reduce'` it does not; every request goes to the local server; no console errors.
- [ ] Implement: near-black field, thin range rings, one sweep, a few fading echoes, version number inside the safe area. Stop drawing while the page is hidden.
- [ ] Run typecheck, unit and e2e tests in parallel. Look at the screenshots and fix what looks wrong. Commit.

### Task 3: iPhone build

**Files:** `capacitor.config.ts`, `ios/`, `.github/workflows/ios.yml`, `docs/install-iphone.md`

**Consumes:** `pnpm build` output in `dist/`. **Produces:** a CI artifact holding `Honeypot.ipa`.

- [ ] Read Nightfab's workflow and app identifier. Reuse the workflow. If the player has no copy, write a new one.
- [ ] Add the Capacitor iOS project: portrait only, name `Honeypot`, identifier as above.
- [ ] Workflow: install, typecheck, test, build, sync, `xcodebuild` with signing disabled, then package `Payload/App.app` as the IPA.
- [ ] Add a CI check that fails unless the IPA contains `Payload/App.app/public/index.html` and the expected identifier.
- [ ] Search the files and commit authors for personal data before the first push. The player creates the GitHub repo and approves the push.
- [ ] Confirm the run is green and the IPA passes the check. Write the SideStore steps.
- [ ] **Player checks on the iPhone:** installs, opens in under 3 seconds, sweep is smooth, nothing under the notch, works in airplane mode, resumes after the background.

### Task 4: Three still screens

**Files:** `design/stills/{battle,map,agent}.html`, `design/stills/shared.css`, `design/fonts/`, `design/shots/*.png`

- [ ] Use `frontend-design` with section 9 of the spec. Choose two free-license fonts and record their licenses.
- [ ] Battle: network, Core, 3 deployed agents, a wave, Bandwidth, abilities, pause and speed.
- [ ] Map: fog, cleared and unknown nodes, a scan, a pulsing Next lead and its button.
- [ ] Agent page: one agent large, level, rank, chip, 3 module slots, and its 40-pixel silhouette.
- [ ] Take screenshots at 393x852. Check them against the constraints and the "not wanted" list, and fix problems first. Commit.
- [ ] Show the player the three screenshots and wait for an opinion.

### Close

- [ ] `verification-before-completion`, then one `requesting-code-review` pass. Fix real problems.
- [ ] Milestone summary under 200 words, then stop.
