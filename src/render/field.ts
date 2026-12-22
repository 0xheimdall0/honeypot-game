import { Application, Container, Graphics, GraphicsContext, Sprite, Texture } from 'pixi.js';
import { ABILITY, BATTLE, BOMB, CHILL, CHIP, ENEMIES, FIND, HOST, RANK, TICKS_PER_SECOND, VARIANT, WORM } from '../content/balance';
import { agentAt, cableAt, echoNodeAt, friendAt } from '../sim/abilities';
import { rangeOf } from '../sim/agents';
import { fullHp, isBoss, isHidden, isShut } from '../sim/damage';
import { distance, graphOf } from '../sim/graph';
import { hasChip, hasRank, loadoutOf } from '../sim/loadout';
import type { AgentId, BattleEvent, BattleState, EnemyKind, EnemyState, VariantId } from '../sim/types';
import { advanceSweep } from './sweep';
import { agentShape, enemyShape, FAMILY, maskShape, MINE, svg, THREAT, VOID } from './shapes';

const TURN = Math.PI * 2;
const TOP = -Math.PI / 2;
const FIELD = { width: 384, height: 476, left: -12, top: -16 };

/** What the player is pointing at. Drawn over the field. */
export type Pointing =
  | { mode: 'deploy' | 'move'; agent: AgentId; x: number; y: number; node: string | null }
  | { mode: 'aim'; agent: AgentId; x: number; y: number }
  | null;

interface Effect {
  age: number;
  life: number;
  draw(g: Graphics, left: number): void;
}
interface Token {
  view: Graphics;
  look: string;
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  /** Where the enemy was at the last tick, to tell waiting from passing by. */
  wasX: number;
  wasY: number;
}

/** The fading light behind the sweep. A little noise hides banding on black. */
function trailTexture(): Texture {
  const size = 512;
  const trail = 1.9;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - size / 2;
      const dy = y + 0.5 - size / 2;
      const behind = (TURN - Math.atan2(dy, dx)) % TURN;
      const reach = Math.max(0, 1 - Math.hypot(dx, dy) / (size / 2));
      const light = behind < trail ? (1 - behind / trail) ** 2.2 * reach ** 0.6 * 34 : 0;
      const i = (y * size + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 255; // white, tinted by the sprite
      image.data[i + 3] = light > 0 ? light + Math.random() : 0;
    }
  }
  context.putImageData(image, 0, 0);
  return Texture.from(canvas);
}

export type Field = Awaited<ReturnType<typeof createField>>;

