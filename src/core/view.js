import { KINDS, ROUNDS, SCORING, TIMING } from './config.js';
import { runnerAt, SEEN } from './layout.js';
import { distance, slicePath } from './path.js';
import { multiplierAt, streakOf } from './scoring.js';
import { currentRound, phaseLength, totalScore } from './session.js';

/**
 * What one screen is allowed to know. Both windows draw from a view and from nothing else, and a view is
 * the only thing about a round that is ever sent to the crowd window. If a fact is not in here, no
 * drawing bug can leak it.
 */

/** @typedef {'player' | 'crowd'} Audience */

/** @typedef {import('./path.js').Point} Point */

/**
 * @typedef {{kind: number, path: Point[], speed: number, since: number}} VisibleRunner
 * Position is `speed * (clock - since)` along `path`. The path stops where sight of the runner stops.
 */

/**
 * @typedef {object} RevealView
 * @property {number} clock seconds since this screen learned the answer
 * @property {number} target kind of the named runner
 * @property {Point | null} call
 * @property {Point} truth
 * @property {{kind: number, trail: Point[]}[]} runners each trail runs from the last sighting to the moment of the call
 * @property {number | null} miss
 * @property {number} points
 * @property {number} multiplier
 * @property {{id: import('./scoring.js').GradeId, word: string}} grade
 * @property {number} streak good calls in a row, this one included
 */

/**
 * @typedef {object} View
 * @property {number} round
 * @property {number} rounds
 * @property {string} hint
 * @property {number} weight
 * @property {import('./session.js').Phase | import('./duel.js').DuelPhase} phase
 * @property {number} clock
 * @property {number} length seconds the phase lasts
 * @property {number} score
 * @property {number | null} target kind to call, once the clouds have closed
 * @property {Point[]} towers
 * @property {Point[][]} lanes
 * @property {VisibleRunner[]} runners
 * @property {{at: Point, since: number, length: number} | null} gap the hole in the clouds, while it is open
 * @property {number | null} multiplier
 * @property {Point | null} call where the call was made, once it is locked
 * @property {RevealView | null} reveal
 * @property {DuelView} [duel] only in a game for two
 */

/**
 * What a game for two adds. While `reveal` is null it says who is up and who has called, and nothing about where.
 * @typedef {object} DuelView
 * @property {0 | 1} first who calls first this round
 * @property {0 | 1 | null} up whose time it is, or whose it will be next
 * @property {[boolean, boolean]} locked who has had their call this round
 * @property {[number, number]} scores of the rounds this screen has seen the end of
 * @property {DuelReveal | null} reveal
 */

/**
 * @typedef {object} DuelReveal
 * @property {number} clock seconds since this screen learned the answer
 * @property {number} target
 * @property {{kind: number, trail: Point[]}[]} runners each trail runs from the last sighting before the clouds to the second call
 * @property {CallView[]} calls in the order they were made
 * @property {0 | 1 | null} best who scored more this round
 */

/**
 * @typedef {object} CallView
 * @property {0 | 1} seat
 * @property {Point | null} call
 * @property {Point} truth
 * @property {number} along px of the named runner's trail behind it at that moment
 * @property {number | null} miss
 * @property {number} points
 * @property {number} multiplier
 * @property {{id: import('./scoring.js').GradeId, word: string}} grade
 */

/** Radius of the hole a glimpse opens. */
export const GAP_RADIUS = 170;

/**
 * @param {import('./session.js').Session} state
 * @param {Audience} audience
 * @returns {RevealView | null}
 */
function revealFor(state, audience) {
  const holding = state.phase === 'hold';
  if (state.phase !== 'reveal' && !(holding && audience === 'crowd')) return null;
  const round = currentRound(state);
  const result = state.results[state.round];
  return {
    clock: state.clock + (audience === 'crowd' && !holding ? state.holdFor : 0),
    target: round.runners[round.target].kind,
    call: result.call && { x: result.call.x, y: result.call.y },
    truth: result.truth,
    runners: round.runners.map((runner) => ({
      kind: runner.kind,
      trail: slicePath(
        runner.lane,
        runner.start + runner.speed * SEEN,
        runner.start + runner.speed * (SEEN + result.held),
      ),
    })),
    miss: result.miss,
    points: result.points,
    multiplier: result.multiplier,
    grade: result.grade,
    streak: streakOf(state.results),
  };
}

/**
 * @param {import('./session.js').Session} state
 * @returns {Pick<View, 'runners' | 'gap'>}
 */
function sightings(state) {
  const round = currentRound(state);
  const { glimpseAt } = round;
  if (state.phase === 'intro' || state.phase === 'watch' || state.phase === 'closing') {
    return { gap: null, runners: beforeClouds(round, state.phase) };
  }
  const open = state.phase === 'cover' && glimpseAt !== null
    && state.clock >= glimpseAt && state.clock < glimpseAt + TIMING.glimpse;
  return open && glimpseAt !== null ? throughGap(round, glimpseAt, glimpseAt) : { gap: null, runners: [] };
}

