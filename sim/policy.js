/**
 * Does judging each call beat every simple rule? Run with `npm run policy`.
 * Prints the table and, with --write, saves it to results/policy.md and results/policy.json.
 */
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createLayout } from '../src/core/layout.js';
import { Random } from '../src/core/random.js';
import { fixed, judged, playBlind, playRound, POLICIES, SKILLS } from './player.js';
import { runAll } from './pool.js';

const PLAYS = 20000;
const TUNING_PLAYS = 1500;
const JUDGED = 'judge each call';

/** @param {number[]} values */
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** @param {number[]} values */
function standardError(values) {
  const centre = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - centre) ** 2, 0) / (values.length - 1) / values.length);
}

/** @typedef {import('../src/core/layout.js').Round} Round */
/**
 * @param {import('../src/core/layout.js').Layout[]} layouts
 * @param {(round: Round) => number} play
 */
const scores = (layouts, play) => layouts.map((layout) => layout.rounds.reduce((sum, round) => sum + play(round), 0));

/** One skill level: choose the settings on one set of layouts, then measure on another. @param {string} name */
function study(name) {
  const skill = SKILLS[name];
  const tuning = Array.from({ length: TUNING_PLAYS }, (_, i) => createLayout(1_000_000 + i * 31));
  const testing = Array.from({ length: PLAYS }, (_, i) => createLayout(5_000_000 + i * 17));

  /**
   * @template T
   * @param {T[]} options
   * @param {(option: T) => import('./player.js').Policy} make
   * @returns {T}
   */
  const best = (options, make) => options
    .map((option) => {
      const random = new Random(77);
      return { option, score: mean(scores(tuning, (round) => playRound(round, skill, make(option), random))) };
    })
    .reduce((a, b) => (b.score > a.score ? b : a)).option;

  const delay = best(Array.from({ length: 20 }, (_, i) => 0.6 + i * 0.2), fixed);
  const limits = [30, 40, 50, 60, 70, 85, 100, 120, 145, 175];
  const [limit, patience] = best(
    limits.flatMap((a) => [0.5, 0.75, 1, 1.25, 1.5].map((b) => [a, b])),
    ([a, b]) => judged(a, b),
  );

  const random = new Random(4242);
  /** @param {import('./player.js').Policy} policy */
  const track = (policy) => scores(testing, (round) => playRound(round, skill, policy, random));
  /**
   * @param {(round: Round) => number} when
   * @param {'vanished' | 'middle' | 'lane end'} spot
   */
  const blind = (when, spot) => scores(testing, (round) => playBlind(round, when(round), spot));
  const lateCall = (/** @type {Round} */ round) => round.spec.cover - 0.2;
  const results = {
    ...Object.fromEntries(Object.entries(POLICIES).map(([rule, policy]) => [rule, track(policy)])),
    'best fixed delay': track(fixed(delay)),
    'tap where it vanished, at once': blind(() => skill.react + 0.2, 'vanished'),
    'tap the middle, at the end': blind(lateCall, 'middle'),
    'tap the end of the lane, at the end': blind(lateCall, 'lane end'),
    [JUDGED]: track(judged(limit, patience)),
  };
  return {
    name, limit, patience, delay: Number(delay.toFixed(1)),
    rules: Object.fromEntries(Object.entries(results).map(([rule, values]) => [
      rule, { mean: Number(mean(values).toFixed(1)), standardError: Number(standardError(values).toFixed(1)) },
    ])),
  };
}

if (!isMainThread) {
  parentPort?.postMessage(study(workerData));
} else {
  /** @type {ReturnType<typeof study>[]} */
  const skills = await runAll(new URL(import.meta.url), Object.keys(SKILLS));
  const rules = Object.keys(skills[0].rules);
  const failures = skills.flatMap((skill) => rules.filter((rule) => {
    const judge = skill.rules[JUDGED];
    const other = skill.rules[rule];
    return rule !== JUDGED && judge.mean - other.mean < 3 * Math.hypot(judge.standardError, other.standardError);
  }).map((rule) => `${skill.name}: "${rule}" is not clearly beaten`));

  /**
   * @param {(typeof skills)[0]} skill
   * @param {string} rule
   */
  const margin = (skill, rule) => ((skill.rules[JUDGED].mean / skill.rules[rule].mean - 1) * 100).toFixed(0);
  const report = [
    '# Policy test',
    '',
    `Command: \`npm run policy -- --write\`. ${PLAYS.toLocaleString('en')} simulated plays a cell: mean score, with the standard error in brackets.`,
    '',
    'The players are simulated. Their skill levels are assumptions set in `sim/player.js`, not measurements of people.',
    'Delays and doubt limits were chosen on different layouts from the ones measured here.',
    '',
    `| Rule | ${skills.map((skill) => skill.name).join(' | ')} |`,
    `|---|${'---:|'.repeat(skills.length)}`,
    ...rules.map((rule) => `| ${rule} | ${skills.map((skill) => (
      `${skill.rules[rule].mean.toFixed(0)} (${skill.rules[rule].standardError.toFixed(1)})`)).join(' | ')} |`),
    '',
    ...skills.map((skill) => `- ${skill.name}: judging beats calling at once by ${margin(skill, 'at once')}%, always waiting by ${
      margin(skill, 'always wait to the end')}% and the best fixed delay (${skill.delay} s) by ${margin(skill, 'best fixed delay')}%.`),
    '',
    failures.length ? `Failed. ${failures.join('. ')}.`
      : 'Passed: judging each call beats every other rule at every skill level by more than three standard errors.',
    '',
  ].join('\n');
  console.log(report);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('../results/policy.md', import.meta.url), report);
    writeFileSync(new URL('../results/policy.json', import.meta.url), JSON.stringify({ plays: PLAYS, skills }, null, 2) + '\n');
  }
  process.exitCode = failures.length ? 1 : 0;
}
