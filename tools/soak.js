/**
 * Plays many games back to back, with the crowd window open, and checks that the machine is ready for the next person
 * after every one: `npm run soak`. Some players finish and save, some skip, some walk off, some hammer the screen, and
 * about a third come in twos.
 *
 *   npm run soak                                  60 plays, sped up, about a minute
 *   npm run soak -- --plays 600 --windows 12      more of the same
 *   npm run soak -- --speed 1 --windows 1 --minutes 45
 *
 * Add `--write name` to keep the results in results/name.md.
 */
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { DUEL_GRACE, PLAY_GRACE } from '../src/core/kiosk.js';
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

const speed = Number(option('speed', '8'));
const windows = Number(option('windows', '8'));
const minutes = Number(option('minutes', '0'));
const plays = Number(option('plays', minutes ? '100000' : '60'));
const file = option('write', '');

/** Counts frames by how long they took, in tenths of a millisecond. A fixed size, so that measuring uses no more memory. */
const FRAMES = `(() => {
  window.frames = new Uint32Array(10_000);
  let last = 0;
  const frame = (now) => {
    if (last) window.frames[Math.min(9999, Math.round((now - last) * 10))]++;
    last = now;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})()`;

/** Notes what the game looked like in the frame where one screen gave way to another, and which buttons were let go of. Keeps the last few. */
const CHANGES = `(() => {
  window.changes = [];
  window.pressed = [];
  addEventListener('pointerup', ({ clientX, clientY }) => {
    const button = document.elementFromPoint(clientX, clientY)?.closest('button');
    const { screen, shown } = lastToKnow.kiosk;
    if (button && screen !== 'play' && screen !== 'duel') window.pressed.push(screen + ' ' + (button.id || button.textContent) + ' at ' + shown.toFixed(1));
    if (window.pressed.length > 8) window.pressed.shift();
  }, true);
  let before = lastToKnow.kiosk;
  const look = () => {
    const { kiosk } = lastToKnow;
    if (kiosk.screen !== before.screen) {
      window.changes.push({ from: before.screen, to: kiosk.screen, idle: before.idle, name: kiosk.name });
      if (window.changes.length > 4) window.changes.shift();
    }
    before = kiosk;
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
})()`;

/** Seconds without a touch before a play is dropped, at the settings a new machine starts with. */
const WALKED_OFF = 25 + PLAY_GRACE;

const ALONE = ['save', 'save', 'save', 'save', 'skip', 'hammer', 'leave in play', 'leave at the name'];
/** People who come in twos. */
const TWO = ['two finish', 'two finish', 'both leave', 'one leaves', 'two hammer'];
const KINDS = [...ALONE, ...TWO];

/**
 * @param {Robot} robot
 * @param {string} kind
 * @param {Random} random
 * @returns {Promise<string>} what came of it: the kind of pair, or 'too slow'
 */
async function playForTwo(robot, kind, random) {
  const { page } = robot;
  const before = await page.run('JSON.stringify(lastToKnow.board)');
  await robot.start(true);
  /** Which player makes each call, and the last call before somebody leaves. */
  const seats = [0, 1, 1, 0, 0, 1, 1, 0];
  const leaver = random.index(2);
  const last = random.index(8);
  if (kind === 'two hammer') {
    while (await page.run(`lastToKnow.kiosk.screen === 'duel'`)) await robot.tap(random.between(20, 1900), random.between(20, 1060));
  } else {
    for (let number = 0; number < 8; number++) {
      if (kind === 'both leave' && number > last) return kind;
      if (kind === 'one leaves' && seats[number] === leaver && number > last) continue;
      await robot.callForTwo(number, { after: random.between(0.3, 2.6), off: { x: random.normal(0, 60), y: random.normal(0, 60) } });
    }
    if (kind === 'both leave') return kind;
  }
  await robot.wait(`lastToKnow.kiosk.screen !== 'duel'`, 90);
  await page.run('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))');
  const ended = await page.run(`changes.findLast(({ from }) => from === 'duel')`);
  if (ended.to !== 'winner') {
    if (ended.idle > 25 + DUEL_GRACE - 1 && robot.silence >= ended.idle) return 'too slow';
    throw new Error(`dropped to ${ended.to} with the last touch ${robot.silence.toFixed(1)} s ago`);
  }
  if (await page.run('JSON.stringify(lastToKnow.board)') !== before) throw new Error('a game for two changed the board');
  // Someone still hammering can press the button themselves, once it can be pressed.
  if (kind !== 'two hammer' && random.next() < 0.5) {
    await robot.settled();
    await robot.press('#again');
  }
  return kind;
}

