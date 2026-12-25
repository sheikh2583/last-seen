import { ROUNDS, TIMING } from './config.js';
import { runnerAt, SEEN } from './layout.js';
import { distance } from './path.js';
import { gradeFor, multiplierAt, pointsFor } from './scoring.js';

/**
 * One play of six rounds, as a state machine with no clock of its own: every change comes from
 * `advance(state, seconds)` or `tap(state, call)`, and both return a new state.
 *
 * intro -> watch -> closing -> cover -> hold -> reveal -> (next round) ... -> done
 */

/** @typedef {'intro' | 'watch' | 'closing' | 'cover' | 'hold' | 'reveal' | 'done'} Phase */

/** @typedef {'mouse' | 'touch'} Pointer */

/** @typedef {{x: number, y: number, pointer: Pointer}} Call */

/**
 * @typedef {object} RoundResult
 * @property {Call | null} call
 * @property {number} held seconds under cloud when the call was made, or the whole cover if none was
 * @property {import('./path.js').Point} truth where the runner was at that moment
 * @property {number | null} miss px, null when no call was made
 * @property {number} multiplier
 * @property {number} points
 * @property {{id: import('./scoring.js').GradeId, word: string}} grade
 */

/**
 * @typedef {object} Session
 * @property {import('./layout.js').Layout} layout
 * @property {number} round
 * @property {Phase} phase
 * @property {number} clock seconds into the phase
 * @property {number} holdFor length of this round's hold, fixed when it starts
 * @property {readonly RoundResult[]} results
 */

/**
 * @param {import('./layout.js').Layout} layout
 * @returns {Session}
 */
export function createSession(layout) {
  return { layout, round: 0, phase: 'intro', clock: 0, holdFor: TIMING.hold, results: [] };
}

/** @param {Session} state */
export function currentRound(state) {
  return state.layout.rounds[state.round];
}

/**
 * @param {Session} state
 * @returns {number} seconds
 */
export function phaseLength(state) {
  switch (state.phase) {
    case 'intro':
      return TIMING.intro;
    case 'watch':
      return TIMING.watch;
    case 'closing':
      return TIMING.closing;
    case 'cover':
      return currentRound(state).spec.cover;
    case 'hold':
      return state.holdFor;
    case 'reveal':
      return TIMING.reveal;
    default:
      return Infinity;
  }
}

/**
 * @param {Session} state
 * @param {Call | null} call
 * @param {boolean} crowd
 * @returns {Session}
 */
function lock(state, call, crowd) {
  const { spec, runners, target, glimpseAt } = currentRound(state);
  const held = Math.min(state.clock, spec.cover);
  const truth = runnerAt(runners[target], SEEN + held);
  const miss = call ? distance(call, truth) : null;
  const multiplier = multiplierAt(held, glimpseAt);
  /** @type {RoundResult} */
  const result = {
    call,
    held,
    truth,
    miss,
    multiplier,
    points: miss === null ? 0 : pointsFor(miss, multiplier, spec.weight),
    grade: gradeFor(miss),
  };
  return {
    ...state,
    phase: 'hold',
    clock: 0,
    holdFor: crowd ? TIMING.hold : TIMING.holdAlone,
    results: [...state.results, result],
  };
}

/**
 * @param {Session} state
 * @param {boolean} crowd
 * @returns {Session}
 */
function nextPhase(state, crowd) {
  switch (state.phase) {
    case 'intro':
      return { ...state, phase: 'watch', clock: 0 };
    case 'watch':
      return { ...state, phase: 'closing', clock: 0 };
    case 'closing':
      return { ...state, phase: 'cover', clock: 0 };
    case 'cover':
      return lock(state, null, crowd);
    case 'hold':
      return { ...state, phase: 'reveal', clock: 0 };
    case 'reveal':
      return state.round + 1 < ROUNDS.length
        ? { ...state, round: state.round + 1, phase: 'intro', clock: 0 }
        : { ...state, phase: 'done', clock: 0 };
    default:
      return state;
  }
}

/**
 * Moves time on. A long step passes through every phase it covers, so nothing is skipped or lost.
 * @param {Session} state
 * @param {number} seconds
 * @param {{crowd?: boolean}} [options]
 * @returns {Session}
 */
export function advance(state, seconds, { crowd = false } = {}) {
  let next = state;
  let left = seconds;
  while (next.phase !== 'done') {
    const remaining = phaseLength(next) - next.clock;
    if (left < remaining) return { ...next, clock: next.clock + left };
    left -= remaining;
    next = nextPhase({ ...next, clock: phaseLength(next) }, crowd);
  }
  return next;
}

/**
 * Makes the call. Only counts while the clouds are down, and only once a round.
 * @param {Session} state
 * @param {Call} call
 * @param {{crowd?: boolean}} [options]
 * @returns {Session}
 */
export function tap(state, call, { crowd = false } = {}) {
  return state.phase === 'cover' ? lock(state, call, crowd) : state;
}

/** @param {readonly RoundResult[]} results */
export function totalScore(results) {
  return results.reduce((sum, result) => sum + result.points, 0);
}

/**
 * @typedef {{score: number, averageMiss: number | null, best: {round: number, points: number, miss: number} | null, pointer: Pointer}} Summary
 */

/**
 * The result screen's numbers. One call by mouse puts the whole play on the mouse board, so nobody can take
 * the easier board by finishing with a finger.
 * @param {Session} state
 * @param {Pointer} [hand] what the player started with, for a play without a single call
 * @returns {Summary}
 */
export function summarise(state, hand = 'mouse') {
  /** @type {Summary['best']} */
  let best = null;
  let missed = 0;
  let calls = 0;
  let mouse = false;
  state.results.forEach((result, round) => {
    if (result.miss === null || !result.call) return;
    calls++;
    missed += result.miss;
    mouse ||= result.call.pointer === 'mouse';
    if (result.points > (best?.points ?? 0)) best = { round, points: result.points, miss: result.miss };
  });
  return {
    score: totalScore(state.results),
    averageMiss: calls ? missed / calls : null,
    best,
    pointer: calls ? (mouse ? 'mouse' : 'touch') : hand,
  };
}
