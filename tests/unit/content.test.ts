import { expect, it } from 'vitest';
import { AGENTS, ENEMIES } from '../../src/content/balance';
import { MAP } from '../../src/content/map';
import { NETWORKS } from '../../src/content/networks';
import { lineOf, nameOf, PLACES } from '../../src/content/story';
import { AGENT_TEXT, ENEMY_TEXT } from '../../src/content/text';
import { enemiesOf, ZONES } from '../../src/content/zones';
import type { EnemyKind, NetworkDef } from '../../src/sim/types';

function routes(network: NetworkDef, id: string, seen: string[] = []): number {
  if (id === 'core') return 1;
  const next = network.cables.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
  return next.filter((n) => !seen.includes(n) && n !== id).reduce((sum, n) => sum + routes(network, n, [...seen, id]), 0);
}

it.each(Object.entries(NETWORKS))('the network %s is whole, and has room for a finger between all points', (name, network: NetworkDef) => {
  expect(network.id).toBe(name);
  const ids = network.nodes.map((n) => n.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of network.cables.flat()) expect(ids).toContain(id);
  expect(network.nodes.filter((n) => n.kind === 'core').map((n) => [n.id, n.x, n.y])).toEqual([['core', 180, 436]]);
  expect(network.nodes.filter((n) => n.kind === 'socket').length).toBeGreaterThanOrEqual(6);
  for (const n of network.nodes.filter((n) => n.kind === 'entry')) expect(routes(network, n.id)).toBeGreaterThan(1);
  // On the smallest iPhone one unit is 0.82 points, so 60 units are 49.
  for (const a of network.nodes) {
    expect(a.x >= 0 && a.x <= 360 && a.y >= -4 && a.y <= 436, a.id).toBe(true);
    for (const b of network.nodes) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id} ${b.id}`).toBeGreaterThanOrEqual(60);
  }
});
it('every battle on the map has its zone, and every zone its place', () => {
  expect(ZONES.map((z) => z.id)).toEqual(MAP.filter((n) => n.kind === 'battle').map((n) => n.id));
  for (const zone of ZONES) {
    for (const g of zone.waves.flat()) expect(zone.network.nodes.find((n) => n.id === g.entry)?.kind, `${zone.id} ${g.entry}`).toBe('entry');
    expect(zone.drops.odds.reduce((a, b) => a + b)).toBe(100);
  }
  expect(ZONES.map((z) => z.power)).toEqual(ZONES.map((z) => z.power).sort((a, b) => a - b));
});
it('new enemies come one or two at a time, never all at once', () => {
  const met = new Set<EnemyKind>();
  for (const zone of ZONES) {
    const fresh = enemiesOf(zone).filter((k) => !met.has(k) && k !== 'traffic');
    expect(fresh.length, zone.id).toBeLessThanOrEqual(zone === ZONES[0] ? 2 : 1);
    for (const k of fresh) met.add(k);
  }
  expect(met.size).toBe(Object.keys(ENEMIES).length - 2); // traffic, and the controller that comes with the botnet
});
it('someone new is met alone, before anyone else joins in', () => {
  const met = new Set<EnemyKind>();
  for (const zone of ZONES.slice(1)) {
    const fresh = enemiesOf(zone).filter((k) => !met.has(k) && !enemiesOf(ZONES[0]!).includes(k) && k !== 'traffic');
    const [first] = fresh;
    if (first === 'rootkit' || first === 'spoofer') expect(new Set(zone.waves[0]!.map((g) => g.kind))).toEqual(new Set([first]));
    for (const k of fresh) met.add(k);
  }
  expect(met.has('rootkit') && met.has('spoofer')).toBe(true);
});
it('a place remembers what was decided elsewhere, and has a line for whoever never went there', () => {
  for (const [id, { recalls, line }] of Object.entries(PLACES)) {
    if (!recalls) continue;
    const { options } = MAP.find((n) => n.id === recalls.place)!;
    expect(Object.keys(recalls.lines)).toEqual(options);
    expect(new Set([lineOf(id, {}), ...options!.map((o) => lineOf(id, { [recalls.place]: o }))]).size).toBe(3);
    expect(lineOf(id, {})).toBe(line);
  }
  expect(lineOf('home', { constructor: 'x' })).toBe(PLACES['home']!.line);
});
it('has words for everything', () => {
  for (const id of Object.keys(AGENTS) as (keyof typeof AGENTS)[]) expect(AGENT_TEXT[id].name && AGENTS[id].cost).toBeTruthy();
  for (const kind of Object.keys(ENEMIES) as EnemyKind[]) expect(ENEMY_TEXT[kind].what).toBeTruthy();
  expect(Object.keys(PLACES).sort()).toEqual(MAP.map((n) => n.id).sort());
  for (const n of MAP) {
    expect(nameOf(n.id)).toBeTruthy();
    const { answers, after, ask } = PLACES[n.id]!;
    expect([Object.keys(answers ?? {}), !!ask]).toEqual([n.options ?? [], !!n.options]);
    if (n.options) expect(Object.keys(after)).toEqual(n.options);
  }
});
