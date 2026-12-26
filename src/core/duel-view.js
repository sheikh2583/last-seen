import { DUEL } from './config.js';
import { callsIn, duelPhaseLength, duelScores, firstIn, upNext } from './duel.js';
import { SEEN } from './layout.js';
import { slicePath } from './path.js';
import { multiplierAt } from './scoring.js';
import { beforeClouds, throughGap } from './view.js';

/**
 * What one screen may know about a game for two: the same kind of view as `viewFor()` gives, with the two players'
 * part added. Neither screen is told where the first call went until both are in. The crowd's screen stays under cloud
 * even while the runner shows itself to the second player.
 */

/** @typedef {import('./view.js').View} View */

/**
 * @param {import('./duel.js').Duel} duel
 * @param {import('./view.js').Audience} audience
 * @returns {import('./view.js').DuelReveal | null}
 */
function revealFor(duel, audience) {
  const holding = duel.phase === 'hold';
  if (duel.phase !== 'reveal' && !(holding && audience === 'crowd')) return null;
  const { runners, target } = duel.layout.rounds[duel.round];
  const calls = callsIn(duel);
  const last = calls[1].at;
  return {
    clock: duel.clock + (audience === 'crowd' && !holding ? duel.holdFor : 0),
    target: runners[target].kind,
    runners: runners.map((runner) => ({
      kind: runner.kind,
      trail: slicePath(runner.lane, runner.start + runner.speed * SEEN, runner.start + runner.speed * (SEEN + last)),
    })),
    calls: calls.map(({ seat, call, truth, at, miss, points, multiplier, grade }) => ({
      seat, truth, miss, points, multiplier, grade, along: runners[target].speed * at, call: call && { x: call.x, y: call.y },
    })),
    best: calls[0].points === calls[1].points ? null : calls[calls[0].points > calls[1].points ? 0 : 1].seat,
  };
}

/**
 * @param {import('./duel.js').Duel} duel
 * @param {import('./view.js').Audience} audience
 * @returns {Pick<View, 'runners' | 'gap'>}
 */
function sightings(duel, audience) {
  const round = duel.layout.rounds[duel.round];
  if (duel.phase === 'intro' || duel.phase === 'watch' || duel.phase === 'closing') {
    return { gap: null, runners: beforeClouds(round, duel.phase) };
  }
  const open = duel.phase === 'change' && duel.clock >= DUEL.change && audience === 'player';
  return open ? throughGap(round, duel.hidden + DUEL.change, DUEL.change) : { gap: null, runners: [] };
}

/**
 * @param {import('./duel.js').Duel} duel
 * @param {import('./view.js').Audience} audience
 * @returns {View}
 */
export function duelViewFor(duel, audience) {
  const { spec, runners: all, target } = duel.layout.rounds[duel.round];
  const { phase } = duel;
  const calls = callsIn(duel);
  const reveal = revealFor(duel, audience);
  const { runners, gap } = sightings(duel, audience);
  const clear = phase === 'intro' || phase === 'watch' || phase === 'closing' || reveal !== null || gap !== null;
  const done = phase === 'done';
  const known = reveal || done ? duel.calls : duel.calls.slice(0, duel.round * 2);

  return {
    round: duel.round,
    rounds: duel.layout.rounds.length,
    hint: spec.hint,
    weight: spec.weight,
    phase,
    clock: duel.clock,
    length: done ? 0 : duelPhaseLength(duel),
    score: 0,
    target: phase === 'intro' || phase === 'watch' || phase === 'closing' ? null : all[target].kind,
    towers: all.flatMap((runner) => (runner.tower ? [runner.tower] : [])),
    lanes: clear ? all.map((runner) => runner.lane) : [],
    runners,
    gap,
    multiplier: phase === 'cover' ? multiplierAt(duel.clock) : null,
    call: null,
    reveal: null,
    duel: {
      first: firstIn(duel.round),
      up: upNext(duel),
      locked: [calls.some(({ seat }) => seat === 0), calls.some(({ seat }) => seat === 1)],
      scores: duelScores(known),
      reveal,
    },
  };
}
