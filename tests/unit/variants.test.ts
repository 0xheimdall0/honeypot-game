import { describe, expect, it } from 'vitest';
import { ABILITY, AGENTS, MARK, TICKS_PER_SECOND as T, VARIANT } from '../../src/content/balance';
import { VARIANTS } from '../../src/content/variants';
import { fullHp } from '../../src/sim/damage';
import { PLAIN } from '../../src/sim/loadout';
import type { AgentId, BattleState, EnemyKind, VariantId } from '../../src/sim/types';
import { agent, applyOrder, battle, enemy, line, one, run, runUntil } from './helpers';

/** One enemy line, and an agent that wears a variant. It doesn't shoot, so only the ability counts. */
function wearing(variant: VariantId, waves: ReturnType<typeof one>, node = 'b', rank = 1): BattleState {
  const id = VARIANTS[variant].agent;
  const s = battle({ ...line(waves), loadouts: { [id]: { ...PLAIN, rank, variant } } });
  applyOrder(s, { type: 'deploy', agent: id, node });
  agent(s, id).nextShot = 1e9;
  return s;
}
const use = (s: BattleState, id: AgentId, x: number, y: number) => applyOrder(s, { type: 'ability', agent: id, x, y });
const lost = (s: BattleState, full: number) => s.enemies.map((e) => Math.round(full - e.hp));

