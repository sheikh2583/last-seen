/**
 * Plays the finished game in Chrome with both windows open and checks what each screen shows: `npm run browser`.
 * Add `-- --write` to keep the results in results/browser.md and the pictures in docs/screenshots/.
 */
import { Buffer } from 'node:buffer';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { RUNNERS } from '../src/view/palette.js';
import { buildPages } from './build-pages.js';
import { Chrome } from './chrome.js';
import { Robot } from './robot.js';
import { serve } from './serve.js';

const write = process.argv.includes('--write');
const pictures = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));
if (write) mkdirSync(pictures, { recursive: true });

/** @typedef {{what: string, ok: boolean, detail: string}} Check */

/**
 * @param {string} what
 * @param {boolean} ok
 * @param {string | number} [detail]
 * @returns {Check}
 */
const check = (what, ok, detail = '') => ({ what, ok, detail: String(detail) });

/**
 * @param {import('./chrome.js').Page} page
 * @param {string} name
 */
const picture = (page, name) => page.picture(write ? join(pictures, `${name}.png`) : undefined);

/** A few scores to start with, so the boards in the pictures are not empty. */
const SCORES = `if (location.protocol !== 'about:' && !localStorage.getItem('last-seen.board')) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const date = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  const scores = [['MIA', 1310, 'mouse'], ['KOZ', 1122, 'mouse'], ['ADA', 984, 'mouse'], ['ZED', 1076, 'touch'], ['LOU', 788, 'touch']];
  localStorage.setItem('last-seen.board', JSON.stringify({ version: 1, nextId: 6, past: [], today: { date, entries: scores.map(
    ([name, score, pointer], i) => ({ id: i + 1, name, score, pointer, averageMiss: 70, bestMiss: 10, at: now.toISOString() })) } }));
}`;

/**
 * Watches a window's canvas for the runners' own colours, a few times a second. A sample counts only when the window
 * has been in the same state for three frames, so a picture is never compared with the state of the frame before.
 * @param {string} view an expression for the view the window is drawing
 */
const WATCHER = (view) => `(() => {
  const colours = ${JSON.stringify(RUNNERS.map(({ fill }) => [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16))))};
  const small = new OffscreenCanvas(480, 270).getContext('2d', { willReadFrequently: true });
  small.imageSmoothingEnabled = false;
  window.seen = [];
  let last = ''; let steady = 0;
  const look = () => {
    requestAnimationFrame(look);
    const view = ${view};
    if (!view) return;
    const key = [view.round, view.phase, Boolean(view.gap)].join();
    steady = key === last ? steady + 1 : 0;
    last = key;
    if (steady < 3 || steady % 3) return;
    small.drawImage(document.getElementById('arena'), 0, 0, 480, 270);
    const { data } = small.getImageData(0, 0, 480, 270);
    let found = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (colours.some(([r, g, b]) => Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b) < 30)) found++;
    }
    window.seen.push({ round: view.round, phase: view.phase, gap: Boolean(view.gap), found });
  };
  requestAnimationFrame(look);
})()`;

/** Keeps every message the crowd window is sent, with the time it arrived. */
const EAVESDROP = `window.heard = [];
new BroadcastChannel('last-seen').addEventListener('message', ({ data }) => {
  if (data.type === 'state') window.heard.push({ at: performance.timeOrigin + performance.now(), data });
});`;

