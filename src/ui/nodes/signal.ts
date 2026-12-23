import { sfx } from '../../app/sound';
import { BAND, SIGNALS } from '../../content/puzzles';
import { PLACE_TEXT as T } from '../../content/story';
import { clarity, startSignal, tune } from '../../economy/puzzles';
import { MINE, QUIET } from '../../render/shapes';
import { el, setText } from '../dom';
import { holdButton } from '../menu';
import type { Board } from '../place';

/** Finger movement in points for one step of the band. */
const PX_PER_UNIT = 17;

/** A band to pull left and right. The nearer to a station, the calmer the line. */
export const signalBoard: Board = (id, say, done, menu) => {
  let signal = startSignal();
  let frequency = 43;
  let last = 0;
  let shown = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = el('canvas', {});
  const readout = el('output', { class: 'number' });
  const dots = el('div', { class: 'caught' }, ...SIGNALS[id]!.stations.map(() => el('i', {})));
  const set = (f: number): void => {
    frequency = Math.max(BAND.from, Math.min(BAND.to, f));
    setText(readout, frequency.toFixed(1));
    dial.ariaValueNow = frequency.toFixed(1);
  };
  const dial = el('div', { class: 'dial-band', tabIndex: 0, role: 'slider', ariaLabel: T.band, ariaValueMin: String(BAND.from), ariaValueMax: String(BAND.to) }, canvas);
  let grab: { finger: number; x: number; f: number } | null = null;
  dial.onpointerdown = (e) => {
    if (grab) return;
    grab = { finger: e.pointerId, x: e.clientX, f: frequency };
    dial.setPointerCapture(e.pointerId);
  };
  dial.onpointermove = (e) => grab?.finger === e.pointerId && set(grab.f - (e.clientX - grab.x) / PX_PER_UNIT);
  dial.onpointerup = dial.onpointercancel = (e) => {
    if (grab?.finger === e.pointerId) grab = null;
  };
  dial.onkeydown = (e) => {
    const by = { ArrowLeft: -0.1, ArrowRight: 0.1, PageDown: -1, PageUp: 1 }[e.key];
    if (by) set(frequency + by);
  };
  const nudge = (label: string, by: number, name: string): HTMLElement => {
    const b = holdButton(label, () => {
      set(Math.round((frequency + by) * 10) / 10);
      return frequency > BAND.from && frequency < BAND.to;
    });
    b.ariaLabel = name;
    b.classList.add('second');
    return b;
  };
  const board = el('div', { class: 'signal' }, dial, el('div', { class: 'tune' }, nudge('−', -0.1, T.lower), el('div', { class: 'readout' }, readout, dots), nudge('+', 0.1, T.higher)));

  const draw = (now: number): void => {
    const g = canvas.getContext('2d')!;
    const ratio = Math.min(3, devicePixelRatio);
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    shown += (clarity(id, signal, frequency) - shown) * 0.2;
    const t = still ? 0 : now / 1000;
    const middle = h * 0.42;
    // The wave under the noise.
    g.strokeStyle = MINE;
    g.lineWidth = 1.5 + shown * 1.5;
    g.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const wave = Math.sin(x * 0.045 + t * 2.5) * Math.sin((x / w) * Math.PI) * 46 * shown;
      const seed = Math.sin(x * 12.9898 + Math.floor(t * 18) * 78.233) * 43758.5453;
      const noise = (seed - Math.floor(seed) - 0.5) * 74 * (1 - shown);
      g.lineTo(x, middle + wave + noise);
    }
    g.stroke();
    // The band itself, moving under a fixed needle.
    g.font = '15px Gemunu';
    g.textAlign = 'center';
    for (let f = BAND.from; f <= BAND.to; f++) {
      const x = w / 2 + (f - frequency) * PX_PER_UNIT;
      if (x < -20 || x > w + 20) continue;
      const big = f % 5 === 0;
      g.fillStyle = big ? MINE : QUIET;
      g.fillRect(x - 0.75, h - (big ? 48 : 40), 1.5, big ? 22 : 14);
      if (big) g.fillText(String(f), x, h - 8);
    }
    g.fillStyle = MINE;
    g.beginPath();
    g.moveTo(w / 2 - 7, h - 66);
    g.lineTo(w / 2 + 7, h - 66);
    g.lineTo(w / 2, h - 53);
    g.fill();
    // How long it has been held.
    const held = Math.max(signal.held, signal.secretHeld) / BAND.holdSeconds;
    if (held > 0) g.fillRect(w / 2 - 60, h - 74, 120 * Math.min(1, held), 3);
  };
  const frame = (now: number): void => {
    if (!board.isConnected && last) return;
    const seconds = Math.min(0.1, last ? (now - last) / 1000 : 0);
    last = now;
    if (!signal.done || !signal.secretFound) signal = tune(id, signal, frequency, seconds);
    else signal.event = null;
    if (signal.event === 'secret') menu.found(SIGNALS[id]!.secret!.opens);
    if (signal.event === 'station') {
      sfx('station');
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i < signal.caught));
      if (signal.done) done();
      else say(T.moved);
    }
    draw(now);
    requestAnimationFrame(frame);
  };
  set(frequency);
  say(T.signal);
  requestAnimationFrame(frame);
  return board;
};
