/** Frames looked at before deciding, and frames let go by after a change. */
const WINDOW = 45;
const SKIP = 12;
/** Slower than this on average (ms), the picture gets smaller. 60 fps is 16.7. */
const SLOW = 23;

/**
 * Keeps the show smooth on a slow laptop: when frames take too long, it lowers the
 * resolution of the 3D picture one step at a time. If a step doesn't help (the screen
 * itself is slow, or the laptop is saving battery), it goes back and leaves it alone.
 */
export class Quality {
  private steps: number[];
  private at = 0;
  private skip = SKIP;
  private sum = 0;
  private count = 0;
  /** The average before the last step down, to tell whether it helped. */
  private before: number | null = null;
  private settled = false;

  constructor(best: number) {
    this.steps = [best, best * 0.75, best * 0.5].filter((r, i) => i === 0 || r >= 0.7);
  }

  /** Pixels drawn per CSS pixel. */
  get ratio(): number {
    return this.steps[this.at];
  }

  /** Takes the time between two frames in a row, and says whether the ratio changed. */
  sample(ms: number): boolean {
    // A pause (another tab, a stall while something loads) says nothing about drawing.
    if (this.settled || ms > 250) return false;
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    this.sum += ms;
    if (++this.count < WINDOW) return false;
    const average = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    if (this.before !== null && average > this.before * 0.92) {
      this.settled = true;
      this.at--;
      return true;
    }
    this.before = null;
    if (average <= SLOW || this.at === this.steps.length - 1) return false;
    this.before = average;
    this.at++;
    this.skip = SKIP;
    return true;
  }
}
