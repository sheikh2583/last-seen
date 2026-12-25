import { addEntry, boardLines, rankFor } from '../core/board.js';
import {
  advanceKiosk, callOn, createKiosk, deleteLetter, showBoard, startPlay, submitName, touchKiosk, typeLetter, warningFor,
} from '../core/kiosk.js';
import { STAGE } from '../core/config.js';
import { formatMetres } from '../core/scoring.js';
import { kindName, viewFor, viewKey } from '../core/view.js';
import { Arena, REVEAL } from '../view/arena.js';
import { fillBoard } from '../view/boards.js';
import { badge, byId, formatScore, ordinal, write, writeAll } from '../view/hud.js';
import { everyFrame, fitStage } from '../view/stage.js';
import { drawVerdict } from '../view/verdict.js';
import { PlayerLink } from './link.js';
import { Sound } from './sound.js';
import { openStaffPanel } from './staff.js';
import { Storage } from './storage.js';

/** Seconds after a screen appears before its buttons work, so the last call of a play cannot press one. */
const SETTLE = 0.45;
/** Seconds between reminders to the crowd window when nothing has changed. */
const REMIND = 0.4;

const query = new URLSearchParams(location.search);
/** Test runs can speed the clock up. Everything else behaves as it does at a booth. */
const speed = Math.min(20, Math.max(0.1, Number(query.get('speed')) || 1));

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = byId('stage');
const canvas = /** @type {HTMLCanvasElement} */ (byId('arena'));
const storage = new Storage();
const sound = new Sound();
const arena = new Arena(canvas, { calm });
const link = new PlayerLink(() => { sentKey = ''; });

let kiosk = createKiosk(newSeed());
let sentKey = '';
let sentAt = 0;
let heardKey = '';
let tick = 0;
/** Seconds since the screen last changed. */
let arrived = 0;

function newSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function applySettings() {
  sound.setLevel(storage.settings.sound ? storage.settings.volume : 0);
}

/** @param {import('../core/session.js').Pointer} pointer */
const shortBoard = (pointer) => boardLines(storage.board, pointer, 4, kiosk.saved?.id);

/* Input ------------------------------------------------------------------------------------------------------ */

function begin() {
  // The moment's pause is for whoever tapped Skip or Next player twice.
  if (kiosk.screen !== 'attract' || arrived < SETTLE) return;
  sound.wake();
  sound.begin();
  kiosk = startPlay(newSeed());
}

stage.addEventListener('pointerdown', (event) => {
  // Any finger will do, not only the first one down: a palm resting on the screen must not block the call.
  if (event.button !== 0 || event.target === byId('staff-corner')) return;
  sound.wake();
  if (kiosk.screen === 'attract') {
    begin();
  } else if (kiosk.screen === 'play') {
    const box = canvas.getBoundingClientRect();
    const before = kiosk.session.phase;
    kiosk = callOn(kiosk, {
      x: ((event.clientX - box.left) / box.width) * STAGE.width,
      y: ((event.clientY - box.top) / box.height) * STAGE.height,
      pointer: event.pointerType === 'mouse' ? 'mouse' : 'touch',
    }, link.connected);
    if (before === 'cover' && kiosk.session.phase === 'hold') sound.lock();
  } else {
    kiosk = touchKiosk(kiosk);
  }
});
stage.addEventListener('pointermove', () => { kiosk = touchKiosk(kiosk); });
stage.addEventListener('pointerup', () => sound.wake());
// A button pressed by mouse or finger lets go of the keyboard, so Enter still means Save.
stage.addEventListener('click', (event) => {
  if (event.detail && document.activeElement instanceof HTMLElement) document.activeElement.blur();
});
addEventListener('contextmenu', (event) => event.preventDefault());

/** @param {() => void} action */
const onceSettled = (action) => () => {
  if (arrived >= SETTLE) action();
};

/** @param {string} letter */
function press(letter) {
  sound.key();
  kiosk = typeLetter(kiosk, letter);
}

function erase() {
  sound.key();
  kiosk = deleteLetter(kiosk);
}

function save() {
  const entered = submitName(kiosk);
  kiosk = entered.kiosk;
  const { summary, name } = kiosk;
  if (!entered.ok || !summary) {
    if (kiosk.refused) sound.refuse();
    return;
  }
  const rank = rankFor(storage.board, summary.pointer, summary.score);
  const id = storage.changeBoard((board) => {
    const added = addEntry(board, {
      name,
      score: summary.score,
      averageMiss: summary.averageMiss,
      bestMiss: summary.best?.miss ?? null,
      pointer: summary.pointer,
      at: new Date().toISOString(),
    });
    return { board: added.board, value: added.id };
  });
  sound.save();
  kiosk = showBoard(kiosk, { id, rank });
}

/** Back to the attract screen, with nothing left of the last player. */
function finish() {
  kiosk = createKiosk(newSeed());
}

