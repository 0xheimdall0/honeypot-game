import { sfx } from '../app/sound';
import { Gestures } from '../app/pan';
import { INTERCEPT } from '../content/balance';
import { ENDLESS_TEXT, INTERCEPT_TEXT, MENU as T, NEWS_TEXT, SET_TEXT } from '../content/growth-text';
import { HELP_TEXT } from '../content/help';
import { MAP, type MapNode } from '../content/map';
import { afterOf, LAST, lineOf as firstLine, MAP_TEXT as M, nameOf, REGIONS } from '../content/story';
import { AGENT_TEXT } from '../content/text';
import { baseOf, levelOf } from '../content/zones';
import { rewardFor } from '../economy/loot';
import { isCleared, isScanned, isVisible, lead, leftOver, nodeOf, scan, stillHidden, uncover } from '../economy/map';
import { nextStep, systems, toMeet } from '../economy/next';
import { isOpen, news, told, type SystemId } from '../economy/news';
import { missing, sources } from '../economy/track';
import type { Save } from '../economy/types';
import { echoes } from '../render/map';
import { follow, stepText, zonePage } from './brief';
import { agentPage } from './agent';
import { el, setText } from './dom';
import { action, confirm, page, plain, topBar, type Menu, type Screen } from './menu';
import { deepPage } from './endless';
import { interceptPage } from './intercept';
import { isRead, lastPage } from './ending';
import { helpPage } from './help';
import { moduleList } from './modules';
import { canReturn, placePage } from './place';
import { settingsPage } from './settings';

const TOUCH_PX = 32;
/** What the player tapped last. Without it, the page is about the next lead. */
let selected: string | null = null;
/** The first look after opening the game says where I was. */
let returning = true;
let placed = false;
/** What the page is telling about. Once the player goes on, it isn't new any more. */
let telling: SystemId | null = null;
/** `opened`: the player went straight to this system, so there is nothing left to tell. */
export const heard = (menu: Menu, opened?: SystemId): void => {
  if (opened) menu.store.act((s) => ({ ok: true, save: told(s, opened) }));
  const what = telling;
  if (what) menu.store.act((s) => ({ ok: true, save: told(s, what) }));
  telling = null;
};
/** While the light goes round, nothing else can be started. */
let scanning = false;

const lineOf = (save: Save, id: string): string => (isCleared(save, id) ? afterOf(id, save.map.choices[id]) : firstLine(id, save.map.choices));

/** A battle by name, with its threat level when it isn't the first. */
export const placeName = (zone: string): string => `${nameOf(baseOf(zone))}${levelOf(zone) > 1 ? `, ${T.levelOfZone(levelOf(zone)).toLowerCase()}` : ''}`;
/** What is tracked, in words, and where to get it. */
function pinned(save: Save): { text: string; at: string[] } | null {
  const [at, need, t] = [sources(save), missing(save), save.track];
  if (!at.length || !need || !t || save.battle) return null;
  const where = placeName(at[0]!);
  return { at, text: t.kind === 'rank' ? T.trackRank(need, AGENT_TEXT[t.agent].name, where) : T.trackPieces(need, SET_TEXT[t.set].name, where) };
}

/** Looks around from a place: stored first, then shown. */
function lookAround(menu: Menu, id: string): void {
  const before = menu.store.save;
  const again = isScanned(before, id);
  const result = menu.store.act((s) => scan(s, id));
  if (!result.ok) return menu.say(M.nothing);
  const { save } = menu.store;
  const news = [...MAP.filter((n) => isVisible(save, n.id) && !isVisible(before, n.id)), ...echoes(save).filter((n) => !echoes(before).includes(n))].map((n) => n.id);
  selected = id;
  scanning = true;
  sfx('scan');
  menu.refresh();
  menu.map.sweep(id, news, () => {
    scanning = false;
    selected = null;
    menu.refresh();
    if (news.length) sfx('echo');
    if (!news.length) menu.say(M.nothing);
    else if (again) menu.say(M.found);
    const next = lead(save);
    const target = nodeOf(next && news.includes(next.id) ? next.id : (news[0] ?? id))!;
    menu.map.camera.travel(target.x, target.y);
    menu.map.wake();
  });
}

