import './style.css';
import { Input } from './app/input';
import { createLoop, type Loop } from './app/loop';
import { OLD_MAIL_RELAY } from './content/networks';
import { REFUSAL_TEXT, UI_TEXT } from './content/text';
import { createField, type Field } from './render/field';
import { createBattle } from './sim/battle';
import { spawn } from './sim/enemies';
import { applyOrder } from './sim/orders';
import type { BattleEvent, BattleState } from './sim/types';
import { el } from './ui/dom';
import { createHud, type Hud } from './ui/hud';
import { hint, learn } from './ui/hints';
import { briefing, result } from './ui/panels';

const host = document.querySelector<HTMLElement>('#field')!;
const ui = document.querySelector<HTMLElement>('#ui')!;
const version = `Honeypot ${__APP_VERSION__}, build ${__BUILD_NUMBER__}`;
const EDGE_PX = 3;
const testing = new URLSearchParams(location.search).has('test');

interface Running {
  state: BattleState;
  loop: Loop;
  input: Input;
  hud: Hud;
}
let running: Running | null = null;

function openBriefing(field: Field): void {
  running = null;
  field.show(createBattle(OLD_MAIL_RELAY, 1));
  ui.replaceChildren(briefing(OLD_MAIL_RELAY, () => startBattle(field), () => startSpeedTest(field), version));
}

function begin(field: Field, state: BattleState, onEvents: (events: BattleEvent[]) => void): Running {
  const loop = createLoop(state, (events) => {
    field.react(events);
    onEvents(events);
  });
  const input = new Input(state, field, (order) => loop.queue(order));
  const hud = createHud(state, loop, input);
  ui.replaceChildren(hud.root);
  field.show(state);
  const part = (selector: string): number => hud.root.querySelector(selector)!.getBoundingClientRect().height;
  field.setRoom(part('header'), part('.row') + part('.dock'));
  running = { state, loop, input, hud };
  if (testing) Object.assign(window, { honeypot: { ...running, field } });
  return running;
}

function startBattle(field: Field): void {
  const seed = testing ? 1 : crypto.getRandomValues(new Int32Array(1))[0]!;
  const state = createBattle(OLD_MAIL_RELAY, seed);
  const battle = begin(field, state, (events) => {
    learn(state, events);
    for (const e of events) {
      if (e.type === 'refused') battle.hud.say(REFUSAL_TEXT[e.reason]);
      if (e.type === 'won' || e.type === 'lost') {
        battle.input.cancel();
        // A short look at the field before the result covers it.
        setTimeout(() => {
          if (running === battle) ui.replaceChildren(result(state, () => startBattle(field)));
        }, 700);
      }
    }
  });
}

/** Temporary, for the iPhone check in M1: 150 enemies and a frame counter. */
function startSpeedTest(field: Field): void {
  const state = createBattle(OLD_MAIL_RELAY, 1);
  state.bandwidth = 1e6;
  state.core = 1e9;
  state.def = { ...state.def, waves: [[{ at: 1e9, kind: 'drone', count: 1, gap: 1, entry: 'west' }]] };
  const places = ['g', 'i', 'c', 'f', 'e'];
  state.def.agents.forEach((agent, i) => applyOrder(state, { type: 'deploy', agent, node: places[i]! }));
  const test = begin(field, state, () => undefined);
  test.hud.root.append(el('button', { class: 'action over', type: 'button', onclick: () => openBriefing(field) }, el('span', { textContent: UI_TEXT.back })));
  const kinds = ['drone', 'drone', 'worm', 'traffic', 'trojan'] as const;
  let frames = 0;
  let slowest = 0;
  let since = performance.now();
  const count = (): void => {
    if (running !== test) return;
    while (state.enemies.length < 150) spawn(state, kinds[state.nextId % kinds.length]!, state.nextId % 2 ? 'west' : 'east');
    // The worst case for drawing: everything marked and damaged.
    for (const e of state.enemies) {
      e.markedUntil = state.tick + 30;
      e.hp = Math.max(e.hp, 8);
    }
    frames++;
    slowest = Math.max(slowest, field.app.ticker.elapsedMS);
    const now = performance.now();
    if (now - since >= 2000) {
      test.hud.say(UI_TEXT.fps(Math.round((frames * 1000) / (now - since)), Math.round(slowest)));
      frames = slowest = 0;
      since = now;
    }
    requestAnimationFrame(count);
  };
  count();
}

async function main(): Promise<void> {
  const field = await createField(host, matchMedia('(prefers-reduced-motion: reduce)'));
  openBriefing(field);

  field.app.ticker.add(() => {
    const ms = field.app.ticker.elapsedMS;
    field.app.ticker.maxFPS = running && !running.loop.paused && running.state.phase === 'playing' ? 0 : 30; // easy on the battery when little moves
    if (!running) return field.draw(1, ms, null, null);
    const { state, loop, input, hud } = running;
    loop.setAiming(input.aiming);
    const blend = loop.advance(ms);
    field.draw(blend, ms, input.pointing, input.selected);
    hud.update(hint(state));
  });

  const stop = (): void => {
    running?.input.cancel();
    if (running?.state.phase === 'playing') running.loop.setPaused(true);
  };
  addEventListener('pointerdown', (e) => {
    if (!running || running.state.phase !== 'playing') return;
    const dial = running.hud.dialAt(e.target);
    if (dial || e.target === field.app.canvas) running.input.down(e.pointerId, e.clientX, e.clientY, dial);
    else running.input.cancel();
  });
  addEventListener('pointermove', (e) => running?.input.move(e.pointerId, e.clientX, e.clientY));
  addEventListener('pointerup', (e) => {
    // iPhones report the last point inside the screen, so the very edge counts as outside.
    const inside = e.clientX > EDGE_PX && e.clientY > EDGE_PX && e.clientX < innerWidth - EDGE_PX && e.clientY < innerHeight - EDGE_PX;
    running?.input.up(e.pointerId, e.clientX, e.clientY, inside);
  });
  addEventListener('pointercancel', () => running?.input.cancel());
  // Control Center and call banners take the focus without hiding the page.
  addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
      field.app.ticker.stop();
    } else field.app.ticker.start();
  });
}

main().catch((error: unknown) => {
  console.error(error);
  ui.replaceChildren(el('p', { class: 'broken', textContent: UI_TEXT.broken }));
});