/** One play by mouse at booth speed, on a 1920 x 1080 screen with the crowd window alongside. @param {string} url */
async function secrecy(url) {
  const chrome = await Chrome.launch();
  try {
    const crowd = await chrome.open(`${url}crowd.html?test`, { before: SCORES + EAVESDROP });
    const page = await chrome.open(`${url}?test`, { before: SCORES });
    const robot = new Robot(page);
    await page.until('lastSeen.crowd');
    await page.until(`lastSeen.kiosk.session.phase === 'reveal' && lastSeen.kiosk.session.clock > 1.9`);
    await Promise.all([picture(page, 'attract'), picture(crowd, 'crowd-attract')]);
    await robot.start();
    const began = performance.now();
    await Promise.all([page.run(WATCHER('lastSeen.kiosk.session')), crowd.run(WATCHER('crowdState?.view'))]);
    const errors = [[12, -8], [35, 20], [-50, 28], [18, 26], [-30, -40], [-14, 20]];
    const locks = [];
    for (let round = 0; round < 6; round++) {
      if (round === 3) {
        await page.until(`lastSeen.kiosk.session.round === 3 && lastSeen.kiosk.session.phase === 'watch' && lastSeen.kiosk.session.clock > 1`);
        await picture(page, 'watch');
      }
      if (round === 3) {
        await page.until(`lastSeen.kiosk.session.round === 3 && lastSeen.kiosk.session.phase === 'cover' && lastSeen.kiosk.session.clock > 0.9`);
        await Promise.all([picture(page, 'cover'), picture(crowd, 'crowd-cover')]);
      }
      const [x, y] = errors[round];
      await robot.call(round, { after: [2.5, 2.2, 1.6, 1.4, 1.8, 1.3][round], off: { x, y } });
      locks.push(await page.run(`(async () => {
        while (lastSeen.kiosk.session.phase === 'cover') await new Promise(requestAnimationFrame);
        return performance.timeOrigin + performance.now() - lastSeen.kiosk.session.clock * 1000;
      })()`));
      if (round === 3) {
        await sleep(700);
        await Promise.all([picture(page, 'locked'), picture(crowd, 'crowd-knows')]);
      }
      if (round === 3 || round === 5) {
        await page.until(`lastSeen.kiosk.session.phase === 'reveal' && lastSeen.kiosk.session.clock > 1.9`);
        await picture(page, round === 3 ? 'reveal' : 'reveal-three');
      }
    }
    await robot.arrive('result');
    const length = (performance.now() - began) / 1000;
    await robot.spell('JOY');
    await picture(page, 'result');
    await robot.press('#save');
    await robot.arrive('board', 5);
    await sleep(500);
    await Promise.all([picture(page, 'board'), picture(crowd, 'crowd-board')]);
    const saved = await page.run('lastSeen.board.today.entries.at(-1)');
    await robot.press('#next');
    const left = await robot.leftovers();

    /** @type {{round: number, phase: string, gap: boolean, found: number}[]} */
    const crowdSaw = await crowd.run('seen');
    /** @type {{round: number, phase: string, gap: boolean, found: number}[]} */
    const playerSaw = await page.run('seen.map(({ round, phase, found }) => ({ round, phase, found }))');
    /** @type {{at: number, data: import('../src/app/link.js').CrowdState}[]} */
    const heard = (await crowd.run('heard')).filter((/** @type {any} */ { data }) => data.screen === 'play');
    const early = heard.filter(({ data }) => data.view.phase !== 'hold' && data.view.phase !== 'reveal');
    const dark = crowdSaw.filter(({ phase, gap }) => phase === 'cover' && !gap);
    const holding = playerSaw.filter(({ phase }) => phase === 'hold');
    const known = crowdSaw.filter(({ phase }) => phase === 'hold');
    const delays = locks.map((lock, round) => {
      const first = heard.find(({ data }) => data.view.round === round && data.view.reveal);
      return first ? first.at - lock : Infinity;
    });
    const hidden = early.filter(({ data }) => data.view.phase === 'cover' && !data.view.gap);
    return [
      check('A whole play at booth speed takes less than three minutes', length < 180, `${length.toFixed(0)} s from the first tap to the score`),
      check('Before the call is locked, no message to the crowd window holds the answer',
        early.length > 0 && early.every(({ data }) => data.view.reveal === null && data.view.call === null), `${early.length} messages`),
      check('While the clouds are shut, no message to the crowd window says where any runner is',
        hidden.length > 0 && hidden.every(({ data }) => data.view.runners.length === 0), `${hidden.length} messages`),
      check('While the clouds are shut, no runner is drawn on the crowd screen',
        dark.length > 50 && dark.every(({ found }) => found === 0),
        `${dark.length} frames sampled, most runner-coloured pixels in one: ${Math.max(...dark.map(({ found }) => found))}`),
      check('The same test does see the runners once the crowd is told', known.some(({ found }) => found > 20),
        `up to ${Math.max(...known.map(({ found }) => found))} pixels`),
      check('The crowd is told as soon as the call is locked', delays.every((ms) => ms < 150), `slowest ${Math.max(...delays).toFixed(0)} ms`),
      check('The player is not shown the answer during that wait', holding.length > 30 && holding.every(({ found }) => found === 0),
        `${holding.length} frames sampled`),
      check('A mouse score goes on the mouse board', saved.name === 'JOY' && saved.pointer === 'mouse'),
      check('Next player starts clean', left.length === 0, left.join(', ')),
      check('Neither window reported an error', page.problems.length + crowd.problems.length === 0, [...page.problems, ...crowd.problems].join('; ')),
    ];
  } finally {
    await chrome.close();
  }
}

