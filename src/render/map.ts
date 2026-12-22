import { Container, Graphics, Sprite, Texture, type Application } from 'pixi.js';
import { Camera } from '../app/pan';
import { MAP, type MapNode } from '../content/map';
import { isCleared, isScanned, isVisible, neighbours, nodeOf } from '../economy/map';
import type { Save } from '../economy/types';
import { FAMILY, MINE, THREAT, VOID } from './shapes';

const TURN = Math.PI * 2;
const SCAN_MS = 1500;
const REACH = 150;
const LIT = 78;
/** Each region has its own light and its own ground. */
const LIGHT = { 1: MINE, 2: '#8fc4e6', 3: '#c9dfc4', 4: '#7cc4bb', 5: '#ecdcb8' } as const;

function glow(): Texture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const fade = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, alpha] of [[0, 0.14], [0.65, 0.05], [1, 0]] as const) fade.addColorStop(at, `rgba(255,255,255,${alpha})`);
  context.fillStyle = fade;
  context.fillRect(0, 0, size, size);
  return Texture.from(canvas);
}

/** The strange echo: never round, never quite the same. */
const ODD = [
  [[-19, 3], [-15, -15, 1, -9, 8, -19], [15, -8, 25, 0, 15, 11], [6, 20, -1, 9, -8, 14], [-15, 18, -21, 11, -19, 3]],
  [[-9, 1], [-6, -7, 1, -4, 5, -9], [9, -3, 12, 1, 7, 5], [2, 9, -1, 5, -4, 7], [-8, 8, -10, 5, -9, 1]],
] as const;

export type MapView = ReturnType<typeof createMapView>;