function buildKeys() {
  const keys = byId('keys');
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const key = document.createElement('button');
    key.type = 'button';
    write(key, letter);
    key.addEventListener('click', onceSettled(() => press(letter)));
    keys.append(key);
  }
  const wipe = document.createElement('button');
  wipe.type = 'button';
  wipe.className = 'delete';
  write(wipe, 'Delete');
  wipe.addEventListener('click', onceSettled(erase));
  keys.append(wipe);
}

byId('play').addEventListener('click', begin);
byId('save').addEventListener('click', onceSettled(save));
byId('skip').addEventListener('click', onceSettled(finish));
byId('next').addEventListener('click', onceSettled(finish));

addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]')) return;
  if (event.key === 'F2') {
    event.preventDefault();
    showStaffPanel();
    return;
  }
  // Leave the browser's own shortcuts alone, and let a focused button have its own key press.
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  const onButton = document.activeElement instanceof HTMLButtonElement;
  if (kiosk.screen !== 'result' || arrived < SETTLE) return;
  if (/^[a-z]$/i.test(event.key)) press(event.key);
  else if (event.key === 'Backspace') erase();
  else if (event.key === 'Enter' && !onButton) save();
  else if (event.key === 'Escape') finish();
});

/* The staff corner opens the panel after two seconds, so a player does not find it by accident. */
let holding = 0;
const corner = byId('staff-corner');
corner.addEventListener('pointerdown', () => { holding = window.setTimeout(showStaffPanel, 2000); });
for (const name of ['pointerup', 'pointerleave', 'pointercancel']) {
  corner.addEventListener(name, () => clearTimeout(holding));
}

function showStaffPanel() {
  openStaffPanel({ storage, crowdOpen: () => link.connected, onChange: applySettings });
}

/* Screens ---------------------------------------------------------------------------------------------------- */

/** @param {import('../core/view.js').View} view */
function drawHud(view) {
  const round = byId('round');
  const roundKey = String(view.round);
  if (round.dataset.round !== roundKey) {
    round.dataset.round = roundKey;
    const label = document.createElement('div');
    write(label, `Round ${view.round + 1} of ${view.rounds}`);
    const pips = document.createElement('div');
    pips.className = 'rounds';
    pips.append(...Array.from({ length: view.rounds }, (_, i) => {
      const pip = document.createElement('i');
      pip.classList.toggle('done', i < view.round);
      pip.classList.toggle('now', i === view.round);
      pip.classList.toggle('double', i === view.rounds - 1);
      return pip;
    }));
    round.replaceChildren(label, pips);
  }
  // The new points are added when the verdict lands, not before.
  const pending = view.reveal && view.reveal.clock < REVEAL.verdict ? view.reveal.points : 0;
  write(byId('score'), formatScore(view.score - pending));

  const prompt = byId('prompt');
  const { text, kind } = promptFor(view);
  const promptKey = `${text}/${kind}`;
  if (prompt.dataset.key !== promptKey) {
    prompt.dataset.key = promptKey;
    prompt.innerHTML = kind === null ? '' : badge(kind);
    const words = document.createElement('div');
    write(words, text);
    prompt.append(words);
  }
}

/**
 * @param {import('../core/view.js').View} view
 * @returns {{text: string, kind: number | null}}
 */
function promptFor(view) {
  switch (view.phase) {
    case 'cover':
      return { text: `Tap where the ${kindName(view.target ?? 0)} is`, kind: view.target };
    case 'hold':
      return { text: (view.call ? 'Locked in.' : 'Too late.') + (link.connected ? ' The crowd can see it' : ''), kind: null };
    case 'reveal':
      return { text: `There is the ${kindName(view.target ?? 0)}`, kind: view.target };
    default:
      return { text: view.hint, kind: null };
  }
}

function drawResult() {
  const { summary, name, refused } = kiosk;
  if (!summary) return;
  const { best, averageMiss } = summary;
  write(byId('total'), formatScore(summary.score), 15);
  write(byId('rank'), summary.score
    ? `${ordinal(rankFor(storage.board, summary.pointer, summary.score))} today on the ${summary.pointer} board`
    : 'Watch how fast they move, then keep counting');
  write(byId('best'), best
    ? `Best call ${formatScore(best.points)}, ${formatMetres(best.miss)} off`
    : 'No calls scored this time');
  write(byId('average'), averageMiss === null ? 'No calls made' : `Average miss ${formatMetres(averageMiss)}`);
  write(byId('ask'), refused ? 'Not that one. Try other letters' : 'Three letters for the board');
  byId('entry').classList.toggle('refused', refused);
  [...byId('name').children].forEach((slot, i) => {
    if (!(slot instanceof HTMLElement)) return;
    write(slot, name[i] ?? '');
    slot.classList.toggle('next', i === Math.min(name.length, 2));
  });
  /** @type {HTMLButtonElement} */ (byId('save')).disabled = name.length < 3;
}

