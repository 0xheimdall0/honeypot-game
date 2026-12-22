import { expect, it } from 'vitest';
import { handlers } from '../../../src/content/text';
import { zoneOf, ZONES } from '../../../src/content/zones';
import { AGENT_IDS, FAMILY_OF, newGame } from '../../../src/economy/agents';
import { battleFor, resumeBattle, startBattle, starsOf } from '../../../src/economy/battles';
import { setSquad, winNode } from '../../../src/economy/map';
import { squadPower } from '../../../src/economy/power';
import { suggestSquad } from '../../../src/economy/squad';
import type { Save } from '../../../src/economy/types';

const all: Save = { ...newGame(1), found: [...AGENT_IDS] };

it('the suggestion is always a squad that can be chosen', () => {
  const more = winNode(winNode(all, 'relay7'), 'cold5');
  for (const s of [newGame(1), { ...newGame(1), found: ['tine', 'lintel', 'vesper'] } as Save, all, more])
    for (const zone of ZONES) expect(setSquad(s, suggestSquad(s, zone)).ok, zone.id).toBe(true);
});
it('suggests who handles what comes', () => {
  expect(suggestSquad(all, zoneOf('relay3'))).toContain('vesper'); // Trojans
  expect(suggestSquad({ ...all, found: ['tine', 'lintel', 'vesper', 'hasp', 'murmur'] }, zoneOf('relay4'))).toContain('hasp'); // ransomware
  expect(handlers('ransomware', suggestSquad(all, zoneOf('relay4'))).some((a) => a !== 'tine')).toBe(true);
});
it('brings a Ghost when there are Rootkits, and somebody new for what is still open', () => {
  const zone = { ...zoneOf('relay1'), waves: [[{ at: 0, kind: 'rootkit' as const, count: 3, gap: 1, entry: 'in' }, { at: 0, kind: 'worm' as const, count: 9, gap: 1, entry: 'in' }]] };
  const squad = suggestSquad(all, zone);
  expect(squad.some((a) => FAMILY_OF[a] === 'ghost')).toBe(true);
  expect(squad.some((a) => FAMILY_OF[a] === 'hunter')).toBe(true);
});
it('only the squad goes to battle, as strong as it has grown', () => {
  const s = structuredClone(all);
  s.squad = ['hasp', 'murmur'];
  s.agents.hasp.level = 11;
  const started = startBattle(s, 'relay1');
  if (!started.ok) throw new Error(started.reason);
  const { def } = resumeBattle(started.save)!;
  expect([def.agents, Object.keys(def.loadouts!)]).toEqual([['hasp', 'murmur'], ['hasp', 'murmur']]);
  expect(squadPower(s)).toBeGreaterThan(squadPower({ ...s, squad: ['tine', 'lintel'] }));
});
it('a star for bombs that never go off by themselves', () => {
  const s = resumeBattle((startBattle(all, 'cold3') as { save: Save }).save)!;
  s.phase = 'won';
  expect(starsOf('cold3', s)[2]).toBe(true);
  s.stats.blasts = 1;
  expect(starsOf('cold3', s)[2]).toBe(false);
});
it('knows the network and the waves of every zone', () => {
  for (const zone of ZONES) expect(battleFor(all, zone.id)).toMatchObject({ network: zone.network, waves: zone.waves, tough: zone.tough });
});
