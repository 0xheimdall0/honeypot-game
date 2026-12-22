/** How the map is moved and zoomed with the fingers. Knows nothing about what is drawn. */
export const ZOOM = { min: 0.55, max: 2, double: 1.6 };
const TAP_PX = 8;
const DOUBLE_MS = 320;
const DOUBLE_PX = 30;
const GLIDE_STOP = 0.02;
const TRAVEL_MS = 480;

export interface Bounds { left: number; right: number; top: number; bottom: number }
const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

export class Camera {
  /** The map point in the middle of the free part of the screen. */
  x = 0;
  y = 0;
  zoom = 1;
  /** Where the camera is travelling to by itself. */
  goal: { x: number; y: number; zoom: number } | null = null;
  private from = { x: 0, y: 0, zoom: 1, ms: 0 };
  private speed = { x: 0, y: 0 };
  private middle = { x: 0, y: 0 };
  private bounds: Bounds = { left: 0, right: 0, top: 0, bottom: 0 };

  /** `top` and `bottom` are covered by the page. */
  setView(width: number, height: number, top: number, bottom: number): void {
    this.middle = { x: width / 2, y: top + (height - top - bottom) / 2 };
  }
  setBounds(bounds: Bounds): void {
    this.bounds = bounds;
    this.lookAt(this.x, this.y);
  }
  toScreen(x: number, y: number): [number, number] {
    return [(x - this.x) * this.zoom + this.middle.x, (y - this.y) * this.zoom + this.middle.y];
  }
  toMap(x: number, y: number): [number, number] {
    return [(x - this.middle.x) / this.zoom + this.x, (y - this.middle.y) / this.zoom + this.y];
  }
  lookAt(x: number, y: number): void {
    this.x = clamp(x, this.bounds.left, this.bounds.right);
    this.y = clamp(y, this.bounds.top, this.bounds.bottom);
  }
  move(dx: number, dy: number): void {
    this.lookAt(this.x - dx / this.zoom, this.y - dy / this.zoom);
  }
  zoomAt(factor: number, x: number, y: number): void {
    const [mx, my] = this.toMap(x, y);
    this.zoom = clamp(this.zoom * factor, ZOOM.min, ZOOM.max);
    const [nx, ny] = this.toMap(x, y);
    this.lookAt(this.x + mx - nx, this.y + my - ny);
  }
  travel(x: number, y: number, zoom = this.zoom): void {
    this.halt();
    this.from = { x: this.x, y: this.y, zoom: this.zoom, ms: 0 };
    this.goal = { x, y, zoom };
  }
  throwBy(vx: number, vy: number): void {
    this.speed = { x: vx, y: vy };
  }
  halt(): void {
    this.goal = null;
    this.speed = { x: 0, y: 0 };
  }
  /** Moves by itself for a moment. Returns false when it stands still. */
  advance(ms: number): boolean {
    if (this.goal) {
      const part = Math.min(1, (this.from.ms += ms) / TRAVEL_MS);
      const ease = 1 - (1 - part) ** 3;
      const { goal, from } = this;
      this.zoom = from.zoom + (goal.zoom - from.zoom) * ease;
      this.lookAt(from.x + (goal.x - from.x) * ease, from.y + (goal.y - from.y) * ease);
      if (part === 1) this.goal = null;
      return part < 1;
    }
    if (Math.hypot(this.speed.x, this.speed.y) < GLIDE_STOP) return false;
    this.move(this.speed.x * ms, this.speed.y * ms);
    const keep = Math.exp(-ms / 220);
    this.speed = { x: this.speed.x * keep, y: this.speed.y * keep };
    return true;
  }
}

interface Finger { x: number; y: number }
export class Gestures {
  private fingers = new Map<number, Finger>();
  private start: Finger = { x: 0, y: 0 };
  /** Only a touch that stayed in place, with one finger, is a tap. */
  private tap = false;
  private last = { x: 0, y: 0, t: -9999 };
  private trail: (Finger & { t: number })[] = [];

  /** `onTap` returns whether there was something there. */
  constructor(private readonly cam: Camera, private readonly onTap: (x: number, y: number) => boolean) {}

  down(id: number, x: number, y: number, t: number): void {
    if (this.fingers.size >= 2) return;
    this.cam.halt();
    this.tap = this.fingers.size === 0;
    this.fingers.set(id, { x, y });
    this.start = { x, y };
    this.trail = [{ x, y, t }];
  }
  move(id: number, x: number, y: number, t: number): void {
    const finger = this.fingers.get(id);
    if (!finger) return;
    const other = [...this.fingers].find(([k]) => k !== id)?.[1];
    if (other) {
      const middle = (f: Finger): [number, number] => [(f.x + other.x) / 2, (f.y + other.y) / 2];
      const apart = (f: Finger): number => Math.max(20, Math.hypot(f.x - other.x, f.y - other.y));
      const [ax, ay] = middle(finger);
      const [bx, by] = middle({ x, y });
      this.cam.move(bx - ax, by - ay);
      this.cam.zoomAt(apart({ x, y }) / apart(finger), bx, by);
    } else {
      if (this.tap && Math.hypot(x - this.start.x, y - this.start.y) < TAP_PX) return;
      this.tap = false;
      this.cam.move(x - finger.x, y - finger.y);
      this.trail = [...this.trail.filter((p) => t - p.t < 90), { x, y, t }];
    }
    this.fingers.set(id, { x, y });
  }
  up(id: number, x: number, y: number, t: number): void {
    if (!this.fingers.delete(id)) return;
    if (this.fingers.size) {
      this.trail = [];
      return;
    }
    if (!this.tap) {
      const first = this.trail.find((p) => t - p.t < 90);
      if (first && t > first.t) this.cam.throwBy((x - first.x) / (t - first.t), (y - first.y) / (t - first.t));
      return;
    }
    this.tap = false;
    if (this.onTap(x, y)) {
      this.last.t = -9999;
      return;
    }
    if (t - this.last.t < DOUBLE_MS && Math.hypot(x - this.last.x, y - this.last.y) < DOUBLE_PX) {
      const [mx, my] = this.cam.toMap(x, y);
      if (this.cam.zoom < (1 + ZOOM.double) / 2) this.cam.travel(mx, my, ZOOM.double);
      else this.cam.travel(mx, my, 1);
      this.last.t = -9999;
    } else this.last = { x, y, t };
  }
  cancel(): void {
    this.fingers.clear();
    this.tap = false;
    this.trail = [];
  }
}
