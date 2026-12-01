import { describe, expect, it } from 'vitest';
import { bitmapToPicks, firstWrongLeg, picksToBitmap } from './bitmap';
import type { Side } from './types';

describe('pick bitmap', () => {
  it('round-trips every pattern for a four-leg pool', () => {
    for (let mask = 0; mask < 16; mask += 1) {
      const picks = bitmapToPicks(mask, 4);
      expect(picksToBitmap(picks)).toBe(mask);
    }
  });

  it('round-trips 32 legs including the sign bit', () => {
    const picks: Side[] = Array.from({ length: 32 }, (_, index) => (index % 3 === 0 ? 'YES' : 'NO'));
    const bitmap = picksToBitmap(picks);
    expect(bitmap).toBeGreaterThanOrEqual(0);
    expect(bitmapToPicks(bitmap, 32)).toEqual(picks);
  });

  it('maps YES to 1 and NO to 0 in leg order', () => {
    expect(picksToBitmap(['YES', 'NO', 'YES'])).toBe(0b101);
    expect(bitmapToPicks(0b101, 3)).toEqual(['YES', 'NO', 'YES']);
  });

  it('rejects pools wider than the on-chain u32', () => {
    expect(() => picksToBitmap(Array(33).fill('YES'))).toThrow(/32/);
  });

  it('reports the first wrong leg', () => {
    expect(firstWrongLeg(['YES', 'NO', 'YES'], ['YES', 'NO', 'YES'])).toBe(-1);
    expect(firstWrongLeg(['YES', 'NO', 'YES'], ['NO', 'NO', 'YES'])).toBe(0);
    expect(firstWrongLeg(['YES', 'NO', 'YES'], ['YES', 'YES', 'YES'])).toBe(1);
  });

  it('refuses mismatched lengths rather than guessing', () => {
    expect(() => firstWrongLeg(['YES'], ['YES', 'NO'])).toThrow(/lengths/);
  });
});
