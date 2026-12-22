import { describe, expect, it } from 'vitest';
import { AWAY } from '../../../src/content/balance';
import { zoneOf } from '../../../src/content/zones';
import { newGame } from '../../../src/economy/agents';
import { collect } from '../../../src/economy/away';
import type { Save } from '../../../src/economy/types';

const H = 3_600_000;
const T0 = 1_800_000_000_000;
const start: Save = { ...newGame(1), seen: ['open.replay', 'open.track', 'open.threat'], map: { cleared: ['home', 'relay1', 'relay7', 'cold1'], scanned: [], uncovered: [], choices: {} }, zones: Object.fromEntries(['relay1', 'relay7', 'cold1'].map((id) => [id, { wins: 1, stars: [true, false, false], dry: 0 }])), away: { since: T0 } };
const best = zoneOf('cold1').drops;

describe('while away', () => {
  it('a day gives 6 wins of the best place won, and never more', () => {
    for (const hours of [24, 48, 9000]) {
      const r = collect(start, T0 + hours * H);
      expect([r.cycles, r.scrap, r.save.cycles, r.save.scrap], String(hours)).toEqual([AWAY.wins * best.cycles, AWAY.wins * best.scrap, AWAY.wins * best.cycles, AWAY.wins * best.scrap]);
    }
    const half = collect(start, T0 + 12 * H);
    expect([half.cycles, half.save.fragments, half.save.signals]).toEqual([(AWAY.wins * best.cycles) / 2, start.fragments, 0]);
  });
  it('is paid once', () => {
    const r = collect(start, T0 + 5 * H);
    expect(collect(r.save, T0 + 5 * H)).toMatchObject({ cycles: 0, scrap: 0 });
  });
  it('a short break gives nothing and is not counted against the next', () => {
    const r = collect(start, T0 + 5 * 60_000);
    expect([r.cycles, r.save]).toEqual([0, start]);
    expect(collect(r.save, T0 + H).cycles).toBeGreaterThan(0);
  });
  it('a clock that jumps never takes anything, and never pays more than a day', () => {
    const back = collect(start, T0 - 100 * H);
    expect([back.cycles, back.save.cycles, back.save.away.since]).toEqual([0, 0, T0 - 100 * H]);
    const ahead = collect(back.save, T0 + 1000 * H);
    expect(ahead.cycles).toBe(AWAY.wins * best.cycles);
    for (const bad of [NaN, Infinity, -1]) expect(collect(start, bad).save).toEqual(start);
  });
  it('before it opens, only the time is remembered', () => {
    const early = { ...newGame(1), away: { since: T0 } };
    expect(collect(early, T0 + 24 * H)).toMatchObject({ cycles: 0, save: { cycles: 0, away: { since: T0 + 24 * H } } });
    expect(collect({ ...start, away: { since: 0 } }, T0)).toMatchObject({ cycles: 0, save: { away: { since: T0 } } });
  });
});
