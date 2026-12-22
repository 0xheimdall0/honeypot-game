import { describe, expect, it } from 'vitest';
import { MAP } from '../../src/content/map';
import { BAND, CIRCUITS, IMAGES, SIGNALS } from '../../src/content/puzzles';
import { FIGURES, PICTURES } from '../../src/render/pictures';
import { clarity, isLit, isWhole, lit, links, startCircuit, startImage, startSignal, swap, tune, turn } from '../../src/economy/puzzles';
import { nodeOf } from '../../src/economy/map';

it('every place has what it needs, and nothing is left over', () => {
  const of = (kind: string) => MAP.filter((n) => n.kind === kind).map((n) => n.id).sort();
  expect(Object.keys(IMAGES).sort()).toEqual(of('image'));
  expect(Object.keys(PICTURES).sort()).toEqual(of('image'));
  expect(Object.keys(FIGURES).sort()).toEqual(of('choice'));
  expect(Object.keys(SIGNALS).sort()).toEqual(of('signal'));
  expect(Object.keys(CIRCUITS).sort()).toEqual(of('circuit'));
});
describe.each(Object.keys(IMAGES))('the picture in %s', (id) => {
  it('starts with every tile in the wrong place', () => {
    const tiles = startImage(id);
    expect([...tiles].sort((a, b) => a - b)).toEqual(tiles.map((_, i) => i));
    expect(tiles.some((t, i) => t === i)).toBe(false);
  });
  it('can be finished from anywhere, and a right tile stays', () => {
    let tiles = startImage(id);
    let moves = 0;
    while (!isWhole(tiles)) {
      const at = tiles.findIndex((t, i) => t !== i);
      tiles = swap(tiles, at, tiles.indexOf(at));
      moves++;
    }
    expect(moves).toBeLessThan(tiles.length);
    expect(swap(tiles, 0, 1)).toEqual(tiles);
  });
});
describe.each(Object.keys(SIGNALS))('the signal in %s', (id) => {
  it('is caught by holding each station for a moment', () => {
    let s = startSignal();
    for (const at of SIGNALS[id]!.stations) {
      s = tune(id, s, at, BAND.holdSeconds / 2);
      expect(s.event).toBe(null);
      s = tune(id, s, at + BAND.near / 2, BAND.holdSeconds);
      expect(s.event).toBe('station');
    }
    expect(s.done).toBe(true);
    expect(clarity(id, s, SIGNALS[id]!.stations.at(-1)!)).toBe(1); // stays calm afterwards
  });
  it('is never caught by sweeping past, and gets clearer on the way', () => {
    let s = startSignal();
    const [at] = SIGNALS[id]!.stations as [number];
    for (let f = BAND.from; f <= BAND.to; f += 0.2) s = tune(id, s, f, 0.02);
    expect(s.caught).toBe(0);
    expect(clarity(id, s, at)).toBe(1);
    expect(clarity(id, s, at - 1)).toBeGreaterThan(clarity(id, s, at - 3));
    expect(clarity(id, s, at - 20)).toBe(0);
  });
  it('stays inside the band, with room between the stations', () => {
    const all = [...SIGNALS[id]!.stations, ...(SIGNALS[id]!.secret ? [SIGNALS[id]!.secret!.at] : [])].sort((a, b) => a - b);
    expect(all[0]! > BAND.from + 2 && all.at(-1)! < BAND.to - 2).toBe(true);
    all.slice(1).forEach((f, i) => expect(f - all[i]!).toBeGreaterThan(4));
  });
});
it('a voice between the stations opens a hidden place, before or after the others', () => {
  const { secret } = SIGNALS['receiver']!;
  expect(nodeOf(secret!.opens)).toMatchObject({ hidden: 'tune' });
  const s = tune('receiver', startSignal(), secret!.at, BAND.holdSeconds + 0.1);
  expect([s.event, s.caught, s.done]).toEqual(['secret', 0, false]);
  expect(tune('receiver', { ...s, done: true, caught: 2 }, secret!.at, 5).event).toBe(null); // only once per visit
});
describe.each(Object.keys(CIRCUITS))('the circuit in %s', (id) => {
  const { rows, lamps, source } = CIRCUITS[id]!;
  it('starts dark, and every piece turns back to where it was', () => {
    const start = startCircuit(id);
    expect(isLit(id, start)).toBe(false);
    for (let i = 0; i < start.length; i++) {
      let turns = start;
      for (let n = 0; n < 4; n++) turns = turn(id, turns, i);
      expect(turns).toEqual(start);
    }
  });
  it('lights every lamp when solved, however it was turned before', () => {
    const start = startCircuit(id);
    let turns = turn(id, turn(id, start, 5), 6);
    turns.forEach((_, i) => { while (turns[i] !== 0 && turn(id, turns, i) !== turns) turns = turn(id, turns, i); });
    expect(isLit(id, turns)).toBe(true);
    for (const [x, y] of [source, ...lamps]) {
      const i = y * [...rows[0]!].length + x;
      expect(lit(id, turns)[i]).toBe(true);
      expect(turn(id, turns, i)).toBe(turns); // these are fixed
      expect(links(id, turns, i).length).toBe(1);
    }
  });
  it('takes at least 6 turns', () => {
    const start = startCircuit(id);
    expect(start.reduce((sum, t) => sum + ((4 - t) % 4), 0)).toBeGreaterThanOrEqual(6);
  });
});