/** The map. `focus` selects a place, or none with null, and `then` scans from it at once. */
export const homePage = (menu: Menu, focus?: string | null, then?: 'scan'): Screen => {
  let fresh = true;
  return () => {
    const { store, map } = menu;
    const { save } = store;
    const { camera } = map;
    if (fresh) {
      scanning = false;
      if (placed) returning = false;
      if (focus !== undefined) selected = focus;
    }
    if (selected && !isVisible(save, selected)) selected = null;
    const next = lead(save);
    const look = (n: MapNode, travel: boolean): void => (travel ? camera.travel(n.x, n.y) : camera.lookAt(n.x, n.y));

    const choose = (id: string | null): void => {
      if (scanning) return;
      if (id) sfx('tap');
      selected = id;
      menu.refresh();
    };
    const pin = pinned(save);
    const marked = new Set(pin?.at.map(baseOf));
    const spots = MAP.filter((n) => isVisible(save, n.id)).map((n) => {
      const cleared = isCleared(save, n.id);
      const isLead = next?.id === n.id && !save.battle;
      const button = el('button', { type: 'button', class: `spot${isLead ? ' lead' : ''}${selected === n.id ? ' chosen' : ''}${cleared && n.kind !== 'home' ? ' cleared' : ''}${marked.has(n.id) ? ' wanted' : ''}`, onclick: (e) => e.detail === 0 && choose(n.id) },
        isLead && el('i', { class: 'pulse' }), el('span', { textContent: nameOf(n.id) }));
      button.dataset['place'] = n.id;
      button.ariaLabel = `${nameOf(n.id)}, ${cleared ? M.state.cleared : n.kind === 'battle' ? M.state.battle : M.state.other}`;
      return { n, button };
    });
    const strange = echoes(save).map((n) => {
      const button = el('button', { type: 'button', class: 'spot odd', ariaLabel: M.echo, onclick: (e) => e.detail === 0 && touchEcho(n) });
      return { n, button };
    });
    const touchEcho = (n: MapNode): void => {
      if (scanning || !store.act((s) => uncover(s, n.id)).ok) return;
      sfx('secret');
      choose(n.id);
      menu.say(M.found);
    };
    const sky = el('div', { class: 'sky' }, ...[...spots, ...strange].map((s) => s.button));

    // What the page is about: the tapped place, or the next lead.
    const about = selected ?? next?.id ?? null;
    const stranger = selected ? null : toMeet(save);
    const over = leftOver(save);
    const unread = !save.battle && !stranger && isCleared(save, LAST) && !isRead(save) && (!selected || selected === LAST);
    const last = save.map.cleared.at(-1)!;
    const words = stranger ? M.meet(AGENT_TEXT[stranger].name) : about ? lineOf(save, about) : M.left(over.stars, over.hidden);
    const latest = save.battle || stranger ? null : news(save);
    telling = selected ? null : latest;
    const gathered = menu.gathered;
    menu.gathered = null;
    const line = latest && !selected ? NEWS_TEXT[latest] : returning && !selected && !stranger && next && last !== 'home' && last !== next.id ? M.wasAt(nameOf(last), nameOf(next.id)) : words;
    const growth = nextStep(save);
    const toDeep = (): void => {
      heard(menu, 'endless');
      menu.go(deepPage(menu));
    };
    const main = (): HTMLElement[] => {
      if (save.battle) return [action(T.resume(save.battle.state.wave + 1), menu.resume)];
      if (stranger) return [action(T.step.practice(AGENT_TEXT[stranger].name), () => menu.practice(stranger))];
      if (unread) return [action(M.lastPage, () => menu.go(lastPage(menu)))];
      if (!about) return isOpen(save, 'endless') ? [action(ENDLESS_TEXT.title, toDeep)] : [];
      const n = nodeOf(about)!;
      const name = nameOf(about);
      if (!isCleared(save, about)) return [n.kind === 'battle' ? action(T.fight(name), () => menu.go(zonePage(menu, about))) : action(M.enter(name), () => menu.go(placePage(menu, about)))];
      const done = isScanned(save, about);
      if (n.kind === 'battle' && done) return [action(T.fight(name), () => menu.go(zonePage(menu, about)), true)];
      return [action(done ? M.again : M.scan(name), () => lookAround(menu, about), done)];
    };
    const links = [
      save.battle && plain(T.giveUp, () => menu.go(confirm(menu, T.giveUpTitle, T.giveUpText, T.giveUp, homePage(menu), () => {
        const paid = rewardFor(store.save, { won: false, stars: [false, false, false], wavesCleared: store.save.battle?.state.wave ?? 0 });
        if (paid) store.act(() => ({ ok: true, save: paid.save }));
        menu.go(homePage(menu));
      }))),
      selected && next && selected !== next.id && plain(M.goLead, () => {
        choose(null);
        look(nodeOf(next.id)!, true);
        map.wake();
      }),
      !save.battle && selected && isCleared(save, selected) && !isScanned(save, selected) && nodeOf(selected)!.kind === 'battle' && plain(T.fight(nameOf(selected)), () => menu.go(zonePage(menu, selected!))),
      selected && isCleared(save, selected) && canReturn(selected) && plain(M.enter(nameOf(selected)), () => menu.go(placePage(menu, selected!))),
      selected && isScanned(save, selected) && isCleared(save, selected) && nodeOf(selected)!.kind === 'battle' && plain(M.again, () => lookAround(menu, selected!)),
      !save.battle && !unread && isCleared(save, LAST) && (selected === LAST || !about) && plain(M.lastPage, () => menu.go(lastPage(menu))),
      isOpen(save, 'endless') && !selected && (save.battle || about || stranger || unread) && plain(ENDLESS_TEXT.title, toDeep),
      pin && plain(pin.text, () => menu.go(zonePage(menu, pin.at[0]!))),
      !pin && !save.battle && !stranger && !['place', 'fight', 'practice'].includes(growth.kind) && plain(stepText(growth), () => follow(menu, growth)),
    ];
    const open = systems(save);
    const title = el('h2', {});
    const still = el('p', { class: 'quiet' });
    const goLead = action(M.goLead, () => {
      choose(null);
      if (next) look(nodeOf(next.id)!, true);
      map.wake();
    });
    const buttons = el('div', { class: 'main' }, ...main());
    const foot = el('div', { class: 'foot' },
      gathered && el('p', { class: 'quiet gathered', textContent: gathered }), el('p', { class: 'line', textContent: line }), buttons, el('div', { class: 'links' }, ...links),
      el('nav', { class: 'tabs' },
        el('button', { type: 'button', textContent: M.agents, onclick: () => menu.go(agentPage(menu, save.squad[0]!)) }),
        open.modules && el('button', { type: 'button', textContent: T.modules, onclick: () => menu.go(moduleList(menu)) }),
        isOpen(save, 'intercept') && el('button', { type: 'button', class: save.signals >= INTERCEPT.cost ? 'ready' : '', textContent: INTERCEPT_TEXT.tab, onclick: () => { heard(menu, 'intercept'); menu.go(interceptPage(menu)); } }),
        el('button', { type: 'button', textContent: HELP_TEXT.title, onclick: () => menu.go(helpPage(menu)) }),
        el('button', { type: 'button', textContent: T.settings, onclick: () => menu.go(settingsPage(menu)) })));
    const head = el('div', { class: 'head' }, topBar(menu, null), title, still);
    const view = page(scanning ? 'home scanning' : 'home', sky, head, foot);

    const nearest = (x: number, y: number): MapNode | undefined => [...spots, ...strange]
      .map(({ n }) => ({ n, d: Math.hypot(camera.toScreen(n.x, n.y)[0] - x, camera.toScreen(n.x, n.y)[1] - y) }))
      .filter(({ d }) => d < TOUCH_PX).sort((a, b) => a.d - b.d)[0]?.n;
    const gestures = new Gestures(camera, (x, y) => {
      if (map.busy) return true;
      const n = nearest(x, y);
      if (n && isVisible(save, n.id)) choose(n.id);
      else if (n) touchEcho(n);
      else if (selected) choose(null);
      return !!n;
    });
    const listen = (type: 'pointerdown' | 'pointermove' | 'pointerup', does: (e: PointerEvent) => void): void => sky.addEventListener(type, (e) => {
      does(e);
      map.wake();
    });
    listen('pointerdown', (e) => {
      if (e.button) return;
      returning = false;
      sky.setPointerCapture(e.pointerId);
      gestures.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    });
    listen('pointermove', (e) => gestures.move(e.pointerId, e.clientX, e.clientY, e.timeStamp));
    listen('pointerup', (e) => gestures.up(e.pointerId, e.clientX, e.clientY, e.timeStamp));
    sky.addEventListener('pointercancel', () => gestures.cancel());
    sky.onwheel = (e) => {
      camera.zoomAt(Math.exp(-e.deltaY / 500), e.clientX, e.clientY);
      map.wake();
    };

    let size = '';
    let away = false;
    map.show(save, () => {
      const now = `${innerWidth} ${innerHeight}`;
      if (now !== size && view.isConnected) {
        size = now;
        camera.setView(innerWidth, innerHeight, head.getBoundingClientRect().bottom, innerHeight - foot.getBoundingClientRect().top);
      }
      for (const { n, button } of [...spots, ...strange]) {
        const [x, y] = camera.toScreen(n.x, n.y);
        button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        button.style.opacity = String(map.alphaOf(n.id));
      }
      const near = [...spots].sort((a, b) => Math.hypot(a.n.x - camera.x, a.n.y - camera.y) - Math.hypot(b.n.x - camera.x, b.n.y - camera.y))[0]!.n.region;
      const count = stillHidden(save, near);
      const whole = MAP.every((n) => n.region !== near || n.hidden || isCleared(save, n.id));
      setText(title, REGIONS[near]);
      setText(still, count ? M.still(count) : whole ? M.all : '');
      // The lead has left the screen: the button brings me back to it.
      if (selected || !next || save.battle || stranger) return;
      const [x, y] = camera.toScreen(nodeOf(next.id)!.x, nodeOf(next.id)!.y);
      const outside = !camera.goal && !map.busy && (x < 0 || x > innerWidth || y < head.offsetHeight - 40 || y > innerHeight - foot.offsetHeight + 20);
      if (outside === away) return;
      away = outside;
      buttons.replaceChildren(...(away ? [goLead] : main()));
    });
    if (fresh) {
      fresh = false;
      const target = nodeOf(selected ?? next?.id ?? 'home')!;
      if (!placed || focus) look(target, placed);
      placed = true;
      // The page has to be on screen before it can be replaced.
      if (then === 'scan' && focus) queueMicrotask(() => lookAround(menu, focus));
    }
    return view;
  };
};
