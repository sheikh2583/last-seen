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
import { COLOURS, RUNNERS } from '../src/view/palette.js';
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
const SCORES = `if (location.protocol !== 'about:' && !localStorage.getItem('last-to-know.board')) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const date = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  const scores = [['MIA', 1310, 'mouse'], ['KOZ', 1122, 'mouse'], ['ADA', 984, 'mouse'], ['ZED', 1076, 'touch'], ['LOU', 788, 'touch']];
  if (window.name === 'full') scores.push(['WOW', 2044, 'mouse'], ['MWM', 2380, 'touch'], ['WOW', 1002, 'touch']);
  localStorage.setItem('last-to-know.board', JSON.stringify({ version: 1, nextId: 9, past: [], today: { date, entries: scores.map(
    ([name, score, pointer], i) => ({ id: i + 1, name, score, pointer, averageMiss: 70, bestMiss: 10, at: now.toISOString() })) } }));
}`;

/** @param {string} hex */
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The player's window, described the way WATCHER wants it. */
const PLAYING = `(({ session: { round, phase, clock, layout } }) => {
  const at = layout.rounds[round].glimpseAt;
  return { round, phase, gap: phase === 'cover' && at !== null && clock >= at && clock < at + 0.3 };
})(lastToKnow.kiosk)`;

/** The same for a game for two. */
const PLAYING_TWO = `(({ duel }) => duel && {
  round: duel.round, phase: duel.phase, gap: duel.phase === 'change' && duel.clock >= 1.3,
})(lastToKnow.kiosk)`;

/**
 * Watches a window's canvas for the runners' own colours and for bare court, a few times a second. A sample counts only when the window
 * has been in the same state for three frames, so a picture is never compared with the state of the frame before.
 * @param {string} view an expression for the view the window is drawing
 */
const WATCHER = (view) => `(() => {
  const colours = ${JSON.stringify(RUNNERS.map(({ fill }) => rgb(fill)))};
  const floor = ${JSON.stringify([COLOURS.court, COLOURS.courtDeep, COLOURS.apron].map(rgb))};
  const near = (data, i) => ([r, g, b]) => Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b) < 30;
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
    let ground = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (colours.some(near(data, i))) found++;
      if (floor.some(near(data, i))) ground++;
    }
    window.seen.push({ round: view.round, phase: view.phase, gap: Boolean(view.gap), found, open: ground / (480 * 270) });
  };
  requestAnimationFrame(look);
})()`;

/** Keeps every message the crowd window is sent, with the time it arrived. */
const EAVESDROP = `window.heard = [];
new BroadcastChannel('last-to-know').addEventListener('message', ({ data }) => {
  if (data.type === 'state') window.heard.push({ at: performance.timeOrigin + performance.now(), data });
});`;

