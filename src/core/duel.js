import { DUEL, DUEL_ROUNDS, TIMING } from './config.js';
import { createRound, runnerAt, SEEN } from './layout.js';
import { distance } from './path.js';
import { Random } from './random.js';
import { gradeFor, multiplierAt, pointsFor } from './scoring.js';

/**
 * Two people, one screen, the same runners: four rounds, two calls in each. Like a play for one it has no clock of its
 * own, and every change returns a new state.
 *
 * intro -> watch -> closing -> cover (first call) -> change -> cover (second call) -> hold -> reveal -> next round
 *
 * At the end of `change` the runner shows itself for a moment and the second player's time starts from nothing. So
 * the second call is as hard as the first, and copying the first is no use: everyone has just seen where the runner is.
 */

/** @typedef {0 | 1} Seat player 1 or player 2 */

/** @typedef {'intro' | 'watch' | 'closing' | 'cover' | 'change' | 'hold' | 'reveal' | 'done'} DuelPhase */

/**
 * @typedef {object} DuelCall
 * @property {Seat} seat
 * @property {import('./session.js').Call | null} call
 * @property {number} at seconds after the clouds closed
 * @property {import('./path.js').Point} truth
 * @property {number | null} miss px, null when no call was made
 * @property {number} multiplier
 * @property {number} points
 * @property {{id: import('./scoring.js').GradeId, word: string}} grade
 */

/**
 * @typedef {object} Duel
 * @property {import('./layout.js').Layout} layout
 * @property {number} round
 * @property {DuelPhase} phase
 * @property {number} clock seconds into the phase
 * @property {number} hidden seconds the clouds had been closed when this phase began
 * @property {number} holdFor
 * @property {readonly DuelCall[]} calls two a round, in the order they were made
 */

/**
 * @typedef {object} DuelResult
 * @property {[number, number]} scores
 * @property {Seat | null} winner null is a draw
 * @property {number} lead points between them
 * @property {boolean} byDistance level on points, and settled by who was closer overall
 * @property {{seat: Seat, miss: number} | null} closest
 */

/** The changing of places, with the look at the runner that ends it. */
export const CHANGE = DUEL.change + TIMING.glimpse;

/** What a missing call counts for when players are level on points, in px: further off than any call can be. */
const NO_CALL = 2500;

/**
 * @param {number} seed
 * @returns {import('./layout.js').Layout}
 */
export function createDuelLayout(seed) {
  const random = new Random(seed ^ 0xd0e1);
  return { seed, rounds: DUEL_ROUNDS.map((spec) => createRound(random, spec, null)) };
}

/**
 * @param {import('./layout.js').Layout} layout
 * @returns {Duel}
 */
export function createDuel(layout) {
  return { layout, round: 0, phase: 'intro', clock: 0, hidden: 0, holdFor: TIMING.hold, calls: [] };
}

/**
 * Who calls first changes every round.
 * @param {number} round
 * @returns {Seat}
 */
export const firstIn = (round) => (round % 2 ? 1 : 0);

/**
 * @param {Seat} seat
 * @returns {Seat}
 */
export const other = (seat) => (seat ? 0 : 1);

/** The calls of the round being played. @param {Duel} duel */
export const callsIn = (duel) => duel.calls.slice(duel.round * 2);

/**
 * Whose call is next, or null once both are in.
 * @param {Duel} duel
 * @returns {Seat | null}
 */
export function upNext(duel) {
  const first = firstIn(duel.round);
  return [first, other(first)][callsIn(duel).length] ?? null;
}

/**
 * @param {Duel} duel
 * @returns {number} seconds
 */
export function duelPhaseLength({ phase, holdFor }) {
  switch (phase) {
    case 'intro':
      return DUEL.intro;
    case 'watch':
      return TIMING.watch;
    case 'closing':
      return TIMING.closing;
    case 'cover':
      return DUEL.turn;
    case 'change':
      return CHANGE;
    case 'hold':
      return holdFor;
    case 'reveal':
      return DUEL.reveal;
    default:
      return Infinity;
  }
}

