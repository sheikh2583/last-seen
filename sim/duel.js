/**
 * Does either seat have an advantage in the game for two? Run with `npm run duel`.
 * Two simulated players meet in many duels, played by the game's own rules in `src/core/duel.js`.
 * With --write, saves results/duel.md and results/duel.json.
 */
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { DUEL, SCORING } from '../src/core/config.js';
import { advanceDuel, createDuel, createDuelLayout, duelPhaseLength, settle, tapDuel, upNext } from '../src/core/duel.js';
import { runnerAt, SEEN } from '../src/core/layout.js';
import { distance, headingAt, pathLength, pointAt } from '../src/core/path.js';
import { Random } from '../src/core/random.js';
import { pointsFor } from '../src/core/scoring.js';
import { doubtAfter, SKILLS, SPLIT } from './player.js';
import { runAll } from './pool.js';

const DUELS = 20000;
const TUNING = 1500;
const STEP = 0.05;
/** How far from an even split the seats may be, in standard errors. */
const ALLOWED = 3;

/** @typedef {import('./player.js').Skill} Skill */

/** @typedef {{skill: Skill, limit: number}} Person calls once its own doubt reaches the limit, or when time is nearly up */

/**
 * How a simulated player calls: how long it waits, and where it thinks the runner is. The same assumptions as in
 * `sim/player.js`, starting from the last time it saw the runner.
 * @param {Person} person
 * @param {import('../src/core/layout.js').Round} round
 * @param {number} from seconds after the clouds closed at which its time starts
 * @param {boolean} looked it has just seen the runner on its own, rather than among the others before the clouds closed
 * @param {Random} random
 */
function decide({ skill, limit }, round, from, looked, random) {
  const runner = round.runners[round.target];
  const split = looked ? 1 : SPLIT[round.runners.length];
  let held = skill.react + (!looked && round.runners.length > 1 ? 0.35 : 0);
  while (held < DUEL.turn - 0.2 && doubtAfter(skill, runner.speed, held, split, looked) < limit) held += STEP;
  held = Math.min(held, DUEL.turn - 0.2);

  const pace = random.normal(0, skill.speed * split) * (looked ? 0.6 : 1);
  const ahead = random.normal(0, skill.place * split) + pace * runner.speed * held + random.normal(0, skill.drift * Math.sqrt(held));
  const sideways = random.normal(0, skill.place * split) + random.normal(0, skill.angle * split) * runner.speed * held;
  const along = runner.start + runner.speed * (SEEN + from + held) + ahead;
  const angle = headingAt(runner.lane, along) + Math.PI / 2;
  const believed = pointAt(runner.lane, along);
  return {
    held,
    x: believed.x + Math.cos(angle) * sideways + random.normal(0, skill.hand),
    y: believed.y + Math.sin(angle) * sideways + random.normal(0, skill.hand),
  };
}

/** @typedef {'plays' | 'at once' | 'never' | 'to the end'} Manner how the first caller of a round behaves */

/**
 * @param {number} seed
 * @param {[Person, Person]} people by seat
 * @param {Random} random
 * @param {Manner} [first]
 */
function play(seed, people, random, first = 'plays') {
  let duel = createDuel(createDuelLayout(seed));
  while (duel.phase !== 'done') {
    const seat = upNext(duel);
    if (duel.phase !== 'cover' || seat === null) {
      duel = advanceDuel(duel, duelPhaseLength(duel) - duel.clock);
      continue;
    }
    const second = duel.calls.length % 2 === 1;
    const call = decide(people[seat], duel.layout.rounds[duel.round], duel.hidden, second, random);
    const manner = second ? 'plays' : first;
    const held = { plays: call.held, 'at once': 0.1, never: Infinity, 'to the end': DUEL.turn - 0.05 }[manner];
    duel = held === Infinity
      ? advanceDuel(duel, DUEL.turn)
      : tapDuel(advanceDuel(duel, held), { x: call.x, y: call.y, pointer: 'mouse' });
  }
  return duel;
}

/** @param {number[]} values */
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Points a call, in the first and second place, for each pair of rounds. @param {import('../src/core/duel.js').Duel[]} duels */
const byPlace = (duels) => [0, 1].map((pair) => [0, 1].map((place) => mean(duels.flatMap(({ calls }) => (
  [calls[pair * 4 + place].points, calls[pair * 4 + 2 + place].points])))));

