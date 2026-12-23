import './style.css';
import { Input } from './app/input';
import { createLoop, type Loop } from './app/loop';
import { cueOf, danger } from './app/cues';
import { newSeed, testing } from './app/seed';
import { mood, sfx, startSound } from './app/sound';
import { deviceStorage } from './app/storage';
import { openStore } from './app/store';
import { AGENT_TEXT, REFUSAL_TEXT, UI_TEXT } from './content/text';
import { ENDLESS_TEXT, MENU, PRACTICE_TEXT } from './content/growth-text';
import { PRACTICE } from './content/practice';
import { toMeet } from './economy/next';
import { createPractice } from './sim/practice';
import { lessonPage } from './ui/practice';
import { checkpoint, resumeBattle, startBattle, starsOf } from './economy/battles';
import { collect, leave as leaveAt } from './economy/away';
import { endRun, payBlock, resumeRun, saveRun } from './economy/endless';
import { offerPanel, overPanel } from './ui/endless';
import { rewardFor } from './economy/loot';
import { createField, type Field } from './render/field';
import type { AgentId, BattleEvent, BattleState } from './sim/types';
import { el } from './ui/dom';
import { createHud, type Hud } from './ui/hud';
import { helpSheet } from './ui/help';
import { hint, learn, recall } from './ui/hints';
import { follow } from './ui/brief';
import { heard, homePage } from './ui/map';
import { createMapView } from './render/map';
import { endHold, refusal, type Menu, type Screen } from './ui/menu';
import { result } from './ui/panels';
import { problemPage } from './ui/settings';

const host = document.querySelector<HTMLElement>('#field')!;
const ui = document.querySelector<HTMLElement>('#ui')!;
const EDGE_PX = 3;
/** Holding an agent's button this long shows what it does. */
const HOLD_MS = 450;

interface Running {
  /** Runs before each frame, in a practice. */
  tick?(): void;
  /** What to say, in a practice. */
  words?(): string;
  state: BattleState;
  loop: Loop;
  input: Input;
  hud: Hud;
}
let running: Running | null = null;

/** Shows and plays what just happened. */
function react(field: Field, state: BattleState, events: BattleEvent[]): void {
  field.react(events);
  for (const e of events) {
    const cue = cueOf(e, state);
    if (cue) sfx(cue.sound, { x: cue.x });
  }
}

/** The pages between battles. The field rests while one is open. */
function createMenu(field: Field, map: Menu['map'], store: Menu['store'], play: () => void, practice: (agent: AgentId) => void, resumeRun: () => void): Menu {
  let current: Screen = () => el('p');
  let notice = el('p');
  let timer = 0;
  const show = (): void => {
    ui.replaceChildren(current());
    if (notice.textContent) ui.append(notice);
  };
  const menu: Menu = {
    store,
    map,
    go(screen) {
      endHold();
      running = null;
      mood('map');
      notice.textContent = '';
      field.app.ticker.stop();
      field.hide();
      map.hide();
      current = screen;
      show();
      if (store.writeFailed) menu.say(MENU.notSaved);
    },
    refresh() {
      const at = ui.querySelector('.scroll')?.scrollTop ?? 0;
      show();
      const list = ui.querySelector('.scroll');
      if (list) list.scrollTop = at;
    },
    say(text) {
      notice.remove();
      notice = el('p', { class: 'notice', role: 'status', textContent: text });
      ui.append(notice);
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        notice.remove();
        notice.textContent = '';
      }, 1600 + text.length * 45);
    },
    act(change) {
      const done = store.act(change);
      menu.refresh();
      if (!done.ok) {
        menu.say(refusal(done));
        sfx('no');
      }
      return done.ok;
    },
    fight(zone) {
      heard(menu);
      const started = store.act((s) => startBattle(s, zone));
      if (started.ok) play();
      else menu.say(refusal(started));
    },
    resume: play,
    resumeRun,
    gathered: null,
    practice,
  };
  return menu;
}

function run(field: Field, menu: Menu, battle: Running): void {
  const { root } = battle.hud;
  menu.map.hide();
  ui.replaceChildren(root);
  field.show(battle.state);
  mood('battle');
  field.app.ticker.start();
  const part = (selector: string): number => root.querySelector(selector)!.getBoundingClientRect().height;
  field.setRoom(part('header'), part('.row') + part('.dock'));
  running = battle;
}