function drawBoard() {
  if (!kiosk.saved || !kiosk.summary) return;
  const { rank } = kiosk.saved;
  const { pointer } = kiosk.summary;
  write(byId('board-title'), `${ordinal(rank)} today, by ${pointer}`);
  const entries = boardLines(storage.board, pointer, 6, kiosk.saved.id);
  fillBoard(byId('board-list'), entries, { highlight: kiosk.saved.id, empty: '' });
}

/** @param {import('../core/view.js').View} view */
function playSounds(view) {
  if (kiosk.screen !== 'play') {
    heardKey = '';
    return;
  }
  const verdictDue = view.reveal !== null && view.reveal.clock >= REVEAL.verdict;
  const key = viewKey(view) + (verdictDue ? '/verdict' : '');
  const step = view.multiplier === null || view.phase !== 'cover' ? 0 : Math.floor((view.multiplier - 1) / 0.25);
  if (step > tick) sound.climb(1 + step * 0.25);
  tick = step;
  if (key === heardKey) return;
  heardKey = key;
  if (view.phase === 'closing') sound.close();
  if (view.gap) sound.part();
  if (view.phase === 'reveal' && !verdictDue) sound.clear();
  if (verdictDue && view.reveal) sound.verdict(view.reveal.grade.id);
}

/** @param {import('../core/kiosk.js').Screen} screen */
function showScreen(screen) {
  stage.dataset.settled = arrived >= SETTLE ? 'yes' : 'no';
  if (stage.dataset.screen === screen && !byId('attract').dataset.new) return;
  stage.dataset.screen = screen;
  for (const id of ['attract', 'result', 'board']) byId(id).hidden = id !== screen;
  delete byId('attract').dataset.new;
  const { activeElement } = document;
  if (activeElement instanceof HTMLElement && !activeElement.closest('dialog')) activeElement.blur();
}

/* The loop --------------------------------------------------------------------------------------------------- */

/** @param {number} now */
function tellCrowd(now) {
  const view = viewFor(kiosk.session, 'crowd');
  const key = `${kiosk.screen}/${viewKey(view)}/${kiosk.saved?.id}/${storage.board.today.entries.length}`;
  if (key === sentKey && now - sentAt < REMIND) return;
  sentKey = key;
  sentAt = now;
  const { summary } = kiosk;
  link.send({
    screen: kiosk.screen,
    view,
    speed,
    boards: { mouse: shortBoard('mouse'), touch: shortBoard('touch') },
    result: summary && {
      score: summary.score,
      pointer: summary.pointer,
      rank: kiosk.saved?.rank ?? rankFor(storage.board, summary.pointer, summary.score),
    },
    saved: kiosk.saved?.id ?? null,
  });
}

/** @param {number} now */
function draw(now) {
  const view = viewFor(kiosk.session, 'player');
  const playing = kiosk.screen === 'attract' || kiosk.screen === 'play';
  showScreen(kiosk.screen);
  arena.draw(playing ? view : null, now);
  drawVerdict(kiosk.screen === 'play' ? view : null);
  if (kiosk.screen === 'play') drawHud(view);
  if (kiosk.screen === 'result') drawResult();
  if (kiosk.screen === 'board') drawBoard();
  if (kiosk.screen === 'attract') {
    const empty = 'Nobody yet';
    fillBoard(byId('top-mouse'), shortBoard('mouse'), { empty });
    fillBoard(byId('top-touch'), shortBoard('touch'), { empty });
  }
  const left = warningFor(kiosk, storage.settings.idleLimit);
  byId('warning').hidden = left === null;
  if (left !== null) write(byId('warning'), `Still there? Starting over in ${Math.ceil(left)}`);
  playSounds(view);
}

writeAll(document);
buildKeys();
applySettings();
byId('attract').dataset.new = 'yes';
fitStage(stage, () => arena.resize());
everyFrame((seconds, now) => {
  const before = kiosk.screen;
  kiosk = advanceKiosk(kiosk, seconds * speed, {
    crowd: link.connected, idleLimit: storage.settings.idleLimit, newSeed,
  });
  arrived = kiosk.screen === stage.dataset.screen ? arrived + seconds * speed : 0;
  if (kiosk.screen === 'attract' && (before !== 'attract' || kiosk.session.clock === 0)) storage.turnDay();
  draw(now);
  tellCrowd(now);
});

if (query.has('test')) {
  // For the browser checks in tools/: a way to read the state, and nothing that can change it.
  Object.defineProperty(window, 'lastToKnow', { get: () => ({ kiosk, board: storage.board, crowd: link.connected }) });
}

if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js').catch((error) => console.warn('Offline copy not kept:', error));
}
