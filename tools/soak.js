/**
 * Plays many games back to back, with the crowd window open, and checks that the machine is ready for the next person
 * after every one: `npm run soak`. Some players finish and save, some skip, some walk off, some hammer the screen.
 *
 *   npm run soak                                  60 plays, sped up, about a minute
 *   npm run soak -- --plays 600 --windows 4       more of the same
 *   npm run soak -- --speed 1 --windows 1 --minutes 45
 *
 * Add `--write name` to keep the results in results/name.md.
 */
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { Random } from '../src/core/random.js';
import { Chrome } from './chrome.js';
import { Robot } from './robot.js';
import { serve } from './serve.js';

/**
 * @param {string} name
 * @param {string} otherwise
 */
function option(name, otherwise) {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? otherwise : process.argv[at + 1] ?? otherwise;
}

const speed = Number(option('speed', '20'));
const windows = Number(option('windows', '4'));
const minutes = Number(option('minutes', '0'));
const plays = Number(option('plays', minutes ? '100000' : '60'));
const file = option('write', '');

/** Times every frame the page draws, in milliseconds. */
const FRAMES = `(() => {
  window.frames = [];
  let last = 0;
  const frame = (now) => { if (last) window.frames.push(now - last); last = now; requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
})()`;

const KINDS = ['save', 'save', 'save', 'save', 'skip', 'hammer', 'leave in play', 'leave at the name'];

/**
 * @param {Robot} robot
 * @param {string} kind
 * @param {Random} random
 */
async function play(robot, kind, random) {
  const { page } = robot;
  await robot.start();
  if (kind === 'leave in play') {
    await robot.call(random.index(6), { after: random.between(0.3, 3) });
    return;
  }
  if (kind === 'hammer') {
    while (await page.run(`lastSeen.kiosk.screen === 'play'`)) await robot.tap(random.between(20, 1900), random.between(20, 1060));
  } else {
    for (let round = 0; round < 6; round++) {
      await robot.call(round, { after: random.between(0.3, 3.5), off: { x: random.normal(0, 50), y: random.normal(0, 50) } });
    }
  }
  await robot.arrive('result', 120);
  if (await page.run(`lastSeen.kiosk.name !== '' || document.getElementById('name').textContent !== ''`)) {
    throw new Error('the last player\'s letters were still there');
  }
  if (kind === 'skip') {
    await page.until('lastSeen.kiosk.shown > 0.5');
    await robot.press('#skip');
  } else {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const length = kind === 'leave at the name' ? 1 + random.index(2) : 3;
    await robot.spell(Array.from({ length }, () => letters[random.index(26)]).join(''));
    if (kind === 'leave at the name') return;
    await robot.press('#save');
    await sleep(30);
    if (await page.run('lastSeen.kiosk.refused')) {
      // A random name can land on the blocklist.
      await robot.spell('XYZ');
      await robot.press('#save');
    }
    await robot.arrive('board', 5);
    if (random.next() < 0.5) {
      await page.until('lastSeen.kiosk.shown > 0.5');
      await robot.press('#next');
    }
  }
}

/** @param {import('./chrome.js').Page} page */
async function measure(page) {
  await page.send('HeapProfiler.collectGarbage');
  const { metrics } = await page.send('Performance.getMetrics');
  const get = (/** @type {string} */ name) => metrics.find((/** @type {{name: string}} */ metric) => metric.name === name)?.value ?? 0;
  return { heap: get('JSHeapUsedSize') / 1e6, nodes: get('Nodes'), listeners: get('JSEventListeners') };
}

/**
 * One machine: a player's window, a crowd window and a stream of people.
 * @param {string} url
 * @param {number} index
 * @param {number} count
 */