/**
 * @param {Robot} robot
 * @param {string} kind
 * @param {Random} random
 * @returns {Promise<string>} what came of it: the kind of person, or 'too slow'
 */
async function play(robot, kind, random) {
  const { page } = robot;
  if (TWO.includes(kind)) return playForTwo(robot, kind, random);
  await robot.start();
  await page.run('pressed.length = 0');
  if (kind === 'leave in play') {
    await robot.call(random.index(6), { after: random.between(0.3, 3) });
    return kind;
  }
  if (kind === 'hammer') {
    while (await page.run(`lastToKnow.kiosk.screen === 'play'`)) {
      await robot.tap(random.between(20, 1900), random.between(20, 1060));
    }
  } else {
    for (let round = 0; round < 6; round++) {
      const off = { x: random.normal(0, 50), y: random.normal(0, 50) };
      await robot.call(round, { after: random.between(0.3, 3.5), off });
    }
  }
  await robot.wait(`lastToKnow.kiosk.screen !== 'play'`, 90);
  await page.run('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))');
  const ended = await page.run(`changes.findLast(({ from }) => from === 'play')`);
  if (ended.to !== 'result') {
    // On a busy computer the robot can miss several calls running. Then it has walked off as far as the game can tell.
    if (ended.idle > WALKED_OFF - 1 && robot.silence >= ended.idle) return 'too slow';
    throw new Error(`dropped to ${ended.to} with the last touch ${robot.silence.toFixed(1)} s ago`);
  }
  if (ended.name) throw new Error('the last player\'s letters were still there');
  // One last blow can land on Skip when the computer stalls between two of them. The game then does as it is told.
  if (kind === 'hammer' && await page.run(`lastToKnow.kiosk.screen === 'attract' && pressed.at(-1)?.startsWith('result skip')`)) return 'hammered skip';
  if (kind === 'skip') {
    await robot.settled();
    await robot.press('#skip');
  } else {
    await robot.settled();
    // Someone still hammering when the result appears can type a letter or two. They are the player's own.
    while (await page.run(`lastToKnow.kiosk.name !== ''`)) await robot.press('#keys .delete');
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const length = kind === 'leave at the name' ? 1 + random.index(2) : 3;
    await robot.spell(Array.from({ length }, () => letters[random.index(26)]).join(''));
    if (kind === 'leave at the name') return kind;
    const typed = await page.run('lastToKnow.kiosk.name');
    await robot.press('#save');
    await sleep(30);
    if (await page.run('lastToKnow.kiosk.refused')) {
      // A random name can land on the blocklist.
      await robot.spell('XYZ');
      await robot.press('#save');
    }
    await robot.arrive('board', 5).catch(async (error) => {
      throw new Error(`${error.message}, with "${typed}" typed; buttons: ${await page.run(`pressed.join(', ')`)}`);
    });
    if (random.next() < 0.5) {
      await robot.settled();
      await robot.press('#next');
    }
  }
  return kind;
}

