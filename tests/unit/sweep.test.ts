import { describe, expect, it } from 'vitest';
import { advanceSweep, echoAlpha } from '../../src/render/sweep';

describe('advanceSweep', () => {
  it('makes one turn in 4 seconds', () => {
    expect(advanceSweep(0, 100)).toBeCloseTo(Math.PI / 20);
  });
  it('wraps inside one turn', () => {
    const angle = advanceSweep(2 * Math.PI - 0.01, 100);
    expect(angle).toBeGreaterThanOrEqual(0);
    expect(angle).toBeLessThan(2 * Math.PI);
  });
  it('does not jump after a long time in the background', () => {
    expect(advanceSweep(1, 3_600_000)).toBeCloseTo(1 + Math.PI / 20);
  });
  it('ignores a clock that moved backwards', () => {
    expect(advanceSweep(1, -50)).toBe(1);
  });
});

describe('echoAlpha', () => {
  it('is brightest as the sweep passes, then fades', () => {
    expect(echoAlpha(1, 1)).toBe(1);
    expect(echoAlpha(2, 1)).toBeLessThan(echoAlpha(1.5, 1));
  });
  it('stays between 0 and 1, also across the wrap', () => {
    for (let a = 0; a < 6.28; a += 0.1) {
      const alpha = echoAlpha(a, 6);
      expect(alpha).toBeGreaterThanOrEqual(0);
      expect(alpha).toBeLessThanOrEqual(1);
    }
    expect(echoAlpha(0.1, 6.2)).toBeGreaterThan(0.8);
  });
});