/** A lesson with one agent. It never touches the stored battle, and pays nothing. */
function playPractice(field: Field, menu: Menu, id: AgentId): void {
  const { store } = menu;
  endHold();
  const lesson = createPractice(PRACTICE[id]);
  const { state } = lesson;
  const loop = createLoop(state, (events) => react(field, state, events));
  const input = new Input(state, field, (order) => {
    const events = lesson.give(order);
    if (events) react(field, state, events);
    else if (lesson.step.ask) {
      hud.say(lesson.step.ask.again);
      sfx('no');
    }
  });
  const leave = (finished: boolean): void => {
    const learned = [`practice.${id}`, ...(finished ? ['battle.deploy', 'battle.ability'] : [])];
    store.act((s) => ({ ok: true, save: { ...s, seen: [...new Set([...s.seen, ...learned])] } }));
    const home = homePage(menu);
    const next = toMeet(store.save);
    menu.go(finished ? lessonPage(menu, id, [MENU.network, home], next ? [MENU.step.practice(AGENT_TEXT[next].name), () => menu.practice(next)] : [PRACTICE_TEXT.done, () => menu.go(home)]) : home);
  };
  const hud = createHud(state, loop, input, () => leave(false), undefined, { title: PRACTICE_TEXT.title(AGENT_TEXT[id].name), asked: () => lesson.step.ask?.agent ?? null });
  run(field, menu, {
    state, loop, input, hud,
    tick() {
      lesson.update();
      if (lesson.done) return leave(true);
      loop.setPaused(lesson.waiting);
      field.pointAt(lesson.step.ask?.at ?? null);
    },
    words: () => lesson.step.say,
  });
  if (testing) Object.assign(window, { honeypot: { state, loop, input, hud, field, store, menu, home: homePage(menu), lesson } });
}

/** The battle on the screen, with its orders, its help and a way out. */
function fightOn(field: Field, menu: Menu, state: BattleState, onEvent: (e: BattleEvent, battle: Running) => void, endless: boolean): void {
  const { store } = menu;
  recall(store.save.seen);
  const loop = createLoop(state, (events) => {
    react(field, state, events);
    const learned = learn(state, events);
    if (learned.length) store.act((s) => ({ ok: true, save: { ...s, seen: [...new Set([...s.seen, ...learned])] } }));
    for (const e of events) {
      if (e.type === 'refused') battle.hud.say(REFUSAL_TEXT[e.reason]);
      onEvent(e, battle);
    }
  });
  const input = new Input(state, field, (order) => loop.queue(order));
  const hud = createHud(state, loop, input, () => menu.go(homePage(menu)), () => {
    input.cancel();
    const sheet = helpSheet(store.save, () => sheet.remove());
    ui.append(sheet);
  }, undefined, endless);
  const battle: Running = { state, loop, input, hud };
  run(field, menu, battle);
  if (testing) Object.assign(window, { honeypot: { ...battle, field, store, menu, home: homePage(menu) } });
}
/** A short look at the field before a page covers it. */
const after = (battle: Running, panel: () => HTMLElement): void => {
  battle.input.cancel();
  setTimeout(() => {
    if (running === battle) ui.replaceChildren(panel());
  }, 700);
};

/** Plays the run of an endless network from the start of its wave. While it waits for a choice, it asks. */
function playRun(field: Field, menu: Menu): void {
  const { store } = menu;
  const stored = store.save.run;
  if (!stored) return menu.go(homePage(menu));
  if (stored.offer) return menu.go(() => offerPanel(menu, null));
  const state = resumeRun(store.save)!;
  const { network } = stored;
  fightOn(field, menu, state, (e, battle) => {
    if (e.type === 'wave') store.act((s) => saveRun(s, state));
    if (e.type === 'won') {
      const paid = payBlock(store.save, state);
      if (!paid) return;
      store.act(() => ({ ok: true, save: paid.save }));
      after(battle, () => offerPanel(menu, paid.loot));
    }
    if (e.type === 'lost') {
      const before = store.save;
      store.act((s) => ({ ok: true, save: endRun(s, state) }));
      const [best, signals] = [before.run?.before ?? 0, store.save.signals - before.signals];
      after(battle, () => overPanel(menu, network, state.wave, best, signals));
    }
  }, true);
}

