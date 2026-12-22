/** What is broken in each place without a battle. The rules are in `economy/puzzles.ts`. */

/** Pictures are 300 by 400 and cut into this many tiles. The drawings are in `render/pictures.ts`. */
export const IMAGES: Record<string, { columns: number; rows: number }> = {
  sorting: { columns: 3, rows: 4 },
  well: { columns: 3, rows: 4 },
  folders: { columns: 4, rows: 5 },
  chair: { columns: 4, rows: 5 },
  pane: { columns: 4, rows: 5 },
  cutting: { columns: 4, rows: 5 },
  coats: { columns: 4, rows: 5 },
  notebook: { columns: 4, rows: 5 },
  plans: { columns: 4, rows: 5 },
  seventh: { columns: 4, rows: 5 },
};

export const BAND = { from: 40, to: 80, near: 0.25, clearFrom: 7, holdSeconds: 1.1 };
export interface SignalDef {
  /** Each one has to be held for a moment, one after the other. */
  stations: number[];
  /** Another station that nobody talks about, and the place it leads to. */
  secret?: { at: number; opens: string };
}
export const SIGNALS: Record<string, SignalDef> = {
  lamp: { stations: [52.6, 71.3, 60.4] },
  receiver: { stations: [48.7, 73.9], secret: { at: 61.4, opens: 'six' } },
  station: { stations: [66.2, 44.9, 57.1] },
  pump: { stations: [68.8, 43.5, 55.2], secret: { at: 61.4, opens: 'notebook' } },
  lantern: { stations: [47.3, 72.1, 58.6, 64.9] },
};

/** Solved circuits, drawn with their own cables. `source` and `lamps` are column and row, and can't be turned. */
export interface CircuitDef {
  rows: string[];
  source: [number, number];
  lamps: [number, number][];
}
export const CIRCUITS: Record<string, CircuitDef> = {
  cage: { source: [0, 0], lamps: [[3, 3]], rows: [
    '╶┐┌┐',
    '┌┘││',
    '└─┘│',
    '┌─┐╵',
  ] },
  breaker: { source: [0, 0], lamps: [[3, 0], [3, 4], [0, 4]], rows: [
    '╷┌─╴',
    '├┘┌┐',
    '└┬┘│',
    '┌┴┐│',
    '╵─└╴',
  ] },
  noreply: { source: [0, 4], lamps: [[3, 0], [0, 0]], rows: [
    '╷┌─╴',
    '│└─┐',
    '└─┬┘',
    '┌─┤│',
    '╵─└┐',
  ] },
  boiler: { source: [3, 0], lamps: [[0, 0], [0, 4], [3, 4]], rows: [
    '╶┐┌╴',
    '┌┘└┐',
    '├─┬┘',
    '└┐└┐',
    '╶┘─╵',
  ] },
  junction: { source: [0, 2], lamps: [[3, 0], [1, 4], [2, 4]], rows: [
    '┌─┐╷',
    '└┐└┘',
    '╶┤┌┐',
    '┌┴┘│',
    '└╴╶┘',
  ] },
  sign: { source: [2, 0], lamps: [[0, 1], [0, 4], [2, 3], [4, 4]], rows: [
    '┌┐╶─┐',
    '╵│┌─┘',
    '┌┘└─┐',
    '├┬╴┌┘',
    '╵└─┴╴',
  ] },
};