/** @param {import('./chrome.js').Page} page */
async function measure(page) {
  await page.send('HeapProfiler.collectGarbage');
  const { metrics } = await page.send('Performance.getMetrics');
  /** @type {Map<string, number>} */
  const values = new Map(metrics.map((/** @type {{name: string, value: number}} */ { name, value }) => [name, value]));
  const get = (/** @type {string} */ name) => values.get(name) ?? 0;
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
    const robot = new Robot(page, { speed });
    await page.send('Performance.enable');
    await crowd.send('Performance.enable');
    await page.until('lastToKnow.crowd');
    await page.run(FRAMES);
    await page.run(CHANGES);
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
        const outcome = await play(robot, kind, random);
        const left = await robot.leftovers();
        if (outcome === 'save' || outcome === 'hammer') saved++;
        done[outcome] = (done[outcome] ?? 0) + 1;
        if (left.length) faults.push(`play ${total + 1} (${kind}): ${left.join(', ')}`);
      } catch (error) {
        faults.push(`play ${total + 1} (${kind}): ${error instanceof Error ? error.message : error}`);
        if (faults.length > 5) break;
      }
      total++;
      if (total % Math.max(1, Math.round(Math.min(count, 200) / 10)) === 1) {
        samples.push({ play: total, player: await measure(page), crowd: await measure(crowd) });
      }
    }
    samples.push({ play: total, player: await measure(page), crowd: await measure(crowd) });
    const kept = await page.run('lastToKnow.board.today.entries.length');
    if (kept !== saved) faults.push(`${saved} scores were saved but the board holds ${kept}`);
    faults.push(...page.problems, ...crowd.problems);
    /** @type {number[]} */
    const frames = await page.run('Array.from(frames)');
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
/** Every machine's frames together: how many took each tenth of a millisecond. */
const frames = Array.from({ length: 10_000 }, (_, i) => machines.reduce((sum, one) => sum + one.frames[i], 0));
const drawn = frames.reduce((sum, count) => sum + count, 0);
/** @param {number} share */
const at = (share) => {
  let seen = 0;
  return (frames.findIndex((count) => (seen += count) >= drawn * share) / 10).toFixed(1);
};
const late = frames.slice(501).reduce((sum, count) => sum + count, 0);
/** @param {string} kind */
const count = (kind) => machines.reduce((sum, { done }) => sum + (done[kind] ?? 0), 0);
const slow = count('too slow');
const skipped = count('hammered skip');
const kinds = [...new Set(KINDS)]
  .map((kind) => `${count(kind)} ${kind}`)
  .join(', ');
const pairs = TWO.filter((kind, i) => TWO.indexOf(kind) === i).reduce((sum, kind) => sum + count(kind), 0);
const lasted = Math.max(...machines.map(({ minutes: m }) => m)).toFixed(1);
const rows = machines[0].samples.map(({ play: n, player, crowd }) => {
  const cells = [player, crowd].flatMap(({ heap, nodes, listeners }) => [heap.toFixed(1), nodes, listeners]);
  return `| ${[n, ...cells].join(' | ')} |`;
}).join('\n');
const report = `# Soak${speed === 1 ? ' at booth speed' : ''}

Command: \`npm run soak -- ${process.argv.slice(2).join(' ')}\`

A robot (\`tools/robot.js\`) plays with real pointer events while a crowd window follows, on ${windows} separate
browser${windows > 1 ? 's' : ''} at ${speed === 1 ? 'the speed a person would play' : `${speed} times normal speed`}. After every play
it checks that nothing is left of the last person.

- **${total} plays in ${lasted} minutes, ${faults.length} faults.** ${kinds}.${slow ? `
- In ${slow} more, the computer was too busy for the robot to call in time, and the game reset itself as it does for a walk-off.` : ''}${skipped ? `
- In ${skipped} more, the last blow of someone hammering the glass landed on Skip, and the game skipped.` : ''}
- ${pairs} of them were games for two; the boards were the same after each as before it.
- Scores on the boards at the end: ${machines.map(({ kept }) => kept).join(', ')}, as many as were saved.
- Frames drawn: ${drawn.toLocaleString('en')}. Middle ${at(0.5)} ms, 99th percentile ${at(0.99)} ms, longest ${at(1)} ms; ${late} over 50 ms.

Memory after a forced clean-up, first browser:

| After play | Player window, MB | page elements | listeners | Crowd window, MB | page elements | listeners |
|---|---|---|---|---|---|---|
${rows}
${faults.length ? `\nFaults:\n\n${faults.map((fault) => `- ${fault}`).join('\n')}\n` : ''}`;
console.log(report);
if (file) writeFileSync(new URL(`../results/${file}.md`, import.meta.url), report);
process.exitCode = faults.length ? 1 : 0;