export async function createField(host: HTMLElement, reducedMotion: MediaQueryList) {
  const app = new Application();
  await app.init({ resizeTo: host, background: VOID, antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio, 3) });
  host.append(app.canvas);

  const contexts = new Map<string, GraphicsContext>();
  /** An enemy as it looks right now: in someone else's mask, or with the face of one of my agents. */
  const lookOf = (e: EnemyState): string => (isHidden(e) ? 'traffic' : `${e.mask ?? e.kind}${e.mask ? ' mask' : e.face ? ` ${e.face}` : ''}`);
  const contextOf = (look: string): GraphicsContext => {
    if (!contexts.has(look)) {
      const [kind, more] = look.split(' ') as [EnemyKind, string?];
      const face = more && more !== 'mask' ? `<g transform="scale(.62)">${agentShape(more as AgentId).replaceAll(FAMILY[more as AgentId], THREAT)}</g>` : '';
      contexts.set(look, new GraphicsContext().svg(svg(more === 'mask' ? maskShape(kind) : enemyShape(kind) + face)));
    }
    return contexts.get(look)!;
  };

  const world = new Container();
  const ground = new Graphics();
  const sweep = new Sprite(trailTexture());
  sweep.anchor.set(0.5);
  sweep.tint = MINE;
  const under = new Graphics();
  const enemyLayer = new Container();
  const agentLayer = new Container();
  const over = new Graphics();
  world.addChild(ground, sweep, under, enemyLayer, agentLayer, over);
  app.stage.addChild(world);

  const agentViews = new Map<AgentId, Graphics>();
  const tokens = new Map<number, Token>();
  const spare: Graphics[] = [];
  let effects: Effect[] = [];
  let state: BattleState | null = null;
  let lastTick = -1;
  let angle = 0;
  let scale = 1;
  /** Space the controls need above and below the field, in pixels. */
  let room = { top: 0, bottom: 0 };
  /** A place the player should look at. */
  let point: [number, number] | null = null;
  let pulse = 0;

  const layout = (): void => {
    const { width, height } = app.screen;
    const free = height - room.top - room.bottom;
    scale = Math.min(width / FIELD.width, free / FIELD.height);
    world.scale.set(scale);
    world.position.set((width - FIELD.width * scale) / 2 - FIELD.left * scale, room.top + (free - FIELD.height * scale) / 2 - FIELD.top * scale);
    if (state) drawGround(state);
  };

  const drawGround = (s: BattleState): void => {
    const { nodes, cables, core } = graphOf(s.def.network);
    const c = nodes.get(core)!;
    ground.clear();
    for (let r = 58; r < 640; r += 62) ground.circle(c.x, c.y, r).stroke({ width: 1, color: MINE, alpha: 0.17 * (1 - r / 700) });
    for (const { a, b } of cables) {
      const p = nodes.get(a)!;
      const q = nodes.get(b)!;
      ground.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke({ width: 1.5, color: MINE, alpha: 0.42 });
    }
    for (const n of nodes.values()) {
      if (n.kind === 'entry') {
        ground.circle(n.x, n.y, 4).fill(THREAT);
        // Starting with moveTo keeps the arc from joining the shape before it.
        ground.moveTo(n.x + Math.cos(0.35) * 13, n.y + Math.sin(0.35) * 13).arc(n.x, n.y, 13, 0.35, Math.PI - 0.35).stroke({ width: 2, color: THREAT });
      } else if (n.kind === 'relay') {
        ground.circle(n.x, n.y, 4.5).fill(VOID).stroke({ width: 1.5, color: MINE });
      } else if (n.kind === 'socket') {
        ground.circle(n.x, n.y, 18).fill(VOID);
        for (let i = 0; i < 4; i++) {
          const a = (i * TURN) / 4 + 0.95;
          ground.moveTo(n.x + Math.cos(a) * 18, n.y + Math.sin(a) * 18).arc(n.x, n.y, 18, a, a + 1.25).stroke({ width: 1.5, color: MINE });
        }
        ground.moveTo(n.x - 5, n.y).lineTo(n.x + 5, n.y).moveTo(n.x, n.y - 5).lineTo(n.x, n.y + 5).stroke({ width: 1.5, color: MINE });
      }
    }
    sweep.position.set(c.x, c.y);
    sweep.width = sweep.height = 1080;
  };

  const arc = (g: Graphics, x: number, y: number, r: number, part: number, width: number, color: string, alpha = 1): void => {
    if (part <= 0) return;
    if (part >= 1) g.circle(x, y, r);
    else g.moveTo(x, y - r).arc(x, y, r, TOP, TOP + TURN * part);
    g.stroke({ width, color, alpha });
  };
  const add = (life: number, draw: Effect['draw']): void => void effects.push({ age: 0, life, draw });
  const ring = (x: number, y: number, from: number, to: number, color: string, life = 0.35, width = 2): void =>
    add(life, (g, left) => g.circle(x, y, to + (from - to) * left).stroke({ width, color, alpha: left }));

  /** Where an enemy is drawn: beside its cable, or gathered around the agent that holds it. */
  const placeOf = (e: EnemyState, waiting: boolean): [number, number] => {
    const { nodes } = graphOf(state!.def.network);
    if (e.mode === 'held' || waiting) {
      const a = e.id * 2.4;
      return [e.x + Math.cos(a) * 27, e.y + Math.sin(a) * 27];
    }
    if (e.mode === 'attached' || e.from === e.to) return [e.x, e.y];
    const p = nodes.get(e.from)!;
    const q = nodes.get(e.to)!;
    const length = distance(p.x, p.y, q.x, q.y) || 1;
    const aside = e.lane * (e.kind === 'drone' ? 8 : 4);
    return [e.x - ((q.y - p.y) / length) * aside, e.y + ((q.x - p.x) / length) * aside];
  };

  /** A stretch of cable that shakes, where something walks that nobody can see. */
  const tremble = (p: { x: number; y: number }, q: { x: number; y: number }, pos: number, tick: number): void => {
    const length = distance(p.x, p.y, q.x, q.y) || 1;
    const [ux, uy] = [(q.x - p.x) / length, (q.y - p.y) / length];
    for (let i = -5; i <= 5; i++) {
      const at = Math.max(0, Math.min(length, pos + i * 5));
      const aside = (i % 2 ? 1 : -1) * (6 - Math.abs(i)) * (reducedMotion.matches || tick % 6 < 3 ? 1 : -1);
      const [x, y] = [p.x + ux * at - uy * aside, p.y + uy * at + ux * aside];
      if (i === -5) over.moveTo(x, y);
      else over.lineTo(x, y);
    }
    over.stroke({ width: 2, color: MINE });
  };

  const drawEnemies = (s: BattleState, blend: number): void => {
    const alive = new Set<number>();
    // Collected and drawn together, which is much cheaper with 150 enemies.
    const bars: [number, number, number][] = [];
    const marks: [number, number][] = [];
    const copies: [number, number, number][] = [];
    const ticked = s.tick !== lastTick;
    const { nodes } = graphOf(s.def.network);
    for (const e of s.enemies) {
      alive.add(e.id);
      // A hidden Rootkit isn't drawn at all. Only its cable trembles.
      const unseen = e.kind === 'rootkit' && isHidden(e);
      const kind = isHidden(e) ? 'traffic' : e.mask ?? e.kind;
      const look = lookOf(e);
      let t = tokens.get(e.id);
      if (!t) {
        const view = spare.pop() ?? new Graphics();
        view.context = contextOf(look);
        view.scale.set(isBoss(e) ? 1.5 : 1);
        view.visible = true;
        enemyLayer.addChild(view);
        const [x, y] = placeOf(e, false);
        t = { view, look, fromX: x, fromY: y, x, y, wasX: e.x, wasY: e.y };
        tokens.set(e.id, t);
      } else if (ticked) {
        t.fromX = t.view.x;
        t.fromY = t.view.y;
        [t.x, t.y] = placeOf(e, e.mode === 'node' && e.x === t.wasX && e.y === t.wasY);
        t.wasX = e.x;
        t.wasY = e.y;
      }
      if (t.look !== look) {
        t.look = look;
        t.view.context = contextOf(look);
      }
      t.view.position.set(t.fromX + (t.x - t.fromX) * blend, t.fromY + (t.y - t.fromY) * blend);
      const p = nodes.get(e.from)!;
      const q = nodes.get(e.to)!;
      t.view.rotation = kind === 'worm' && e.mode === 'move' ? Math.atan2(q.y - p.y, q.x - p.x) : 0;
      t.view.visible = e.mode !== 'attached' && !unseen;
      if (unseen) {
        if (e.mode === 'move') tremble(p, q, e.pos, s.tick);
        else under.circle(e.x, e.y, 24 + (s.tick % 4)).stroke({ width: 1.5, color: MINE, alpha: 0.5 });
        continue;
      }
      if (e.mode === 'attached') {
        // A cage around the agent, so the agent stays readable.
        for (const bar of [-14, 0, 14]) over.moveTo(e.x + bar, e.y - 30).lineTo(e.x + bar, e.y - 22).moveTo(e.x + bar, e.y + 22).lineTo(e.x + bar, e.y + 30);
        over.rect(e.x - 30, e.y - 30, 60, 60).stroke({ width: 3, color: THREAT });
      }
      t.view.alpha = (e.kind === 'drone' && s.cutWaves.includes(e.wave)) || isShut(s, e) ? 0.5 : 1;

      const { x, y } = t.view;
      const full = ENEMIES[e.kind].hp * (1 + BATTLE.hpPerWave * e.wave) * (s.def.tough ?? 1);
      if (kind !== 'traffic' && kind !== 'drone' && e.hp < full) {
        const top = e.mode === 'attached' ? y - 40 : isBoss(e) ? y - 34 : y - 18;
        bars.push([x - 10, top, (20 * e.hp) / full]);
      }
      if (e.markedUntil > s.tick) marks.push([x, y]);
      drawTouch(s, e, x, y);
      // A closing ring warns that a worm is about to copy itself.
      if (e.kind === 'bomb') copies.push([x, y, Math.min(e.age / (BOMB.counter * TICKS_PER_SECOND), 0.99)]);
      if (isShut(s, e)) {
        // Closed for as long as the ring lasts, and every entrance stands open.
        const left = (e.shut! - s.tick) / (HOST.seconds * TICKS_PER_SECOND);
        over.circle(x, y, 31).stroke({ width: 1.5, color: THREAT, alpha: 0.35 });
        arc(over, x, y, 31, left, 4, THREAT);
        for (const n of s.def.network.nodes) if (n.kind === 'entry') under.circle(n.x, n.y, 20 + (reducedMotion.matches ? 0 : Math.sin(s.tick * 0.3) * 3)).fill({ color: THREAT, alpha: 0.16 }).stroke({ width: 2.5, color: THREAT });
      }
      // What it carries: Bandwidth, or what it has taken in.
      for (let i = 0; i < Math.min(5, Math.floor((e.loot ?? 0) / 6)); i++) over.rect(x - 11 + i * 5, y + 12, 3, 3).fill(MINE);
      for (let i = 0; i < Math.min(24, e.pieces ?? 0); i++) {
        const a = i * 2.4 + s.tick * 0.01;
        over.circle(x + Math.cos(a) * (27 + (i % 3) * 5), y + Math.sin(a) * (27 + (i % 3) * 5), 2.2).fill(THREAT);
      }
      const copying = (e.age / TICKS_PER_SECOND - WORM.copyAfter + 3) / 3;
      if (e.kind === 'worm' && e.mode !== 'held' && copying > 0) copies.push([x, y, Math.min(copying, 0.99)]);
    }
    if (bars.length) {
      for (const [x, y] of bars) over.rect(x, y, 20, 2.5);
      over.fill({ color: THREAT, alpha: 0.3 });
      for (const [x, y, w] of bars) over.rect(x, y, w, 2.5);
      over.fill(THREAT);
    }
    if (marks.length) {
      for (const [x, y] of marks) for (const side of [-1, 1]) over.moveTo(x + side * 11, y - 11).lineTo(x + side * 15, y - 11).lineTo(x + side * 15, y + 11).lineTo(x + side * 11, y + 11);
      over.stroke({ width: 1.5, color: FAMILY.vesper });
    }
    if (copies.length) {
      for (const [x, y, part] of copies) over.moveTo(x, y - 17).arc(x, y, 17, TOP, TOP + TURN * part);
      over.stroke({ width: 1.5, color: THREAT, alpha: 0.8 });
    }
    for (const [id, t] of tokens) {
      if (alive.has(id)) continue;
      t.view.visible = false;
      enemyLayer.removeChild(t.view);
      spare.push(t.view);
      tokens.delete(id);
    }
    lastTick = s.tick;
  };

  /** What my agents have done to an enemy: cold below it, traces above it, a swarm around it. */
  const drawTouch = (s: BattleState, e: EnemyState, x: number, y: number): void => {
    if ((e.frozen ?? 0) > s.tick) over.rect(x - 13, y - 13, 26, 26).fill({ color: FAMILY.rime, alpha: 0.22 }).stroke({ width: 2, color: FAMILY.rime });
    else if (e.chill && e.chill.until > s.tick) {
      const w = (20 * e.chill.share) / CHILL.max;
      over.rect(x - w / 2, y + 13, w, 2.5).fill(FAMILY.rime);
    }
    e.traces?.forEach((_, i) => over.circle(x - 6 + i * 6, y - 22, 2).fill(FAMILY.moth));
    if (!e.swarm) return;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + (reducedMotion.matches ? 0 : s.tick * (i % 2 ? 0.09 : -0.07));
      const r = 12 + (i % 3) * 4;
      over.circle(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.6).fill(FAMILY.moth);
    }
  };

  const drawAgents = (s: BattleState, selected: AgentId | null): void => {
    for (const a of s.agents) {
      let view = agentViews.get(a.id);
      if (!view) {
        view = new Graphics().svg(svg(agentShape(a.id, loadoutOf(s, a.id).rank, loadoutOf(s, a.id).variant)));
        view.scale.set(0.85);
        view.position.set(a.x, a.y);
        agentLayer.addChild(view);
        agentViews.set(a.id, view);
      }
      view.position.set(view.x + (a.x - view.x) * 0.25, view.y + (a.y - view.y) * 0.25);
      const color = FAMILY[a.id];
      const off = a.offlineWhy !== null;
      view.alpha = off ? 0.3 : a.lockedBy ? 0.45 : 1;
      under.circle(a.x, a.y, 26).fill(VOID);
      if (off) {
        const total = (a.offlineWhy === 'down' ? BATTLE.rebootSeconds : BATTLE.rerouteOffline) * TICKS_PER_SECOND;
        arc(under, a.x, a.y, 26, 1 - (a.offlineUntil - s.tick) / total, 2.5, color, 0.4);
      } else {
        arc(under, a.x, a.y, 26, 1, 2.5, color, 0.22);
        arc(under, a.x, a.y, 26, a.hp / fullHp(s, a), 2.5, color);
        arc(under, a.x, a.y, 30.5, a.shield / (ABILITY.unlockShield * loadoutOf(s, 'hasp').hp * loadoutOf(s, a.id).shield), 2, FAMILY.hasp);
      }
      if (!off && (a.doubled?.until ?? 0) > s.tick) {
        // Its double: a hollow ring beside it, in the color of Foil.
        const aside = reducedMotion.matches ? 9 : 9 + Math.sin(s.tick * 0.2) * 2;
        over.circle(a.x + aside, a.y - 4, 26).stroke({ width: 2.5, color: FAMILY.foil });
      }
      if ((a.safe ?? 0) > s.tick) over.circle(a.x, a.y, 35).stroke({ width: 4, color: FAMILY.foil, alpha: 0.9 });
      if (!off && (a.lit ?? 0) > s.tick) over.circle(a.x, a.y, 33).stroke({ width: 2.5, color: FAMILY.wick }).circle(a.x, a.y - 33, 4).fill(FAMILY.wick);
      if (!off && (a.boost ?? 0) > s.tick) for (const side of [-1, 1]) over.moveTo(a.x + side * 32, a.y + 8).lineTo(a.x + side * 32, a.y - 10).moveTo(a.x + side * 28, a.y - 5).lineTo(a.x + side * 32, a.y - 10).lineTo(a.x + side * 36, a.y - 5).stroke({ width: 2.5, color: FAMILY.splice });
      for (let i = 0; i < a.overclock; i++) over.rect(a.x - a.overclock * 5 + i * 10 + 2, a.y + 32, 6, 6).fill(color);
      if (a.id === 'cinder' && !off && !a.lockedBy) {
        // The part of its cables that it burns.
        const { nodes, cables, at } = graphOf(s.def.network);
        const here = nodes.get(a.node)!;
        for (const i of at.get(a.node)!) {
          const there = nodes.get(cables[i]!.a === a.node ? cables[i]!.b : cables[i]!.a)!;
          const part = Math.min(1, rangeOf(s, a) / cables[i]!.length);
          under.moveTo(here.x, here.y).lineTo(here.x + (there.x - here.x) * part, here.y + (there.y - here.y) * part).stroke({ width: 6, color, alpha: 0.3 });
        }
      }
      if (a.id === selected && a.id === 'moth' && hasChip(s, 'moth', 'b')) under.circle(a.x, a.y, rangeOf(s, a) * CHIP.glow.reach).stroke({ width: 1, color, alpha: 0.35 });
      if (a.id === selected && a.id === 'wick' && !hasChip(s, 'wick', 'a')) under.circle(a.x, a.y, FIND.reach * loadoutOf(s, 'wick').range).stroke({ width: 1, color, alpha: 0.35 });
      if (a.id === selected) under.circle(a.x, a.y, rangeOf(s, a)).fill({ color, alpha: 0.05 }).stroke({ width: 1, color, alpha: 0.5 });
    }
  };

  const drawCore = (s: BattleState): void => {
    const c = graphOf(s.def.network).nodes.get(graphOf(s.def.network).core)!;
    under.circle(c.x, c.y, 22).fill(VOID).stroke({ width: 2, color: MINE }).circle(c.x, c.y, 7).fill(MINE);
    arc(under, c.x, c.y, 28, 1, 4, MINE, 0.15);
    arc(under, c.x, c.y, 28, s.core / BATTLE.core, 4, MINE);
  };

  const drawAbilities = (s: BattleState): void => {
    const { nodes, cables } = graphOf(s.def.network);
    for (const seal of s.seals) {
      const p = nodes.get(cables[seal.cable]!.a)!;
      const q = nodes.get(cables[seal.cable]!.b)!;
      const left = Math.min(1, (seal.until - s.tick) / ((seal.slow ? VARIANT.sluice.seconds : ABILITY.sealSeconds) * TICKS_PER_SECOND));
      under.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke({ width: 7, color: FAMILY.lintel, alpha: 0.25 + 0.45 * left });
    }
    const cable = (i: number, width: number, color: string, alpha: number): void => {
      const p = nodes.get(cables[i]!.a)!;
      const q = nodes.get(cables[i]!.b)!;
      under.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke({ width, color, alpha });
    };
    for (const b of s.burns ?? []) {
      cable(b.cable, b.smoke ? 22 : 9, FAMILY.cinder, b.smoke ? 0.2 : 0.55);
      if (b.smoke) continue;
      const p = nodes.get(cables[b.cable]!.a)!;
      const q = nodes.get(cables[b.cable]!.b)!;
      const { length } = cables[b.cable]!;
      // Small flames along the cable, always pointing up.
      for (let at = 10; at < length; at += 16) {
        const [x, y] = [p.x + ((q.x - p.x) * at) / length, p.y + ((q.y - p.y) * at) / length];
        const h = reducedMotion.matches ? 11 : 8 + ((s.tick + at * 3) % 9);
        under.poly([x - 4, y, x, y - h, x + 4, y]).fill({ color: FAMILY.cinder, alpha: 0.9 });
      }
    }
    for (const ice of s.ice ?? []) {
      cable(ice.cable, 13, FAMILY.rime, 0.3);
      cable(ice.cable, 3, FAMILY.rime, 1);
    }
    for (const l of s.lights ?? []) under.circle(l.x, l.y, l.lamp ? ABILITY.lampRadius : VARIANT.beacon.reach).fill({ color: FAMILY.moth, alpha: 0.13 }).stroke({ width: 1.5, color: FAMILY.moth, alpha: 0.7 });
    for (const a of s.anchors ?? []) {
      const color = FAMILY[a.by];
      under.circle(a.x, a.y, a.reach).fill({ color, alpha: 0.12 }).stroke({ width: 3, color, alpha: 0.9 });
      // Short bars across the edge, like bolts.
      for (let i = 0; i < 8; i++) {
        const [cx, cy] = [Math.cos((i * TURN) / 8), Math.sin((i * TURN) / 8)];
        under.moveTo(a.x + cx * (a.reach - 6), a.y + cy * (a.reach - 6)).lineTo(a.x + cx * (a.reach + 6), a.y + cy * (a.reach + 6));
      }
      under.stroke({ width: 3, color, alpha: 0.9 });
    }
    for (const h of s.storms ?? []) {
      under.circle(h.x, h.y, h.reach).fill({ color: FAMILY.sleet, alpha: 0.09 }).stroke({ width: 1.5, color: FAMILY.sleet, alpha: 0.6 });
      // One heavy drop closes in, hail falls everywhere.
      if (h.at) under.circle(h.x, h.y, (h.reach * (h.at - s.tick)) / (VARIANT.icicle.wait * TICKS_PER_SECOND)).stroke({ width: 3, color: FAMILY.sleet });
      else for (let i = 0; i < 12; i++) {
        const fall = reducedMotion.matches ? 0.5 : ((s.tick * 3 + i * 17) % 40) / 40;
        const [x, y] = [h.x + Math.cos(i * 2.4) * h.reach * 0.28 * Math.sqrt(i), h.y + Math.sin(i * 2.4) * h.reach * 0.28 * Math.sqrt(i)];
        under.moveTo(x + 4 - fall * 6, y - 10 + fall * 14).lineTo(x + 1 - fall * 6, y - 2 + fall * 14);
      }
      under.stroke({ width: 2, color: FAMILY.sleet, alpha: 0.8 });
    }
    for (const { x, y } of s.sweeps ?? []) under.circle(x, y, ABILITY.sweepRadius).fill({ color: FAMILY.vesper, alpha: 0.1 }).stroke({ width: 1, color: FAMILY.vesper, alpha: 0.6 });
    if (s.echo) {
      const n = nodes.get(s.echo.node)!;
      const { variant } = loadoutOf(s, 'murmur');
      const whole = variant === 'chorus' || variant === 'static' ? VARIANT[variant].seconds : ABILITY.echoSeconds;
      const left = Math.min(1, (s.echo.until - s.tick) / (whole * TICKS_PER_SECOND));
      if (s.echo.hurt) under.circle(n.x, n.y, VARIANT.static.reach).fill({ color: FAMILY.murmur, alpha: 0.12 }).stroke({ width: 1, color: FAMILY.murmur, alpha: 0.5 });
      arc(over, n.x, n.y, 36, left, 3, FAMILY.murmur);
      over.circle(n.x, n.y, 41).stroke({ width: 1, color: FAMILY.murmur, alpha: 0.6 });
    }
  };

  /** Abilities that hit everything around a point, and how far. */
  const aimedRadius = (id: AgentId, variant?: VariantId): number | undefined => {
    if (variant === 'icicle' || variant === 'beacon' || variant === 'gyre' || variant === 'mooring' || variant === 'flash') return VARIANT[variant].reach;
    if (variant === 'shatter') return ABILITY.freezeRadius;
    return variant ? undefined : { vesper: ABILITY.sweepRadius, sleet: ABILITY.hailRadius, rime: ABILITY.freezeRadius, eddy: ABILITY.turnRadius, wick: ABILITY.lampRadius }[id as string];
  };

  const drawPointing = (s: BattleState, p: Pointing): void => {
    if (!p) return;
    const color = FAMILY[p.agent];
    const { nodes, cables } = graphOf(s.def.network);
    if (p.mode !== 'aim') {
      for (const n of nodes.values()) if (n.kind === 'socket' && !s.agents.some((a) => a.node === n.id)) over.circle(n.x, n.y, 23).stroke({ width: 2, color, alpha: n.id === p.node ? 1 : 0.45 });
      const n = p.node ? nodes.get(p.node)! : p;
      over.circle(n.x, n.y, rangeOf(s, s.agents.find((a) => a.id === p.agent) ?? { id: p.agent, overclock: 0 })).fill({ color, alpha: 0.07 }).stroke({ width: 1.5, color, alpha: p.node ? 0.7 : 0.25 });
      // How far it finds what is hidden, which is farther than it shoots.
      if (p.agent === 'wick' && !hasChip(s, 'wick', 'a')) over.circle(n.x, n.y, FIND.reach * loadoutOf(s, 'wick').range).stroke({ width: 1.5, color, alpha: p.node ? 0.5 : 0.2 });
      over.circle(n.x, n.y, 8).fill(color);
      return;
    }
    const agent = s.agents.find((a) => a.id === p.agent);
    if (!agent) return;
    const { variant } = loadoutOf(s, p.agent);
    if (p.agent === 'bollard' && !variant) {
      over.circle(agent.x, agent.y, ABILITY.anchorRadius).fill({ color, alpha: 0.13 }).stroke({ width: 2, color });
      return;
    }
    if (variant === 'pendulum') {
      const most = hasRank(s, 'plumb', RANK.ability) ? VARIANT.pendulum.better : VARIANT.pendulum.targets;
      for (const e of s.enemies.filter((e) => !isHidden(e) && !isShut(s, e)).sort((a, b) => b.hp - a.hp).slice(0, most)) over.circle(e.x, e.y, 15).stroke({ width: 2.5, color });
      return;
    }
    if (variant === 'level') {
      over.rect(0, p.y - VARIANT.level.half, 360, VARIANT.level.half * 2).fill({ color, alpha: 0.16 });
      over.moveTo(0, p.y).lineTo(360, p.y).stroke({ width: 1.5, color, alpha: 0.8 });
      return;
    }
    if (variant === 'troupe' || variant === 'patch') {
      for (const a of s.agents) if (a.offlineWhy === null && !(variant === 'patch' && a.lockedBy)) over.circle(a.x, a.y, 36).stroke({ width: 3, color });
      return;
    }
    if (variant === 'skeleton' || variant === 'bulwark') {
      // Nothing to aim: everyone it helps is shown.
      for (const a of s.agents) if (variant === 'bulwark' ? a.offlineWhy === null : a.lockedBy || a.offlineWhy === 'down') over.circle(a.x, a.y, 36).stroke({ width: 3, color });
      return;
    }
    if (variant === 'vigil') {
      for (const e of s.enemies) over.circle(e.x, e.y, 13).stroke({ width: 1.5, color });
      return;
    }
    over.circle(p.x, p.y, 5).fill(color);
    const round = aimedRadius(p.agent, variant);
    if (round) {
      over.circle(p.x, p.y, round).fill({ color, alpha: 0.13 }).stroke({ width: 2, color });
      return;
    }
    if (variant === 'needle' || variant === 'backwash' || variant === 'capstan' || p.agent === 'moth' || (p.agent === 'plumb' && !variant)) {
      const firm = variant === 'backwash' || variant === 'capstan';
      const reach = variant === 'needle' || variant === 'backwash' || variant === 'capstan' ? VARIANT[variant].reach : p.agent === 'plumb' ? ABILITY.deadlineReach : ABILITY.swarmReach;
      over.circle(p.x, p.y, reach).stroke({ width: 1, color, alpha: 0.5 });
      // Only those the player can tell apart. Anything else would give away a Trojan.
      const e = s.enemies.filter((e) => !isHidden(e) && !(firm && isBoss(e)) && !(p.agent === 'plumb' && isShut(s, e))).sort((a, b) => distance(a.x, a.y, p.x, p.y) - distance(b.x, b.y, p.x, p.y))[0];
      if (e && distance(e.x, e.y, p.x, p.y) <= reach) over.circle(e.x, e.y, 15).stroke({ width: 2.5, color });
    } else if (variant === 'rake') {
      const d = distance(agent.x, agent.y, p.x, p.y) || 1;
      const ux = (p.x - agent.x) / d;
      const uy = (p.y - agent.y) / d;
      const near = ABILITY.lanceHalfWidth;
      const { length, spread } = VARIANT.rake;
      const far = near + length * spread;
      const [ex, ey] = [agent.x + ux * length, agent.y + uy * length];
      over.poly([agent.x - uy * near, agent.y + ux * near, ex - uy * far, ey + ux * far, ex + uy * far, ey - ux * far, agent.x + uy * near, agent.y - ux * near]).fill({ color, alpha: 0.16 }).stroke({ width: 1.5, color, alpha: 0.6 });
    } else if (p.agent === 'tine') {
      const d = distance(agent.x, agent.y, p.x, p.y) || 1;
      const ux = (p.x - agent.x) / d;
      const uy = (p.y - agent.y) / d;
      const w = ABILITY.lanceHalfWidth;
      const ex = agent.x + ux * ABILITY.lanceLength;
      const ey = agent.y + uy * ABILITY.lanceLength;
      over.poly([agent.x - uy * w, agent.y + ux * w, ex - uy * w, ey + ux * w, ex + uy * w, ey - ux * w, agent.x + uy * w, agent.y - ux * w]).fill({ color, alpha: 0.16 });
      over.moveTo(agent.x, agent.y).lineTo(ex, ey).stroke({ width: 1.5, color, alpha: 0.8 });
    } else if (p.agent === 'lintel' || p.agent === 'cinder' || variant === 'squall' || variant === 'glaze') {
      const cable = cableAt(s, p.x, p.y);
      if (cable === undefined) return;
      const a = nodes.get(cables[cable]!.a)!;
      const b = nodes.get(cables[cable]!.b)!;
      over.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 7, color, alpha: 0.6 });
    } else {
      const target = p.agent === 'murmur' ? nodes.get(echoNodeAt(s, p.x, p.y) ?? '') : p.agent === 'foil' || p.agent === 'splice' || p.agent === 'wick' ? friendAt(s, p.agent, p.x, p.y) : agentAt(s, p.x, p.y);
      if (target) over.circle(target.x, target.y, 36).stroke({ width: 3, color });
    }
  };

  app.renderer.on('resize', layout);

  return {
    app,
    hide(): void {
      world.visible = false;
    },
    setRoom(top: number, bottom: number): void {
      room = { top, bottom };
      layout();
    },
    /** Starts showing another battle. */
    show(next: BattleState): void {
      world.visible = true;
      state = next;
      point = null;
      lastTick = -1;
      effects = [];
      for (const t of tokens.values()) t.view.destroy();
      tokens.clear();
      for (const v of agentViews.values()) v.destroy();
      agentViews.clear();
      layout();
    },
    pointAt(at: [number, number] | null): void {
      point = at;
    },
    toField: (x: number, y: number): [number, number] => [(x - world.x) / scale, (y - world.y) / scale],
    toScreen: (x: number, y: number): [number, number] => [x * scale + world.x, y * scale + world.y],
    get scale(): number {
      return scale;
    },
    react(events: BattleEvent[]): void {
      if (!state) return;
      const agent = (id: AgentId) => state!.agents.find((a) => a.id === id)!;
      for (const e of events) {
        if (e.type === 'shot') {
          const { x, y } = agent(e.agent);
          if (e.agent === 'cinder') {
            add(0.25, (g, left) => g.poly([e.x - 4, e.y - 4, e.x, e.y - 20 + left * 8, e.x + 4, e.y - 4]).fill({ color: FAMILY.cinder, alpha: left }));
            continue;
          }
          const heavy = e.agent === 'tine' || e.agent === 'plumb';
          if (e.agent === 'plumb') ring(e.x, e.y, 22, 6, FAMILY.plumb, 0.3, 3);
          add(e.agent === 'plumb' ? 0.35 : heavy ? 0.16 : 0.1, (g, left) => g.moveTo(x, y).lineTo(e.x, e.y).stroke({ width: heavy ? 2.5 : 1.2, color: FAMILY[e.agent], alpha: left * 0.9 }));
        } else if (e.type === 'foiled') {
          const foil = agent('foil');
          add(0.5, (g, left) => g.moveTo(foil.x, foil.y).lineTo(e.x, e.y).stroke({ width: 5 * left, color: FAMILY.foil, alpha: left }));
          ring(foil.x, foil.y, 50, 26, FAMILY.foil, 0.5, 4);
        } else if (e.type === 'shut') {
          ring(e.x, e.y, 50, 31, THREAT, 0.4, 4);
        } else if (e.type === 'parried') {
          add(0.2, (g, left) => g.circle(e.x, e.y, 31).stroke({ width: 3, color: THREAT, alpha: left }));
        } else if (e.type === 'sent') {
          // A turn and a half, inwards.
          add(0.35, (g, left) => {
            const a = (1 - left) * TURN;
            g.moveTo(e.x + Math.cos(a) * 34, e.y + Math.sin(a) * 34).arc(e.x, e.y, 34, a, a + 3.6).stroke({ width: 3, color: FAMILY.eddy, alpha: left });
          });
        } else if (e.type === 'killed') ring(e.x, e.y, 3, e.kind === 'drone' ? 9 : 20, THREAT, 0.3);
        else if (e.type === 'blast') {
          add(0.45, (g, left) => g.circle(e.x, e.y, e.reach * (1.05 - left * 0.5)).fill({ color: THREAT, alpha: left * 0.3 }).stroke({ width: 4, color: THREAT, alpha: left }));
        } else if (e.type === 'collected') add(0.35, (g, left) => g.circle(e.toX + (e.x - e.toX) * left, e.toY + (e.y - e.toY) * left, 3).fill(THREAT));
        else if (e.type === 'revealed') ring(e.x, e.y, 30, 10, THREAT, 0.45, 3);
        else if (e.type === 'copied') ring(e.x, e.y, 6, 26, THREAT, 0.4, 3);
        else if (e.type === 'deployed' || e.type === 'online' || e.type === 'freed') ring(agent(e.agent).x, agent(e.agent).y, 12, 44, FAMILY[e.agent], 0.4);
        else if (e.type === 'overclocked') ring(agent(e.agent).x, agent(e.agent).y, 50, 26, FAMILY[e.agent], 0.4, 3);
        else if (e.type === 'locked' || e.type === 'down') ring(agent(e.agent).x, agent(e.agent).y, 50, 26, THREAT, 0.5, 3);
        else if (e.type === 'coreHit') {
          const c = graphOf(state.def.network).nodes.get(graphOf(state.def.network).core)!;
          ring(c.x, c.y, 26, 60, THREAT, 0.5, 4);
        } else if (e.type === 'burst') ring(e.x, e.y, 10, e.reach, FAMILY[e.agent ?? 'murmur'], 0.4, 4);
        else if (e.type === 'jumped') add(0.3, (g, left) => g.circle(e.toX + (e.x - e.toX) * left, e.toY + (e.y - e.toY) * left, 5).fill({ color: FAMILY.moth, alpha: 0.8 }));
        else if (e.type === 'ability') {
          const color = FAMILY[e.agent];
          if (e.agent === 'tine') {
            const d = distance(e.fromX, e.fromY, e.x, e.y) || 1;
            if (loadoutOf(state, 'tine').variant === 'rake') {
              const [ux, uy] = [(e.x - e.fromX) / d, (e.y - e.fromY) / d];
              const { length, spread } = VARIANT.rake;
              const [near, far] = [ABILITY.lanceHalfWidth, ABILITY.lanceHalfWidth + length * spread];
              const [tx, ty] = [e.fromX + ux * length, e.fromY + uy * length];
              add(0.4, (g, left) => g.poly([e.fromX - uy * near, e.fromY + ux * near, tx - uy * far, ty + ux * far, tx + uy * far, ty - ux * far, e.fromX + uy * near, e.fromY - ux * near]).fill({ color, alpha: left * 0.6 }));
              continue;
            }
            const ex = e.fromX + ((e.x - e.fromX) / d) * ABILITY.lanceLength;
            const ey = e.fromY + ((e.y - e.fromY) / d) * ABILITY.lanceLength;
            add(0.4, (g, left) => g.moveTo(e.fromX, e.fromY).lineTo(ex, ey).stroke({ width: ABILITY.lanceHalfWidth * 2 * left, color, alpha: 0.35 + left * 0.5 }));
          } else if (e.agent === 'vesper') {
            add(0.6, (g, left) => {
              const a = (1 - left) * TURN;
              g.circle(e.x, e.y, ABILITY.sweepRadius).fill({ color, alpha: left * 0.16 }).stroke({ width: 2, color, alpha: left });
              g.moveTo(e.x, e.y).lineTo(e.x + Math.cos(a) * ABILITY.sweepRadius, e.y + Math.sin(a) * ABILITY.sweepRadius).stroke({ width: 2, color, alpha: left });
            });
          } else if (e.agent === 'rime' && loadoutOf(state, 'rime').variant !== 'glaze') {
            add(0.6, (g, left) => {
              g.circle(e.x, e.y, ABILITY.freezeRadius).fill({ color, alpha: left * 0.3 }).stroke({ width: 3, color, alpha: left });
              for (let i = 0; i < 6; i++) g.moveTo(e.x, e.y).lineTo(e.x + Math.cos((i * TURN) / 6) * ABILITY.freezeRadius, e.y + Math.sin((i * TURN) / 6) * ABILITY.freezeRadius);
              g.stroke({ width: 3, color, alpha: left });
            });
          } else if (e.agent === 'eddy' && loadoutOf(state, 'eddy').variant !== 'backwash') {
            const reach = loadoutOf(state, 'eddy').variant === 'gyre' ? VARIANT.gyre.reach : ABILITY.turnRadius;
            add(0.7, (g, left) => {
              const a = -(1 - left) * TURN;
              g.circle(e.x, e.y, reach).fill({ color, alpha: left * 0.2 }).stroke({ width: 2, color, alpha: left });
              for (const r of [0.45, 0.75]) g.moveTo(e.x + Math.cos(a) * reach * r, e.y + Math.sin(a) * reach * r).arc(e.x, e.y, reach * r, a, a + 4).stroke({ width: 3, color, alpha: left });
            });
          } else ring(e.x, e.y, 8, 46, color, 0.4, 3);
        }
      }
    },
    /** Where each enemy is drawn, for the tests. */
    positions: (): [number, number, number][] => [...tokens].map(([id, t]) => [id, t.view.x, t.view.y]),
    draw(blend: number, realMs: number, pointing: Pointing, selected: AgentId | null): void {
      if (!state) return;
      if (!reducedMotion.matches) angle = advanceSweep(angle, realMs);
      sweep.rotation = angle;
      host.dataset['angle'] = angle.toFixed(4);
      under.clear();
      over.clear();
      drawAbilities(state);
      drawCore(state);
      drawAgents(state, selected);
      drawEnemies(state, blend);
      if (point) {
        pulse = reducedMotion.matches ? 0.4 : (pulse + realMs / 1300) % 1;
        over.circle(point[0], point[1], 24 + pulse * 22).stroke({ width: 3, color: MINE, alpha: 1 - pulse });
        over.circle(point[0], point[1], 24).stroke({ width: 2, color: MINE });
      }
      drawPointing(state, pointing);
      effects = effects.filter((e) => (e.age += realMs / 1000) < e.life);
      for (const e of effects) e.draw(over, 1 - e.age / e.life);
    },
  };
}
