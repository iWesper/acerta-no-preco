import { describe, expect, it } from 'vitest';
import { footprint, openness } from './occlusion';

/** A flat square facing up, at a height. */
const plate = (y: number, r: number) => [-r, y, -r, -r, y, r, r, y, r, r, y, -r];
const SQUARE = [0, 1, 2, 0, 2, 3];

describe('openness', () => {
  it('leaves a surface with nothing over it in the light', () => {
    const open = openness(plate(0, 1), [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], SQUARE);
    expect(Math.min(...open)).toBe(1);
  });
  it('darkens what is under a roof', () => {
    // A floor, and just above it a lid over half of it, on the left.
    const lid = [-1, 0.12, -1, -1, 0.12, 1, 0, 0.12, 1, 0, 0.12, -1];
    const up = Array.from({ length: 8 }, () => [0, 1, 0]).flat();
    const open = openness([...plate(0, 1), ...lid], up, [...SQUARE, ...SQUARE.map((i) => i + 4)]);
    expect(open[0]).toBeLessThan(0.8);
    expect(open[2]).toBe(1);
    expect(open[5]).toBe(1);
  });
});

describe('footprint', () => {
  const at = (map: Uint8Array, x: number, z: number) => map[Math.floor(((2 - z) / 4) * 32) * 32 + Math.floor(((x + 2) / 4) * 32)];
  it('is dark under the model and clear away from it', () => {
    const map = footprint(plate(0, 0.8), SQUARE, 32, 2);
    expect(at(map, 0, 0)).toBeGreaterThan(180);
    expect(at(map, 1.8, 1.8)).toBe(0);
  });
  it('is fainter the higher the model hangs', () => {
    expect(at(footprint(plate(1, 0.8), SQUARE, 32, 2), 0, 0)).toBeLessThan(at(footprint(plate(0, 0.8), SQUARE, 32, 2), 0, 0) / 2);
  });
  it('falls on the right side', () => {
    const map = footprint([0.8, 0, 0.8, 0.8, 0, 1.4, 1.4, 0, 1.4, 1.4, 0, 0.8], SQUARE, 32, 2);
    expect(at(map, 1.1, 1.1)).toBeGreaterThan(at(map, 1.1, -1.1));
  });
});