/** One play by mouse at booth speed, on a 1920 x 1080 screen with the crowd window alongside. @param {string} url */
async function secrecy(url) {
  const chrome = await Chrome.launch();
  try {
    const crowd = await chrome.open(`${url}crowd.html?test`, { before: SCORES + EAVESDROP });
    const page = await chrome.open(`${url}?sharp&test`, { before: SCORES });
    const robot = new Robot(page);
    await page.until('lastToKnow.crowd');
    await page.until(`lastToKnow.kiosk.session.phase === 'reveal' && lastToKnow.kiosk.session.clock > 1.9`);
    await Promise.all([picture(page, 'attract'), picture(crowd, 'crowd-attract')]);
    await robot.start();
    const began = performance.now();
    await Promise.all([page.run(WATCHER(PLAYING)), crowd.run(WATCHER('crowdState?.view'))]);
    const errors = [[12, -8], [35, 20], [-50, 28], [18, 26], [-30, -40], [-14, 20]];
    const locks = [];
    for (let round = 0; round < 6; round++) {
      if (round === 3) {
        await page.until(`lastToKnow.kiosk.session.round === 3 && lastToKnow.kiosk.session.phase === 'watch' && lastToKnow.kiosk.session.clock > 1`);
        await picture(page, 'watch');
      }
      if (round === 3) {
        await page.until(`lastToKnow.kiosk.session.round === 3 && lastToKnow.kiosk.session.phase === 'cover' && lastToKnow.kiosk.session.clock > 0.9`);
        await Promise.all([picture(page, 'cover'), picture(crowd, 'crowd-cover')]);
      }
      const [x, y] = errors[round];
      // In two rounds, wait for the glimpse, so that there is one to look at.
      const glimpse = round === 2 || round === 4 ? await page.run(`lastToKnow.kiosk.session.layout.rounds[${round}].glimpseAt`) : 0;
      await robot.call(round, { after: glimpse ? glimpse + 0.35 : [2.5, 2.2, 0, 1.4, 0, 1.3][round], off: { x, y } });
      locks.push(await page.run(`(async () => {
        while (lastToKnow.kiosk.session.phase === 'cover') await new Promise(requestAnimationFrame);
        return performance.timeOrigin + performance.now() - lastToKnow.kiosk.session.clock * 1000;
      })()`));
      if (round === 3) {
        // Late enough for the replay to have landed, early enough for the player still to be in the dark.
        await sleep(1150);
        await Promise.all([picture(page, 'locked'), picture(crowd, 'crowd-knows')]);
      }
      if (round === 3 || round === 5) {
        await page.until(`lastToKnow.kiosk.session.phase === 'reveal' && lastToKnow.kiosk.session.clock > 1.9`);
        await picture(page, round === 3 ? 'reveal' : 'reveal-three');
      }
    }
    await robot.arrive('result');
    const length = (performance.now() - began) / 1000;
    await robot.wait('lastToKnow.kiosk.shown > 2.6', 4);
    await robot.spell('JOY');
    await picture(page, 'result');
    await robot.press('#save');
    await robot.arrive('board', 5);
    await sleep(500);
    await Promise.all([picture(page, 'board'), picture(crowd, 'crowd-board')]);
    const saved = await page.run('lastToKnow.board.today.entries.at(-1)');
    await robot.press('#next');
    const left = await robot.leftovers();

    /** @type {{round: number, phase: string, gap: boolean, found: number, open: number}[]} */
    const crowdSaw = await crowd.run('seen');
    /** @type {{round: number, phase: string, gap: boolean, found: number, open: number}[]} */
    const playerSaw = await page.run('seen');
    const glimpses = [playerSaw, crowdSaw].map((saw) => saw.filter(({ phase, gap }) => phase === 'cover' && gap).map(({ open }) => open));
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
      check('A glimpse opens a small hole and leaves the rest of the cloud alone, on both screens',
        glimpses.every((open) => open.length > 3 && Math.max(...open) > 0.005 && Math.max(...open) < 0.15),
        `at most ${glimpses.map((open) => `${(Math.max(...open) * 100).toFixed(0)}%`).join(' and ')} of the court in view`),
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

/** A game for two by mouse at booth speed, with the crowd window alongside. @param {string} url */
async function together(url) {
  const chrome = await Chrome.launch();
  try {
    const crowd = await chrome.open(`${url}crowd.html?test`, { before: SCORES + EAVESDROP });
    const page = await chrome.open(`${url}?sharp&test`, { before: SCORES });
    const robot = new Robot(page);
    const at = (/** @type {string} */ when) => page.until(`(({ duel: d }) => !d || (${when}))(lastToKnow.kiosk)`);
    const both = (/** @type {string} */ name) => Promise.all([picture(page, `two-${name}`), picture(crowd, `crowd-two-${name}`)]);
    await page.until('lastToKnow.crowd');
    const before = await page.run('JSON.stringify(lastToKnow.board)');
    await robot.start(true);
    const began = performance.now();
    await Promise.all([page.run(WATCHER(PLAYING_TWO)), crowd.run(WATCHER('crowdState?.view.duel && crowdState.view'))]);
    // In the order the calls are made: player 1, 2, 2, 1, 1, 2, 2, 1.
    const errors = [[25, 18], [-50, 60], [70, 40], [6, -8], [40, -25], [-90, 70], [22, 30], [-12, 6]];
    const locks = [];
    /** Whether a first call left any mark on either screen. */
    const marks = [];
    for (const [number, [x, y]] of errors.entries()) {
      if (number === 4) {
        await at(`d.round === 2 && d.clock > 0.6`);
        await both('first');
      }
      if (number === 5) {
        await at(`d.phase === 'change' && d.clock > 0.6`);
        await both('change');
      }
      // One set of pictures a phase, each in another round: taking them can last longer than the phase.
      if (number === 3) {
        await at(`d.phase === 'change' && d.clock > 1.36`);
        await picture(page, 'two-look');
      }
      if (number === 7) {
        await at(`d.phase === 'cover' && d.clock > 0.6`);
        await both('cover');
      }
      await robot.callForTwo(number, { after: [2.1, 1.9, 2.3, 1.7, 2, 2.2, 1.8, 2.4][number], off: { x, y } });
      if (number % 2) {
        locks.push(await page.run(`(async () => {
          while (lastToKnow.kiosk.duel.phase === 'cover') await new Promise(requestAnimationFrame);
          return performance.timeOrigin + performance.now() - lastToKnow.kiosk.duel.clock * 1000;
        })()`));
      } else {
        await page.run('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))');
        marks.push(await page.run(`(({ duel }) => duel.phase === 'change' && document.getElementById('both').hidden)(lastToKnow.kiosk)`));
      }
      if (number === 5) {
        await sleep(1000);
        await both('locked');
        await at(`d.phase === 'reveal' && d.clock > 3.2`);
        await both('reveal');
      }
    }
    await robot.arrive('winner');
    const length = (performance.now() - began) / 1000;
    await sleep(900);
    await both('winner');
    const [kiosk, title, crowdSays] = await Promise.all([
      page.run('(({ duel, winner }) => ({ winner, calls: duel.calls.map(({ seat, points, call }) => ({ seat, points, made: Boolean(call) })) }))(lastToKnow.kiosk)'),
      page.run(`document.querySelector('#outcome .who').textContent`), crowd.run(`document.querySelector('#line').textContent`),
    ]);
    const added = [0, 1].map((seat) => kiosk.calls.reduce((/** @type {number} */ sum, /** @type {any} */ call) => sum + (call.seat === seat ? call.points : 0), 0));
    const wins = `Player ${kiosk.winner.winner + 1} wins`;
    await robot.press('#again');
    const left = await robot.leftovers();
    const after = await page.run('JSON.stringify(lastToKnow.board)');
    /** @type {{round: number, phase: string, gap: boolean, found: number, open: number}[]} */
    const crowdSaw = await crowd.run('seen');
    /** @type {{round: number, phase: string, gap: boolean, found: number, open: number}[]} */
    const playersSaw = await page.run('seen');
    /** @type {{at: number, data: import('../src/app/link.js').CrowdState}[]} */
    const heard = (await crowd.run('heard')).filter((/** @type {any} */ { data }) => data.screen === 'duel');
    const hidden = heard.filter(({ data }) => data.view.phase === 'cover' || data.view.phase === 'change');
    const dark = crowdSaw.filter(({ phase }) => phase === 'cover' || phase === 'change');
    const holding = playersSaw.filter(({ phase }) => phase === 'hold');
    const looks = playersSaw.filter(({ phase, gap }) => phase === 'change' && gap);
    const under = playersSaw.filter(({ phase, gap }) => phase === 'cover' || (phase === 'change' && !gap));
    const delays = locks.map((lock, round) => {
      const first = heard.find(({ data }) => data.view.round === round && data.view.duel?.reveal);
      return first ? first.at - lock : Infinity;
    });
    return [
      check('Two players: a whole game at booth speed takes about a minute', length > 45 && length < 80, `${length.toFixed(0)} s from the first tap to the winner`),
      check('Two players: until the last call is locked, no message to the crowd window says where a runner is or where anyone called',
        hidden.length > 30 && hidden.every(({ data: { view } }) => !view.runners.length && !view.lanes.length && !view.gap && !view.call && !view.duel?.reveal), `${hidden.length} messages`),
      check('Two players: until then, no runner is drawn on the crowd screen, not even while the players get their look',
        dark.length > 100 && dark.every(({ found }) => found === 0), `${dark.length} frames sampled, most runner-coloured pixels in one: ${Math.max(...dark.map(({ found }) => found))}`),
      check('Two players: the crowd is told as soon as the last call is locked', delays.every((ms) => ms < 150), `slowest ${Math.max(...delays).toFixed(0)} ms`),
      check('Two players: they are not shown the answer during that wait, nor a runner while they call',
        holding.length > 20 && holding.every(({ found }) => found === 0) && under.every(({ found }) => found === 0),
        `${holding.length + under.length} frames sampled`),
      check('Two players: once the first call of a round is in, no verdict is shown before the second', marks.length === 4 && marks.every(Boolean)),
      check('Two players: the look between the calls shows the runner through a small hole', looks.length > 2 && looks.some(({ found }) => found > 3) && looks.every(({ open }) => open < 0.15),
        `${looks.length} frames, at most ${(Math.max(...looks.map(({ open }) => open)) * 100).toFixed(0)}% of the court in view`),
      check('Two players: all eight calls land, both screens name the winner, and the points add up',
        kiosk.calls.length === 8 && kiosk.calls.every((/** @type {any} */ { made }) => made) && title === wins && crowdSays.includes(wins) && added.join() === kiosk.winner.scores.join(), `${title}, ${kiosk.winner.scores.join(' to ')}`),
      check('Two players: nothing is written on the boards of the game for one', before === after),
      check('Two players: the next people start clean', left.length === 0, left.join(', ')),
      check('Two players: neither window reported an error', page.problems.length + crowd.problems.length === 0, [...page.problems, ...crowd.problems].join('; ')),
    ];
  } finally {
    await chrome.close();
  }
}

/** One play by touch on a tablet, and a name that is not allowed. @param {string} url */
async function touch(url) {
  const chrome = await Chrome.launch();
  try {
    const page = await chrome.open(`${url}?sharp&test&speed=3`, { width: 1180, height: 820, scale: 2, touch: true, before: SCORES });
    const robot = new Robot(page, { touch: true });
    await robot.arrive('attract');
    await sleep(500);
    await picture(page, 'tablet-attract');
    await robot.start();
    // A palm lands before the clouds close and stays there.
    const palm = { x: 60, y: 700, id: 7 };
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [palm] });
    await page.until(`lastToKnow.kiosk.session.phase === 'cover' && lastToKnow.kiosk.session.clock > 1`);
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [palm, { x: 600, y: 400, id: 8 }] });
    await sleep(60);
    const pastPalm = await page.run('Boolean(lastToKnow.kiosk.session.results[0]?.call)');
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    for (let round = 1; round < 6; round++) {
      await robot.call(round, { after: 1.2, off: { x: 25, y: -15 } });
      if (round === 4) {
        await page.until(`lastToKnow.kiosk.session.round === 5 && lastToKnow.kiosk.session.phase === 'watch'`);
        await picture(page, 'tablet-play');
      }
    }
    await robot.arrive('result');
    const rude = Buffer.from('4655434b'.slice(0, 6), 'hex').toString();
    await robot.spell(rude);
    await robot.press('#save');
    await sleep(200);
    const refused = await page.run('lastToKnow.kiosk.refused && lastToKnow.kiosk.screen === "result"');
    // The name is typed, and saved, with a palm still on the screen: then the browser sends no clicks.
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [palm] });
    for (const letter of 'SKY') {
      const [x, y] = await page.run(`(({ left, top, width, height }) => [left + width / 2, top + height / 2])(document.querySelector('#keys button:nth-child(${letter.charCodeAt(0) - 64})').getBoundingClientRect())`);
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [palm, { x, y, id: 8 }] });
      await sleep(30);
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x, y, id: 8 }] });
      await sleep(30);
    }
    const typed = await page.run('lastToKnow.kiosk.name');
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    if (typed !== 'SKY') await robot.spell('SKY');
    await picture(page, 'tablet-result');
    const sizes = await page.run(`[...document.querySelectorAll('#keys button, #choices button')].map((key) => {
      const { width, height } = key.getBoundingClientRect();
      return Math.min(width, height);
    })`);
    await robot.press('#save');
    await robot.arrive('board', 5);
    const saved = await page.run('lastToKnow.board.today.entries.at(-1)');
    await robot.press('#next');
    const left = await robot.leftovers();
    return [
      check('A palm resting on the screen does not block the call', pastPalm === true),
      check('Nor does it block the keys for the name', typed === 'SKY', typed),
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

/** The screens the game is checked on, each with a whole play, turned once in the middle of a round. */
const SCREENS = [
  { name: 'small phone', width: 360, height: 640, touch: true },
  { name: 'small phone with the browser\'s bars', width: 360, height: 560, touch: true },
  { name: 'phone', width: 375, height: 812, touch: true, shots: true },
  { name: 'large phone', width: 412, height: 915, touch: true },
  { name: 'phone on its side', width: 812, height: 375, touch: true, shots: true },
  { name: 'small phone on its side', width: 640, height: 360, touch: true },
  { name: 'upright tablet', width: 768, height: 1024, touch: true },
  { name: 'upright tablet with the browser\'s bars', width: 768, height: 954, touch: true },
  { name: 'tablet', width: 1180, height: 820, touch: true },
  { name: 'laptop', width: 1366, height: 768, touch: false },
  { name: 'booth screen', width: 1920, height: 1080, touch: false },
];

/** Everything on show that is cut off by the edge of the window, and every button too small for a thumb. */
const LAYOUT = `(() => {
  const shown = (part) => part.getClientRects().length > 0 && getComputedStyle(part).visibility !== 'hidden';
  const parts = [...document.querySelectorAll('#stage button:not(#staff-corner), #stage .lettering, #fuse, #stage .sign')].filter(shown);
  const name = (part) => part.closest('[id]').id + ':' + (part.textContent || part.className).slice(0, 20);
  const outside = parts.filter((part) => {
    if (part.closest('#finale')) return false;
    const { left, top, right, bottom } = part.getBoundingClientRect();
    return left < -1 || top < -1 || right > innerWidth + 1 || bottom > innerHeight + 1;
  }).map(name);
  const small = parts.filter((part) => part.matches('button')).map((part) => {
    const { width, height } = part.getBoundingClientRect();
    return Math.min(width, height);
  });
  for (const line of [...document.querySelectorAll('.board li:not(.empty)')].filter(shown)) {
    const [, name, score] = [...line.children].map((cell) => (cell.querySelector('.lettering') ?? cell).getBoundingClientRect());
    if (name.right > score.left - 2) outside.push('scores: ' + line.textContent);
  }
  const { scrollWidth, scrollHeight } = document.documentElement;
  return { outside, smallest: Math.min(999, ...small), scrolls: scrollWidth > innerWidth || scrollHeight > innerHeight || scrollX || scrollY };
})()`;

/** Holds the score at its largest, as when it lands, and names every button that something else then covers. */
const COVERED = `(() => {
  const swell = document.querySelector('#total .lettering').animate([{ transform: 'scale(1.8)' }, { transform: 'scale(1.8)' }], 1e6);
  const covered = [...document.querySelectorAll('#result button')].filter((button) => {
    const { left, top, width, height } = button.getBoundingClientRect();
    return [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]
      .some(([x, y]) => !button.contains(document.elementFromPoint(left + width * x, top + height * y)));
  }).map((button) => button.textContent);
  swell.cancel();
  return covered;
})()`;

/**
 * One whole play on one size of screen. In round 3 the screen is turned under cloud, the call is made on the turned
 * screen, and then it is turned back.
 * @param {string} url
 * @param {typeof SCREENS[number]} screen
 */
async function size(url, { name, width, height, touch: fingers, shots }) {
  const chrome = await Chrome.launch();
  const where = `${name}, ${width} x ${height}`;
  try {
    const page = await chrome.open(`${url}?sharp&test&speed=3`, { width, height, scale: fingers ? 2 : 1, touch: fingers, before: `window.name = 'full';${SCORES}` });
    const robot = new Robot(page, { touch: fingers, speed: 3 });
    const shot = async (/** @type {string} */ what) => { if (shots) await picture(page, `${name.replaceAll(' ', '-')}-${what}`); };
    /** @type {{outside: string[], smallest: number, scrolls: boolean}[]} */
    const looks = [];
    const look = async () => looks.push(await page.run(LAYOUT));
    await robot.arrive('attract');
    await robot.wait(`lastToKnow.kiosk.session.phase === 'watch' && lastToKnow.kiosk.session.clock > 1`, 20);
    await look();
    await shot('attract');
    await robot.start();
    await robot.wait(`lastToKnow.kiosk.session.phase === 'watch'`, 5);
    await robot.tap(900, 600);
    await page.until(`document.getElementById('prompt').textContent.includes('Wait')`, 1).catch(() => {});
    const early = await page.run(`document.getElementById('prompt').textContent.trim()`);
    let turned = false;
    let turnedTo = '';
    for (let round = 0; round < 6; round++) {
      if (round === 2) {
        await robot.wait(`lastToKnow.kiosk.session.round === 2 && lastToKnow.kiosk.session.phase === 'cover'`, 20);
        const before = await page.run('({ seed: lastToKnow.kiosk.session.layout.seed, clock: lastToKnow.kiosk.session.clock })');
        await page.resize(height, width, fingers ? 2 : 1);
        await page.until(`Math.abs(lastToKnow.frame.width * lastToKnow.frame.scale - ${height}) < 2`, 5);
        await look();
        const aim = await robot.call(2, { after: 0.9 });
        const after = await page.run(`(({ screen, session }) => ({ screen, seed: session.layout.seed, round: session.round, call: session.results[2]?.call }))(lastToKnow.kiosk)`);
        await page.resize(width, height, fingers ? 2 : 1);
        const off = aim && after.call ? Math.hypot(after.call.x - aim.x, after.call.y - aim.y) : null;
        turnedTo = `round ${after.round + 1}, the call ${off === null ? 'missing' : `${off.toFixed(1)} units from where it was aimed`}`;
        turned = after.screen === 'play' && after.seed === before.seed && after.round === 2 && off !== null && off < 4;
      } else {
        await robot.call(round, { after: 1.3, off: { x: [0, 30, 0, 80, 40, 12][round], y: [0, -20, 0, 25, 170, 6][round] } });
      }
      await robot.wait(`lastToKnow.kiosk.session.round > ${round} || lastToKnow.kiosk.session.phase === 'done' || (lastToKnow.kiosk.session.phase === 'reveal' && lastToKnow.kiosk.session.clock > 2)`, 8);
      await look();
      if (round === 4) {
        await robot.wait(`lastToKnow.kiosk.session.round === 5 && lastToKnow.kiosk.session.phase === 'watch' && lastToKnow.kiosk.session.clock > 0.6`, 8);
        await look();
        await shot('play');
      }
      if (round === 5) await shot('reveal');
    }
    await robot.arrive('result');
    await robot.wait('lastToKnow.kiosk.shown > 1.8', 4);
    /** @type {string[]} */
    const covered = await page.run(COVERED);
    await robot.spell('ZOE');
    await look();
    await shot('result');
    await robot.press('#save');
    await robot.arrive('board', 5);
    await sleep(60);
    await look();
    const saved = await page.run('lastToKnow.board.today.entries.at(-1)');
    await robot.press('#next');
    const left = await robot.leftovers();
    const outside = [...new Set(looks.flatMap((seen) => seen.outside))];
    const smallest = Math.min(...looks.map((seen) => seen.smallest));
    const right = saved.name === 'ZOE' && saved.pointer === (fingers ? 'touch' : 'mouse') && saved.score > 0;
    return [
      check(`${where}: a whole play, saved on the right board, and clean for the next`, right && !left.length && !page.problems.length,
        [`${saved.score} points`, ...left, ...page.problems].join('; ')),
      check(`${where}: turned in the middle of a round, it is the same round and a call lands where it was aimed`, turned, turnedTo),
      check(`${where}: nothing cut off, nothing scrolls, every button at least 44 px`,
        !outside.length && !looks.some((seen) => seen.scrolls) && smallest >= 44, [`smallest ${smallest.toFixed(0)} px`, ...outside].join('; ')),
      check(`${where}: no button is covered while the score lands`, covered.length === 0, covered.length ? `covered: ${covered.join(' ')}` : ''),
      check(`${where}: a tap before the clouds close is answered`, early === 'Wait for the clouds', early),
    ];
  } finally {
    await chrome.close();
  }
}

/** Texts of a game for two that run into each other, or out of the bar they stand in. */
const CLASHES = `(() => {
  const boxOf = (part) => part.getBoundingClientRect();
  const shown = (part) => part && part.getClientRects().length > 0;
  const parts = [...document.querySelectorAll('.plate, #prompt > *, #line > *, #subline .lettering')].filter(shown);
  const clash = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const found = [];
  parts.forEach((one, i) => parts.slice(i + 1).forEach((two) => {
    if (clash(boxOf(one), boxOf(two))) found.push(one.textContent.trim() + ' / ' + two.textContent.trim());
  }));
  const bar = document.querySelector('.crowd #call');
  if (bar) for (const part of parts) if (boxOf(part).top < boxOf(bar).top - 1 || boxOf(part).bottom > boxOf(bar).bottom + 1) found.push('out of the bar: ' + part.textContent.trim());
  return found;
})()`;

/** Brings signs that are still flying in to where they come to rest, so that what is measured is what gets read. */
const AT_REST = `document.getAnimations().filter((one) => one.effect.getComputedTiming().endTime !== Infinity).forEach((one) => one.finish())`;

/**
 * One whole game for two on one size of screen, with the screen turned while the players change places.
 * @param {string} url
 * @param {typeof SCREENS[number]} screen
 */
async function sizeForTwo(url, { name, width, height, touch: fingers, shots }) {
  const chrome = await Chrome.launch();
  const where = `Two players, ${name}, ${width} x ${height}`;
  try {
    // Beside some of them, the crowd's screen: once as a small monitor, once standing on its end.
    const beside = { phone: [768, 1024], laptop: [1280, 720], 'booth screen': [1366, 768] }[name];
    const crowd = beside && await chrome.open(`${url}crowd.html?test`, { width: beside[0], height: beside[1], before: SCORES });
    const page = await chrome.open(`${url}?sharp&test&speed=2`, { width, height, scale: fingers ? 2 : 1, touch: fingers, before: SCORES });
    const robot = new Robot(page, { touch: fingers, speed: 2 });
    if (crowd) await page.until('lastToKnow.crowd');
    const shot = async (/** @type {string} */ what) => { if (shots) await picture(page, `${name.replaceAll(' ', '-')}-two-${what}`); };
    /** @type {{outside: string[], smallest: number, scrolls: boolean}[]} */
    const looks = [];
    /** @type {string[]} */
    const clashes = [];
    const look = async () => {
      await page.run(AT_REST);
      looks.push(await page.run(LAYOUT));
      clashes.push(...await page.run(CLASHES));
      if (!crowd) return;
      await crowd.run(AT_REST);
      looks.push({ ...await crowd.run(LAYOUT), smallest: 999 });
      clashes.push(...await crowd.run(CLASHES));
    };
    let round = 0;
    // A slow computer can miss a short phase altogether, and must not then wait for the same one a round later.
    const at = (/** @type {string} */ when) => robot.wait(`(({ screen, duel: d }) => screen !== 'duel' || d.round > ${round} || (${when}))(lastToKnow.kiosk)`, 30);
    await robot.start(true);
    await at(`d.phase === 'intro' && d.clock > 0.5`);
    await look();
    let turned = '';
    let kept = false;
    const off = [[0, 0], [30, 20], [90, 0], [0, 0], [170, 60], [10, 10], [0, 0], [40, 30]];
    for (let number = 0; number < 8; number++) {
      round = Math.floor(number / 2);
      if (number === 3) {
        // Player 2 called on the screen one way round; player 1 calls on it the other way.
        await at(`d.phase === 'change'`);
        const seed = await page.run('lastToKnow.kiosk.duel.layout.seed');
        await page.resize(height, width, fingers ? 2 : 1);
        await page.until(`Math.abs(lastToKnow.frame.width * lastToKnow.frame.scale - ${height}) < 2`, 5);
        const aim = await robot.callForTwo(3, { after: 0.9 });
        const now = await page.run('(({ duel }) => ({ seed: duel.layout.seed, call: duel.calls[3]?.call, seat: duel.calls[3]?.seat }))(lastToKnow.kiosk)');
        await look();
        await page.resize(width, height, fingers ? 2 : 1);
        const by = aim && now.call ? Math.hypot(now.call.x - aim.x, now.call.y - aim.y) : null;
        turned = by === null ? 'the call is missing' : `the call ${by.toFixed(1)} units from where it was aimed`;
        kept = now.seed === seed && now.seat === 0 && by !== null && by < 4;
      } else {
        if (number === 4 || number === 5) {
          await at(`d.phase === 'cover' && d.clock > 0.3`);
          await look();
        }
        if (number === 7) {
          await at(`d.phase === 'cover' && d.clock > 0.4`);
          await shot('play');
        }
        await robot.callForTwo(number, { after: 1.4, off: { x: off[number][0], y: off[number][1] } });
      }
      if (number === 4) {
        await at(`d.phase === 'change' && d.clock > 0.6`);
        await look();
        await shot('change');
      }
      if (number % 2) {
        await at(`d.phase === 'reveal' && d.clock > 3.4`);
        await look();
        if (number === 5) await shot('reveal');
      }
    }
    await robot.arrive('winner');
    await robot.wait('lastToKnow.kiosk.shown > 1.5', 4);
    await look();
    await shot('winner');
    const end = await page.run('({ ...lastToKnow.kiosk.winner, calls: lastToKnow.kiosk.duel.calls.filter(({ call }) => call).length, kept: lastToKnow.board.today.entries.length })');
    await robot.press('#again');
    const left = await robot.leftovers();
    const outside = [...new Set(looks.flatMap((seen) => seen.outside))];
    const smallest = Math.min(...looks.map((seen) => seen.smallest));
    return [
      check(`${where}: all eight calls land, somebody wins, and it is clean for the next`,
        end.calls === 8 && end.winner !== null && end.kept === 5 && !left.length && !page.problems.length, [`${end.scores.join(' to ')}`, ...left, ...page.problems].join('; ')),
      check(`${where}: turned while they change places, it is the same round and the next call lands where it was aimed`, kept, turned),
      check(`${where}: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px${beside ? '; the crowd screen too' : ''}`,
        !outside.length && !clashes.length && !looks.some((seen) => seen.scrolls) && smallest >= 44,
        [`smallest ${smallest.toFixed(0)} px`, ...outside, ...new Set(clashes)].join('; ')),
    ];
  } finally {
    await chrome.close();
  }
}

/** Two people of whom one or both leave, double taps, and a palm. @param {string} url */
async function apart(url) {
  const chrome = await Chrome.launch();
  try {
    const page = await chrome.open(`${url}?sharp&test&speed=6`, { touch: true, before: SCORES });
    const robot = new Robot(page, { touch: true, speed: 6 });
    await robot.start(true);
    await robot.callForTwo(0);
    await page.until(`!document.getElementById('warning').hidden`);
    const bothGone = await robot.leftovers();

    // Player 2 leaves at once; player 1 plays on, tapping twice each time.
    await robot.start(true);
    let doubled = true;
    for (const number of [0, 3, 4, 7]) {
      const aim = await robot.callForTwo(number);
      if (aim) await robot.tap(aim.x, aim.y);
      doubled &&= await page.run(`lastToKnow.kiosk.duel.calls.length === ${number + 1}`);
    }
    await robot.arrive('winner');
    const alone = await page.run('lastToKnow.kiosk.winner');
    const said = await page.run(`document.getElementById('outcome').textContent`);
    // Nobody presses anything: it goes by itself.
    const oneGone = await robot.leftovers();

    await robot.start(true);
    const palm = { x: 60, y: 700, id: 7 };
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [palm] });
    await page.until(`lastToKnow.kiosk.duel.phase === 'cover' && lastToKnow.kiosk.duel.clock > 0.5`);
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [palm, { x: 600, y: 400, id: 8 }] });
    await sleep(60);
    const pastPalm = await page.run('Boolean(lastToKnow.kiosk.duel.calls[0]?.call)');
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await robot.leftovers();

    // A finger that lands just outside the new button meant the new button.
    /** @type {string[]} */
    const near = [];
    for (const [x, y] of [[0.5, 0], [0, 0.5], [0.5, 1]]) {
      await robot.settled();
      const spot = await page.run(`(({ left, top, width, height }) => [left + width * ${x} + ${Math.sign(x - 0.5) * 8}, top + height * ${y} + ${Math.sign(y - 0.5) * 8}])(document.getElementById('pair').getBoundingClientRect())`);
      await page.touch(spot[0], spot[1]);
      await sleep(60);
      near.push(await page.run('lastToKnow.kiosk.screen'));
      await robot.leftovers();
    }

    // The big button and the rest of the start screen still begin a game for one.
    await robot.start();
    const one = await page.run(`lastToKnow.kiosk.duel === null && lastToKnow.kiosk.session.layout.rounds.length === 6 && !document.getElementById('stage').classList.contains('duel')`);
    await robot.leftovers();
    await robot.settled();
    await page.run(`document.getElementById('pair').focus()`);
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await sleep(60);
    const byKey = await page.run('lastToKnow.kiosk.screen');
    return [
      check('Two players: both walking off warns, then resets', bothGone.length === 0, bothGone.join(', ')),
      check('Two players: one walking off lets the other finish, win and leave a clean machine',
        oneGone.length === 0 && alone.winner === 0 && alone.scores[1] === 0 && said.includes('Player 1 wins'), [alone.scores.join(' to '), ...oneGone].join('; ')),
      check('Two players: a double tap is not the other player\'s call', doubled),
      check('Two players: a palm resting on the screen does not block a call', pastPalm === true),
      check('Two players: a tap just outside the button still counts as the button', near.every((screen) => screen === 'duel'), near.join(', ')),
      check('The start screen still begins a game for one, and the new button works from the keyboard', one === true && byKey === 'duel', byKey),
      check('Two players: the walk-off run reported no error', page.problems.length === 0, page.problems.join('; ')),
    ];
  } finally {
    await chrome.close();
  }
}

