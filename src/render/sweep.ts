const TURN = Math.PI * 2;
const TURN_MS = 4000;
/** Longest step we animate: after a pause the sweep continues instead of jumping. */
const MAX_STEP_MS = 100;

/** Moves the sweep forward. Angles are radians in [0, 2π). */
export function advanceSweep(angle: number, dtMs: number): number {
  const step = Math.min(Math.max(dtMs, 0), MAX_STEP_MS);
  return (angle + (step / TURN_MS) * TURN) % TURN;
}

/** Brightness of an echo at `target`: 1 as the sweep passes, fading over one turn. */
export function echoAlpha(sweep: number, target: number): number {
  const behind = (((sweep - target) % TURN) + TURN) % TURN;
  return (1 - behind / TURN) ** 2;
}