/** Plays the stored battle from the start of its wave. */
function playStored(field: Field, menu: Menu): void {
  const { store } = menu;
  const state = resumeBattle(store.save);
  const zone = store.save.battle?.zone;
  if (!state || !zone) return menu.go(homePage(menu));
  fightOn(field, menu, state, (e, battle) => {
    if (e.type === 'wave') store.act((s) => checkpoint(s, state));
    if (e.type !== 'won' && e.type !== 'lost') return;
    const stars = starsOf(zone, state);
    const paid = rewardFor(store.save, { won: state.phase === 'won', stars, wavesCleared: state.phase === 'won' ? state.def.waves.length : state.wave });
    if (!paid) return;
    store.act(() => ({ ok: true, save: paid.save }));
    after(battle, () => result(state, zone, stars, paid.loot, store.save, { again: () => menu.fight(zone), home: () => menu.go(homePage(menu)), follow: (step) => follow(menu, step) }));
  }, false);
}

async function main(): Promise<void> {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const [field, store] = await Promise.all([createField(host, reduced), openStore(deviceStorage, newSeed()), startSound(deviceStorage)]);
  const map = createMapView(field.app, reduced);
  const menu: Menu = createMenu(field, map, store, () => playStored(field, menu), (agent) => playPractice(field, menu, agent), () => playRun(field, menu));
  const welcome = (): void => {
    const got = collect(store.save, Date.now());
    if (got.save !== store.save) store.act(() => ({ ok: true, save: got.save }));
    if (got.cycles) menu.gathered = ENDLESS_TEXT.away(got.cycles, got.scrap);
  };
  if (!store.problem) welcome();
  if (testing) Object.assign(window, { honeypot: { store, menu, home: homePage(menu) } });
  menu.go(store.problem ? problemPage(menu) : homePage(menu));

  let frames = 0;
  let pressed: { agent: AgentId | null; ms: number } = { agent: null, ms: 0 };
  field.app.ticker.add(() => {
    const ms = field.app.ticker.elapsedMS;
    running?.tick?.();
    if (!running) return;
    field.app.ticker.maxFPS = !running.loop.paused && running.state.phase === 'playing' ? 0 : 30; // easy on the battery when little moves
    const { state, loop, input, hud } = running;
    if (input.held !== pressed.agent) pressed = { agent: input.held, ms: 0 };
    const reading = !!pressed.agent && (pressed.ms += ms) > HOLD_MS && !running.tick;
    hud.info(reading ? pressed.agent : null);
    loop.setAiming(input.aiming || reading);
    const blend = loop.advance(ms);
    field.draw(blend, ms, input.pointing, input.selected);
    hud.update(running.words ? running.words() : hint(state));
    if (state.phase !== 'playing') mood('map');
    else if (++frames % 15 === 0) mood('battle', loop.paused ? 0 : danger(state));
  });

  const stop = (): void => {
    running?.input.cancel();
    if (running?.state.phase === 'playing' && !running.tick) running.loop.setPaused(true);
  };
  addEventListener('pointerdown', (e) => {
    if (!running || running.state.phase !== 'playing') return;
    const dial = running.hud.dialAt(e.target);
    if (dial || e.target === field.app.canvas) running.input.down(e.pointerId, e.clientX, e.clientY, dial);
    else running.input.cancel();
  });
  addEventListener('pointermove', (e) => running?.input.move(e.pointerId, e.clientX, e.clientY));
  addEventListener('pointerup', (e) => {
    // Letting go after reading about an agent does nothing else.
    if (pressed.ms > HOLD_MS && running?.input.held && !running.tick) return running.input.cancel();
    // iPhones report the last point inside the screen, so the very edge counts as outside.
    const inside = e.clientX > EDGE_PX && e.clientY > EDGE_PX && e.clientX < innerWidth - EDGE_PX && e.clientY < innerHeight - EDGE_PX;
    running?.input.up(e.pointerId, e.clientX, e.clientY, inside);
  });
  addEventListener('pointercancel', () => running?.input.cancel());
  // Control Center and call banners take the focus without hiding the page.
  addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (!store.problem) store.act((s) => ({ ok: true, save: leaveAt(s, Date.now()) }));
      stop();
      field.app.ticker.stop();
    } else {
      if (running) field.app.ticker.start();
      if (store.problem) return;
      welcome();
      if (menu.gathered && ui.querySelector('.home')) menu.refresh();
    }
  });
}

main().catch((error: unknown) => {
  console.error(error);
  ui.replaceChildren(el('p', { class: 'broken', textContent: UI_TEXT.broken }));
});
