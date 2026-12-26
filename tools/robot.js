/**
 * A stand-in for a person at the booth, used by the browser check and the soak. It presses real buttons with real
 * mouse, touch and key events, but it reads the answer out of the game's test window, so its scores say nothing about
 * how well people play.
 */
import { setTimeout as sleep } from 'node:timers/promises';

/** Where the named runner is at this moment, worked out in the page by the game's own code; null if it is too late to call. */
const TRUTH = `(async () => {
  const { runnerAt, SEEN } = await import('./src/core/layout.js');
  const { screen, session } = lastToKnow.kiosk;
  if (screen !== 'play' || session.phase !== 'cover') return null;
  const round = session.layout.rounds[session.round];
  return runnerAt(round.runners[round.target], SEEN + session.clock);
})()`;

/** The same in a game for two. */
const TRUTH_FOR_TWO = `(async () => {
  const { runnerAt, SEEN } = await import('./src/core/layout.js');
  const { screen, duel } = lastToKnow.kiosk;
  if (screen !== 'duel' || duel.phase !== 'cover') return null;
  const round = duel.layout.rounds[duel.round];
  return runnerAt(round.runners[round.target], SEEN + duel.hidden + duel.clock);
})()`;

/** What must be true of a machine that is ready for the next person. */
const LEFTOVERS = `(() => {
  const { kiosk } = lastToKnow;
  const shown = (id) => !document.getElementById(id).hidden;
  return [
    kiosk.screen !== 'attract' && 'not on the attract screen',
    kiosk.name && 'a name is still typed',
    kiosk.refused && 'a refusal is still showing',
    kiosk.summary && 'a result is still held',
    kiosk.saved && 'a saved score is still marked',
    (kiosk.duel || kiosk.winner) && 'a game for two is still held',
    !kiosk.demo && 'the demonstration is not running',
    ...['result', 'board', 'winner', 'warning', 'turn', 'both', 'plates', 'verdict'].map((id) => shown(id) && id + ' is still showing'),
    !shown('attract') && 'the attract screen is hidden',
    getComputedStyle(document.getElementById('hud')).display !== 'none' && 'the round and score are still showing',
    document.activeElement !== document.body && 'something still has the focus',
  ].filter(Boolean);
})()`;

export class Robot {
  /**
   * @param {import('./chrome.js').Page} page
   * @param {{touch?: boolean, speed?: number}} [options] speed: how fast the game's clock runs
   */
  constructor(page, { touch = false, speed = 1 } = {}) {
    this.page = page;
    this.touch = touch;
    this.speed = speed;
    this.touched = performance.now();
  }

  /** Seconds of the game's clock since the robot last touched the screen, by the robot's own watch. */
  get silence() {
    return ((performance.now() - this.touched) / 1000) * this.speed;
  }

  /**
   * Waits for something the game does in its own time, with a few seconds on top for the browser.
   * @param {string} expression
   * @param {number} seconds of the game's clock
   */
  wait(expression, seconds) {
    return this.page.until(expression, seconds / this.speed + 10);
  }

  /**
   * A tap at a place on the court, wherever the page has put it.
   * @param {number} x
   * @param {number} y
   */
  async tap(x, y) {
    const at = await this.page.run(`(async () => {
      const { toSheet } = await import('./src/view/frame.js');
      const { frame } = lastToKnow;
      const spot = toSheet(frame.court, { x: ${x}, y: ${y} });
      return { x: frame.left + spot.x * frame.scale, y: frame.top + spot.y * frame.scale };
    })()`);
    this.touched = performance.now();
    await (this.touch ? this.page.touch(at.x, at.y) : this.page.click(at.x, at.y));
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
    this.touched = performance.now();
    await (this.touch ? this.page.touch(x, y) : this.page.click(x, y));
  }

  /**
   * @param {string} screen
   * @param {number} [seconds] of the game's clock; a walk-off takes up to 38
   */
  arrive(screen, seconds = 45) {
    return this.wait(`lastToKnow.kiosk.screen === '${screen}'`, seconds);
  }

  /** @param {boolean} [two] a game for two */
  async start(two = false) {
    await this.arrive('attract');
    // Straight after "Next player" the page still carries the last screen's mark for a frame, so ask the game as well.
    await this.settled();
    await this.press(two ? '#pair' : '#play');
    await this.arrive(two ? 'duel' : 'play', 1);
  }

  /**
   * Waits for a round to go under cloud, then calls it.
   * @param {number} round
   * @param {{after?: number, off?: {x: number, y: number}}} [how] seconds to wait, and how far off to call
   */
  async call(round, { after = 1.5, off = { x: 0, y: 0 } } = {}) {
    await this.wait(`(() => {
      const { screen, session } = lastToKnow.kiosk;
      return screen !== 'play' || session.round > ${round}
        || (session.round === ${round} && session.phase === 'cover' && session.clock >= ${after});
    })()`, 90);
    // When the clock runs fast the clouds can clear before the robot moves. A tap then would land on whatever came next.
    const truth = await this.page.run(TRUTH);
    return this.aimAt(truth, off);
  }

  /**
   * One call in a game for two: calls are counted from 0 to 7, in the order they are made.
   * @param {number} number
   * @param {{after?: number, off?: {x: number, y: number}}} [how]
   */
  async callForTwo(number, { after = 1.5, off = { x: 0, y: 0 } } = {}) {
    await this.wait(`(() => {
      const { screen, duel } = lastToKnow.kiosk;
      return screen !== 'duel' || duel.calls.length > ${number}
        || (duel.calls.length === ${number} && duel.phase === 'cover' && duel.clock >= ${after});
    })()`, 60);
    if (await this.page.run(`lastToKnow.kiosk.duel?.calls.length !== ${number}`)) return null;
    return this.aimAt(await this.page.run(TRUTH_FOR_TWO), off);
  }

  /**
   * @param {{x: number, y: number} | null} truth
   * @param {{x: number, y: number}} off
   */
  async aimAt(truth, off) {
    if (!truth) return null;
    const aim = { x: Math.min(1880, Math.max(40, truth.x + off.x)), y: Math.min(1050, Math.max(160, truth.y + off.y)) };
    await this.tap(aim.x, aim.y);
    return aim;
  }

  /** Waits until a new screen takes presses: for its first moment the game ignores them, so a stray tap does nothing. */
  settled() {
    return this.wait(`lastToKnow.kiosk.shown > 0.5 && document.getElementById('stage').dataset.settled === 'yes'`, 5);
  }

  /**
   * Types a name on the screen's own keys.
   * @param {string} name
   */
  async spell(name) {
    await this.settled();
    for (const letter of name) await this.press(`#keys button:nth-child(${letter.charCodeAt(0) - 64})`);
    await sleep(40);
  }

  /** @returns {Promise<string[]>} */
  async leftovers() {
    await this.arrive('attract');
    // What is on the page is drawn a frame after the game has moved on, and a frame can take a while on a busy computer.
    await this.page.run('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
    return this.page.run(LEFTOVERS);
  }
}
