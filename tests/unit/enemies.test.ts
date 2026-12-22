import { describe, expect, it } from 'vitest';
import { AGENTS, BATTLE, BOMB, COLLECTOR, ENEMIES, SPYWARE } from '../../src/content/balance';
import { hitEnemy } from '../../src/sim/damage';
import type { BattleEvent } from '../../src/sim/types';
import { OLD_MAIL_RELAY } from '../bots/reference';
import { agent, applyOrder, battle, enemy, line, one, run, runUntil } from './helpers';

describe('enemies', () => {
  it('a worm copies itself after 8 seconds', () => {
    const s = battle(line(one('worm')));
    run(s, 240);
    expect(s.enemies).toHaveLength(1);
    run(s, 2);
    expect(s.enemies).toHaveLength(2);
    expect(s.stats.wormCopies).toBe(1);
  });
  it('a worm held by Lintel does not copy itself', () => {
    const s = battle(line(one('worm')));
    applyOrder(s, { type: 'deploy', agent: 'lintel', node: 'a' });
    agent(s, 'lintel').nextShot = 99999;
    run(s, 600);
    expect(s.enemies).toHaveLength(1);
  });
  it('a released worm gets its full 8 seconds again', () => {
    const s = battle(line(one('worm')));
    applyOrder(s, { type: 'deploy', agent: 'lintel', node: 'a' });
    agent(s, 'lintel').nextShot = 99999;
    run(s, 500);
    applyOrder(s, { type: 'reroute', agent: 'lintel', node: 'b' });
    run(s, 200);
    expect(s.stats.wormCopies).toBe(0);
  });
  it('there are never more than 60 worms', () => {
    const s = battle(line(one('worm', 50, 0.03)));
    applyOrder(s, { type: 'deploy', agent: 'lintel', node: 'a' });
    s.core = 100000;
    for (let i = 0; i < 900; i++) {
      run(s, 1);
      s.seals = [{ cable: 0, until: s.tick + 10 }];
      expect(s.enemies.length).toBeLessThanOrEqual(60);
    }
    expect(s.enemies.length).toBe(60);
  });
  it('drones lose half their speed and damage without the controller', () => {
    const s = battle(line([[...one('controller')[0]!, ...one('drone')[0]!]]));
    run(s, 30);
    const drone = s.enemies.find((e) => e.kind === 'drone')!;
    const speed = () => { const y = drone.y; run(s, 10); return drone.y - y; };
    const before = speed();
    s.enemies.find((e) => e.kind === 'controller')!.hp = 0.1;
    drone.hp = 0.05; // Tine shoots the toughest first
    applyOrder(s, { type: 'deploy', agent: 'tine', node: 'a' });
    runUntil(s, () => s.cutWaves.length === 1);
    drone.hp = 9999;
    expect(speed()).toBeCloseTo(before / 2);
  });
  it('agents ignore a hidden Trojan and attack a revealed one', () => {
    const s = battle(line(one('trojan')));
    applyOrder(s, { type: 'deploy', agent: 'tine', node: 'b' });
    runUntil(s, () => enemy(s).y > 150);
    expect(enemy(s).hp).toBe(120);
    enemy(s).revealed = true;
    run(s, 30);
    expect(enemy(s).hp).toBeLessThan(120);
  });
  it('a Trojan is revealed when held', () => {
    const s = battle(line(one('trojan')));
    applyOrder(s, { type: 'deploy', agent: 'lintel', node: 'a' });
    runUntil(s, () => enemy(s).mode === 'held');
    expect(enemy(s).revealed).toBe(true);
  });
  it('ransomware locks an agent until it dies', () => {
    const s = battle(line(one('ransomware')));
    applyOrder(s, { type: 'deploy', agent: 'murmur', node: 'a' });
    agent(s, 'murmur').nextShot = 99999;
    runUntil(s, () => agent(s, 'murmur').lockedBy > 0);
    run(s, 100);
    expect(enemy(s).mode).toBe('attached');
    enemy(s).hp = 1;
    applyOrder(s, { type: 'deploy', agent: 'tine', node: 'b' });
    runUntil(s, () => s.enemies.length === 0);
    expect(agent(s, 'murmur').lockedBy).toBe(0);
  });
  it('a lock ends when its agent goes down, and the ransomware moves on', () => {
    const s = battle(line([[...one('ransomware')[0]!, { at: 2, kind: 'worm', count: 1, gap: 1, entry: 'in' }]]));
    applyOrder(s, { type: 'deploy', agent: 'murmur', node: 'a' });
    runUntil(s, () => agent(s, 'murmur').lockedBy > 0);
    agent(s, 'murmur').hp = 0.1;
    runUntil(s, () => agent(s, 'murmur').offlineWhy === 'down');
    expect(agent(s, 'murmur').lockedBy).toBe(0);
    run(s, 30);
    expect(enemy(s)).toMatchObject({ mode: 'move', spent: true });
  });
  it('a locked agent slowly loses integrity, so a battle can never freeze', () => {
    const s = battle(line(one('ransomware')));
    applyOrder(s, { type: 'deploy', agent: 'hasp', node: 'a' });
    applyOrder(s, { type: 'deploy', agent: 'murmur', node: 'b' });
    run(s, 1);
    enemy(s).hp = 99999;
    runUntil(s, () => s.phase !== 'playing');
    expect(s.core).toBe(17);
  });
  it('prefers routes through Murmur', () => {
    const through = (lure: boolean) => {
      const s = battle({ ...OLD_MAIL_RELAY, waves: [[{ at: 0, kind: 'traffic', count: 60, gap: 0.1, entry: 'west' }]] });
      if (lure) applyOrder(s, { type: 'deploy', agent: 'murmur', node: 'h' });
      const seen = new Set<number>();
      for (let i = 0; i < 900; i++) {
        run(s, 1);
        for (const e of s.enemies) if (e.to === 'h') seen.add(e.id);
      }
      return seen.size;
    };
    expect(through(true)).toBeGreaterThan(through(false) + 12);
  });
});

