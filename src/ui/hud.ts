import { AGENTS, BATTLE, TICKS_PER_SECOND } from '../content/balance';
import { HELP_TEXT } from '../content/help';
import { AGENT_TEXT, ENEMY_TEXT, UI_TEXT as T } from '../content/text';
import type { Input } from '../app/input';
import type { Loop } from '../app/loop';
import { sideOf } from '../content/variants';
import { agentShape, FAMILY, svg } from '../render/shapes';
import { CHIP_TEXT, ENDLESS_TEXT, MENU, PRACTICE_TEXT } from '../content/growth-text';
import { loadoutOf, rechargeOf } from '../sim/loadout';
import type { AgentId, BattleState } from '../sim/types';
import { el, setText } from './dom';
import { facts } from './practice';

/** What overclocking does, also with a core chip. */
const boostText = (state: BattleState, id: AgentId): string => {
  const { chip } = loadoutOf(state, id);
  return chip ? CHIP_TEXT[id][chip].overclock : AGENT_TEXT[id].overclock;
};
const RING = 2 * Math.PI * 29;

export interface Hud {
  root: HTMLElement;
  /** Shows a short message for two seconds. */
  say(text: string): void;
  update(hint: string | null): void;
  dialAt(target: EventTarget | null): AgentId | null;
  /** Shows what an agent does, or hides it again. */
  info(agent: AgentId | null): void;
}

