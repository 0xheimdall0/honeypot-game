import { Application, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { advanceSweep, echoAlpha } from './sweep';

const VOID = 0x03070b;
const MINE = 0xd3e9f7;
const TRAIL = 1.9; // radians of light left behind the sweep
const RING_GAP = 74;

/** Angle, distance and number of sides of the things the sweep finds. */
const ECHOES = [
  { angle: 0.55, distance: 118, sides: 3 },
  { angle: 2.7, distance: 152, sides: 4 },
  { angle: 3.95, distance: 205, sides: 6 },
  { angle: 4.75, distance: 338, sides: 3 },
  { angle: 5.35, distance: 246, sides: 5 },
] as const;

/** The fading light behind the sweep. A little noise hides banding on black. */
function trailTexture(): Texture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - size / 2;
      const dy = y + 0.5 - size / 2;
      const behind = (Math.PI * 2 - Math.atan2(dy, dx)) % (Math.PI * 2);
      const reach = Math.max(0, 1 - Math.hypot(dx, dy) / (size / 2));
      const light = behind < TRAIL ? (1 - behind / TRAIL) ** 2.2 * reach ** 0.6 * 62 : 0;
      const i = (y * size + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 255; // white here, tinted by the sprite: no color rounding
      image.data[i + 3] = light > 0 ? light + Math.random() : 0;
    }
  }
  context.putImageData(image, 0, 0);
  return Texture.from(canvas);
}

export async function mountRadar(host: HTMLElement, opts: { reducedMotion: MediaQueryList }): Promise<void> {
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: VOID,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio, 3),
  });
  host.append(app.canvas);

  const field = new Container();
  const rings = new Graphics();
  const trail = new Sprite(trailTexture());
  trail.anchor.set(0.5);
  trail.tint = MINE;
  const beam = new Graphics();
  const sweep = new Container();
  sweep.addChild(trail, beam);
  const core = new Graphics().circle(0, 0, 13).stroke({ width: 1.5, color: MINE }).circle(0, 0, 4).fill(MINE);
  const echoes = ECHOES.map(({ angle, distance, sides }) => {
    const mark = new Graphics().regularPoly(0, 0, 9, sides).stroke({ width: 1.5, color: MINE });
    mark.position.set(Math.cos(angle) * distance, Math.sin(angle) * distance);
    return { mark, angle };
  });
  field.addChild(rings, sweep, ...echoes.map((e) => e.mark), core);
  app.stage.addChild(field);

  const layout = (): void => {
    const { width, height } = app.screen;
    const centerY = height * 0.64; // the Core sits low, near the thumb
    const reach = Math.hypot(width / 2, centerY);
    field.position.set(width / 2, centerY);
    trail.width = trail.height = reach * 2;
    beam.clear().moveTo(18, 0).lineTo(reach, 0).stroke({ width: 1.5, color: MINE, alpha: 0.8 });
    rings.clear();
    for (let r = RING_GAP; r < reach; r += RING_GAP) {
      rings.circle(0, 0, r).stroke({ width: 1, color: MINE, alpha: 0.2 * (1 - r / reach) + 0.04 });
    }
  };
  app.renderer.on('resize', layout);
  layout();

  let angle = -Math.PI / 3 + Math.PI * 2;
  const show = (): void => {
    sweep.rotation = angle;
    for (const echo of echoes) echo.mark.alpha = opts.reducedMotion.matches ? 0.7 : echoAlpha(angle, echo.angle);
    host.dataset['angle'] = angle.toFixed(4);
  };
  show();
  opts.reducedMotion.addEventListener('change', show);

  app.ticker.add(() => {
    if (opts.reducedMotion.matches) return;
    angle = advanceSweep(angle, app.ticker.elapsedMS);
    show();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) app.ticker.stop();
    else app.ticker.start();
  });
}
