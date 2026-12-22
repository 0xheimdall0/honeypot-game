import { describe, expect, it } from 'vitest';
import type { Order, Refusal } from '../../src/sim/types';
import { agent, applyOrder, battle, enemy, line, one, run, runUntil, step } from './helpers';

const deploy = (id: 'lintel' | 'tine' | 'murmur' | 'hasp' | 'vesper', node = 'a'): Order => ({ type: 'deploy', agent: id, node });

describe('orders', () => {
  it('deploys once and pays once', () => {
    const s = battle(line());
    expect(applyOrder(s, deploy('tine'))).toEqual([{ type: 'deployed', agent: 'tine' }]);
    expect(s.bandwidth).toBe(930);
    expect(applyOrder(s, deploy('tine', 'b'))[0]).toMatchObject({ type: 'refused', reason: 'invalid' });
    expect(s.bandwidth).toBe(930);
  });
  it('overclocks three times for 60, 110 and 180', () => {
    const s = battle(line());
    applyOrder(s, deploy('tine'));
    const paid = [1, 2, 3].map(() => {
      const before = s.bandwidth;
      applyOrder(s, { type: 'overclock', agent: 'tine' });
      return before - s.bandwidth;
    });
    expect(paid).toEqual([60, 110, 180]);
    expect(applyOrder(s, { type: 'overclock', agent: 'tine' })[0]).toMatchObject({ reason: 'invalid' });
  });
  it('reroutes: offline 2 seconds, then no move for 8', () => {
    const s = battle(line());
    applyOrder(s, deploy('tine'));
    applyOrder(s, { type: 'reroute', agent: 'tine', node: 'b' });
    expect(agent(s, 'tine')).toMatchObject({ node: 'b', offlineWhy: 'moving' });
    run(s, 59);
    expect(agent(s, 'tine').offlineWhy).toBe('moving');
    run(s, 2);
    expect(agent(s, 'tine').offlineWhy).toBeNull();
    expect(applyOrder(s, { type: 'reroute', agent: 'tine', node: 'a' })[0]).toMatchObject({ reason: 'moving' });
    run(s, 240);
    expect(applyOrder(s, { type: 'reroute', agent: 'tine', node: 'a' })[0]).toMatchObject({ type: 'rerouted' });
  });
  it('refuses impossible orders without spending anything', () => {
    const s = battle(line());
    applyOrder(s, deploy('tine', 'a'));
    const cases: [Order, Refusal, (() => void)?][] = [
      [deploy('lintel', 'a'), 'occupied'],
      [deploy('lintel', 'core'), 'invalid'],
      [deploy('lintel', 'nowhere'), 'invalid'],
      [{ type: 'ability', agent: 'lintel', x: 0, y: 50 }, 'invalid'],
      [{ type: 'overclock', agent: 'lintel' }, 'invalid'],
      [{ type: 'ability', agent: 'tine', x: 0, y: 100 }, 'invalid'],
      [{ type: 'reroute', agent: 'tine', node: 'b' }, 'locked', () => { agent(s, 'tine').lockedBy = 99; }],
      [{ type: 'ability', agent: 'tine', x: 0, y: 0 }, 'locked'],
      [{ type: 'ability', agent: 'tine', x: 0, y: 0 }, 'offline', () => { agent(s, 'tine').lockedBy = 0; agent(s, 'tine').offlineUntil = 100; agent(s, 'tine').offlineWhy = 'down'; }],
      [{ type: 'ability', agent: 'tine', x: 0, y: 0 }, 'cooldown', () => { agent(s, 'tine').offlineUntil = 0; agent(s, 'tine').offlineWhy = null; agent(s, 'tine').abilityReadyAt = 50; }],
      [deploy('lintel', 'b'), 'bandwidth', () => { s.bandwidth = 10; }],
      [{ type: 'overclock', agent: 'tine' }, 'bandwidth'],
    ];
    for (const [order, reason, prepare] of cases) {
      prepare?.();
      const before = s.bandwidth;
      expect(applyOrder(s, order)).toEqual([{ type: 'refused', order, reason }]);
      expect(s.bandwidth).toBe(before);
    }
  });
});

describe('agents', () => {
  it('goes offline at zero integrity, reboots after 10 seconds on its socket', () => {
    const s = battle(line([...one('trojan'), [{ at: 99, kind: 'worm', count: 1, gap: 1, entry: 'in' }]]));
    applyOrder(s, deploy('tine'));
    agent(s, 'tine').hp = 1;
    agent(s, 'tine').nextShot = 99999;
    runUntil(s, () => agent(s, 'tine').offlineWhy === 'down');
    run(s, 298);
    expect(agent(s, 'tine').offlineWhy).toBe('down');
    run(s, 3);
    expect(agent(s, 'tine')).toMatchObject({ offlineWhy: null, node: 'a', hp: 100 });
  });
  it('Lintel holds 3, and the fourth passes', () => {
    const s = battle(line(one('worm', 4)));
    applyOrder(s, deploy('lintel'));
    agent(s, 'lintel').nextShot = 99999;
    runUntil(s, () => s.enemies.some((e) => e.from === 'a' && e.mode === 'move'));
    expect(s.enemies.filter((e) => e.mode === 'held')).toHaveLength(3);
  });
  it('Lintel lets go when it moves', () => {
    const s = battle(line(one('worm')));
    applyOrder(s, deploy('lintel'));
    agent(s, 'lintel').nextShot = 99999;
    runUntil(s, () => enemy(s).mode === 'held');
    applyOrder(s, { type: 'reroute', agent: 'lintel', node: 'b' });
    run(s, 2);
    expect(enemy(s).mode).toBe('move');
  });
  it('Tine hits only in range', () => {
    const s = battle(line(one('worm')));
    applyOrder(s, deploy('tine', 'b'));
    run(s, 30);
    expect(enemy(s).hp).toBe(42);
    const events = runUntil(s, () => s.enemies.length === 0 || enemy(s).hp < 42);
    expect(events.find((e) => e.type === 'shot')).toBeDefined();
    expect(enemy(s).y).toBeGreaterThanOrEqual(200 - 135);
  });
  it('Hasp slows enemies nearby', () => {
    const far = battle(line(one('trojan')));
    const near = battle(line(one('trojan')));
    applyOrder(near, deploy('hasp'));
    run(far, 90);
    run(near, 90);
    expect(enemy(near).y).toBeLessThan(enemy(far).y - 10);
  });
  it('Vesper’s mark adds 30% damage', () => {
    const s = battle(line(one('controller')));
    applyOrder(s, deploy('tine'));
    run(s, 2);
    const hit = () => {
      const before = enemy(s).hp;
      agent(s, 'tine').nextShot = 0;
      step(s, []);
      return before - enemy(s).hp;
    };
    const plain = hit();
    enemy(s).markedUntil = s.tick + 100;
    expect(hit()).toBeCloseTo(plain * 1.3);
  });
});