/** One play by touch on a tablet, and a name that is not allowed. @param {string} url */
async function touch(url) {
  const chrome = await Chrome.launch();
  try {
    const page = await chrome.open(`${url}?test&speed=3`, { width: 1180, height: 820, scale: 2, touch: true, before: SCORES });
    const robot = new Robot(page, { touch: true });
    await robot.arrive('attract');
    await sleep(500);
    await picture(page, 'tablet-attract');
    await robot.start();
    for (let round = 0; round < 6; round++) {
      await robot.call(round, { after: 1.2, off: { x: 25, y: -15 } });
      if (round === 4) {
        await page.until(`lastSeen.kiosk.session.phase === 'reveal' && lastSeen.kiosk.session.clock > 1.8`);
        await picture(page, 'tablet-reveal');
      }
    }
    await robot.arrive('result');
    const rude = Buffer.from('4655434b'.slice(0, 6), 'hex').toString();
    await robot.spell(rude);
    await robot.press('#save');
    await sleep(200);
    const refused = await page.run('lastSeen.kiosk.refused && lastSeen.kiosk.screen === "result"');
    await robot.spell('SKY');
    await picture(page, 'tablet-result');
    const sizes = await page.run(`[...document.querySelectorAll('#keys button, #choices button')].map((key) => {
      const { width, height } = key.getBoundingClientRect();
      return Math.min(width, height);
    })`);
    await robot.press('#save');
    await robot.arrive('board', 5);
    const saved = await page.run('lastSeen.board.today.entries.at(-1)');
    await robot.press('#next');
    const left = await robot.leftovers();
    return [
      check('A name on the blocklist is refused and can be replaced', refused === true),
      check('A touch score goes on the touch board', saved.name === 'SKY' && saved.pointer === 'touch'),
      check('Every key on a 1180 x 820 tablet is at least 44 px', Math.min(...sizes) >= 44, `smallest ${Math.min(...sizes).toFixed(0)} px`),
      check('Next player starts clean after touch', left.length === 0, left.join(', ')),
      check('The touch window reported no error', page.problems.length === 0, page.problems.join('; ')),
    ];
  } finally {
    await chrome.close();
  }
}

