/**
 * A stand-in for a person at the booth, used by the browser check and the soak. It presses real buttons with real
 * mouse, touch and key events, but it reads the answer out of the game's test window, so its scores say nothing about
 * how well people play.
 */
import { setTimeout as sleep } from 'node:timers/promises';

/** Where the named runner is at this moment, worked out in the page by the game's own code. */
const TRUTH = `(async () => {
  const { runnerAt, SEEN } = await import('./src/core/layout.js');
  const { session } = lastSeen.kiosk;
  const round = session.layout.rounds[session.round];
  return runnerAt(round.runners[round.target], SEEN + session.clock);
})()`;

/** What must be true of a machine that is ready for the next person. */
const LEFTOVERS = `(() => {
  const { kiosk } = lastSeen;
  const shown = (id) => !document.getElementById(id).hidden;
  return [
    kiosk.screen !== 'attract' && 'not on the attract screen',
    kiosk.name && 'a name is still typed',
    kiosk.refused && 'a refusal is still showing',
    kiosk.summary && 'a result is still held',
    kiosk.saved && 'a saved score is still marked',
    !kiosk.demo && 'the demonstration is not running',
    kiosk.session.score && 'a score is still held',
    ...['result', 'board', 'warning'].map((id) => shown(id) && id + ' is still showing'),
    !shown('attract') && 'the attract screen is hidden',
    getComputedStyle(document.getElementById('hud')).display !== 'none' && 'the round and score are still showing',
    document.activeElement !== document.body && 'something still has the focus',
  ].filter(Boolean);
})()`;

export class Robot {
  /**
   * @param {import('./chrome.js').Page} page
   * @param {{touch?: boolean}} [options]
   */
  constructor(page, { touch = false } = {}) {
    this.page = page;
    this.touch = touch;
  }

  /**
   * A tap at a place on the 1920 x 1080 stage.
   * @param {number} x
   * @param {number} y
   */
  async tap(x, y) {
    const box = await this.page.run(`(() => {
      const { left, top, width } = document.getElementById('stage').getBoundingClientRect();
      return { left, top, scale: width / 1920 };
    })()`);
    const at = /** @type {const} */ ([box.left + x * box.scale, box.top + y * box.scale]);
    await (this.touch ? this.page.touch(...at) : this.page.click(...at));
  }

  /**
   * Presses something on the page, in the middle.
   * @param {string} selector
   */
  async press(selector) {
    const [x, y] = await this.page.run(`(() => {
      const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return [box.left + box.width / 2, box.top + box.height / 2];
    })()`);
    await (this.touch ? this.page.touch(x, y) : this.page.click(x, y));
  }

  /** @param {string} screen */
  arrive(screen, seconds = 30) {
    return this.page.until(`lastSeen.kiosk.screen === '${screen}'`, seconds);
  }

  async start() {
    await this.arrive('attract');
    await this.press('#play');
    await this.arrive('play', 5);
  }

  /**
   * Waits for a round to go under cloud, then calls it.
   * @param {number} round
   * @param {{after?: number, off?: {x: number, y: number}}} [how] seconds to wait, and how far off to call
   */
  async call(round, { after = 1.5, off = { x: 0, y: 0 } } = {}) {
    await this.page.until(`(() => {
      const { screen, session } = lastSeen.kiosk;
      return screen !== 'play' || session.round > ${round}
        || (session.round === ${round} && session.phase === 'cover' && session.clock >= ${after});
    })()`);
    const { x, y } = await this.page.run(TRUTH);
    await this.tap(Math.min(1900, Math.max(20, x + off.x)), Math.min(1060, Math.max(20, y + off.y)));
  }

  /**
   * Types a name on the screen's own keys.
   * @param {string} name
   */
  async spell(name) {
    await this.page.until('lastSeen.kiosk.shown > 0.5');
    for (const letter of name) await this.press(`#keys button:nth-child(${letter.charCodeAt(0) - 64})`);
    await sleep(40);
  }

  /** @returns {Promise<string[]>} */
  async leftovers() {
    await this.arrive('attract');
    await sleep(40);
    return this.page.run(LEFTOVERS);
  }
}
