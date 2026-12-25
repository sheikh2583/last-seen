/**
 * Is one player's layout as good as the next one's? Run with `npm run fairness`.
 * A simulated player of fixed skill plays each layout many times; the averages should hardly differ.
 * With --write, saves results/fairness.md and results/fairness.json.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createLayout } from '../src/core/layout.js';
import { Random } from '../src/core/random.js';
import { judged, playRound, SKILLS } from './player.js';
import { runAll } from './pool.js';

const LAYOUTS = 5000;
const PLAYS = 200;
const JOBS = 10;
/** The settings the policy test chose for each skill. @type {{name: string, limit: number, patience: number}[]} */
const SETTINGS = JSON.parse(readFileSync(new URL('../results/policy.json', import.meta.url), 'utf8')).skills;
/** The paths may move an average score by this much, as a share of it, and no more. */
const ALLOWED = 0.08;
/** Glimpse times used for every layout when only the paths are being compared: the middle of each quarter. */
const SAME_GLIMPSES = [2.16, 3.71, 1.39, 2.94];

/** @typedef {{mean: number, variance: number}} LayoutScore */

/** @param {{name: string, limit: number, patience: number, sameGlimpses: boolean, from: number, to: number}} job */
function measure({ name, limit, patience, sameGlimpses, from, to }) {
  const policy = judged(limit, patience);
  /** @type {LayoutScore[]} */
  const layouts = [];
  for (let index = from; index < to; index++) {
    const layout = createLayout(20_000_000 + index * 101);
    if (sameGlimpses) {
      const rounds = layout.rounds.filter((round) => round.glimpseAt !== null);
      rounds.forEach((round, i) => { round.glimpseAt = SAME_GLIMPSES[i]; });
    }
    const random = new Random(index);
    let sum = 0;
    let squares = 0;
    for (let play = 0; play < PLAYS; play++) {
      const score = layout.rounds.reduce((total, round) => total + playRound(round, SKILLS[name], policy, random), 0);
      sum += score;
      squares += score * score;
    }
    const mean = sum / PLAYS;
    layouts.push({ mean, variance: (squares - PLAYS * mean * mean) / (PLAYS - 1) });
  }
  return layouts;
}

if (!isMainThread) {
  parentPort?.postMessage(measure(workerData));
} else {
  const studies = [true, false].flatMap((sameGlimpses) => SETTINGS.map((settings) => ({ ...settings, sameGlimpses })));
  const jobs = studies.flatMap((study, number) => Array.from({ length: JOBS }, (_, i) => ({
    ...study, number, from: (LAYOUTS / JOBS) * i, to: (LAYOUTS / JOBS) * (i + 1),
  })));
  const answers = await runAll(new URL(import.meta.url), jobs);
  const results = studies.map(({ name, sameGlimpses }, number) => {
    /** @type {LayoutScore[]} */
    const layouts = jobs.flatMap((job, i) => (job.number === number ? answers[i] : []));
    const mean = layouts.reduce((sum, layout) => sum + layout.mean, 0) / LAYOUTS;
    const within = layouts.reduce((sum, layout) => sum + layout.variance, 0) / LAYOUTS;
    const spread = layouts.reduce((sum, layout) => sum + (layout.mean - mean) ** 2, 0) / (LAYOUTS - 1);
    // Averages over a limited number of plays wobble by themselves; that part is not the layout's doing.
    const between = Math.max(0, spread - within / PLAYS);
    const sorted = layouts.map((layout) => layout.mean).sort((a, b) => a - b);
    return {
      name,
      sameGlimpses,
      mean: Math.round(mean),
      luckOfTheLayout: Math.round(Math.sqrt(between)),
      share: Number((Math.sqrt(between) / mean).toFixed(3)),
      playToPlay: Math.round(Math.sqrt(within)),
      shareOfVariance: Number((between / (between + within)).toFixed(3)),
      p5: Math.round(sorted[Math.floor(LAYOUTS * 0.05)]),
      p95: Math.round(sorted[Math.floor(LAYOUTS * 0.95)]),
    };
  });
  const failed = results.filter((result) => result.sameGlimpses && result.share > ALLOWED);
  const report = [
    '# Fairness test',
    '',
    `Command: \`npm run fairness -- --write\`. ${LAYOUTS.toLocaleString('en')} layouts, each played ${PLAYS} times by a simulated player of fixed skill.`,
    '',
    'The players are simulated. Their skill levels are assumptions set in `sim/player.js`, not measurements of people.',
    '',
    'What differs from one layout to the next is where the runners go and when the clouds part. The first three rows',
    'give every layout the same glimpse times, so only the paths differ, and those have to be even. The last three rows',
    'are the real game. Most of the extra spread is a glimpse arriving just before the player would have called,',
    'which is the risk the game asks them to take.',
    '',
    '| What differs | Player | Mean score | Spread between layouts (SD) | As a share of the score | Spread between plays of one layout (SD) | Share of all variation due to layout | Middle 90% of layout averages |',
    '|---|---|---:|---:|---:|---:|---:|---:|',
    ...results.map((s) => `| ${s.sameGlimpses ? 'paths only' : 'paths and glimpse times'} | ${s.name} | ${s.mean} | ${s.luckOfTheLayout} | ${(s.share * 100).toFixed(1)}% | ${s.playToPlay} | ${(s.shareOfVariance * 100).toFixed(1)}% | ${s.p5} to ${s.p95} |`),
    '',
    failed.length ? `Failed: the paths move the score by more than ${ALLOWED * 100}% for ${failed.map((s) => s.name).join(', ')}.`
      : `Passed: for every player the paths move the average score by less than ${ALLOWED * 100}%.`,
    '',
  ].join('\n');
  console.log(report);
  if (process.argv.includes('--write')) {
    writeFileSync(new URL('../results/fairness.md', import.meta.url), report);
    writeFileSync(new URL('../results/fairness.json', import.meta.url), JSON.stringify({ layouts: LAYOUTS, plays: PLAYS, results }, null, 2) + '\n');
  }
  process.exitCode = failed.length ? 1 : 0;
}
