import './style.css';
import { Input } from './app/input';
import { createLoop, type Loop } from './app/loop';
import { newSeed, testing } from './app/seed';
import { deviceStorage } from './app/storage';
import { openStore } from './app/store';
import { REFUSAL_TEXT, UI_TEXT } from './content/text';
import { MENU } from './content/growth-text';
import { checkpoint, resumeBattle, startBattle, starsOf } from './economy/battles';
import { rewardFor } from './economy/loot';
import { createField, type Field } from './render/field';
import type { BattleState } from './sim/types';
import { el } from './ui/dom';
import { createHud, type Hud } from './ui/hud';
import { hint, learn, recall } from './ui/hints';
import { follow, homePage } from './ui/home';
import { endHold, refusal, type Menu, type Screen } from './ui/menu';
import { result } from './ui/panels';
import { problemPage } from './ui/settings';

const host = document.querySelector<HTMLElement>('#field')!;
const ui = document.querySelector<HTMLElement>('#ui')!;
const EDGE_PX = 3;

interface Running {
  state: BattleState;
  loop: Loop;
  input: Input;
  hud: Hud;
}
let running: Running | null = null;

/** The pages between battles. The field rests while one is open. */
function createMenu(field: Field, store: Menu['store'], play: () => void): Menu {
  let current: Screen = () => el('p');
  let notice = el('p');
  let timer = 0;
  const show = (): void => {
    ui.replaceChildren(current());
    if (notice.textContent) ui.append(notice);
  };
  const menu: Menu = {
    store,
    go(screen) {
      endHold();
      running = null;
      notice.textContent = '';
      field.app.ticker.stop();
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
      if (!done.ok) menu.say(refusal(done));
      return done.ok;
    },
    fight(zone) {
      const started = store.act((s) => startBattle(s, zone));
      if (started.ok) play();
      else menu.say(refusal(started));
    },
    resume: play,
  };
  return menu;
}

/** Plays the stored battle from the start of its wave. */
function playStored(field: Field, menu: Menu): void {
  const { store } = menu;
  const state = resumeBattle(store.save);
  const zone = store.save.battle?.zone;
  if (!state || !zone) return menu.go(homePage(menu));
  recall(store.save.seen);

  const loop = createLoop(state, (events) => {
    field.react(events);
    const learned = learn(state, events);
    if (learned.length) store.act((s) => ({ ok: true, save: { ...s, seen: [...new Set([...s.seen, ...learned])] } }));
    for (const e of events) {
      if (e.type === 'refused') battle.hud.say(REFUSAL_TEXT[e.reason]);
      if (e.type === 'wave') store.act((s) => checkpoint(s, state));
      if (e.type === 'won' || e.type === 'lost') finish();
    }
  });
  const finish = (): void => {
    battle.input.cancel();
    const stars = starsOf(zone, state);
    const paid = rewardFor(store.save, { won: state.phase === 'won', stars, wavesCleared: state.phase === 'won' ? state.def.waves.length : state.wave });
    if (!paid) return;
    store.act(() => ({ ok: true, save: paid.save }));
    // A short look at the field before the result covers it.
    setTimeout(() => {
      if (running !== battle) return;
      ui.replaceChildren(result(state, zone, stars, paid.loot, store.save, { again: () => menu.fight(zone), home: () => menu.go(homePage(menu)), follow: (step) => follow(menu, step) }));
    }, 700);
  };
  const input = new Input(state, field, (order) => loop.queue(order));
  const hud = createHud(state, loop, input, () => menu.go(homePage(menu)));
  const battle: Running = { state, loop, input, hud };
  ui.replaceChildren(hud.root);
  field.show(state);
  field.app.ticker.start();
  const part = (selector: string): number => hud.root.querySelector(selector)!.getBoundingClientRect().height;
  field.setRoom(part('header'), part('.row') + part('.dock'));
  running = battle;
  if (testing) Object.assign(window, { honeypot: { ...battle, field, store } });
}

async function main(): Promise<void> {
  const [field, store] = await Promise.all([createField(host, matchMedia('(prefers-reduced-motion: reduce)')), openStore(deviceStorage, newSeed())]);
  const menu: Menu = createMenu(field, store, () => playStored(field, menu));
  if (testing) Object.assign(window, { honeypot: { store } });
  menu.go(store.problem ? problemPage(menu) : homePage(menu));

  field.app.ticker.add(() => {
    const ms = field.app.ticker.elapsedMS;
    if (!running) return;
    field.app.ticker.maxFPS = !running.loop.paused && running.state.phase === 'playing' ? 0 : 30; // easy on the battery when little moves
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
    } else if (running) field.app.ticker.start();
  });
}

main().catch((error: unknown) => {
  console.error(error);
  ui.replaceChildren(el('p', { class: 'broken', textContent: UI_TEXT.broken }));
});
