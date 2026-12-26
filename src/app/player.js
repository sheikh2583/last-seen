import { addEntry, boardLines, rankFor, topEntries } from '../core/board.js';
import {
  advanceKiosk, callOn, createKiosk, deleteLetter, onCourt, showBoard, startDuel, startPlay, submitName, touchKiosk, typeLetter, warningFor,
} from '../core/kiosk.js';
import { SCORING } from '../core/config.js';
import { duelViewFor } from '../core/duel-view.js';
import { formatMetres } from '../core/scoring.js';
import { kindName, viewFor, viewKey } from '../core/view.js';
import { Arena, DUEL_REVEAL, REVEAL, SHARPNESS } from '../view/arena.js';
import { fillBoard } from '../view/boards.js';
import { frameFor, toCourt } from '../view/frame.js';
import {
  badge, byId, chaseText, drawFinale, drawFuse, formatScore, ordinal, warningStep, write, writeAll,
} from '../view/hud.js';
import { Pace } from '../view/pace.js';
import { everyFrame, fitStage } from '../view/stage.js';
import { drawVerdict } from '../view/verdict.js';
import { drawBoth, drawPlates, drawTurn, drawWinner, nameOf, tag } from '../view/versus.js';
import { PlayerLink } from './link.js';
import { Sound } from './sound.js';
import { openCrowd, openStaffPanel } from './staff.js';
import { Storage } from './storage.js';

/** Seconds after a screen appears before its buttons work, so the last call of a play cannot press one. */
const SETTLE = 0.45;
/** Seconds between reminders to the crowd window when nothing has changed. */
const REMIND = 0.4;
/** Seconds a word to someone who tapped too early stays up. */
const NOTE = 1.3;
/** How far outside the button for two a tap still counts as on it, in the page's own pixels. */
const NEAR = 14;
/** The final score counts up between these times on the result screen. */
const COUNT = Object.freeze({ from: 0.3, to: 1.4 });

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
let frame = frameFor(innerWidth, innerHeight);
/** What the player is using, until a call settles which board the play belongs to. @type {import('../core/session.js').Pointer} */
let hand = 'mouse';
/** Why the last tap was not a call, for a moment afterwards. */
let note = { early: false, until: 0 };
let counted = -1;
let hurried = -1;
const pace = new Pace(SHARPNESS.length);

function newSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function applySettings() {
  sound.setLevel(storage.settings.sound ? storage.settings.volume : 0);
}

/** @param {import('../core/session.js').Pointer} pointer */
const shortBoard = (pointer) => boardLines(storage.board, pointer, 4, kiosk.saved?.id);

/* Input ------------------------------------------------------------------------------------------------------ */

/** @param {typeof startPlay} [start] a game for one, unless told otherwise */
function begin(start = startPlay) {
  // The moment's pause is for whoever tapped Skip or Next player twice.
  if (kiosk.screen !== 'attract' || arrived < SETTLE) return;
  sound.wake();
  sound.begin();
  kiosk = start(newSeed(), hand);
}

/**
 * A tap during a play. One that cannot be a call gets an answer, so nobody wonders whether the screen works.
 * @param {PointerEvent} event
 */
function tapCourt(event) {
  const box = stage.getBoundingClientRect();
  const at = toCourt(frame.court, { x: (event.clientX - box.left) / frame.scale, y: (event.clientY - box.top) / frame.scale });
  const { phase } = kiosk.duel ?? kiosk.session;
  kiosk = callOn(kiosk, { ...at, pointer: hand }, link.connected);
  if (phase === 'cover' && (kiosk.duel ?? kiosk.session).phase !== 'cover') {
    sound.lock();
    navigator.vibrate?.(25);
  } else if (phase === 'cover' && !onCourt(at)) {
    tell(false);
  } else if (phase === 'intro' || phase === 'watch' || phase === 'closing' || phase === 'change') {
    tell(true);
  }
}

/** @param {boolean} early before the clouds closed, rather than off the court */
function tell(early) {
  sound.wait();
  note = { early, until: performance.now() + (NOTE * 1000) / speed };
}

/**
 * On a button, or about a fingertip's edge outside it.
 * @param {HTMLElement} button
 * @param {PointerEvent} event
 */
function near(button, { clientX, clientY }) {
  const { left, top, right, bottom } = button.getBoundingClientRect();
  return clientX > left - NEAR && clientX < right + NEAR && clientY > top - NEAR && clientY < bottom + NEAR;
}

/** The board this play is heading for: one call by mouse decides it. */
function handNow() {
  return kiosk.session.results.some(({ call }) => call?.pointer === 'mouse') ? 'mouse' : hand;
}

