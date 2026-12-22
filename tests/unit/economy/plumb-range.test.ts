import { expect, it } from 'vitest';
import { bestModules } from '../../../src/economy/auto';
import { newGame } from '../../../src/economy/agents';
import { agentPower } from '../../../src/economy/power';
import type { Module, Save } from '../../../src/economy/types';

const made = (id: number, main: 'range' | 'recharge'): Module => ({ id, set: 'fork', slot: 2, rarity: 3, main, plus: 0, extras: [], spent: 0, locked: false });
const save = (chip: 'a' | 'b' | null): Save => {
  const s = newGame(1);
  s.found.push('plumb');
  s.agents.plumb.chip = chip;
  s.modules = [made(1, 'range'), made(2, 'recharge')];
  return s;
};
it('Plumb reaches the whole field already, so more range is worth nothing to it', () => {
  expect(bestModules(save(null), 'plumb').modules).toEqual([null, null, 2]);
  const s = save(null);
  s.modules.pop();
  const before = agentPower(s, 'plumb');
  s.agents.plumb.modules = [null, null, 1];
  expect(agentPower(s, 'plumb')).toBe(before);
});
it('with Short Line, range counts', () => {
  const s = save('b');
  const before = agentPower(s, 'plumb');
  s.agents.plumb.modules = [null, null, 1];
  expect(agentPower(s, 'plumb')).toBeGreaterThan(before);
});