describe('variants', () => {
  it('every agent has two', () => {
    for (const id of Object.keys(AGENTS)) expect(Object.values(VARIANTS).filter((v) => v.agent === id), id).toHaveLength(2);
  });

  it('Rake hits a wide, short fan', () => {
    const s = wearing('rake', one('ransomware', 3, 0.1));
    run(s, 30);
    s.enemies.forEach((e, i) => Object.assign(e, { mode: 'attached', x: [0, 60, 0][i], y: [120, 110, 10][i] }));
    use(s, 'tine', 0, 100);
    expect(lost(s, 130)).toEqual([ABILITY.lanceDamage * VARIANT.rake.damage, ABILITY.lanceDamage * VARIANT.rake.damage, 0]);
  });
  it('Spire hits only the toughest on the line, much harder', () => {
    const s = wearing('spire', one('collector', 2, 0.1));
    run(s, 30);
    s.enemies.forEach((e, i) => Object.assign(e, { mode: 'attached', x: 0, y: 100 + i * 40, hp: [1400, 1500][i] }));
    use(s, 'tine', 0, 100);
    expect(s.enemies.map((e) => e.hp)).toEqual([1400, 1500 - ABILITY.lanceDamage * VARIANT.spire.damage]);
  });
  it('Spire from rank 3 is ready in half the time when it destroys its target', () => {
    const s = wearing('spire', one('worm'), 'b', 3);
    run(s, 30);
    use(s, 'tine', enemy(s).x, enemy(s).y);
    expect(s.enemies).toHaveLength(0);
    expect(agent(s, 'tine').abilityReadyAt - s.tick).toBe(Math.floor((AGENTS.tine.recharge * T) / 2));
  });

  const speed = (s: BattleState) => {
    const y = enemy(s).y;
    run(s, 30);
    return enemy(s).y - y;
  };
  it('Sluice slows a cable instead of closing it, for longer', () => {
    const s = wearing('sluice', one('trojan'));
    run(s, 10);
    const before = speed(s);
    use(s, 'lintel', 0, 50);
    expect(speed(s)).toBeCloseTo(before * (1 - VARIANT.sluice.slow), 4);
    run(s, (VARIANT.sluice.seconds - 1) * T);
    enemy(s).pos = 10;
    run(s, 1);
    expect(speed(s)).toBeCloseTo(before, 4);
  });
  it('Recoil throws everything on the cable back, and leaves it open', () => {
    const s = wearing('recoil', one('trojan'));
    run(s, 90);
    expect(enemy(s).y).toBeGreaterThan(50);
    use(s, 'lintel', 0, 50);
    run(s, 1);
    expect(enemy(s).y).toBeLessThan(3);
    expect(speed(s)).toBeGreaterThan(10);
  });
  it('Recoil never throws a turned enemy toward the Core', () => {
    const s = wearing('recoil', one('trojan'));
    run(s, 330);
    const e = enemy(s);
    // As after an Echo behind it: on the last cable, walking away from the Core.
    Object.assign(e, { mode: 'move', cable: 2, from: 'core', to: 'b', pos: 60 });
    s.nextId++;
    use(s, 'lintel', 0, 250);
    expect([e.from, e.to, e.pos]).toEqual(['b', 'core', 0]);
  });
  it('Sluice and Recoil hurt from rank 3', () => {
    for (const [variant, wait] of [['sluice', 40], ['recoil', 1]] as const) {
      const s = wearing(variant, one('trojan'), 'b', 3);
      run(s, 60);
      use(s, 'lintel', 0, 50);
      run(s, wait);
      expect(enemy(s).hp, variant).toBeLessThan(120);
    }
  });

  it('Vigil finds and marks the whole field, half as strong', () => {
    const s = wearing('vigil', one('trojan', 2, 3), 'a');
    agent(s, 'vesper').y = 5000;
    runUntil(s, () => s.enemies.length === 2);
    use(s, 'vesper', 0, 9999);
    expect(s.enemies.map((e) => [e.revealed, e.mark])).toEqual([[true, MARK.bonus * VARIANT.vigil.bonus], [true, MARK.bonus * VARIANT.vigil.bonus]]);
  });
  it('Needle marks one enemy, far stronger', () => {
    const s = wearing('needle', one('trojan', 2, 0.3));
    run(s, 40);
    use(s, 'vesper', enemy(s, 1).x, enemy(s, 1).y);
    expect(s.enemies.map((e) => e.mark ?? 0)).toEqual([0, MARK.bonus * VARIANT.needle.bonus]);
    expect(use(wearing('needle', one('worm')), 'vesper', 0, 0)[0]!.type).toBe('refused');
  });

  it('Chorus lets a second Echo follow at Murmur', () => {
    const s = wearing('chorus', one('trojan'));
    use(s, 'murmur', 0, 100);
    expect(s.echo!.node).toBe('a');
    run(s, Math.floor(VARIANT.chorus.seconds * T) + 1);
    expect(s.echo!.node).toBe('b');
    run(s, Math.floor(VARIANT.chorus.seconds * T) + 1);
    expect(s.echo).toBe(null);
  });
  it('Static hurts what comes near the Echo', () => {
    const s = wearing('static', one('ransomware'));
    run(s, 100);
    use(s, 'murmur', 0, 100);
    run(s, 30);
    expect(enemy(s).hp).toBeLessThan(130);
    run(s, Math.floor(VARIANT.static.seconds * T));
    expect(s.echo).toBe(null);
  });

  const hurt = (variant: VariantId, rank = 1) => {
    const s = wearing(variant, one('worm'), 'b', rank);
    applyOrder(s, { type: 'deploy', agent: 'tine', node: 'a' });
    return s;
  };
  it('Skeleton frees and wakes everyone, wherever it is aimed, and shields nobody', () => {
    const s = hurt('skeleton');
    expect(use(s, 'hasp', 0, 0)[0]!.type).toBe('refused');
    Object.assign(agent(s, 'tine'), { offlineWhy: 'down', offlineUntil: 9999, hp: 0 });
    use(s, 'hasp', 0, 0);
    expect(agent(s, 'tine')).toMatchObject({ offlineWhy: null, hp: fullHp(s, agent(s, 'tine')) * VARIANT.skeleton.hp, shield: 0 });
    const better = hurt('skeleton', 3);
    Object.assign(agent(better, 'tine'), { offlineWhy: 'down', offlineUntil: 9999, hp: 0 });
    use(better, 'hasp', 0, 0);
    expect(agent(better, 'tine').hp).toBe(AGENTS.tine.hp);
  });
  it('Skeleton leaves an agent that is only moving alone', () => {
    const s = hurt('skeleton');
    Object.assign(agent(s, 'tine'), { offlineWhy: 'moving', offlineUntil: 9999 });
    expect(use(s, 'hasp', 0, 0)[0]!.type).toBe('refused');
  });
  it('Bulwark shields everyone and frees nobody', () => {
    for (const [rank, share] of [[1, VARIANT.bulwark.share], [3, VARIANT.bulwark.better]] as const) {
      const s = hurt('bulwark', rank);
      agent(s, 'tine').lockedBy = 77;
      use(s, 'hasp', 0, 0);
      expect(s.agents.map((a) => a.shield)).toEqual([ABILITY.unlockShield * share, ABILITY.unlockShield * share]);
      expect(agent(s, 'tine').lockedBy).toBe(77);
    }
  });
  it('a battle without variants is exactly as before', () => {
    const kinds: EnemyKind[] = ['worm'];
    const s = battle(line(one(kinds[0]!)));
    applyOrder(s, { type: 'deploy', agent: 'tine', node: 'b' });
    expect(use(s, 'tine', 0, 0).some((e) => e.type === 'ability')).toBe(true);
  });
});