/** `lesson` turns it into the controls of a practice: only the words, the dials and a way out. */
export function createHud(state: BattleState, loop: Loop, input: Input, onLeave: () => void, onHelp?: () => void, lesson?: { title: string; asked(): AgentId | null }, endless = false): Hud {
  const wave = el('span', { class: 'title' });
  const next = el('span', { class: 'next' });
  const message = el('p', { class: 'message', role: 'status' });
  const bandwidth = el('strong');
  const pause = el('button', { class: 'icon pause', type: 'button' });
  const speed = el('button', { class: 'icon speed', type: 'button', ariaLabel: T.speed });
  const boost = el('button', { class: 'boost', type: 'button' }, el('b'), el('span'));
  const leave = el('button', { class: 'plain leave', type: 'button', textContent: lesson ? PRACTICE_TEXT.skip : MENU.leave, onclick: onLeave });
  const help = el('button', { class: 'plain', type: 'button', textContent: HELP_TEXT.title, hidden: true, onclick: () => onHelp?.() });
  let said = { text: '', until: 0 };

  pause.onclick = () => loop.setPaused(!loop.paused);
  speed.onclick = () => loop.setSpeed(loop.speed === 1 ? 2 : 1);
  boost.onclick = () => {
    if (input.selected && !lesson) loop.queue({ type: 'overclock', agent: input.selected });
  };

  const dials = state.def.agents.map((id) => {
    const face = el('span', { class: 'face' });
    face.innerHTML = svg(`<circle r="29" class="track"/><circle r="29" class="charge" transform="rotate(-90)" stroke-dasharray="${RING}"/><g transform="scale(.82)">${agentShape(id, loadoutOf(state, id).rank, loadoutOf(state, id).variant)}</g>`, 64);
    const label = el('span', { class: 'label' });
    const button = el('button', { class: 'dial', type: 'button', ariaLabel: AGENT_TEXT[id].name }, face, label);
    button.dataset['agent'] = id;
    button.style.setProperty('--family', FAMILY[id]);
    return { id, button, label, charge: face.querySelector<SVGCircleElement>('.charge')!, shown: '' };
  });

  const card = el('div', { class: 'info', hidden: true });
  const root = el('div', { class: lesson ? 'hud lesson-hud' : 'hud' },
    el('header', {}, el('div', { class: 'wave' }, wave, ' ', !endless && el('span', { class: 'title quiet', textContent: T.of(state.def.waves.length) })), next, message, el('div', { class: 'ways' }, help, leave)), card,
    el('div', { class: 'row' }, el('div', { class: 'bandwidth' }, el('span', { textContent: T.bandwidth }), bandwidth), boost, pause, speed),
    el('nav', { class: dials.length > 5 ? 'dock six' : 'dock' }, ...dials.map((d) => d.button)));

  const seconds = (until: number): number => Math.ceil((until - state.tick) / TICKS_PER_SECOND);

  return {
    root,
    say(text) {
      said = { text, until: performance.now() + 2000 };
    },
    dialAt(target) {
      return ((target as Element | null)?.closest?.<HTMLElement>('.dial')?.dataset['agent'] as AgentId | undefined) ?? null;
    },
    info(agent) {
      card.hidden = !agent;
      if (!agent) return;
      card.style.setProperty('--family', FAMILY[agent]);
      card.replaceChildren(el('h2', { textContent: `${AGENT_TEXT[agent].name}, ${AGENT_TEXT[agent].family}` }), el('p', { textContent: AGENT_TEXT[agent].job }), el('p', {}, el('b', { textContent: `${sideOf(agent, loadoutOf(state, agent).variant).ability}:` }), ` ${sideOf(agent, loadoutOf(state, agent).variant).aim}`), facts(agent));
    },
    update(hint) {
      setText(wave, lesson ? lesson.title : T.wave(state.wave + 1));
      const names = state.def.waves[state.wave + 1]?.map((g) => g.kind).filter((k, i, all) => all.indexOf(k) === i && k !== 'traffic' && k !== 'controller').map((k) => ENEMY_TEXT[k].name);
      setText(next, input.aiming ? T.slowed : !names ? (endless ? ENDLESS_TEXT.thenChoose : T.lastWave) : names.length > 2 ? T.nextMany : T.next(names.join(', ')));
      next.classList.toggle('slow', input.aiming);
      if (input.aiming) next.style.color = FAMILY[input.pointing!.agent];
      else next.style.color = '';

      const armed = input.pointing;
      const text = performance.now() < said.until ? said.text
        : lesson ? hint ?? ''
        : armed?.mode === 'aim' ? sideOf(armed.agent, loadoutOf(state, armed.agent).variant).aim
        : armed?.mode === 'deploy' ? T.pickSocket(AGENT_TEXT[armed.agent].name)
        : loop.paused && !lesson ? T.paused : hint ?? '';
      setText(message, text);

      setText(bandwidth, String(Math.floor(state.bandwidth)));
      pause.classList.toggle('on', loop.paused);
      leave.hidden = !lesson && (!loop.paused || state.phase !== 'playing');
      help.hidden = !onHelp || leave.hidden;
      pause.ariaLabel = loop.paused ? T.resume : T.pause;
      setText(speed, `${loop.speed}x`);

      const chosen = state.agents.find((a) => a.id === input.selected);
      boost.classList.toggle('shown', !!chosen && !lesson);
      if (chosen) {
        const cost = BATTLE.overclockCost[chosen.overclock];
        setText(boost.children[0] as HTMLElement, cost === undefined ? T.maxed : T.overclock(cost));
        setText(boost.children[1] as HTMLElement, cost === undefined ? AGENT_TEXT[chosen.id].name : boostText(state, chosen.id));
        boost.disabled = cost === undefined;
        boost.style.setProperty('--family', FAMILY[chosen.id]);
        boost.classList.toggle('poor', cost === undefined || state.bandwidth < cost);
      }

      for (const d of dials) {
        const a = state.agents.find((a) => a.id === d.id);
        const aimed = input.pointing?.agent === d.id;
        const wait = a ? Math.max(0, a.abilityReadyAt - state.tick) : 0;
        const status = !a ? (state.bandwidth >= AGENTS[d.id].cost ? 'offer' : 'poor') : a.lockedBy ? 'locked' : a.offlineWhy ? 'off' : wait ? 'wait' : 'ready';
        const label = !a ? (dials.length > 5 ? String(AGENTS[d.id].cost) : T.deploy(AGENTS[d.id].cost)) // the word doesn't fit six times
          : a.lockedBy ? T.locked
          : a.offlineWhy === 'down' ? T.down(seconds(a.offlineUntil))
          : a.offlineWhy ? T.moving
          : aimed ? T.aiming
          : wait ? T.seconds(seconds(a.abilityReadyAt)) : sideOf(d.id, loadoutOf(state, d.id).variant).ability;
        const charge = a ? 1 - wait / rechargeOf(state, d.id) : 0;
        const asked = lesson?.asked() === d.id && !input.pointing;
        const key = `${status} ${label} ${aimed} ${asked} ${input.selected === d.id} ${charge.toFixed(2)}`;
        if (key === d.shown) continue;
        d.shown = key;
        d.button.className = `dial ${status}${aimed ? ' aimed' : ''}${input.selected === d.id ? ' selected' : ''}${asked ? ' asked' : ''}`;
        setText(d.label, label);
        d.charge.style.strokeDashoffset = String(RING * (1 - charge));
      }
    },
  };
}