describe('spyware', () => {
  it('takes Bandwidth every second, and gives all of it back when destroyed', () => {
    const s = battle(line(one('spyware')));
    const own = (seconds: number) => 1000 + seconds * BATTLE.bandwidthPerSecond;
    run(s, 3 * 30 + 1);
    expect([enemy(s).loot, s.bandwidth]).toEqual([3 * SPYWARE.perSecond, own(3) - 3 * SPYWARE.perSecond]);
    hitEnemy(s, enemy(s), 9999, []);
    expect(s.bandwidth).toBe(own(3) + ENEMIES.spyware.reward);
  });
  it('can not take more than there is, and keeps what it has at the Core', () => {
    const s = battle(line(one('spyware')));
    s.bandwidth = 0;
    for (let i = 0; i < 300; i++) {
      run(s, 1);
      expect(s.bandwidth).toBeGreaterThanOrEqual(0);
    }
    const t = battle(line(one('spyware')));
    runUntil(t, () => t.core < BATTLE.core);
    expect(t.enemies).toHaveLength(0);
    expect(t.bandwidth).toBeLessThan(1000 + (t.tick / 30) * BATTLE.bandwidthPerSecond);
  });
});
describe('logic bomb', () => {
  it('explodes where it is when its counter ends, and hurts agents and enemies nearby', () => {
    const s = battle(line([[{ at: 0, kind: 'bomb', count: 1, gap: 1, entry: 'in' }, { at: 0, kind: 'worm', count: 1, gap: 1, entry: 'in' }]]));
    applyOrder(s, { type: 'deploy', agent: 'hasp', node: 'a' });
    agent(s, 'hasp').nextShot = 99999;
    run(s, 2);
    for (const e of s.enemies) Object.assign(e, { pos: 60, y: 60 });
    s.seals = [{ cable: 0, until: 99999 }];
    enemy(s).age = BOMB.counter * 30 - 2;
    const before = agent(s, 'hasp').hp + agent(s, 'hasp').shield;
    const events = run(s, 3);
    expect(events.filter((e) => e.type === 'blast')).toHaveLength(1);
    expect(s.enemies).toEqual([]); // the worm too
    expect(agent(s, 'hasp').hp + agent(s, 'hasp').shield).toBeLessThan(before - BOMB.agents + 5);
    expect(s.stats.blasts).toBe(1);
  });
  it('also explodes when destroyed, which costs nothing far from my agents', () => {
    const s = battle(line(one('bomb')));
    applyOrder(s, { type: 'deploy', agent: 'murmur', node: 'b' });
    run(s, 2);
    const events: BattleEvent[] = [];
    hitEnemy(s, enemy(s), 9999, events);
    expect(events.map((e) => e.type)).toEqual(['killed', 'blast']);
    expect([agent(s, 'murmur').hp, s.stats.blasts ?? 0]).toEqual([AGENTS.murmur.hp, 0]);
  });
  it('keeps counting when Lintel lets it go', () => {
    const s = battle(line(one('bomb')));
    applyOrder(s, { type: 'deploy', agent: 'lintel', node: 'a' });
    agent(s, 'lintel').nextShot = 99999;
    runUntil(s, () => enemy(s).mode === 'held');
    const age = enemy(s).age;
    applyOrder(s, { type: 'reroute', agent: 'lintel', node: 'b' });
    run(s, 2);
    expect(enemy(s).age).toBeGreaterThan(age);
  });
  it('sets off the next one, once each', () => {
    const s = battle(line(one('bomb', 4, 0.03)));
    run(s, 6);
    const events: BattleEvent[] = [];
    for (const e of s.enemies) e.hp = 1;
    hitEnemy(s, enemy(s), 9999, events);
    expect(events.filter((e) => e.type === 'blast')).toHaveLength(4);
    expect(s.enemies.every((e) => e.hp <= 0)).toBe(true);
  });
});
describe('the Collector', () => {
  const both = () => {
    const s = battle(line([[{ at: 0, kind: 'collector', count: 1, gap: 1, entry: 'in' }, { at: 0, kind: 'worm', count: 2, gap: 0.03, entry: 'in' }]]));
    run(s, 3);
    enemy(s).hp = 500;
    return s;
  };
  it('takes in what is destroyed near it, and heals', () => {
    const s = both();
    hitEnemy(s, enemy(s, 1), 9999, []);
    expect([enemy(s).hp, enemy(s).pieces]).toEqual([500 + COLLECTOR.heal, 1]);
  });
  it('gets nothing from what is destroyed farther away', () => {
    const s = both();
    enemy(s, 1).y += COLLECTOR.reach + 5;
    hitEnemy(s, enemy(s, 1), 9999, []);
    expect([enemy(s).hp, enemy(s).pieces ?? 0]).toEqual([500, 0]);
  });
  it('never has more than it started with', () => {
    const s = both();
    enemy(s).hp = ENEMIES.collector.hp - 1;
    hitEnemy(s, enemy(s, 1), 9999, []);
    expect(enemy(s).hp).toBe(ENEMIES.collector.hp);
  });
  it('is too big for Lintel to hold, and ends the battle at the Core', () => {
    const s = battle(line(one('collector')));
    applyOrder(s, { type: 'deploy', agent: 'lintel', node: 'a' });
    agent(s, 'lintel').nextShot = 99999;
    run(s, 1);
    Object.assign(enemy(s), { pos: 99 });
    run(s, 60);
    expect(enemy(s).mode).not.toBe('held');
    runUntil(s, () => s.phase !== 'playing');
    expect(s.phase).toBe('lost');
  });
});