/** People who leave, and staff. @param {string} url */
async function people(url) {
  const chrome = await Chrome.launch();
  try {
    const page = await chrome.open(`${url}?sharp&test&speed=6`, { before: SCORES });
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
    const unsaved = await page.run('lastToKnow.board.today.entries.length');
    await robot.start();
    for (let round = 0; round < 6; round++) await robot.call(round);
    await robot.arrive('result');
    const fresh = await page.run(`lastToKnow.kiosk.name === '' && [...document.querySelectorAll('#name > span')].every((slot) => !slot.textContent)`);
    await robot.settled();
    // Holds Save grey, as it is until the frame after the third letter.
    await page.run(`(() => {
      const button = document.getElementById('save');
      button.setAttribute('disabled', '');
      Object.defineProperty(button, 'disabled', { configurable: true, get: () => true, set() {} });
    })()`);
    await robot.spell('SK');
    await robot.press('#save');
    await sleep(60);
    const short = await page.run(`lastToKnow.kiosk.screen === 'result'`);
    await robot.spell('Y');
    await robot.press('#save');
    await sleep(60);
    const quick = await page.run(`lastToKnow.kiosk.screen === 'board' && lastToKnow.board.today.entries.at(-1).name === 'SKY'`);
    await page.run(`delete document.getElementById('save').disabled`);
    await robot.arrive('attract');
    await robot.start();
    for (let round = 0; round < 6; round++) await robot.call(round);
    await robot.arrive('result');
    await robot.settled();
    // Both taps from inside the page: the pause that catches the second is only 75 ms long at this speed.
    await page.run(`(async () => {
      const second = () => document.getElementById('play').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
      document.getElementById('skip').click();
      second();
      await new Promise(requestAnimationFrame);
      second();
    })()`);
    await sleep(60);
    const bounced = await page.run(`lastToKnow.kiosk.screen === 'attract'`);

    await page.key('F2');
    await page.until(`document.getElementById('staff').open`, 5);
    await sleep(200);
    await picture(page, 'staff');
    await robot.press('#staff-list button');
    await robot.press('#staff-list button');
    const once = await page.run('lastToKnow.board.today.entries.length');
    await sleep(600);
    await robot.press('#staff-list button');
    const twice = await page.run('lastToKnow.board.today.entries.length');
    await robot.press('#new-day');
    await sleep(600);
    await robot.press('#new-day');
    const cleared = await page.run('lastToKnow.board.today.entries.length === 0');
    return [
      check('Walking off in the middle of a play warns, then resets', midPlay.length === 0, midPlay.join(', ')),
      check('Walking off with a name half typed resets and saves nothing', atResult.length === 0 && unsaved === 5, atResult.join(', ')),
      check('The next result has no letters left from the last player', fresh === true),
      check('Save pressed before it has lit up still counts, and two letters are not enough', short === true && quick === true, `two letters kept back: ${short}, three saved: ${quick}`),
      check('Tapping Skip twice does not start a game for nobody', bounced === true),
      check('Removing a score takes a second, separate press', once === 6 && twice === 5, `${once} scores after a double-click, ${twice} after one more press`),
      check('Starting a new day clears the board', cleared === true),
      check('The staff run reported no error', page.problems.length === 0, page.problems.join('; ')),
    ];
  } finally {
    await chrome.close();
  }
}