async function machine(url, index, count) {
  const random = new Random(1000 + index);
  const chrome = await Chrome.launch();
  try {
    const crowd = await chrome.open(`${url}crowd.html?test`, { width: 1280, height: 720 });
    const page = await chrome.open(`${url}?test&speed=${speed}`);
    const robot = new Robot(page);
    await page.send('Performance.enable');
    await crowd.send('Performance.enable');
    await page.until('lastSeen.crowd');
    await page.run(FRAMES);
    /** @type {string[]} */
    const faults = [];
    /** @type {Record<string, number>} */
    const done = {};
    const samples = [];
    const began = performance.now();
    let saved = 0;
    let total = 0;
    while (total < count && (!minutes || performance.now() - began < minutes * 60_000)) {
      const kind = KINDS[random.index(KINDS.length)];
      try {
        await play(robot, kind, random);
        const left = await robot.leftovers();
        if (left.length) faults.push(`play ${total + 1} (${kind}): ${left.join(', ')}`);
      } catch (error) {
        faults.push(`play ${total + 1} (${kind}): ${error instanceof Error ? error.message : error}`);
        if (faults.length > 5) break;
      }
      total++;
      done[kind] = (done[kind] ?? 0) + 1;
      if (kind === 'save' || kind === 'hammer') saved++;
      if (total % Math.max(1, Math.round(Math.min(count, 200) / 10)) === 1) {
        samples.push({ play: total, player: await measure(page), crowd: await measure(crowd) });
      }
    }
    samples.push({ play: total, player: await measure(page), crowd: await measure(crowd) });
    const kept = await page.run('lastSeen.board.today.entries.length');
    if (kept !== saved) faults.push(`${saved} scores were saved but the board holds ${kept}`);
    faults.push(...page.problems, ...crowd.problems);
    /** @type {number[]} */
    const frames = await page.run('frames');
    return { total, done, faults, samples, frames, kept, minutes: (performance.now() - began) / 60_000 };
  } finally {
    await chrome.close();
  }
}

const server = await serve(0);
const machines = await Promise.all(Array.from({ length: windows }, (_, i) => (
  machine(server.url, i, Math.ceil(plays / windows)))));
server.close();

const total = machines.reduce((sum, { total: n }) => sum + n, 0);
const faults = machines.flatMap(({ faults: found }) => found);
const frames = Float64Array.from(machines.flatMap(({ frames: times }) => times)).sort();
const at = (/** @type {number} */ share) => frames[Math.min(frames.length - 1, Math.floor(frames.length * share))].toFixed(1);
const slow = frames.length - frames.findIndex((ms) => ms > 50);
const late = frames.at(-1) > 50 ? slow : 0;
const kinds = [...new Set(KINDS)].map((kind) => `${machines.reduce((sum, { done }) => sum + (done[kind] ?? 0), 0)} ${kind}`).join(', ');
const round = (/** @type {number} */ n) => n.toFixed(1);
const report = `# Soak${speed === 1 ? ' at booth speed' : ''}

Command: \`npm run soak -- ${process.argv.slice(2).join(' ')}\`

A robot (\`tools/robot.js\`) plays with real pointer events while a crowd window follows, on ${windows} separate
browser${windows > 1 ? 's' : ''} at ${speed === 1 ? 'the speed a person would play' : `${speed} times normal speed`}. After every play
it checks that nothing is left of the last person.

- **${total} plays in ${Math.max(...machines.map(({ minutes: m }) => m)).toFixed(1)} minutes, ${faults.length} faults.** ${kinds}.
- Scores on the boards at the end: ${machines.map(({ kept }) => kept).join(', ')}, as many as were saved.
- Frames drawn: ${frames.length.toLocaleString('en')}. Middle ${at(0.5)} ms, 99th percentile ${at(0.99)} ms, longest ${at(1)} ms; ${late} over 50 ms.

Memory after a forced clean-up, first browser:

| After play | Player window, MB | page elements | listeners | Crowd window, MB | page elements | listeners |
|---|---|---|---|---|---|---|
${machines[0].samples.map(({ play: n, player, crowd }) => `| ${n} | ${round(player.heap)} | ${player.nodes} | ${player.listeners} | ${round(crowd.heap)} | ${crowd.nodes} | ${crowd.listeners} |`).join('\n')}
${faults.length ? `\nFaults:\n\n${faults.map((fault) => `- ${fault}`).join('\n')}\n` : ''}`;
console.log(report);
if (file) writeFileSync(new URL(`../results/${file}.md`, import.meta.url), report);
process.exitCode = faults.length ? 1 : 0;