stage.addEventListener('pointerdown', (event) => {
  // Any finger will do, not only the first one down: a palm resting on the screen must not block the call.
  if (event.button !== 0 || event.target === byId('staff-corner')) return;
  sound.wake();
  hand = event.pointerType === 'mouse' ? 'mouse' : 'touch';
  if (kiosk.screen === 'attract') {
    const target = /** @type {Node} */ (event.target);
    if (byId('watch').contains(target)) return;
    // Anywhere else starts a game for one, but a near miss on this button was meant for it.
    if (!byId('play').contains(target) && near(byId('pair'), event)) begin(startDuel);
    else begin();
  } else if (kiosk.screen === 'play' || kiosk.screen === 'duel') {
    tapCourt(event);
  } else {
    kiosk = touchKiosk(kiosk);
    const button = buttonAt(event);
    if (button && arrived >= SETTLE) held.set(event.pointerId, button);
  }
});
stage.addEventListener('pointermove', () => { kiosk = touchKiosk(kiosk); });
stage.addEventListener('pointerup', (event) => {
  sound.wake();
  const button = held.get(event.pointerId);
  held.delete(event.pointerId);
  if (button && button === buttonAt(event)) actions.get(button)?.();
});
stage.addEventListener('pointercancel', (event) => held.delete(event.pointerId));
// A button pressed by mouse or finger lets go of the keyboard, so Enter still means Save.
stage.addEventListener('click', (event) => {
  if (event.detail && document.activeElement instanceof HTMLElement) document.activeElement.blur();
});
addEventListener('contextmenu', (event) => event.preventDefault());
// Safari zooms on a pinch whatever the page says about it.
addEventListener('gesturestart', (event) => event.preventDefault());

/* A browser sends no click while another finger, or a palm, rests on the screen. So buttons are pressed by the pointer
   that went down and came up on them, and clicks count only when they come from the keyboard. */

/** @type {Map<HTMLElement, () => void>} */
const actions = new Map();
/** Which button each pointer went down on. @type {Map<number, HTMLElement>} */
const held = new Map();

/**
 * Save counts even while it is still grey: after the third letter it lights up a frame later, and save() knows best.
 * @param {PointerEvent} event
 */
function buttonAt({ clientX, clientY }) {
  const button = document.elementFromPoint(clientX, clientY)?.closest('button');
  return button && actions.has(button) ? button : null;
}

/**
 * @param {HTMLElement} button
 * @param {() => void} action
 */
function onPress(button, action) {
  actions.set(button, action);
  button.addEventListener('click', ({ detail }) => {
    if (!detail && arrived >= SETTLE) action();
  });
}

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
  arrived = 0;
}

/** Back to the attract screen, with nothing left of the last player. */
function finish() {
  kiosk = createKiosk(newSeed());
  // Now, not at the next frame: a second tap can be quicker than that.
  arrived = 0;
}

function buildKeys() {
  const keys = byId('keys');
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const key = document.createElement('button');
    key.type = 'button';
    write(key, letter);
    onPress(key, () => press(letter));
    keys.append(key);
  }
  const wipe = document.createElement('button');
  wipe.type = 'button';
  wipe.className = 'delete';
  write(wipe, 'Delete');
  onPress(wipe, erase);
  keys.append(wipe);
}

byId('play').addEventListener('click', () => begin());
byId('pair').addEventListener('click', () => begin(startDuel));
byId('watch').addEventListener('click', () => {
  if (!openCrowd()) write(byId('watch'), 'Allow pop-ups, then press again');
});
onPress(byId('save'), save);
onPress(byId('skip'), finish);
onPress(byId('next'), finish);
onPress(byId('again'), finish);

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
  if (arrived < SETTLE) return;
  if (kiosk.screen === 'winner' && event.key === 'Escape') finish();
  if (kiosk.screen !== 'result') return;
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
  if (view.duel) {
    drawPromptForTwo(view, view.duel);
    return;
  }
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
  const score = view.score - pending;
  write(byId('score'), formatScore(score));
  write(byId('rival'), chaseText(shortBoard(handNow()), score));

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
  const noted = performance.now() < note.until;
  switch (view.phase) {
    case 'cover':
      // Whatever else there is to say, this is the only place that names the runner.
      return { text: `${noted && !note.early ? 'On the court: the' : 'Tap where the'} ${kindName(view.target ?? 0)}${noted && !note.early ? '' : ' is'}`, kind: view.target };
    case 'hold':
      return { text: (view.call ? 'Locked in.' : 'Too late.') + (link.connected ? ' The crowd can see it' : ''), kind: null };
    case 'reveal':
      return { text: `There is the ${kindName(view.target ?? 0)}`, kind: view.target };
    default:
      return { text: noted && note.early ? 'Wait for the clouds' : view.hint, kind: null };
  }
}

