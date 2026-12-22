import { describe, expect, it } from 'vitest';
import { BATTLE, ENEMIES } from '../../src/content/balance';
import { MEETING_ORDER, PRACTICE } from '../../src/content/practice';
import { AGENT_TEXT, handlers } from '../../src/content/text';
import { AGENT_IDS } from '../../src/economy/agents';
import { step } from '../../src/sim/battle';
import { createPractice, type Practice } from '../../src/sim/practice';
import type { EnemyKind, Order } from '../../src/sim/types';

const asked = (p: Practice): Order => {
  const { order, agent, at: [x, y] } = p.step.ask!;
  const node = p.state.def.network.nodes.find((n) => n.x === x && n.y === y)?.id ?? '';
  return order === 'ability' ? { type: 'ability', agent, x, y } : { type: 'deploy', agent, node };
};
function tick(p: Practice): void {
  if (!p.waiting) step(p.state, []);
  p.update();
}

describe.each(MEETING_ORDER.map((a) => [a] as const))('practice with %s', (id) => {
  it('can be finished in 45 seconds by doing what is asked, and shows its point', () => {
    const p = createPractice(PRACTICE[id]);
    let given = 0;
    while (!p.done && p.state.tick < 45 * 30) {
      if (p.waiting && p.give(asked(p))) given++;
      tick(p);
    }
    expect([p.done, given, p.state.core]).toEqual([true, 2, BATTLE.core]);
    expect(p.state.enemies.filter((e) => e.kind !== 'traffic')).toEqual([]);
  });
  it('waits as long as it takes, and only takes the order it asked for', () => {
    const p = createPractice(PRACTICE[id]);
    for (let i = 0; i < 3000; i++) tick(p);
    expect([p.state.tick, p.waiting]).toEqual([0, true]);
    const right = asked(p);
    for (const wrong of [{ type: 'overclock', agent: id }, { type: 'deploy', agent: id, node: 'nowhere' }, { type: 'ability', agent: id, x: 0, y: 0 }] as Order[]) expect(p.give(wrong)).toBe(null);
    expect(p.give(right)).not.toBe(null);
    while (!p.waiting) tick(p);
    // An ability aimed badly costs nothing.
    expect(p.give({ type: 'ability', agent: id, x: -900, y: 900 })).toBe(null);
    expect(p.state.agents.find((a) => a.id === id)!.abilityReadyAt).toBe(0);
    expect(p.give(asked(p))).not.toBe(null);
  });
});
it('everyone is met once, and every real enemy has someone who handles it', () => {
  expect([...MEETING_ORDER].sort()).toEqual([...AGENT_IDS].sort());
  for (const kind of (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => k !== 'traffic')) expect(handlers(kind, AGENT_IDS).length, kind).toBeGreaterThan(0);
  for (const id of AGENT_IDS) expect(AGENT_TEXT[id].worksWith).not.toBe(id);
});
