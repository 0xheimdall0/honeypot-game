import { EFFECTS_LIFT, MUSIC, SOUNDS, type Part, type Sound, type SoundId } from '../content/sound';

export type Place = 'map' | 'battle';
export interface Synth {
  /** `step` picks one of the notes, and `pan` is -1 to 1. */
  play(id: SoundId, at: number, step?: number, pan?: number): void;
  /** Writes the music from where it stopped until `until`. */
  compose(until: number): void;
  /** Goes on from `at`, after the music was off. */
  restart(at: number): void;
  mood(place: Place, danger: number, at: number): void;
  volume(of: 'music' | 'effects', to: number, at: number): void;
}

const hz = (note: number): number => 440 * 2 ** ((note - 69) / 12);
const SILENT = 0.0001;

/** Makes every sound with Web Audio. It works the same live and when writing a file. */
export function createSynth(ctx: BaseAudioContext): Synth {
  const gain = (value: number, to: AudioNode): GainNode => {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  };
  const filter = (type: BiquadFilterType, frequency: number, to: AudioNode): BiquadFilterNode => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.connect(to);
    return f;
  };
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const hiss = noise.getChannelData(0);
  for (let i = 0; i < hiss.length; i++) hiss[i] = Math.random() * 2 - 1;

  // Many sounds at once are held back here instead of crackling.
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -14;
  limit.knee.value = 10;
  limit.ratio.value = 8;
  limit.connect(ctx.destination);
  const music = gain(0, limit);
  const effects = gain(0, limit);

  /** A large dark room. Each of the two has its own way in, so each volume is really its own. */
  const room = (out: AudioNode): AudioNode => {
    const length = Math.floor(ctx.sampleRate * 2.6);
    const shape = ctx.createBuffer(2, length, ctx.sampleRate);
    for (const side of [0, 1]) {
      const data = shape.getChannelData(side);
      let soft = 0;
      for (let i = 0; i < length; i++) {
        soft += (Math.random() * 2 - 1 - soft) * 0.35;
        data[i] = soft * (1 - i / length) ** 3;
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = shape;
    reverb.connect(out);
    return reverb;
  };
  const near = room(effects);
  const far = room(music);

  const part = (p: Part, start: number, step: number | undefined, out: AudioNode): void => {
    const at = start + (p.at ?? 0);
    const note = typeof p.f === 'number' ? p.f : p.f[step === undefined ? Math.floor(Math.random() * p.f.length) : Math.min(step, p.f.length - 1)]!;
    const loud = gain(SILENT, out);
    loud.gain.setValueAtTime(SILENT, at);
    loud.gain.exponentialRampToValueAtTime(p.gain, at + (p.attack ?? 0.004));
    loud.gain.exponentialRampToValueAtTime(SILENT, at + p.length);
    let source: AudioScheduledSourceNode;
    if (p.wave === 'noise') {
      const s = ctx.createBufferSource();
      s.buffer = noise;
      s.loop = true;
      s.connect(filter('bandpass', note, loud));
      source = s;
    } else {
      const s = ctx.createOscillator();
      s.type = p.wave;
      s.frequency.setValueAtTime(hz(note), at);
      if (p.to) s.frequency.exponentialRampToValueAtTime(hz(p.to), at + p.length);
      s.connect(p.cut ? filter('lowpass', p.cut, loud) : loud);
      source = s;
    }
    source.start(at);
    source.stop(at + p.length + 0.02);
  };

  // The music: chords that swell, far pings, a slow pattern in battle, and a low pulse when it gets dangerous.
  const { chord: LENGTH, steps: STEPS, chords, pings, gain: LOUD } = MUSIC;
  const warmth = filter('lowpass', 620, music);
  const pattern = gain(0, music);
  const low = gain(0, music);
  const patternTone = filter('lowpass', 1100, pattern);
  const padSpace = gain(0.35, far);
  const patternSpace = gain(0.4, far);
  warmth.connect(padSpace);
  pattern.connect(patternSpace);
  const air = gain(LOUD.air, music);
  const wind = filter('bandpass', 420, air);
  const breath = ctx.createBufferSource();
  breath.buffer = noise;
  breath.loop = true;
  breath.connect(wind);
  breath.start();
  const drift = ctx.createOscillator();
  drift.frequency.value = 0.04;
  const sway = ctx.createGain();
  sway.gain.value = 180;
  drift.connect(sway).connect(wind.frequency);
  drift.start();

  const voice = (wave: OscillatorType, note: number, detune: number, at: number, length: number, out: AudioNode): void => {
    const s = ctx.createOscillator();
    s.type = wave;
    s.frequency.value = hz(note);
    s.detune.value = detune;
    s.connect(out);
    s.start(at);
    s.stop(at + length);
  };
  const swell = (notes: readonly number[], at: number): void => {
    const length = LENGTH + 4;
    const out = gain(0, warmth);
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(LOUD.pad, at + 3.5);
    out.gain.setValueAtTime(LOUD.pad, at + LENGTH - 0.5);
    out.gain.linearRampToValueAtTime(0, at + length);
    for (const note of notes) {
      voice('sawtooth', note, -6, at, length, out);
      voice('triangle', note, 6, at, length, out);
    }
  };
  const pluck = (note: number, at: number, loud: number, length: number, wave: OscillatorType, ...outs: AudioNode[]): void => {
    const g = ctx.createGain();
    for (const out of outs) g.connect(out);
    g.gain.setValueAtTime(SILENT, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.012);
    g.gain.exponentialRampToValueAtTime(SILENT, at + length);
    voice(wave, note, 0, at, length + 0.02, g);
  };

  let place: Place = 'map';
  let tense = 0;
  let bar = 0;
  let step = 0;
  let from = 0;
  const STEP = LENGTH / STEPS;
  const PATTERN = [0, 2, 3, 1, 4, 2] as const;
  const write = (at: number): void => {
    const notes = chords[bar % chords.length]!;
    if (step === 0) swell(notes, at);
    // On the map a ping now and then, in battle fewer.
    if (step % 2 === 1 && Math.random() < (place === 'map' ? 0.42 : 0.2)) pluck(pings[Math.floor(Math.random() * pings.length)]!, at + Math.random() * 0.12, LOUD.ping, 1.6, 'sine', music, far);
    if (place === 'battle') {
      pluck(notes[PATTERN[step % PATTERN.length]!]! + 12, at, LOUD.pattern, 0.7, 'triangle', patternTone);
      if (tense > 0.5) pluck(notes[PATTERN[(step + 2) % PATTERN.length]!]!, at + STEP / 2, LOUD.pattern * 0.7, 0.4, 'triangle', patternTone);
      if (step % 2 === 0) {
        pluck(notes[0]! - (notes[0]! > 50 ? 12 : 0), at, LOUD.low, 0.6, 'triangle', low);
        if (tense > 0.35) pluck(notes[0]! - (notes[0]! > 50 ? 12 : 0), at + STEP * 0.36, LOUD.low * 0.6, 0.35, 'triangle', low);
      }
    }
    step = (step + 1) % STEPS;
    if (step === 0) bar++;
  };

  return {
    play(id, at, step, pan = 0) {
      const sound: Sound = SOUNDS[id];
      const out = ctx.createStereoPanner();
      out.pan.value = pan;
      out.connect(effects);
      if (sound.space) out.connect(gain(sound.space, near));
      for (const p of sound.parts) part(p, at, step, out);
    },
    compose(until) {
      for (; from < until; from += STEP) write(from);
    },
    restart(at) {
      from = at;
      step = 0;
    },
    mood(now, danger, at) {
      place = now;
      tense = danger;
      const battle = now === 'battle';
      warmth.frequency.setTargetAtTime(battle ? 560 + danger * 900 : 620, at, 2);
      pattern.gain.setTargetAtTime(battle ? 0.45 + danger * 0.55 : 0, at, 1.5);
      patternTone.frequency.setTargetAtTime(900 + danger * 1600, at, 2);
      low.gain.setTargetAtTime(battle ? Math.max(0, danger - 0.15) * 1.2 : 0, at, 1.5);
    },
    volume(of, to, at) {
      (of === 'music' ? music : effects).gain.setTargetAtTime(of === 'music' ? to : to * EFFECTS_LIFT, at, of === 'music' ? 0.6 : 0.02);
    },
  };
}