/**
 * @param {Duel} duel
 * @param {import('./session.js').Call | null} call
 * @param {boolean} crowd
 * @returns {Duel}
 */
function lock(duel, call, crowd) {
  const seat = upNext(duel);
  if (seat === null) return duel;
  const { runners, target, spec } = duel.layout.rounds[duel.round];
  const held = Math.min(duel.clock, DUEL.turn);
  const at = duel.hidden + held;
  const truth = runnerAt(runners[target], SEEN + at);
  const miss = call ? distance(call, truth) : null;
  const multiplier = multiplierAt(held);
  const calls = [...duel.calls, {
    seat, call, at, truth, miss, multiplier,
    points: miss === null ? 0 : pointsFor(miss, multiplier, spec.weight),
    grade: gradeFor(miss),
  }];
  const next = { ...duel, calls, clock: 0, hidden: at };
  return upNext(next) === null
    ? { ...next, phase: 'hold', holdFor: crowd ? TIMING.hold : TIMING.holdAlone }
    : { ...next, phase: 'change' };
}

/**
 * @param {Duel} duel
 * @param {boolean} crowd
 * @returns {Duel}
 */
function nextPhase(duel, crowd) {
  switch (duel.phase) {
    case 'intro':
      return { ...duel, phase: 'watch', clock: 0 };
    case 'watch':
      return { ...duel, phase: 'closing', clock: 0 };
    case 'closing':
      return { ...duel, phase: 'cover', clock: 0 };
    case 'cover':
      return lock(duel, null, crowd);
    case 'change':
      return { ...duel, phase: 'cover', clock: 0, hidden: duel.hidden + CHANGE };
    case 'hold':
      return { ...duel, phase: 'reveal', clock: 0 };
    case 'reveal':
      return duel.round + 1 < duel.layout.rounds.length
        ? { ...duel, round: duel.round + 1, phase: 'intro', clock: 0, hidden: 0 }
        : { ...duel, phase: 'done', clock: 0 };
    default:
      return duel;
  }
}

/**
 * Moves time on. A long step passes through every phase it covers.
 * @param {Duel} duel
 * @param {number} seconds
 * @param {{crowd?: boolean}} [options]
 * @returns {Duel}
 */
export function advanceDuel(duel, seconds, { crowd = false } = {}) {
  let next = duel;
  let left = seconds;
  while (next.phase !== 'done') {
    const remaining = duelPhaseLength(next) - next.clock;
    if (left < remaining) return { ...next, clock: next.clock + left };
    left -= remaining;
    next = nextPhase({ ...next, clock: duelPhaseLength(next) }, crowd);
  }
  return next;
}

/**
 * The call of whoever is up. Only counts in that player's own time.
 * @param {Duel} duel
 * @param {import('./session.js').Call} call
 * @param {{crowd?: boolean}} [options]
 * @returns {Duel}
 */
export function tapDuel(duel, call, { crowd = false } = {}) {
  return duel.phase === 'cover' ? lock(duel, call, crowd) : duel;
}

/**
 * @param {readonly DuelCall[]} calls
 * @returns {[number, number]}
 */
export function duelScores(calls) {
  /** @type {[number, number]} */
  const scores = [0, 0];
  for (const { seat, points } of calls) scores[seat] += points;
  return scores;
}

/**
 * Most points wins. Level on points, whoever was closer over all four calls.
 * @param {Duel} duel
 * @returns {DuelResult}
 */
export function settle({ calls }) {
  const scores = duelScores(calls);
  const off = [0, 0];
  /** @type {DuelResult['closest']} */
  let closest = null;
  for (const { seat, miss } of calls) {
    off[seat] += miss ?? NO_CALL;
    if (miss !== null && miss < (closest?.miss ?? Infinity)) closest = { seat, miss };
  }
  const lead = Math.abs(scores[0] - scores[1]);
  /**
   * @param {number} a
   * @param {number} b
   * @returns {Seat | null}
   */
  const ahead = (a, b) => (a === b ? null : a > b ? 0 : 1);
  const winner = lead ? ahead(scores[0], scores[1]) : ahead(off[1], off[0]);
  return { scores, winner, lead, byDistance: !lead && winner !== null, closest };
}