/** A long day: full boards, a poor score, a full disk and two games open at once. @param {string} url */
async function busy(url) {
  const many = SCORES.replace(/const scores = .*;/, `const scores = Array.from({ length: 60 }, (_, i) => ['ANY', 1900 - i * 20, i % 2 ? 'touch' : 'mouse']);`)
    .replace('nextId: 9', 'nextId: 61');
  const chrome = await Chrome.launch();
  try {
    const crowd = await chrome.open(`${url}crowd.html?test`, { before: many });
    const page = await chrome.open(`${url}?sharp&test&speed=8`, { before: many });
    const robot = new Robot(page);
    /**
     * @param {import('./chrome.js').Page} where
     * @param {string} selector
     */
    const spills = (where, selector) => where.run(`[...document.querySelectorAll('${selector}')].filter((part) => {
      const box = part.getBoundingClientRect();
      const frame = (part.closest('.sign, #side') ?? document.body).getBoundingClientRect();
      return box.width && (box.top < frame.top || box.bottom > frame.bottom || box.left < frame.left || box.right > frame.right);
    }).length`);
    await page.until('lastToKnow.crowd');
    await sleep(300);
    await picture(page, 'busy-attract');
    const attract = await spills(page, '#today .board li, #today h2');
    const side = await spills(crowd, '#side .board li');
    const low = async (/** @type {string} */ name) => {
      await robot.start();
      for (let round = 0; round < 6; round++) await robot.call(round, { after: 0.3, off: { x: 95, y: 40 } });
      await robot.arrive('result');
      await robot.spell(name);
      await robot.press('#save');
      await robot.arrive('board', 5);
      await sleep(80);
    };
    await page.run(`Object.getPrototypeOf(localStorage).setItem = () => { throw new Error('full'); }`);
    await low('ONE');
    const board = await spills(page, '#board-title, #board-list li, #next');
    const mine = await page.run(`document.querySelector('#board-list .mine')?.textContent ?? ''`);
    await picture(page, 'busy-board');
    await low('TWO');
    const kept = await page.run(`lastToKnow.board.today.entries.slice(-2).map(({ name }) => name).join()`);
    const other = await chrome.open(`${url}?sharp&test&speed=2`, { before: many });
    await new Robot(other).start();
    await other.until('lastToKnow.crowd', 5).catch(() => {});
    const follows = await other.run('lastToKnow.crowd');
    await sleep(2700);
    const left = await page.run('!lastToKnow.crowd');
    return [
      check('With 30 scores on each board, nothing spills out of either screen', attract + side + board === 0, `${attract}, ${side} and ${board} parts outside`),
      check('Someone far down the board still sees their own score', mine.includes('ONE'), mine),
      check('With the disk full, scores are kept in memory', kept === 'ONE,TWO', kept),
      check('With two games open, the crowd window follows the one being played', follows === true && left === true),
    ];
  } finally {
    await chrome.close();
  }
}

