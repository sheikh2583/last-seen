import { FIELD } from '../src/core/config.js';
import { runnerAt, SEEN } from '../src/core/layout.js';
import { distance, pointAt } from '../src/core/path.js';
import { multiplierAt, pointsFor } from '../src/core/scoring.js';

/**
 * A simulated player. This is an assumption about how people play, not a measurement of anyone.
 *
 * It sees a runner vanish, remembers roughly where, how fast and which way, and runs that forward in its head.
 * Every one of those is a little wrong, so its idea of the runner drifts from the truth the longer it waits.
 * A glimpse puts the position right again and improves the idea of the speed.
 *
 * @typedef {object} Skill
 * @property {number} speed relative error in judging speed, one standard deviation
 * @property {number} place px of error in remembering a position
 * @property {number} angle radians of error in remembering a direction
 * @property {number} drift px of extra wander per square root of a second
 * @property {number} hand px of error in the tap itself
 * @property {number} react seconds to act on something seen
 */

/** @type {Record<string, Skill>} */
export const SKILLS = {
  beginner: { speed: 0.17, place: 38, angle: 0.07, drift: 16, hand: 14, react: 0.45 },
  average: { speed: 0.11, place: 26, angle: 0.045, drift: 12, hand: 11, react: 0.38 },
  sharp: { speed: 0.06, place: 16, angle: 0.025, drift: 8, hand: 8, react: 0.3 },
};

/** Watching more runners at once makes every memory of them this much worse. */
export const SPLIT = [1, 1, 1.25, 1.5];

/** @typedef {import('../src/core/layout.js').Round} Round */

/** @typedef {import('../src/core/random.js').Random} Random */

/**
 * @typedef {object} Sense what the player can feel about its own idea of the runner; no hidden facts
 * @property {number} held seconds since the clouds closed
 * @property {number} since seconds since it last saw the runner
 * @property {boolean} glimpsed
 * @property {number} doubt px of error it should expect in its own call
 * @property {number} cover seconds of cloud this round
 * @property {boolean} glimpseDue the round has a glimpse and it has not come yet
 */

/** @typedef {(sense: Sense) => boolean} Policy true means call now */

/**
 * The error a player of this skill should expect, `since` seconds after last seeing the runner.
 * @param {Skill} skill
 * @param {number} speed
 * @param {number} since
 * @param {number} split
 * @param {boolean} glimpsed
 */
export function doubtAfter(skill, speed, since, split, glimpsed) {
  const pace = speed * since * skill.speed * split * (glimpsed ? 0.6 : 1);
  const side = speed * since * skill.angle * split;
  return Math.hypot(skill.place * split, pace, side, skill.drift * Math.sqrt(since), skill.hand);
}

const STEP = 0.05;

/**
 * @param {number} miss
 * @param {number} held
 * @param {Round} round
 */
function roundPoints(miss, held, round) {
  return pointsFor(miss, multiplierAt(held, round.glimpseAt), round.spec.weight);
}

/**
 * Plays one round and returns the points.
 * @param {Round} round
 * @param {Skill} skill
 * @param {Policy} policy
 * @param {Random} random
 * @param {(miss: number, held: number, round: Round) => number} [points] scoring, replaceable for tuning
 */
export function playRound(round, skill, policy, random, points = roundPoints) {
  const runner = round.runners[round.target];
  const { cover } = round.spec;
  const split = SPLIT[round.runners.length];
  const ready = skill.react + (round.runners.length > 1 ? 0.35 : 0);

  let along = random.normal(0, skill.place * split);
  let across = random.normal(0, skill.place * split);
  let pace = random.normal(0, skill.speed * split);
  let lean = random.normal(0, skill.angle * split);
  let from = 0;
  let glimpsed = false;
  const seenAt = round.glimpseAt === null ? Infinity : round.glimpseAt + skill.react;

  for (let held = ready; held < cover; held += STEP) {
    if (!glimpsed && held >= seenAt && round.glimpseAt !== null) {
      glimpsed = true;
      from = round.glimpseAt + 0.3;
      along = random.normal(0, skill.place);
      across = random.normal(0, skill.place);
      pace *= 0.6;
      lean = random.normal(0, skill.angle);
    }
    const since = held - from;
    const sense = {
      held, since, glimpsed, cover,
      doubt: doubtAfter(skill, runner.speed, since, glimpsed ? 1 : split, glimpsed),
      glimpseDue: round.glimpseAt !== null && !glimpsed,
    };
    if (!policy(sense)) continue;

    const wander = skill.drift * Math.sqrt(since);
    const believed = runnerAt(runner, SEEN + held);
    const ahead = along + pace * runner.speed * since + random.normal(0, wander);
    const believedAhead = pointAt(runner.lane, runner.start + runner.speed * (SEEN + held) + ahead);
    const sideways = across + lean * runner.speed * since;
    const angle = Math.atan2(believedAhead.y - believed.y, believedAhead.x - believed.x) + Math.PI / 2;
    const call = {
      x: believedAhead.x + Math.cos(angle) * sideways + random.normal(0, skill.hand),
      y: believedAhead.y + Math.sin(angle) * sideways + random.normal(0, skill.hand),
    };
    return points(distance(call, believed), held, round);
  }
  return 0;
}

/**
 * Calls a fixed spot at a fixed time, with no tracking at all.
 * @param {Round} round
 * @param {number} held
 * @param {'vanished' | 'middle' | 'lane end'} spot
 */
export function playBlind(round, held, spot) {
  const runner = round.runners[round.target];
  const call = {
    vanished: runnerAt(runner, SEEN),
    middle: { x: (FIELD.left + FIELD.right) / 2, y: (FIELD.top + FIELD.bottom) / 2 },
    // Just short of where the lane runs out, the most a careful look at the lane gives away.
    'lane end': pointAt(runner.lane, pointsBefore(runner.lane, 130)),
  }[spot];
  return roundPoints(distance(call, runnerAt(runner, SEEN + held)), held, round);
}

/**
 * @param {import('../src/core/path.js').Point[]} lane
 * @param {number} margin
 */
function pointsBefore(lane, margin) {
  let total = 0;
  for (let i = 1; i < lane.length; i++) total += distance(lane[i - 1], lane[i]);
  return total - margin;
}

/** @type {Record<string, Policy>} */
export const POLICIES = {
  'at once': () => true,
  'always wait to the end': ({ held, cover }) => held >= cover - 0.2,
  'only call on a glimpse': ({ glimpsed, held, cover }) => glimpsed || held >= cover - 0.2,
};

/**
 * Calls when its own doubt reaches a limit, and holds out by a different amount while a glimpse is still to
 * come. Uses nothing the player could not feel.
 * @param {number} limit px
 * @param {number} patience multiplies the limit while a glimpse is due
 * @returns {Policy}
 */
export const judged = (limit, patience) => ({ doubt, held, cover, glimpseDue }) => (
  doubt >= (glimpseDue ? limit * patience : limit) || held >= cover - 0.2);

/**
 * @param {number} seconds
 * @returns {Policy}
 */
export const fixed = (seconds) => ({ held, cover }) => held >= Math.min(seconds, cover - 0.2);