/** People who leave, and staff. @param {string} url */
async function people(url) {
  const chrome = await Chrome.launch();
  try {
    const page = await chrome.open(`${url}?test&speed=6`, { before: SCORES });
    const robot = new Robot(page);
    await robot.start();
    await page.until(`!document.getElementById('warning').hidden`);
    await picture(page, 'walked-off');
    const midPlay = await robot.leftovers();
    await robot.start();
    for (let round = 0; round < 6; round++) await robot.call(round);
    await robot.arrive('result');
    await robot.spell('AB');
    const atResult = await robot.leftovers();
    const unsaved = await page.run('lastSeen.board.today.entries.length');
    await robot.start();
    for (let round = 0; round < 6; round++) await robot.call(round);
    await robot.arrive('result');
    const fresh = await page.run(`lastSeen.kiosk.name === '' && [...document.querySelectorAll('#name > span')].every((slot) => !slot.textContent)`);
    await page.key('Escape');
    await robot.arrive('attract');

    await page.key('F2');
    await page.until(`document.getElementById('staff').open`, 5);
    await sleep(200);
    await picture(page, 'staff');
    await robot.press('#staff-list button');
    const once = await page.run('lastSeen.board.today.entries.length');
    await robot.press('#staff-list button');
    const twice = await page.run('lastSeen.board.today.entries.length');
    await robot.press('#new-day');
    await robot.press('#new-day');
    const cleared = await page.run('lastSeen.board.today.entries.length === 0');
    return [
      check('Walking off in the middle of a play warns, then resets', midPlay.length === 0, midPlay.join(', ')),
      check('Walking off with a name half typed resets and saves nothing', atResult.length === 0 && unsaved === 5, atResult.join(', ')),
      check('The next result has no letters left from the last player', fresh === true),
      check('Removing a score takes two presses', once === 5 && twice === 4, `${once} scores after one press, ${twice} after two`),
      check('Starting a new day clears the board', cleared === true),
      check('The staff run reported no error', page.problems.length === 0, page.problems.join('; ')),
    ];
  } finally {
    await chrome.close();
  }
}

/** The published files, with the server switched off after the first visit. */
async function offline() {
  const target = join(mkdtempSync(join(tmpdir(), 'last-seen-pages-')), 'dist');
  const { version } = buildPages(target);
  const server = await serve(0, target);
  // Not "localhost": the game keeps no offline copy there, so that changes show up while working on it.
  const url = server.url.replace('localhost', '127.0.0.1');
  const chrome = await Chrome.launch();
  try {
    const page = await chrome.open(`${url}?test&speed=4`);
    await page.run('navigator.serviceWorker.ready.then(() => true)');
    const caches = await page.run('caches.keys()');
    server.close();
    await sleep(300);
    const gone = await fetch(url).then(() => false, () => true);
    await page.go(`${url}?test&speed=4`);
    const crowd = await chrome.open(`${url}crowd.html?test`);
    const robot = new Robot(page);
    await page.until('lastSeen.crowd', 10);
    await robot.start();
    for (let round = 0; round < 6; round++) await robot.call(round);
    await robot.arrive('result');
    await robot.spell('OFF');
    await robot.press('#save');
    await robot.arrive('board', 5);
    await crowd.until(`crowdState?.screen === 'board'`, 5);
    await page.go(`${url}?test`);
    const kept = await page.run(`lastSeen.board.today.entries.some(({ name }) => name === 'OFF')`);
    return [
      check('The published files keep one offline copy', caches.length === 1 && caches[0] === `last-seen-${version}`, caches.join(', ')),
      check('With the server off, the game loads, plays to the end and saves', gone && kept === true),
      check('With the server off, the crowd window opens and follows', true),
    ];
  } finally {
    await chrome.close();
    rmSync(join(target, '..'), { recursive: true, force: true });
  }
}

const server = await serve(0);
const began = performance.now();
const checks = (await Promise.all([secrecy(server.url), touch(server.url), people(server.url), offline()])).flat();
server.close();
const failed = checks.filter(({ ok }) => !ok).length;
const lines = checks.map(({ what, ok, detail }) => `| ${ok ? 'pass' : '**FAIL**'} | ${what} | ${detail} |`);
const report = `# Browser check

Command: \`npm run browser -- --write\`

A robot (\`tools/robot.js\`) plays the finished game in Chrome with real mouse, touch and key events. It reads the answers
out of the game, so its scores mean nothing; what is checked is what the screens show and what passes between them.

${checks.length - failed} of ${checks.length} passed in ${((performance.now() - began) / 1000).toFixed(0)} s.

| | Check | Detail |
|---|---|---|
${lines.join('\n')}
`;
console.log(report);
if (write) writeFileSync(new URL('../results/browser.md', import.meta.url), report);
process.exitCode = failed ? 1 : 0;
