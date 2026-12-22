import { BAND, CIRCUITS, IMAGES, SIGNALS } from '../content/puzzles';

// ---- A picture in pieces. `tiles[place]` is the tile that lies there.
export function startImage(id: string): number[] {
  const { columns, rows } = IMAGES[id]!;
  const n = columns * rows;
  // 7 and 5 never leave a tile where it belongs, for these sizes.
  return Array.from({ length: n }, (_, i) => (i * (n % 5 ? 5 : 7) + 3) % n);
}
/** Two tiles change places. One that lies right stays there. */
export function swap(tiles: number[], a: number, b: number): number[] {
  if (a === b || tiles[a] === a || tiles[b] === b) return tiles;
  const next = [...tiles];
  [next[a], next[b]] = [next[b]!, next[a]!];
  return next;
}
export const isWhole = (tiles: number[]): boolean => tiles.every((t, i) => t === i);

// ---- A signal between others.
export interface Signal {
  caught: number;
  /** Seconds on the current station, and on the secret one. */
  held: number;
  secretHeld: number;
  secretFound: boolean;
  done: boolean;
  event: 'station' | 'secret' | null;
}
export const startSignal = (): Signal => ({ caught: 0, held: 0, secretHeld: 0, secretFound: false, done: false, event: null });
const near = (a: number, b: number): boolean => Math.abs(a - b) <= BAND.near + 1e-9;
export function tune(id: string, s: Signal, frequency: number, seconds: number): Signal {
  const { stations, secret } = SIGNALS[id]!;
  const at = stations[s.caught];
  const held = at !== undefined && near(frequency, at) ? s.held + seconds : 0;
  const secretHeld = secret && !s.secretFound && near(frequency, secret.at) ? s.secretHeld + seconds : 0;
  if (secretHeld >= BAND.holdSeconds) return { ...s, held, secretHeld: 0, secretFound: true, event: 'secret' };
  if (held < BAND.holdSeconds) return { ...s, held, secretHeld, event: null };
  return { ...s, held: 0, secretHeld, caught: s.caught + 1, done: s.caught + 1 >= stations.length, event: 'station' };
}
/** 0 is only noise, 1 is a clear signal. */
export function clarity(id: string, s: Signal, frequency: number): number {
  const { stations, secret } = SIGNALS[id]!;
  const from = (at: number | undefined, reach: number): number => (at === undefined ? 0 : near(frequency, at) ? 1 : Math.max(0, 1 - Math.abs(frequency - at) / reach) * 0.9);
  if (s.done && !near(frequency, secret?.at ?? -1)) return from(stations.at(-1), BAND.clearFrom);
  // The secret one is heard only from close by.
  return Math.max(from(stations[s.caught], BAND.clearFrom), secret ? from(secret.at, 1.5) : 0);
}

// ---- Cables that have to be turned. A piece turned 0 times lies as in the drawing.
const SIDES: Record<string, number[]> = {
  '─': [1, 3], '│': [0, 2], '┌': [1, 2], '┐': [2, 3], '└': [0, 1], '┘': [0, 3],
  '├': [0, 1, 2], '┤': [0, 2, 3], '┬': [1, 2, 3], '┴': [0, 1, 3], '╵': [0], '╶': [1], '╷': [2], '╴': [3],
};
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export const widthOf = (id: string): number => [...CIRCUITS[id]!.rows[0]!].length;
const pieces = (id: string): string[] => CIRCUITS[id]!.rows.flatMap((r) => [...r]);
const fixed = (id: string): number[] => [CIRCUITS[id]!.source, ...CIRCUITS[id]!.lamps].map(([x, y]) => y * widthOf(id) + x);
export const isFixed = (id: string, i: number): boolean => fixed(id).includes(i);

/** The sides a piece reaches: 0 is up, then clockwise. */
export const links = (id: string, turns: readonly number[], i: number): number[] => SIDES[pieces(id)[i]!]!.map((side) => (side + turns[i]!) % 4);
export function startCircuit(id: string): number[] {
  return pieces(id).map((p, i) => (isFixed(id, i) ? 0 : SIDES[p]!.length === 2 && '─│'.includes(p) ? 1 : 1 + ((i * 7 + 2) % 3)));
}
export function turn(id: string, turns: number[], i: number): number[] {
  if (isFixed(id, i)) return turns;
  return turns.map((t, k) => (k === i ? (t + 1) % 4 : t));
}
/** Which pieces have power. */
export function lit(id: string, turns: readonly number[]): boolean[] {
  const width = widthOf(id);
  const height = turns.length / width;
  const on = turns.map(() => false);
  const todo = [fixed(id)[0]!];
  while (todo.length) {
    const i = todo.pop()!;
    if (on[i]) continue;
    on[i] = true;
    for (const side of links(id, turns, i)) {
      const x = (i % width) + STEP[side]![0];
      const y = Math.floor(i / width) + STEP[side]![1];
      const next = y * width + x;
      if (x >= 0 && x < width && y >= 0 && y < height && links(id, turns, next).includes((side + 2) % 4)) todo.push(next);
    }
  }
  return on;
}
export const isLit = (id: string, turns: readonly number[]): boolean => {
  const on = lit(id, turns);
  return fixed(id).every((i) => on[i]);
};
