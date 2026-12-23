/** Every sound is made by the app itself, from these numbers. There are no sound files. */

/** One part of a sound. `f` is a note (69 is 440 Hz), or a frequency for 'noise'. */
export interface Part {
  wave: OscillatorType | 'noise';
  /** One of them at random, or the one asked for by `step`. */
  f: number | readonly number[];
  /** Where it slides to. */
  to?: number;
  at?: number;
  length: number;
  gain: number;
  attack?: number;
  /** Everything above this many Hz is softened. */
  cut?: number;
}
export interface Sound {
  parts: readonly Part[];
  /** How much of it echoes, 0 to 1. */
  space?: number;
  /** Seconds before the same sound may come again, so a full field stays calm. */
  gap?: number;
}

/** The music and every effect share this scale, so nothing clashes: E minor without its harsh steps. */
const SCALE = [64, 67, 69, 71, 74, 76, 79, 81, 83, 86, 88] as const;
const rise = (notes: readonly number[], gap: number, length: number, gain: number, wave: OscillatorType = 'triangle'): Part[] =>
  notes.map((f, i) => ({ wave, f, at: i * gap, length, gain, cut: 3200 }));

export const SOUNDS = {
  // Buttons
  tap: { parts: [{ wave: 'sine', f: 86, to: 81, length: 0.05, gain: 0.05 }], gap: 0.03 },
  no: { parts: [{ wave: 'triangle', f: 55, to: 52, length: 0.12, gain: 0.13, cut: 900 }, { wave: 'triangle', f: 52, to: 50, at: 0.12, length: 0.16, gain: 0.12, cut: 800 }], gap: 0.25 },

  // My agents
  deploy: { parts: [{ wave: 'noise', f: 1800, length: 0.03, gain: 0.12 }, { wave: 'triangle', f: 64, at: 0.02, length: 0.16, gain: 0.13 }, { wave: 'sine', f: 76, at: 0.09, length: 0.45, gain: 0.09 }], space: 0.3 },
  overclock: { parts: [{ wave: 'sawtooth', f: 52, to: 64, length: 0.28, gain: 0.07, cut: 1500 }, { wave: 'sine', f: 83, at: 0.2, length: 0.4, gain: 0.07 }], space: 0.25 },
  move: { parts: [{ wave: 'triangle', f: 71, to: 64, length: 0.09, gain: 0.09 }, { wave: 'noise', f: 1400, at: 0.08, length: 0.03, gain: 0.08 }] },
  back: { parts: [{ wave: 'sine', f: 71, length: 0.2, gain: 0.08 }, { wave: 'sine', f: 76, at: 0.1, length: 0.45, gain: 0.08 }], space: 0.3, gap: 0.1 },
  locked: { parts: [{ wave: 'square', f: 58, length: 0.09, gain: 0.06, cut: 1100 }, { wave: 'square', f: 52, at: 0.1, length: 0.3, gain: 0.07, cut: 800 }], space: 0.2, gap: 0.2 },
  down: { parts: [{ wave: 'triangle', f: 64, to: 45, length: 0.7, gain: 0.13, cut: 1200 }], space: 0.35, gap: 0.2 },

  // Attacks, very quiet because there are many
  firewall: { parts: [{ wave: 'triangle', f: 59, to: 55, length: 0.06, gain: 0.03, cut: 1200 }], gap: 0.16 },
  hunter: { parts: [{ wave: 'triangle', f: 83, to: 71, length: 0.07, gain: 0.035, cut: 2600 }], gap: 0.12 },
  decoy: { parts: [{ wave: 'sine', f: 76, to: 79, length: 0.07, gain: 0.028 }], gap: 0.16 },
  crypto: { parts: [{ wave: 'sine', f: 88, length: 0.08, gain: 0.022 }], gap: 0.16 },
  ghost: { parts: [{ wave: 'sine', f: 81, to: 83, length: 0.12, gain: 0.024, attack: 0.02 }], gap: 0.18 },

  // Aimed abilities, one voice per family
  firewallAbility: { parts: [{ wave: 'triangle', f: 45, length: 0.6, gain: 0.17, cut: 900 }, { wave: 'triangle', f: 57, length: 0.4, gain: 0.12 }, { wave: 'noise', f: 700, length: 0.16, gain: 0.2 }], space: 0.35 },
  hunterAbility: { parts: [{ wave: 'sawtooth', f: 88, to: 59, length: 0.25, gain: 0.08, cut: 3000 }, { wave: 'noise', f: 2600, length: 0.12, gain: 0.13 }, { wave: 'triangle', f: 52, at: 0.04, length: 0.4, gain: 0.12 }], space: 0.35 },
  decoyAbility: { parts: [{ wave: 'sine', f: 64, to: 76, length: 0.35, gain: 0.1 }, { wave: 'sine', f: 71, to: 83, at: 0.12, length: 0.4, gain: 0.07 }], space: 0.5 },
  cryptoAbility: { parts: rise([76, 83, 88], 0.05, 0.5, 0.07, 'sine'), space: 0.5 },
  ghostAbility: { parts: [{ wave: 'sine', f: 88, to: 86, length: 0.9, gain: 0.1 }, { wave: 'sine', f: 76, length: 0.6, gain: 0.05 }], space: 0.8 },

  // Threats
  hit: { parts: [{ wave: 'triangle', f: [71, 74, 76, 79], length: 0.09, gain: 0.05, cut: 2400 }, { wave: 'noise', f: 1500, length: 0.04, gain: 0.05 }], gap: 0.07 },
  found: { parts: [{ wave: 'sine', f: 83, length: 0.5, gain: 0.07 }, { wave: 'sine', f: 95, length: 0.15, gain: 0.02 }], space: 0.7, gap: 0.2 },
  copy: { parts: [{ wave: 'triangle', f: 62, to: 65, length: 0.1, gain: 0.05, cut: 1500 }], gap: 0.2 },
  steal: { parts: [{ wave: 'sine', f: 74, to: 62, length: 0.12, gain: 0.05 }], gap: 0.15 },
  shut: { parts: [{ wave: 'square', f: 50, length: 0.14, gain: 0.06, cut: 1000 }, { wave: 'sine', f: 69, length: 0.3, gain: 0.05 }], space: 0.3, gap: 0.2 },
  turn: { parts: [{ wave: 'sine', f: 79, to: 71, length: 0.2, gain: 0.05 }], space: 0.3, gap: 0.12 },
  burst: { parts: [{ wave: 'noise', f: 900, length: 0.3, gain: 0.24 }, { wave: 'triangle', f: 50, to: 40, length: 0.35, gain: 0.14 }], space: 0.35, gap: 0.12 },
  blast: { parts: [{ wave: 'noise', f: 600, length: 0.6, gain: 0.4 }, { wave: 'triangle', f: 48, to: 33, length: 0.6, gain: 0.2 }], space: 0.45, gap: 0.12 },
  core: { parts: [{ wave: 'triangle', f: 52, to: 40, length: 0.5, gain: 0.22, cut: 1000 }, { wave: 'square', f: 58, length: 0.12, gain: 0.05, cut: 1300 }], space: 0.35, gap: 0.3 },

  // The battle
  wave: { parts: [{ wave: 'sine', f: 64, length: 1.1, gain: 0.09, attack: 0.04 }, { wave: 'sine', f: 71, at: 0.18, length: 1.2, gain: 0.08, attack: 0.04 }], space: 0.6 },
  won: { parts: [...rise([64, 71, 76, 79], 0.12, 1.2, 0.09), { wave: 'sine', f: 86, at: 0.5, length: 1.8, gain: 0.06 }], space: 0.6 },
  lost: { parts: [...rise([67, 64, 59], 0.24, 1.1, 0.1), { wave: 'sine', f: 52, at: 0.72, length: 1.6, gain: 0.1 }], space: 0.6 },

  // The map and its places
  scan: { parts: [{ wave: 'sine', f: 76, length: 1.4, gain: 0.08 }, { wave: 'sine', f: 88, length: 0.5, gain: 0.03 }, { wave: 'noise', f: 900, length: 1.3, gain: 0.025, attack: 0.5 }], space: 1 },
  echo: { parts: [{ wave: 'sine', f: SCALE.slice(5), length: 0.9, gain: 0.08 }], space: 0.9 },
  secret: { parts: rise([76, 81, 83, 88], 0.14, 1.1, 0.07, 'sine'), space: 0.9 },
  piece: { parts: [{ wave: 'noise', f: 2200, length: 0.025, gain: 0.12 }, { wave: 'triangle', f: SCALE.slice(2, 7), length: 0.12, gain: 0.08 }] },
  station: { parts: rise([71, 78, 83], 0.1, 0.8, 0.07, 'sine'), space: 0.7 },
  solved: { parts: [...rise([64, 69, 71, 76], 0.1, 1, 0.09), { wave: 'sine', f: 83, at: 0.42, length: 1.6, gain: 0.06 }], space: 0.7 },

  // Growing. The first ones rise while a button is held.
  level: { parts: [{ wave: 'triangle', f: SCALE, length: 0.16, gain: 0.09, cut: 3500 }] },
  plus: { parts: [{ wave: 'noise', f: 2400, length: 0.025, gain: 0.1 }, { wave: 'sine', f: SCALE, length: 0.2, gain: 0.09 }] },
  rank: { parts: [...rise([52, 64, 71, 76, 83], 0.09, 1.3, 0.09), { wave: 'sawtooth', f: 40, to: 52, length: 0.5, gain: 0.05, cut: 900 }], space: 0.6 },
  plug: { parts: [{ wave: 'noise', f: 1700, length: 0.04, gain: 0.16 }, { wave: 'triangle', f: 59, at: 0.02, length: 0.14, gain: 0.12 }] },
  scrap: { parts: [{ wave: 'noise', f: 2600, length: 0.18, gain: 0.1 }, { wave: 'triangle', f: 67, to: 55, length: 0.16, gain: 0.06 }] },
  tuning: { parts: [{ wave: 'noise', f: 1500, length: 1.5, gain: 0.07, attack: 0.1 }, { wave: 'sine', f: 71, to: 83, length: 1.3, gain: 0.025, attack: 0.3 }], space: 0.2 },
  // What was found, by how rare it is
  find0: { parts: [{ wave: 'triangle', f: 71, length: 0.3, gain: 0.08 }], space: 0.4 },
  find1: { parts: rise([71, 76], 0.12, 0.6, 0.08), space: 0.5 },
  find2: { parts: rise([71, 76, 79], 0.12, 0.9, 0.08), space: 0.6 },
  find3: { parts: [...rise([64, 71, 76, 83, 88], 0.11, 1.4, 0.08)], space: 0.8 },
} satisfies Record<string, Sound>;
export type SoundId = keyof typeof SOUNDS;

export const LEVELS = [0, 0.35, 0.7, 1] as const;
export const NORMAL = 2;
/** Lifts every effect above the music. Measured with `tests/bots/listen.mjs`. */
export const EFFECTS_LIFT = 1.9;

export const MUSIC = {
  /** Seconds for one chord, and steps of the slow pattern in it. */
  chord: 10,
  steps: 12,
  /** Eight chords, 80 seconds, before it comes round. Em9, Cmaj9, G6, Dadd9, Em11, Am9, Cmaj7, Dsus. */
  chords: [
    [52, 59, 66, 67, 74], [48, 55, 64, 67, 74], [55, 62, 64, 71, 74], [50, 57, 64, 66, 69],
    [52, 59, 67, 69, 74], [45, 57, 64, 67, 71], [48, 55, 59, 64, 71], [50, 57, 62, 67, 69],
  ],
  /** Far pings between them. */
  pings: [71, 74, 76, 79, 81, 83, 88],
  gain: { pad: 0.019, ping: 0.048, pattern: 0.048, low: 0.1, air: 0.011 },
};
