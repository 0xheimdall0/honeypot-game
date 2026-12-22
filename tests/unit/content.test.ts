import { expect, it } from 'vitest';
import { AGENTS, ENEMIES } from '../../src/content/balance';
import { OLD_MAIL_RELAY } from '../../src/content/networks';
import { AGENT_TEXT, ENEMY_TEXT, NETWORK_TEXT } from '../../src/content/text';

const { network, waves, agents } = OLD_MAIL_RELAY;
const next = (id: string) => network.cables.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
function routes(id: string, seen: string[] = []): number {
  if (id === 'core') return 1;
  return next(id).filter((n) => !seen.includes(n) && n !== id).reduce((sum, n) => sum + routes(n, [...seen, id]), 0);
}

it('has 2 entries, 7 sockets, 1 Core and 8 waves', () => {
  const count = (kind: string) => network.nodes.filter((n) => n.kind === kind).length;
  expect([count('entry'), count('socket'), count('core'), waves.length]).toEqual([2, 7, 1, 8]);
});
it('has at least 2 routes from every entry', () => {
  for (const n of network.nodes.filter((n) => n.kind === 'entry')) expect(routes(n.id)).toBeGreaterThan(1);
});
it('uses only ids that exist', () => {
  const ids = network.nodes.map((n) => n.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of network.cables.flat()) expect(ids).toContain(id);
  for (const g of waves.flat()) {
    expect(network.nodes.find((n) => n.id === g.entry)?.kind).toBe('entry');
    expect(ENEMIES[g.kind]).toBeDefined();
  }
});
it('has words for everything', () => {
  for (const id of agents) expect(AGENT_TEXT[id].name && AGENTS[id].cost).toBeTruthy();
  for (const g of waves.flat()) expect(ENEMY_TEXT[g.kind].what).toBeTruthy();
  expect(NETWORK_TEXT[network.id]).toBeTruthy();
});
