import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OLD_MAIL_RELAY } from '../../src/content/networks';
import { hashState } from '../../src/sim/battle';
import type { BattleState, Order } from '../../src/sim/types';
import { agent, battle, createBattle, line, one, run, runUntil, step } from './helpers';

const script: Record<number, Order[]> = {
  5: [{ type: 'deploy', agent: 'tine', node: 'c' }],
  700: [{ type: 'deploy', agent: 'lintel', node: 'i' }, { type: 'ability', agent: 'tine', x: 120, y: 90 }],
  1500: [{ type: 'overclock', agent: 'tine' }, { type: 'reroute', agent: 'tine', node: 'g' }],
};
const play = (s: BattleState, from: number, to: number): BattleState => {
  for (let t = from; t < to; t++) step(s, script[t] ?? []);
  return s;
};

describe('determinism', () => {
  it('same seed and orders give the same battle', () => {
    const a = play(createBattle(OLD_MAIL_RELAY, 7), 0, 3000);
    const b = play(createBattle(OLD_MAIL_RELAY, 7), 0, 3000);
    expect(hashState(a)).toBe(hashState(b));
  });
  it('another seed gives another battle', () => {
    expect(hashState(play(createBattle(OLD_MAIL_RELAY, 7), 0, 900))).not.toBe(hashState(play(createBattle(OLD_MAIL_RELAY, 8), 0, 900)));
  });
  it('survives being saved and loaded in the middle', () => {
    const whole = play(createBattle(OLD_MAIL_RELAY, 7), 0, 3000);
    const loaded = JSON.parse(JSON.stringify(play(createBattle(OLD_MAIL_RELAY, 7), 0, 1000))) as BattleState;
    expect(hashState(play(loaded, 1000, 3000))).toBe(hashState(whole));
  });
  it('uses only exact math, and no clock, page or graphics', () => {
    for (const file of readdirSync('src/sim')) {
      const code = readFileSync(`src/sim/${file}`, 'utf8');
      const used = [...code.matchAll(/Math\.(\w+)/g)].map((m) => m[1]);
      expect(used.filter((f) => !['sqrt', 'min', 'max', 'floor', 'abs', 'imul'].includes(f!)), file).toEqual([]);
      expect(code, file).not.toMatch(/Date\b|performance\.|document|window|pixi|\w \*\* /);
    }
  });
});

describe('a battle', () => {
  it('starts with 120 Bandwidth and gains 4 per second', () => {
    const s = createBattle(line(), 1);
    expect(s.bandwidth).toBe(120);
    run(s, 300);
    expect(s.bandwidth).toBe(160);
  });
  it('an unopposed enemy damages the Core', () => {
    const s = battle(line(one('trojan')));
    const events = runUntil(s, () => s.enemies.length === 0 && s.tick > 5);
    expect(s.core).toBe(16);
    expect(s.stats.coreDamage.trojan).toBe(4);
    expect(events).toContainEqual({ type: 'coreHit', kind: 'trojan', amount: 4 });
  });
  it('harmless traffic does nothing to the Core', () => {
    const s = battle(line(one('traffic')));
    runUntil(s, () => s.phase === 'won');
    expect(s.core).toBe(20);
  });
  it('is lost when the Core reaches zero', () => {
    const s = battle(line(one('trojan', 5)));
    const events = runUntil(s, () => s.phase !== 'playing');
    expect(s.phase).toBe('lost');
    expect(s.core).toBe(0);
    expect(events.at(-1)).toEqual({ type: 'lost' });
    const hash = hashState(s);
    run(s, 10);
    expect(hashState(s)).toBe(hash);
  });
  it('is won after the last wave, with nothing left', () => {
    const s = battle(line([...one('drone'), ...one('drone')]));
    step(s, [{ type: 'deploy', agent: 'tine', node: 'a' }]);
    const events = runUntil(s, () => s.phase !== 'playing');
    expect(s.phase).toBe('won');
    expect(events.filter((e) => e.type === 'wave')).toHaveLength(1);
    expect(agent(s, 'tine').hp).toBe(100);
  });
});
