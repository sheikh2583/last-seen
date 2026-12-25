import { checkName, cleanName } from './names.js';

/** Today's scores and the days before. Plain data in, plain data out; `src/app/storage.js` keeps it on disk. */

/** @typedef {import('./session.js').Pointer} Pointer */

/**
 * @typedef {object} Entry
 * @property {number} id
 * @property {string} name
 * @property {number} score
 * @property {number | null} averageMiss px
 * @property {number | null} bestMiss px, the miss on the call that scored most
 * @property {Pointer} pointer
 * @property {string} at ISO time
 */

/** @typedef {{date: string, entries: Entry[]}} Day */

/** @typedef {{version: number, nextId: number, today: Day, past: Day[]}} Board */

/** Days kept before the oldest is dropped. */
const KEPT_DAYS = 60;

/**
 * @param {string} date YYYY-MM-DD
 * @returns {Board}
 */
export function createBoard(date) {
  return { version: 1, nextId: 1, today: { date, entries: [] }, past: [] };
}

/**
 * @param {Board} board
 * @param {Omit<Entry, 'id'>} entry
 * @returns {{board: Board, id: number}}
 */
export function addEntry(board, entry) {
  if (checkName(entry.name) !== 'ok') throw new Error('Name not allowed');
  const id = board.nextId;
  const entries = [...board.today.entries, { ...entry, id, name: cleanName(entry.name) }];
  return { id, board: { ...board, nextId: id + 1, today: { ...board.today, entries } } };
}

/**
 * @param {Board} board
 * @param {number} id
 * @returns {Board}
 */
export function removeEntry(board, id) {
  return { ...board, today: { ...board.today, entries: board.today.entries.filter((entry) => entry.id !== id) } };
}

/**
 * Puts today away and starts an empty day. An empty day is not kept.
 * @param {Board} board
 * @param {string} date
 * @returns {Board}
 */
export function startDay(board, date) {
  const past = board.today.entries.length ? [...board.past, board.today].slice(-KEPT_DAYS) : board.past;
  return { ...board, today: { date, entries: [] }, past };
}

/**
 * Best first; an earlier score wins a tie.
 * @param {Board} board
 * @param {Pointer} pointer
 * @param {number} [count]
 */
export function topEntries(board, pointer, count = Infinity) {
  return board.today.entries
    .filter((entry) => entry.pointer === pointer)
    .sort((a, b) => b.score - a.score || a.id - b.id)
    .slice(0, count);
}

/**
 * What a board on screen shows: the best few, and the score just saved, which takes the last line if it is further down.
 * @param {Board} board
 * @param {Pointer} pointer
 * @param {number} count
 * @param {number | null} [marked] id of the score just saved
 * @returns {{id: number, name: string, score: number, place: number}[]}
 */
export function boardLines(board, pointer, count, marked = null) {
  const all = topEntries(board, pointer).map(({ id, name, score }, i) => ({ id, name, score, place: i + 1 }));
  const mine = all.findIndex(({ id }) => id === marked);
  return mine < count ? all.slice(0, count) : [...all.slice(0, count - 1), all[mine]];
}

/**
 * The place a new score would take today.
 * @param {Board} board
 * @param {Pointer} pointer
 * @param {number} score
 */
export function rankFor(board, pointer, score) {
  return 1 + board.today.entries.filter((entry) => entry.pointer === pointer && entry.score >= score).length;
}

/**
 * Who a player is chasing: the nearest score that still beats theirs, among the lines a board shows. A tie goes to the
 * earlier score, so being level is not enough.
 * @template {{score: number}} Line
 * @param {readonly Line[]} lines best first
 * @param {number} score
 * @returns {Line | null} null when nobody is ahead
 */
export function rivalFor(lines, score) {
  return lines.filter((line) => line.score >= score).at(-1) ?? null;
}

/**
 * @param {unknown} value
 * @returns {value is Day}
 */
function isDay(value) {
  const day = /** @type {Day} */ (value);
  return typeof day?.date === 'string' && Array.isArray(day.entries) && day.entries.every((entry) => (
    Number.isInteger(entry?.id) && typeof entry.name === 'string' && checkName(entry.name) === 'ok'
    && Number.isFinite(entry.score) && (entry.pointer === 'mouse' || entry.pointer === 'touch')
  ));
}

/**
 * Reads stored text. Null means it was damaged and must not be trusted.
 * @param {string} text
 * @returns {Board | null}
 */
export function parseBoard(text) {
  try {
    const board = JSON.parse(text);
    const sound = board?.version === 1 && Number.isInteger(board.nextId) && isDay(board.today)
      && Array.isArray(board.past) && board.past.every(isDay);
    return sound ? board : null;
  } catch {
    return null;
  }
}

/** Every score kept, one a line, for a spreadsheet. @param {Board} board */
export function toCsv(board) {
  const rows = [...board.past, board.today].flatMap((day) => day.entries.map((entry) => [
    day.date, entry.at, entry.name, entry.score, entry.pointer,
    entry.averageMiss === null ? '' : (entry.averageMiss / 20).toFixed(1),
    entry.bestMiss === null ? '' : (entry.bestMiss / 20).toFixed(1),
  ].join(',')));
  return ['day,time,name,score,pointer,average_miss_m,best_call_miss_m', ...rows].join('\n') + '\n';
}
