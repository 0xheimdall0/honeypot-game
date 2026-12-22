import { describe, expect, it } from 'vitest';
import { Camera, Gestures, ZOOM } from '../../src/app/pan';

const make = () => {
  const cam = new Camera();
  cam.setView(400, 800, 100, 200); // the free area is 500 high, its middle at 200, 350
  cam.setBounds({ left: -500, right: 500, top: -500, bottom: 500 });
  const taps: [number, number][] = [];
  const g = new Gestures(cam, (x, y) => {
    taps.push([Math.round(x), Math.round(y)]);
    return false;
  });
  return { cam, g, taps };
};
const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 6));

describe('camera', () => {
  it('turns map points into screen points and back', () => {
    const { cam } = make();
    near(cam.toScreen(0, 0), [200, 350]);
    cam.lookAt(50, -100);
    cam.zoom = 1.4;
    near(cam.toMap(...cam.toScreen(33, 44)), [33, 44]);
  });
  it('never leaves the known map, and zooms within limits', () => {
    const { cam } = make();
    cam.lookAt(9999, -9999);
    expect([cam.x, cam.y]).toEqual([500, -500]);
    cam.zoomAt(100, 200, 350);
    expect(cam.zoom).toBe(ZOOM.max);
    cam.zoomAt(0.0001, 200, 350);
    expect(cam.zoom).toBe(ZOOM.min);
  });
  it('zooms around the finger', () => {
    const { cam } = make();
    const before = cam.toMap(300, 500);
    cam.zoomAt(1.3, 300, 500);
    near(cam.toMap(300, 500), before);
  });
});
describe('gestures', () => {
  it('a drag moves the map with the finger, and is not a tap', () => {
    const { cam, g, taps } = make();
    const grabbed = cam.toMap(100, 300);
    g.down(1, 100, 300, 0);
    g.move(1, 160, 340, 50);
    near(cam.toMap(160, 340), grabbed);
    g.up(1, 160, 340, 60);
    expect(taps).toEqual([]);
  });
  it('a drag that returns to its start is still not a tap', () => {
    const { g, taps } = make();
    g.down(1, 100, 300, 0);
    g.move(1, 160, 340, 50);
    g.move(1, 100, 300, 90);
    g.up(1, 100, 300, 100);
    expect(taps).toEqual([]);
  });
  it('a short touch is a tap, a little trembling included', () => {
    const { g, taps } = make();
    g.down(1, 100, 300, 0);
    g.move(1, 103, 302, 30);
    g.up(1, 103, 302, 60);
    expect(taps).toEqual([[103, 302]]);
  });
  it('two fingers zoom around their middle, and lifting them one by one taps nothing', () => {
    const { cam, g, taps } = make();
    const middle = cam.toMap(200, 350);
    g.down(1, 150, 350, 0);
    g.down(2, 250, 350, 5);
    g.move(1, 125, 350, 30);
    g.move(2, 275, 350, 30);
    expect(cam.zoom).toBeCloseTo(1.5);
    near(cam.toMap(200, 350), middle);
    g.up(2, 275, 350, 60);
    g.up(1, 125, 350, 70);
    expect(taps).toEqual([]);
  });
  it('goes on dragging with the finger that stays after a pinch, without a jump', () => {
    const { cam, g } = make();
    g.down(1, 150, 350, 0);
    g.down(2, 250, 350, 5);
    g.up(2, 250, 350, 60);
    const x = cam.x;
    g.move(1, 150, 350, 80);
    expect(cam.x).toBeCloseTo(x);
    g.move(1, 170, 350, 90);
    expect(cam.x).toBeCloseTo(x - 20);
  });
  it('a third finger, or a finger it never saw, changes nothing', () => {
    const { cam, g, taps } = make();
    g.down(1, 150, 350, 0);
    g.down(2, 250, 350, 5);
    g.down(3, 300, 600, 6);
    g.move(3, 10, 10, 8);
    g.move(9, 10, 10, 8);
    g.up(9, 10, 10, 9);
    expect([cam.zoom, cam.x, taps.length]).toEqual([1, 0, 0]);
  });
  it('tapping the empty map twice zooms in, then out', () => {
    const { cam, g } = make();
    const twice = (t: number) => [0, 150].forEach((d) => { g.down(1, 200, 350, t + d); g.up(1, 200, 350, t + d + 40); });
    twice(0);
    expect(cam.goal?.zoom).toBeCloseTo(1.6);
    while (cam.advance(50));
    twice(2000);
    expect(cam.goal?.zoom).toBeCloseTo(1);
  });
  it('a cancelled touch does nothing and is forgotten', () => {
    const { g, taps, cam } = make();
    g.down(1, 100, 300, 0);
    g.cancel();
    g.move(1, 300, 300, 20);
    g.up(1, 300, 300, 30);
    expect([taps.length, cam.x]).toEqual([0, 0]);
  });
  it('keeps gliding a little after a quick drag, then stands still', () => {
    const { cam, g } = make();
    g.down(1, 300, 300, 0);
    for (let i = 1; i <= 5; i++) g.move(1, 300 - i * 12, 300, i * 16);
    const x = cam.x;
    g.up(1, 240, 300, 84);
    let ms = 0;
    while (cam.advance(16) && ms < 5000) ms += 16;
    expect(cam.x).toBeGreaterThan(x + 10);
    expect(ms).toBeLessThan(2000);
  });
});
