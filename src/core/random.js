/**
 * Small seeded generator (mulberry32). The same seed always gives the same layouts,
 * which is what makes the fairness and policy tests repeatable.
 */
export class Random {
  /** @param {number} seed any integer */
  constructor(seed) {
    this.state = seed >>> 0;
  }

  /** @returns {number} in [0, 1) */
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * @param {number} low
   * @param {number} high
   */
  between(low, high) {
    return low + (high - low) * this.next();
  }

  /**
   * @param {number} count
   * @returns {number} integer in [0, count)
   */
  index(count) {
    return Math.floor(this.next() * count);
  }

  /** @returns {1 | -1} */
  sign() {
    return this.next() < 0.5 ? -1 : 1;
  }

  /** Normal deviate, for the simulated players. */
  normal(mean = 0, deviation = 1) {
    const u = 1 - this.next();
    const v = this.next();
    return mean + deviation * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /**
   * @template T
   * @param {readonly T[]} items
   * @returns {T[]} shuffled copy
   */
  shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.index(i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
}