/**
 * The line at the top in a game for two. It opens with the number of the player it speaks to.
 * @param {import('../core/view.js').View} view
 * @param {import('../core/view.js').DuelView} duel
 */
function drawPromptForTwo(view, { up, reveal }) {
  const noted = performance.now() < note.until;
  const name = kindName(view.target ?? 0);
  const settled = reveal !== null && reveal.clock >= DUEL_REVEAL.verdict;
  /** @type {{text: string, seat?: 0 | 1 | null, kind?: number | null}} */
  const said = {
    intro: { text: `Round ${view.round + 1} of ${view.rounds}` },
    watch: { text: noted ? 'Wait for the clouds' : view.hint },
    closing: { text: noted ? 'Wait for the clouds' : view.hint },
    cover: { text: noted && !note.early ? `On the court: the ${name}` : `Tap where the ${name} is`, seat: up, kind: view.target },
    change: { text: noted && note.early ? 'Wait for a look first' : 'Watch for the runner', seat: up },
    hold: { text: `Both done.${link.connected ? ' The crowd can see it' : ''}` },
    reveal: settled
      ? { text: reveal.best === null ? 'All square this round' : `${nameOf(reveal.best)} takes the round`, seat: reveal.best }
      : { text: `There is the ${name}`, kind: view.target },
  }[view.phase] ?? { text: '' };
  const prompt = byId('prompt');
  const key = `${said.text}/${said.seat}/${said.kind}`;
  if (prompt.dataset.key === key) return;
  prompt.dataset.key = key;
  prompt.innerHTML = typeof said.kind === 'number' ? badge(said.kind) : '';
  if (typeof said.seat === 'number') prompt.prepend(tag(said.seat));
  const words = document.createElement('div');
  write(words, said.text);
  prompt.append(words);
}

/**
 * The last round's points go on last, counted up in front of the player.
 * @param {number} score
 * @param {number} rank
 */
function drawTotal(score, rank) {
  const last = kiosk.session.results.at(-1)?.points ?? 0;
  const along = calm ? 1 : Math.min(1, Math.max(0, (kiosk.shown - COUNT.from) / (COUNT.to - COUNT.from)));
  const total = byId('total');
  write(total, formatScore(score - last * (1 - along)), 15);
  total.classList.toggle('landed', along === 1);
  const step = Math.floor(along * 14);
  if (step === counted) return;
  if (along === 1) sound.total(rank === 1 && score > 0);
  else if (step > 0 && last > 0) sound.count(along);
  counted = step;
}

function drawResult() {
  const { summary, name, refused } = kiosk;
  if (!summary) return;
  const { best, averageMiss } = summary;
  const rank = rankFor(storage.board, summary.pointer, summary.score);
  drawTotal(summary.score, rank);
  const above = rank > 1 ? topEntries(storage.board, summary.pointer)[rank - 2].score - summary.score : 0;
  write(byId('rank'), summary.score
    ? `${ordinal(rank)} today by ${summary.pointer}`
    : 'Watch how fast they move, then keep counting');
  byId('short').hidden = !above || !summary.score;
  write(byId('short'), `${formatScore(above)} short of ${ordinal(rank - 1)}`);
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
  if (kiosk.screen !== 'result') counted = -1;
  if (kiosk.screen !== 'play' && kiosk.screen !== 'duel') {
    if (kiosk.screen === 'winner' && heardKey) sound.total(kiosk.winner?.winner !== null);
    heardKey = '';
    return;
  }
  const both = view.duel?.reveal;
  const verdictDue = both ? both.clock >= DUEL_REVEAL.verdict : view.reveal !== null && view.reveal.clock >= REVEAL.verdict;
  const key = viewKey(view) + (verdictDue ? '/verdict' : '');
  const covered = view.phase === 'cover';
  const step = view.multiplier === null || !covered ? 0 : Math.floor((view.multiplier - 1) / 0.25);
  if (step > tick) {
    if ((view.multiplier ?? 1) >= SCORING.multiplierEnd) sound.top();
    else sound.climb(1 + step * 0.25);
  }
  tick = step;
  const late = warningStep(view);
  if (late > hurried) sound.hurry(late);
  hurried = late;
  if (key === heardKey) return;
  heardKey = key;
  if (view.phase === 'intro' && (view.weight === 2 || (view.duel && view.round === view.rounds - 1))) sound.finale();
  if (view.phase === 'change' && !view.gap) sound.change();
  if (view.phase === 'closing') sound.close();
  if (view.gap) sound.part();
  if (view.phase === 'reveal' && !verdictDue) sound.clear();
  if (verdictDue && view.reveal) sound.verdict(view.reveal.grade.id);
  if (verdictDue && both) sound.verdict(both.calls.reduce((a, b) => (b.points > a.points ? b : a)).grade.id);
}

