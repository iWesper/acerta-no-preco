import { describe, expect, it } from 'vitest';
import { Quality } from './quality';

/** Feeds frames that take `ms(ratio)` each, and returns the ratios it went through. */
function play(q: Quality, ms: (ratio: number) => number, frames = 600): number[] {
  const seen = [q.ratio];
  for (let i = 0; i < frames; i++) if (q.sample(ms(q.ratio))) seen.push(q.ratio);
  return seen;
}

describe('Quality', () => {
  it('leaves a fast laptop at full resolution', () => {
    expect(play(new Quality(2), () => 16.7)).toEqual([2]);
  });
  it('steps down until the frames are quick enough, and no further', () => {
    expect(play(new Quality(2), (r) => 12 * r * r)).toEqual([2, 1.5, 1]);
    expect(play(new Quality(2), (r) => 8 * r * r)).toEqual([2, 1.5]);
  });
  it('goes back when a smaller picture does not help, and stays there', () => {
    expect(play(new Quality(2), () => 33.3)).toEqual([2, 1.5, 2]);
  });
  it('never goes below what still reads from the back of the room', () => {
    expect(play(new Quality(1), (r) => 90 * r)).toEqual([1, 0.75]);
  });
  it('ignores a pause', () => {
    const q = new Quality(2);
    expect(play(q, () => 5000)).toEqual([2]);
  });
});