/**
 * The runners in plain sight.
 * @param {import('./layout.js').Round} round
 * @param {'intro' | 'watch' | 'closing'} phase
 * @returns {VisibleRunner[]}
 */
export function beforeClouds({ runners }, phase) {
  if (phase === 'intro') {
    return runners.map((runner) => ({
      kind: runner.kind, path: slicePath(runner.lane, runner.start, runner.start + 1), speed: 0, since: 0,
    }));
  }
  return runners.map((runner) => ({
    kind: runner.kind,
    path: slicePath(runner.lane, runner.start, runner.start + runner.speed * SEEN),
    speed: runner.speed,
    since: phase === 'watch' ? 0 : -TIMING.watch,
  }));
}

/**
 * A hole in the clouds over the named runner, and whoever is near enough to be seen through it.
 * @param {import('./layout.js').Round} round
 * @param {number} opens seconds after the clouds closed
 * @param {number} since the same moment on the phase's own clock
 * @returns {Pick<View, 'runners' | 'gap'>}
 */
export function throughGap({ runners, target }, opens, since) {
  const middle = SEEN + opens + TIMING.glimpse / 2;
  const at = runnerAt(runners[target], middle);
  return {
    gap: { at, since, length: TIMING.glimpse },
    runners: runners
      .filter((runner) => distance(runnerAt(runner, middle), at) < GAP_RADIUS + 60)
      .map((runner) => ({
        kind: runner.kind,
        path: slicePath(
          runner.lane,
          runner.start + runner.speed * (SEEN + opens),
          runner.start + runner.speed * (SEEN + opens + TIMING.glimpse),
        ),
        speed: runner.speed,
        since,
      })),
  };
}

/**
 * @param {import('./session.js').Session} state
 * @param {Audience} audience
 * @returns {View}
 */
export function viewFor(state, audience) {
  const round = currentRound(state);
  const { spec } = round;
  const locked = state.phase === 'hold' || state.phase === 'reveal';
  const reveal = revealFor(state, audience);
  const { runners, gap } = sightings(state);
  const clear = ['intro', 'watch', 'closing'].includes(state.phase) || reveal !== null || gap !== null;
  const known = locked && !reveal ? state.results.slice(0, -1) : state.results;

  return {
    round: state.round,
    rounds: ROUNDS.length,
    hint: spec.hint,
    weight: spec.weight,
    phase: state.phase,
    clock: state.clock,
    length: state.phase === 'done' ? 0 : phaseLength(state),
    score: totalScore(known),
    target: state.phase === 'cover' || locked ? round.runners[round.target].kind : null,
    towers: round.runners.flatMap((runner) => (runner.tower ? [runner.tower] : [])),
    lanes: clear ? round.runners.map((runner) => runner.lane) : [],
    runners,
    gap,
    multiplier: state.phase === 'cover'
      ? multiplierAt(state.clock, round.glimpseAt)
      : locked ? state.results[state.round].multiplier : null,
    call: locked ? pointOf(state.results[state.round].call) : null,
    reveal,
  };
}

/**
 * @param {import('./session.js').Call | null} call
 * @returns {Point | null}
 */
function pointOf(call) {
  return call && { x: call.x, y: call.y };
}

/** Changes whenever a screen learns something new, so the link knows when to send. @param {View} view */
export function viewKey(view) {
  return `${view.round}/${view.phase}/${view.gap ? 'gap' : ''}/${view.reveal || view.duel?.reveal ? 'reveal' : ''}`;
}

/** @param {number} kind */
export function kindName(kind) {
  return KINDS[kind].name;
}

/**
 * Moves a view on by itself between messages, so the crowd window runs smoothly on what it was last told. It never
 * passes the end of the phase: what comes next has to arrive from the player's window.
 * @param {View} view
 * @param {number} seconds
 * @returns {View}
 */
export function advanceView(view, seconds) {
  const clock = Math.min(view.length, view.clock + seconds);
  const moved = clock - view.clock;
  const climb = (SCORING.multiplierEnd - SCORING.multiplierStart) / SCORING.multiplierTime;
  const climbing = view.phase === 'cover' && view.gap === null && view.multiplier !== null;
  return {
    ...view,
    clock,
    multiplier: climbing ? Math.min(SCORING.multiplierEnd, (view.multiplier ?? 1) + climb * moved) : view.multiplier,
    reveal: view.reveal && { ...view.reveal, clock: view.reveal.clock + moved },
    ...(view.duel && {
      duel: { ...view.duel, reveal: view.duel.reveal && { ...view.duel.reveal, clock: view.duel.reveal.clock + moved } },
    }),
  };
}
