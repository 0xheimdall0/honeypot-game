import { describe, expect, it } from 'vitest';
import { OLD_MAIL_RELAY } from '../../src/content/networks';
import { agent, applyOrder, battle, enemy, line, one, run, runUntil } from './helpers';

describe('abilities', () => {
  it('Seal stops everything on a cable for 4 seconds, then enemies move again', () => {
    const s = battle(line(one('trojan')));
    applyOrder(s, { type: 'deploy', agent: 'lintel', node: 'b' });
    run(s, 30);
    applyOrder(s, { type: 'ability', agent: 'lintel', x: 10, y: 50 });
    const y = enemy(s).y;
    run(s, 119);
    expect(enemy(s).y).toBe(y);
    run(s, 5);
    expect(enemy(s).y).toBeGreaterThan(y);
  });
  it('enemies wait when every route is sealed, then go on', () => {
    const s = battle(line(one('trojan')));
    applyOrder(s, { type: 'deploy', agent: 'lintel', node: 'b' });
    runUntil(s, () => enemy(s).y > 90);
    applyOrder(s, { type: 'ability', agent: 'lintel', x: 0, y: 150 });
    run(s, 60);
    expect(enemy(s)).toMatchObject({ mode: 'node', from: 'a' });
    run(s, 70);
    expect(enemy(s).mode).toBe('move');
  });
  it('Lance hits everything on its line, also hidden Trojans, and nothing beside it', () => {
    const s = battle(line(one('trojan', 3, 0.5)));
    applyOrder(s, { type: 'deploy', agent: 'tine', node: 'b' });
    run(s, 60);
    enemy(s, 2).x = 40;
    applyOrder(s, { type: 'ability', agent: 'tine', x: 0, y: 60 });
    expect(s.enemies.map((e) => e.hp)).toEqual([25, 25, 120]);
    expect(enemy(s).revealed).toBe(true);
  });
  it('starts recharging even if Lance hits nothing', () => {
    const s = battle(line());
    applyOrder(s, { type: 'deploy', agent: 'tine', node: 'b' });
    expect(applyOrder(s, { type: 'ability', agent: 'tine', x: 0, y: 0 })[0]).toMatchObject({ type: 'ability' });
    expect(applyOrder(s, { type: 'ability', agent: 'tine', x: 0, y: 0 })[0]).toMatchObject({ reason: 'cooldown' });
    run(s, 14 * 30);
    expect(applyOrder(s, { type: 'ability', agent: 'tine', x: 0, y: 0 })[0]).toMatchObject({ type: 'ability' });
  });
  it('Echo turns enemies towards the false Core, then they go back to the real one', () => {
    const s = battle({ ...OLD_MAIL_RELAY, waves: [[{ at: 0, kind: 'trojan', count: 1, gap: 1, entry: 'west' }]] });
    applyOrder(s, { type: 'deploy', agent: 'murmur', node: 'j' });
    runUntil(s, () => enemy(s).from === 'c' && enemy(s).pos > 20);
    s.agents = [{ ...agent(s, 'murmur') }];
    applyOrder(s, { type: 'ability', agent: 'murmur', x: 78, y: 110 });
    run(s, 2);
    expect(enemy(s).to).toBe('c');
    run(s, 170);
    expect(enemy(s)).toMatchObject({ mode: 'node', from: 'c' });
    runUntil(s, () => s.phase === 'won');
    expect(s.core).toBe(16);
  });
  it('Echo never sends enemies into the real Core, and turns back those almost there', () => {
    for (const [from, echo] of [['j', 'h'], ['h', 'j'], ['i', 'h']] as const) {
      const s = battle({ ...OLD_MAIL_RELAY, waves: [[{ at: 0, kind: 'traffic', count: 40, gap: 0.01, entry: 'west' }]] });
      run(s, 20);
      const g = s.def.network.cables.findIndex(([a, b]) => a === from && b === 'core');
      s.enemies.forEach((e, i) => Object.assign(e, i % 2 ? { from, mode: 'node', pos: 0 } : { from, to: 'core', cable: g, mode: 'move', pos: 60 }));
      s.echo = { node: echo, until: s.tick + 180 };
      for (let i = 0; i < 170; i++) {
        run(s, 1);
        if (i > 1) expect(s.enemies.filter((e) => e.to === 'core' && e.mode === 'move'), `${from} to ${echo}`).toEqual([]);
      }
      expect(s.enemies).toHaveLength(40);
    }
  });
  it('Unlock frees and shields one agent', () => {
    const s = battle(line(one('ransomware')));
    applyOrder(s, { type: 'deploy', agent: 'murmur', node: 'a' });
    applyOrder(s, { type: 'deploy', agent: 'hasp', node: 'b' });
    runUntil(s, () => agent(s, 'murmur').lockedBy > 0);
    const events = applyOrder(s, { type: 'ability', agent: 'hasp', x: 5, y: 95 });
    expect(events).toContainEqual({ type: 'freed', agent: 'murmur' });
    expect(agent(s, 'murmur')).toMatchObject({ lockedBy: 0, shield: 90 });
    run(s, 3);
    expect(enemy(s)).toMatchObject({ mode: 'move', spent: true });
  });
  it('Sweep reveals and marks everything inside its circle for 6 seconds', () => {
    const s = battle(line(one('trojan', 2, 5)));
    applyOrder(s, { type: 'deploy', agent: 'vesper', node: 'b' });
    agent(s, 'vesper').nextShot = 99999;
    run(s, 152);
    const first = enemy(s, 0), second = enemy(s, 1);
    first.revealed = false;
    applyOrder(s, { type: 'ability', agent: 'vesper', x: 0, y: first.y + 40 });
    expect(first.revealed).toBe(true);
    expect(first.markedUntil).toBe(s.tick + 180);
    expect(second.revealed).toBe(false);
  });
});