/**
 * What the second caller would score with no look at the runner after the change of places, for comparison.
 * @param {Person} person
 * @param {Random} random
 */
function blindSecond(person, random) {
  const { skill } = person;
  /** @type {number[]} */
  const points = [];
  for (let i = 0; i < 4000; i++) {
    const { rounds } = createDuelLayout(40_000_000 + i * 13);
    for (const round of rounds) {
      const runner = round.runners[round.target];
      // The first call after two seconds, then the change of places, then this call as soon as possible.
      const held = 2 + DUEL.change + skill.react;
      const split = SPLIT[round.runners.length];
      const ahead = random.normal(0, skill.place * split) + random.normal(0, skill.speed * split) * runner.speed * held
        + random.normal(0, skill.drift * Math.sqrt(held));
      const aside = random.normal(0, skill.place * split) + random.normal(0, skill.angle * split) * runner.speed * held;
      points.push(pointsFor(Math.hypot(ahead, aside), SCORING.multiplierEnd, 1));
    }
  }
  return mean(points);
}

/** Taps just short of the end of the lane with no idea where the runner is. @param {number} place 0 first, 1 second */
function laneEnd(place) {
  /** @type {number[]} */
  const points = [];
  for (let i = 0; i < 4000; i++) {
    for (const round of createDuelLayout(50_000_000 + i * 13).rounds) {
      const runner = round.runners[round.target];
      const at = place ? 2 + DUEL.change + 0.3 + DUEL.turn - 0.1 : DUEL.turn - 0.1;
      const spot = pointAt(runner.lane, pathLength(runner.lane) - 130);
      points.push(pointsFor(distance(spot, runnerAt(runner, SEEN + at)), SCORING.multiplierEnd, 1));
    }
  }
  return mean(points);
}

/**
 * The best limit for a skill, found on other layouts than the ones measured.
 * @param {string} name
 * @returns {Person}
 */
function tuned(name) {
  const skill = SKILLS[name];
  return [40, 45, 50, 55, 60, 65, 70, 80, 90, 105, 120].map((limit) => {
    const random = new Random(77);
    const person = { skill, limit };
    const score = mean(Array.from({ length: TUNING }, (_, i) => mean(settle(play(1_000_000 + i * 31, [person, person], random)).scores)));
    return { person, score };
  }).reduce((a, b) => (b.score > a.score ? b : a)).person;
}

/** @param {[string, string, Manner]} job */
function study([one, two, first]) {
  const people = /** @type {[Person, Person]} */ ([tuned(one), tuned(two)]);
  const random = new Random(4242);
  const duels = Array.from({ length: DUELS }, (_, i) => play(5_000_000 + i * 17, people, random, first));
  const ends = duels.map(settle);
  const wins = [0, 1, null].map((seat) => ends.filter(({ winner }) => winner === seat).length);
  return {
    one, two, first, limits: people.map(({ limit }) => limit), wins,
    scores: [0, 1].map((seat) => mean(ends.map(({ scores }) => scores[seat]))),
    lead: mean(ends.map(({ lead }) => lead)),
    level: ends.filter(({ byDistance }) => byDistance).length,
    places: byPlace(duels),
    second: mean(duels.flatMap(({ calls }) => calls.filter((_, i) => i % 2).map(({ points }) => points))),
    ...(one === two && first === 'plays' ? { noLook: blindSecond(people[0], random), laneEnd: [laneEnd(0), laneEnd(1)] } : {}),
  };
}

