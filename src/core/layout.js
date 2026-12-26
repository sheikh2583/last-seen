import { FIELD, GLIMPSE_WINDOW, KINDS, ROUNDS, SPEED_JITTER, TIMING } from './config.js';
import { distance, pathLength, pointAt } from './path.js';
import { Random } from './random.js';

/** @typedef {import('./path.js').Point} Point */

/**
 * @typedef {{kind: number, speed: number, start: number, lane: Point[], tower: Point | null}} Runner
 * `lane` runs from one edge of the field to another; `start` is how far along it the runner begins.
 */

/**
 * @typedef {{spec: import('./config.js').RoundSpec, runners: Runner[], target: number, glimpseAt: number | null}} Round
 * `target` indexes `runners`; `glimpseAt` is seconds after the clouds close.
 */

/** @typedef {{seed: number, rounds: Round[]}} Layout */

/** Room kept between two runners when they start and when the clouds close, so they can be told apart. */
const APART = 230;
/** A tower must not sit where a runner starts or where it disappears. */
const TOWER_CLEAR = 130;

/** When a runner reaches its tower, in seconds after the clouds close. */
const TURNING = Object.freeze({ earliest: 0.9, latest: 2.9 });

/** Seconds from the runner setting off to the clouds closing. */
export const SEEN = TIMING.watch + TIMING.closing;

/**
 * @param {Point} p
 * @param {number} margin
 */
function inField(p, margin = 0) {
  return p.x >= FIELD.left + margin && p.x <= FIELD.right - margin
    && p.y >= FIELD.top + margin && p.y <= FIELD.bottom - margin;
}

/**
 * Where a ray from inside the field meets its edge.
 * @param {Point} from
 * @param {number} heading
 * @returns {Point}
 */
export function toEdge(from, heading) {
  const dx = Math.cos(heading);
  const dy = Math.sin(heading);
  const tx = dx > 0 ? (FIELD.right - from.x) / dx : dx < 0 ? (FIELD.left - from.x) / dx : Infinity;
  const ty = dy > 0 ? (FIELD.bottom - from.y) / dy : dy < 0 ? (FIELD.top - from.y) / dy : Infinity;
  const t = Math.min(tx, ty);
  return { x: from.x + dx * t, y: from.y + dy * t };
}

/**
 * One runner on one lane. The runner's whole run stays inside the field, and it always has some lane left
 * in front of it, so the end of a lane never gives the answer away.
 * @param {Random} random
 * @param {import('./config.js').RoundSpec} spec
 * @param {number} kind
 * @returns {Runner | null}
 */
function tryRunner(random, spec, kind) {
  const speed = spec.speed * random.between(1 - SPEED_JITTER, 1 + SPEED_JITTER);
  const run = speed * (SEEN + spec.cover);
  const seen = speed * SEEN;
  const heading = random.sign() > 0 ? 0 : Math.PI;

  const origin = {
    x: random.between(FIELD.left, FIELD.right),
    y: random.between(FIELD.top, FIELD.bottom),
  };

  if (!spec.turn) {
    const first = heading + random.between(-0.36, 0.36);
    const lane = [toEdge(origin, first + Math.PI), toEdge(origin, first)];
    const spare = pathLength(lane) - run;
    if (spare < 90) return null;
    return { kind, speed, lane, start: random.between(45, spare - 45), tower: null };
  }

  // The turn comes after the clouds close: never in view, never too late to matter.
  const { earliest, latest } = spec.turning ?? TURNING;
  const first = random.between(0, Math.PI * 2);
  const beforeTurn = seen + speed * random.between(earliest, latest);
  const bend = random.sign() * random.between(Math.PI * 0.32, Math.PI * 0.62);
  const tower = { x: origin.x + Math.cos(first) * beforeTurn, y: origin.y + Math.sin(first) * beforeTurn };
  const end = {
    x: tower.x + Math.cos(first + bend) * (run - beforeTurn),
    y: tower.y + Math.sin(first + bend) * (run - beforeTurn),
  };
  if (!inField(origin, 45) || !inField(tower, 45) || !inField(end, 45)) return null;
  const back = toEdge(origin, first + Math.PI);
  return { kind, speed, lane: [back, tower, toEdge(tower, first + bend)], start: distance(back, origin), tower };
}

/**
 * @param {Runner} runner
 * @param {number} time seconds since it set off
 * @returns {Point}
 */
export function runnerAt(runner, time) {
  return pointAt(runner.lane, runner.start + runner.speed * time);
}

/**
 * @param {Runner} a
 * @param {Runner[]} others
 */
function canShare(a, others) {
  return others.every((b) => {
    for (const time of [0, SEEN / 2, SEEN]) {
      if (distance(runnerAt(a, time), runnerAt(b, time)) < APART) return false;
    }
    if (a.tower && b.tower && distance(a.tower, b.tower) < APART) return false;
    for (const [one, two] of [[a, b], [b, a]]) {
      if (!one.tower) continue;
      if (distance(one.tower, runnerAt(two, 0)) < TOWER_CLEAR) return false;
      if (distance(one.tower, runnerAt(two, SEEN)) < TOWER_CLEAR) return false;
    }
    return true;
  });
}

/**
 * @param {Random} random
 * @param {import('./config.js').RoundSpec} spec
 * @param {number | null} glimpseAt
 * @returns {Round}
 */
export function createRound(random, spec, glimpseAt) {
  const kinds = random.shuffle(KINDS.map((_, index) => index)).slice(0, spec.runners);
  while (true) {
    /** @type {Runner[]} */
    const runners = [];
    for (const kind of kinds) {
      for (let tries = 0; tries < 400; tries++) {
        const runner = tryRunner(random, spec, kind);
        if (runner && canShare(runner, runners)) {
          runners.push(runner);
          break;
        }
      }
    }
    if (runners.length < kinds.length) continue;
    return { spec, runners, target: random.index(runners.length), glimpseAt };
  }
}

/**
 * One glimpse from each part of the window, in shuffled order. Any one glimpse can come at any time, but no
 * player gets four early ones while the next gets four late ones.
 * @param {Random} random
 * @param {number} count
 */
function glimpseTimes(random, count) {
  const { earliest, latest } = GLIMPSE_WINDOW;
  const parts = random.shuffle(Array.from({ length: count }, (_, part) => part));
  return parts.map((part) => earliest + (latest - earliest) * ((part + random.next()) / count));
}

/**
 * @param {number} seed
 * @returns {Layout}
 */
export function createLayout(seed) {
  const random = new Random(seed);
  const times = glimpseTimes(random, ROUNDS.filter((spec) => spec.glimpse).length);
  return {
    seed,
    rounds: ROUNDS.map((spec) => createRound(random, spec, spec.glimpse ? times.pop() ?? null : null)),
  };
}