/** @param {import('../core/kiosk.js').Screen} screen */
function showScreen(screen) {
  stage.dataset.settled = arrived >= SETTLE ? 'yes' : 'no';
  if (stage.dataset.screen === screen && !byId('attract').dataset.new) return;
  stage.dataset.screen = screen;
  for (const id of ['attract', 'result', 'board', 'winner']) byId(id).hidden = id !== screen;
  delete byId('attract').dataset.new;
  const { activeElement } = document;
  if (activeElement instanceof HTMLElement && !activeElement.closest('dialog')) activeElement.blur();
}

/* The loop --------------------------------------------------------------------------------------------------- */

/** @param {import('../core/view.js').Audience} audience */
const viewOf = (audience) => (kiosk.duel ? duelViewFor(kiosk.duel, audience) : viewFor(kiosk.session, audience));

/** @param {number} now */
function tellCrowd(now) {
  const view = viewOf('crowd');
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
    winner: kiosk.winner,
    hand: handNow(),
  });
}

/** A score that nobody has beaten today, on the result screen. */
function isNewBest() {
  const { screen, summary } = kiosk;
  return screen === 'result' && summary !== null && summary.score > 0
    && rankFor(storage.board, summary.pointer, summary.score) === 1;
}

/** The way to the crowd screen: a button on a computer, a line of explanation on a phone. */
function offerCrowd() {
  const wanted = storage.settings.crowdButton && !link.connected;
  const alone = frame.kind !== 'wide' || !matchMedia('(any-pointer: fine)').matches;
  byId('watch').hidden = !wanted || alone;
  byId('watch-note').hidden = !wanted || !alone;
}

/** @param {number} now */
function draw(now) {
  const view = viewOf('player');
  const inPlay = kiosk.screen === 'play' || kiosk.screen === 'duel' ? view : null;
  showScreen(kiosk.screen);
  const party = kiosk.winner ? (kiosk.winner.winner === null ? 0 : kiosk.shown) : isNewBest() ? kiosk.shown - COUNT.to : 0;
  arena.draw(kiosk.screen === 'attract' ? view : inPlay, now, party);
  drawPlates(inPlay);
  drawTurn(inPlay);
  drawBoth(inPlay, frame.court);
  drawVerdict(inPlay, frame.court);
  drawFuse(inPlay);
  drawFinale(inPlay);
  if (inPlay) drawHud(inPlay);
  if (kiosk.screen === 'result') drawResult();
  if (kiosk.screen === 'board') drawBoard();
  drawWinner(kiosk.winner);
  if (kiosk.screen === 'attract') {
    const empty = 'Nobody yet';
    fillBoard(byId('top-mouse'), shortBoard('mouse'), { empty });
    fillBoard(byId('top-touch'), shortBoard('touch'), { empty });
    offerCrowd();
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
fitStage(stage, (next) => {
  frame = next;
  arena.fit(next);
});
everyFrame((seconds, now) => {
  // The browser check takes its pictures with several games running at once, and wants them sharp.
  if (!query.has('sharp')) arena.drawAt(pace.frame(seconds));
  const before = kiosk.screen;
  kiosk = advanceKiosk(kiosk, seconds * speed, {
    crowd: link.connected, idleLimit: storage.settings.idleLimit, newSeed,
  });
  arrived = kiosk.screen === stage.dataset.screen ? arrived + seconds * speed : 0;
  if (kiosk.screen === 'attract' && (before !== 'attract' || kiosk.session.clock === 0)) {
    storage.turnDay();
    pace.rest();
  }
  draw(now);
  tellCrowd(now);
});

if (query.has('test')) {
  // For the browser checks in tools/: a way to read the state, and nothing that can change it.
  Object.defineProperty(window, 'lastToKnow', { get: () => ({ kiosk, frame, board: storage.board, crowd: link.connected, pixels: canvas.width * canvas.height }) });
}

if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js').catch((error) => console.warn('Offline copy not kept:', error));
}
