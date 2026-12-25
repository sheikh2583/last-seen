/** Slower than this, frame after frame, and it is worth drawing less. */
const SLOW_FRAME = 0.024;
/** Seconds each speed is judged over. */
const JUDGED = 1;
/** Seconds after a change that say nothing: the court is being painted again. */
const SETTLING = 0.25;
/** Frames have to get at least this much shorter for the coarser picture to be worth it. */
const WORTH_IT = 0.85;
/** Seconds after which a machine that was slow for a while gets its sharp picture back. */
const FORGIVEN = 300;

/**
 * Decides how finely to draw, from how long frames take. Slow frames make the picture coarser, a step at a time. If the
 * coarsest is no faster, the pixels were not the trouble (a screen that shows 30 pictures a second, a battery saver),
 * and the sharp picture comes back for good.
 */
export class Pace {
  /** @param {number} steps how many levels there are, the finest being 0 */
  constructor(steps) {
    this.steps = steps;
    this.level = 0;
    this.pointless = false;
    this.slowest = 0;
    this.since = 0;
    this.start();
  }

  start() {
    this.time = -SETTLING;
    this.frames = 0;
  }

  /**
   * @param {number} seconds since the frame before
   * @returns {number} the level to draw at from now on
   */
  frame(seconds) {
    this.since += seconds;
    if (this.pointless) return this.level;
    this.time += seconds;
    if (this.time <= 0) return this.level;
    this.frames++;
    if (this.time < JUDGED) return this.level;
    const mean = this.time / this.frames;
    this.start();
    if (mean <= SLOW_FRAME) return this.level;
    if (this.level === 0) this.slowest = mean;
    if (this.level + 1 < this.steps) {
      this.level++;
      this.since = 0;
    } else if (mean > this.slowest * WORTH_IT) {
      this.level = 0;
      this.pointless = true;
    }
    return this.level;
  }

  /** Between players: a slow minute this morning should not leave the picture coarse all day. */
  rest() {
    if (this.level && this.since > FORGIVEN) {
      this.level = 0;
      this.start();
    }
    return this.level;
  }
}
