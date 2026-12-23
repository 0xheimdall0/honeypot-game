import { LEVELS, NORMAL, SOUNDS, type Sound, type SoundId } from '../content/sound';
import type { DeviceStorage } from './storage';
import { createSynth, type Place, type Synth } from './synth';

export interface Volumes {
  music: number;
  effects: number;
}
const KEY = 'sound';
/** The music is written this far ahead, and looked at this often. */
const AHEAD_S = 1.6;
const EVERY_MS = 500;
/** Holding a button makes each sound higher, until it rests this long. */
const REST_MS = 700;

let ctx: AudioContext | null = null;
let synth: Synth | null = null;
let storage: DeviceStorage | null = null;
let volumes: Volumes = { music: NORMAL, effects: NORMAL };
let place: Place = 'map';
let danger = 0;
const played = new Map<SoundId, number>();
/** How many times in a row a rising sound came. */
const climb = { id: null as SoundId | null, step: 0, at: 0 };
/** When something other than a button was last heard. */
let spoke = -1000;

const level = (n: unknown): number => (Number.isInteger(n) && (n as number) >= 0 && (n as number) < LEVELS.length ? (n as number) : NORMAL);
export function readVolumes(text: string | null): Volumes {
  try {
    const v = JSON.parse(text ?? '{}') as Partial<Volumes> | null;
    return { music: level(v?.music), effects: level(v?.effects) };
  } catch {
    return { music: NORMAL, effects: NORMAL };
  }
}
export const volume = (of: keyof Volumes): number => volumes[of];
const silent = (): boolean => !volumes.music && !volumes.effects;

function apply(): void {
  if (!ctx || !synth) return;
  const now = ctx.currentTime;
  synth.volume('music', LEVELS[volumes.music]!, now);
  synth.volume('effects', LEVELS[volumes.effects]!, now);
  // With everything off, the phone doesn't have to work for it.
  if (silent() || document.hidden) void ctx.suspend().catch(() => undefined);
  else if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
}
/** Phones only allow sound after a touch. A call or an alarm can also stop it, so every touch looks again. */
function wake(): void {
  if (silent() || document.hidden) return;
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return;
    // Follows the silent switch, and lets the player's own music or podcast go on.
    const { audioSession } = navigator as { audioSession?: { type: string } };
    if (audioSession) audioSession.type = 'ambient';
    ctx = new AudioContext();
    synth = createSynth(ctx);
    synth.restart(ctx.currentTime + 0.15);
    synth.mood(place, danger, ctx.currentTime);
    apply();
  } else if (ctx.state !== 'running') apply();
}
let written = 0;
function compose(): void {
  if (!ctx || !synth || ctx.state !== 'running' || !volumes.music) return;
  // After a pause, it doesn't make up for what was missed.
  if (written < ctx.currentTime) synth.restart(ctx.currentTime + 0.15);
  written = ctx.currentTime + AHEAD_S;
  synth.compose(written);
}

/** Plays a short sound. `x` is where on the field, 0 to 360, `after` waits some seconds. */
export function sfx(id: SoundId, { x = null, after = 0 }: { x?: number | null; after?: number } = {}): void {
  const now = performance.now();
  if (id !== 'tap') spoke = now;
  if (!ctx || !synth || ctx.state !== 'running' || !volumes.effects) return;
  const sound: Sound = SOUNDS[id];
  if (now - (played.get(id) ?? -Infinity) < (sound.gap ?? 0) * 1000) return;
  played.set(id, now);
  let step: number | undefined;
  if (id === 'level' || id === 'plus') {
    step = climb.id === id && now - climb.at < REST_MS ? climb.step + 1 : 0;
    Object.assign(climb, { id, step, at: now });
  }
  synth.play(id, ctx.currentTime + after, step, x === null ? 0 : Math.max(-0.6, Math.min(0.6, (x - 180) / 300)));
}
/** For something that worked: plays its sound, and stays true. */
export const heardAs = (id: SoundId): true => {
  sfx(id);
  return true;
};
/** The music follows where the player is, and how the battle goes. */
export function mood(to: Place, tense = 0): void {
  if (to === place && Math.abs(tense - danger) < 0.03) return;
  [place, danger] = [to, tense];
  if (ctx && synth) synth.mood(place, danger, ctx.currentTime);
}
export function setVolume(of: keyof Volumes, to: number): void {
  volumes = { ...volumes, [of]: level(to) };
  wake();
  apply();
  void storage?.set(KEY, JSON.stringify(volumes)).catch(() => undefined);
}

/** Sound belongs to the phone, not to the save: importing a save doesn't change it. */
export async function startSound(from: DeviceStorage): Promise<void> {
  storage = from;
  volumes = readVolumes(await from.get(KEY).catch(() => null));
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, wake, { capture: true, passive: true });
  // Every button clicks softly, unless it just made a sound of its own.
  addEventListener('click', (e) => {
    if ((e.target as Element | null)?.closest?.('button, summary') && performance.now() - spoke > 60) sfx('tap');
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? apply() : wake()));
  setInterval(compose, EVERY_MS);
}