/** The published files, with the server switched off after the first visit. */
async function offline() {
  const target = join(mkdtempSync(join(tmpdir(), 'last-to-know-pages-')), 'dist');
  const { version } = buildPages(target);
  const server = await serve(0, target);
  // Not "localhost": the game keeps no offline copy there, so that changes show up while working on it.
  const url = server.url.replace('localhost', '127.0.0.1');
  const chrome = await Chrome.launch();
  try {
    const page = await chrome.open(`${url}?sharp&test&speed=4`);
    await page.run('navigator.serviceWorker.ready.then(() => true)');
    const caches = await page.run('caches.keys()');
    server.close();
    await sleep(300);
    const gone = await fetch(url).then(() => false, () => true);
    await page.go(`${url}?sharp&test&speed=4`);
    const crowd = await chrome.open(`${url}crowd.html?test`);
    const robot = new Robot(page);
    await page.until('lastToKnow.crowd', 10);
    await robot.start();
    for (let round = 0; round < 6; round++) await robot.call(round);
    await robot.arrive('result');
    await robot.spell('OFF');
    await robot.press('#save');
    await robot.arrive('board', 5);
    await crowd.until(`crowdState?.screen === 'board'`, 5);
    await page.go(`${url}?sharp&test`);
    const kept = await page.run(`lastToKnow.board.today.entries.some(({ name }) => name === 'OFF')`);
    return [
      check('The published files keep one offline copy', caches.length === 1 && caches[0] === `last-to-know-${version}`, caches.join(', ')),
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
const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7);
/** @param {string} name */
const wanted = (name) => !only || only === name;
const { url } = server;
// In goes: the first two have a play at booth speed whose timing is measured, so they get the computer to themselves.
const checks = [
  ...await Promise.all(wanted('booth') ? [secrecy(url), touch(url), people(url), busy(url), offline()] : []),
  ...await Promise.all(wanted('two') ? [together(url), apart(url)] : []),
  ...await Promise.all(wanted('sizes') ? SCREENS.map((screen) => size(url, screen)) : []),
  // Two people need more turns, each of them short, so half as many of these at once.
  ...await Promise.all(wanted('two-sizes') ? SCREENS.slice(0, 6).map((screen) => sizeForTwo(url, screen)) : []),
  ...await Promise.all(wanted('two-sizes') ? SCREENS.slice(6).map((screen) => sizeForTwo(url, screen)) : []),
].flat();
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