if (!isMainThread) {
  parentPort?.postMessage(study(workerData));
} else {
  const names = Object.keys(SKILLS);
  /** @type {[string, string, Manner][]} */
  const jobs = [
    ...names.map((name) => /** @type {[string, string, Manner]} */ ([name, name, 'plays'])),
    ['average', 'beginner', 'plays'], ['beginner', 'average', 'plays'],
    ['sharp', 'average', 'plays'], ['average', 'sharp', 'plays'],
    ...names.flatMap((name) => /** @type {[string, string, Manner][]} */ ([[name, name, 'at once'], [name, name, 'to the end'], [name, name, 'never']])),
  ];
  /** @type {ReturnType<typeof study>[]} */
  const studies = await runAll(new URL(import.meta.url), jobs);
  /**
   * @param {string} one
   * @param {string} two
   * @param {Manner} [first]
   */
  const find = (one, two, first = 'plays') => /** @type {ReturnType<typeof study>} */ (
    studies.find((s) => s.one === one && s.two === two && s.first === first));
  const share = (/** @type {number} */ count) => `${((count / DUELS) * 100).toFixed(1)}%`;
  const same = names.map((name) => find(name, name));
  /** How far player 1's wins are from half of those decided, in standard errors. @param {ReturnType<typeof study>} s */
  const tilt = ({ wins }) => (wins[0] - wins[1]) / Math.sqrt(wins[0] + wins[1]);
  const uneven = same.filter((s) => Math.abs(tilt(s)) > ALLOWED);
  const report = [
    '# Two players: is it fair?',
    '',
    `Command: \`npm run duel -- --write\`. ${DUELS.toLocaleString('en')} duels a row, played by the game's own rules.`,
    '',
    'The players are simulated. Their skill levels are assumptions set in `sim/player.js`, not measurements of people.',
    '',
    '## Two players of the same skill',
    '',
    '| Skill | Player 1 wins | Player 2 wins | Draws | Mean score, player 1 | Mean score, player 2 | Usual lead | Settled by distance |',
    '|---|---:|---:|---:|---:|---:|---:|---:|',
    ...same.map((s) => `| ${s.one} | ${share(s.wins[0])} | ${share(s.wins[1])} | ${share(s.wins[2])} | ${s.scores[0].toFixed(0)} | ${s.scores[1].toFixed(0)} | ${s.lead.toFixed(0)} | ${share(s.level)} |`),
    '',
    `With ${DUELS.toLocaleString('en')} duels, chance alone moves a share by about 0.35 points either way.`,
    '',
    '## A better player against a weaker one',
    '',
    '| | Better player in seat 1 wins | Better player in seat 2 wins |',
    '|---|---:|---:|',
    ...[['average', 'beginner'], ['sharp', 'average']].map(([a, b]) => `| ${a} against ${b} | ${share(find(a, b).wins[0])} | ${share(find(b, a).wins[1])} |`),
    '',
    '## Calling first or second in a round',
    '',
    'Mean points a call. Each player calls first once and second once in each pair of rounds, so whatever is left here cancels out.',
    '',
    '| Skill | Rounds 1 and 2, first | second | Rounds 3 and 4, first | second | Second, if the runner did not show itself again |',
    '|---|---:|---:|---:|---:|---:|',
    ...same.map((s) => `| ${s.one} | ${s.places.flat().map((points) => points.toFixed(0)).join(' | ')} | ${s.noLook?.toFixed(0)} |`),
    '',
    '## Can the first caller spoil it for the second?',
    '',
    'The second caller\'s mean points a call, when the first one plays properly, taps at once, waits until the last moment or never calls.',
    '',
    '| Skill | Plays | At once | Last moment | Never |',
    '|---|---:|---:|---:|---:|',
    ...names.map((name) => `| ${name} | ${(/** @type {Manner[]} */ (['plays', 'at once', 'to the end', 'never'])).map((first) => find(name, name, first).second.toFixed(0)).join(' | ')} |`),
    '',
    `Tapping the end of the lane without looking is worth ${same[0].laneEnd?.map((points) => points.toFixed(0)).join(' points a call when going first and ')} when going second.`,
    '',
    uneven.length ? `Failed: the seats are uneven for ${uneven.map(({ one }) => one).join(', ')}.`
      : `Passed: at every skill level the seats are within ${ALLOWED} standard errors of an even split (${same.map((s) => `${s.one} ${Math.abs(tilt(s)).toFixed(1)}`).join(', ')}).`,
    '',
  ].join('\n');
  console.log(report);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('../results/duel.md', import.meta.url), report);
    writeFileSync(new URL('../results/duel.json', import.meta.url), JSON.stringify({ duels: DUELS, studies }, null, 2) + '\n');
  }
  process.exitCode = uneven.length ? 1 : 0;
}