/** Draws the map. It works only while something moves. */
export function createMapView(app: Application, reducedMotion: MediaQueryList) {
  const camera = new Camera();
  const world = new Container();
  const light = new Container();
  const survey = new Graphics();
  const known = new Graphics();
  const cables = new Container();
  const places = new Container();
  const sweep = new Graphics();
  survey.mask = known;
  world.addChild(light, known, survey, sweep, cables, places);
  world.visible = false;
  app.stage.addChild(world);

  const texture = glow();
  /** Everything that belongs to one place, so a scan can fade it in. */
  let parts = new Map<string, Container[]>();
  let scan: { from: MapNode; ms: number; news: Map<string, number>; done(): void } | null = null;
  let onFrame = (): void => undefined;
  let frame = 0;
  let last = 0;

  const shape = (save: Save, n: MapNode): Graphics => {
    const g = new Graphics();
    g.position.set(n.x, n.y);
    const cleared = isCleared(save, n.id);
    if (n.kind === 'home') return g.circle(0, 0, 17).fill(VOID).stroke({ width: 2, color: MINE }).circle(0, 0, 6).fill(MINE);
    if (n.kind === 'battle') {
      const boss = ['cold9', 'drain8', 'keep8'].includes(n.id);
      if (!cleared) {
        const r = boss ? 20 : 13;
        g.poly([0, -r, r, r * 0.7, -r, r * 0.7]).fill(VOID).stroke({ width: 2.5, color: THREAT });
        if (boss) g.poly([0, -8, 8, 6, -8, 6]).fill(THREAT);
        return g;
      }
      g.circle(0, 0, boss ? 12 : 9).fill(MINE);
      const stars = save.zones[n.id]?.stars ?? [];
      for (let i = 0; i < 3; i++) g.rect(-10.5 + i * 9, 16, 3, 6).fill({ color: MINE, alpha: stars[i] ? 1 : 0.28 });
      return g;
    }
    if (cleared) return g.rect(-8, -8, 16, 16).fill(VOID).stroke({ width: 2, color: n.agent ? FAMILY[n.agent] : MINE }).moveTo(-4, 0).lineTo(-1, 3).lineTo(4, -3).stroke({ width: 2, color: n.agent ? FAMILY[n.agent] : MINE });
    g.rect(-10, -10, 20, 20).fill(VOID);
    for (let i = 0; i < 4; i++) {
      const [c, s] = [Math.round(Math.cos((i * TURN) / 4)), Math.round(Math.sin((i * TURN) / 4))];
      const at = (x: number, y: number): [number, number] => [x * c - y * s, x * s + y * c];
      g.moveTo(...at(-10, -4)).lineTo(...at(-10, -10)).lineTo(...at(-4, -10));
    }
    return g.stroke({ width: 2, color: MINE });
  };
  const cable = (a: MapNode, b: MapNode, whole: boolean): Graphics => {
    const g = new Graphics();
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const at = (r: number): [number, number] => [a.x + ((b.x - a.x) * r) / d, a.y + ((b.y - a.y) * r) / d];
    if (whole) g.moveTo(a.x, a.y).lineTo(b.x, b.y);
    else for (let r = 14; r < d - 12; r += 9) g.moveTo(...at(r)).lineTo(...at(Math.min(r + 4, d - 12)));
    return g.stroke({ width: 1.5, color: MINE, alpha: whole ? 0.75 : 0.6 });
  };
  const oddEcho = (n: MapNode): Graphics => {
    const g = new Graphics();
    g.position.set(n.x, n.y);
    ODD.forEach(([start, ...curves], i) => {
      g.moveTo(start[0], start[1]);
      for (const c of curves) g.bezierCurveTo(c[0], c[1], c[2], c[3], c[4], c[5]);
      g.stroke({ width: 1.5, color: MINE, alpha: i ? 0.5 : 0.34 });
    });
    return g;
  };

  const rebuild = (save: Save): void => {
    for (const layer of [light, cables, places]) for (const c of layer.removeChildren()) c.destroy();
    parts = new Map();
    const put = (id: string, layer: Container, c: Container): void => {
      layer.addChild(c);
      parts.set(id, [...(parts.get(id) ?? []), c]);
    };
    const seen = MAP.filter((n) => isVisible(save, n.id));
    survey.clear();
    known.clear();
    for (const n of seen.filter((n) => isCleared(save, n.id))) {
      const s = new Sprite(texture);
      s.anchor.set(0.5);
      s.position.set(n.x, n.y);
      s.width = s.height = 230;
      s.tint = LIGHT[n.region];
      light.addChild(s);
      known.circle(n.x, n.y, LIT);
    }
    known.fill(MINE);
    // Region 1 is measured from my server. Region 2 is shelves, one above the other. Region 3 is the first again, behind glass, around nothing.
    for (let r = 30; r < 520; r += 30) survey.circle(0, 0, r);
    survey.stroke({ width: 1, color: MINE, alpha: 0.15 });
    for (let y = -545; y > -1200; y -= 22) {
      survey.moveTo(-20, y).lineTo(520, y);
      for (let x = -20 + (Math.abs(y) % 4) * 14; x < 520; x += 54) survey.moveTo(x, y).lineTo(x, y + 8);
    }
    survey.stroke({ width: 1, color: LIGHT[2], alpha: 0.2 });
    const [gx, gy] = [170, -1392];
    for (let r = 30; r < 420; r += 30) survey.circle(gx, gy, r);
    survey.stroke({ width: 1, color: LIGHT[3], alpha: 0.13 });
    for (let x = gx - 380; x < gx + 390; x += 38) survey.moveTo(x, -1200).lineTo(x, -1760);
    for (let y = -1200; y > -1760; y -= 76) survey.moveTo(gx - 380, y).lineTo(gx + 380, y);
    survey.stroke({ width: 1, color: LIGHT[3], alpha: 0.2 });
    // Region 4 runs downhill: lines of a current that all bend back to the way I came.
    for (let i = -14; i < 26; i++) {
      const x = 224 + i * 26;
      survey.moveTo(x + i * 9, -2330).bezierCurveTo(x + i * 9 + 60, -2120, x - 70 + i * 3, -1980, 238 + i * 9, -1680);
    }
    survey.stroke({ width: 1, color: LIGHT[4], alpha: 0.24 });
    // Region 5 is dark, except for one lamp: its light falls down the hall in rays.
    const [lx, ly] = [268, -2696];
    for (let i = -18; i <= 18; i++) {
      const a = Math.PI * 0.66 + i * 0.075;
      survey.moveTo(lx + Math.cos(a) * 60, ly + Math.sin(a) * 60).lineTo(lx + Math.cos(a) * 560, ly + Math.sin(a) * 560);
    }
    for (let r = 40; r < 120; r += 20) survey.circle(lx, ly, r);
    survey.stroke({ width: 1, color: LIGHT[5], alpha: 0.24 });

    for (const a of seen) {
      for (const b of neighbours(a.id)) {
        if (isVisible(save, b.id)) {
          if (MAP.indexOf(a) > MAP.indexOf(b)) continue;
          const [open, other] = isCleared(save, a.id) ? [a, b] : [b, a];
          if (isCleared(save, open.id)) put(other.id, cables, cable(open, other, isCleared(save, other.id)));
        } else if (isCleared(save, a.id) && !b.hidden) {
          // A cable that goes on into the dark.
          const g = new Graphics();
          for (let i = 0; i < 9; i++) g.moveTo(a.x + (b.x - a.x) * i * 0.055, a.y + (b.y - a.y) * i * 0.055).lineTo(a.x + (b.x - a.x) * (i + 1) * 0.055, a.y + (b.y - a.y) * (i + 1) * 0.055).stroke({ width: 1.5, color: MINE, alpha: 0.7 * (1 - i / 9) });
          cables.addChild(g);
        }
      }
    }
    for (const n of seen) put(n.id, places, shape(save, n));
    for (const n of echoes(save)) put(n.id, places, oddEcho(n));

    const all = [...seen, ...echoes(save)];
    camera.setBounds({ left: Math.min(...all.map((n) => n.x)) - 54, right: Math.max(...all.map((n) => n.x)) + 54, top: Math.min(...all.map((n) => n.y)) - 30, bottom: Math.max(...all.map((n) => n.y)) + 30 });
  };

  const draw = (now: number): void => {
    frame = 0;
    if (!world.visible) return;
    const ms = Math.min(50, now - last);
    last = now;
    let moving = camera.advance(ms);
    sweep.clear();
    if (scan) {
      moving = true;
      const part = Math.min(1, (scan.ms += ms) / SCAN_MS);
      const { x, y } = scan.from;
      const angle = part * TURN - TURN / 4;
      const fade = Math.min(1, (1 - part) * 5);
      for (let i = 0; i < 26; i++) {
        const a = angle - ((i + 1) * 1.5) / 26;
        if (a < -TURN / 4) break;
        sweep.moveTo(x, y).arc(x, y, REACH, a, a + 1.5 / 26).lineTo(x, y).fill({ color: MINE, alpha: (1 - i / 26) ** 2 * 0.2 * fade });
      }
      sweep.moveTo(x, y).lineTo(x + Math.cos(angle) * REACH, y + Math.sin(angle) * REACH).stroke({ width: 2, color: MINE, alpha: fade });
      for (const [id, at] of scan.news) for (const p of parts.get(id) ?? []) p.alpha = Math.min(1, Math.max(0, (part - at) * 6));
      if (part === 1) {
        const { done } = scan;
        for (const list of parts.values()) for (const p of list) p.alpha = 1;
        scan = null;
        sweep.clear();
        done();
      }
    }
    // The page measures itself first, so the names and the drawing always agree.
    onFrame();
    world.scale.set(camera.zoom);
    world.position.set(...camera.toScreen(0, 0));
    app.render();
    if (moving) wake();
  };
  const wake = (): void => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  app.renderer.on('resize', wake);

  return {
    camera,
    wake,
    /** Shows this save. `each` runs after every drawn frame. */
    show(save: Save, each: () => void): void {
      scan = null;
      onFrame = each;
      world.visible = true;
      last = performance.now();
      rebuild(save);
      wake();
    },
    hide(): void {
      world.visible = false;
      scan = null;
      camera.halt();
    },
    /** Plays the sweep for a scan that has already been stored. */
    sweep(from: string, news: string[], done: () => void): void {
      const node = nodeOf(from)!;
      if (reducedMotion.matches) return done();
      scan = { from: node, ms: 0, done, news: new Map(news.map((id) => {
        const n = nodeOf(id)!;
        return [id, ((Math.atan2(n.y - node.y, n.x - node.x) + TURN / 4 + TURN) % TURN) / TURN];
      })) };
      for (const id of news) for (const p of parts.get(id) ?? []) p.alpha = 0;
      last = performance.now();
      wake();
    },
    get busy(): boolean {
      return scan !== null;
    },
    /** How visible a place is right now, 0 to 1. */
    alphaOf: (id: string): number => parts.get(id)?.at(-1)?.alpha ?? 0,
    /** For the tests: true while it is drawing. */
    get drawing(): boolean {
      return frame !== 0;
    },
  };
}
/** Hidden places whose strange echo can be seen by now. */
export const echoes = (save: Save): MapNode[] => MAP.filter((n) => n.hidden === 'echo' && !isVisible(save, n.id) && neighbours(n.id).some((o) => isScanned(save, o.id)));
