import { rivalFor } from '../core/board.js';
import { letteringSvg } from './lettering.js';
import { RUNNERS } from './palette.js';

/** Seconds before the clouds clear when the bar changes colour. */
export const LAST_CALL = 1;

/**
 * How far into that warning a view is, in quarters of a second; -1 before it.
 * @param {{phase: string, clock: number, length: number}} view
 */
export function warningStep({ phase, clock, length }) {
  return phase === 'cover' ? Math.max(-1, Math.floor((clock - length + LAST_CALL) * 4 + 1e-9)) : -1;
}

/**
 * Sets lettering on an element, and does nothing if it already says that. The plain words stay beside the drawing
 * for screen readers and for anything that reads the page as text.
 * @param {HTMLElement} element
 * @param {string} text
 * @param {number} [weight]
 */
export function write(element, text, weight) {
  if (element.dataset.says === text) return;
  element.dataset.says = text;
  const words = document.createElement('span');
  words.className = 'spoken';
  words.textContent = text;
  const holder = document.createElement('span');
  holder.className = 'lettering';
  // Each word is its own drawing, so long lines can wrap.
  holder.innerHTML = text.split(' ').map((word) => letteringSvg(word, weight)).join('');
  element.replaceChildren(words, holder);
}

/**
 * A runner's badge for use in a line of text.
 * @param {number} kind
 */
export function badge(kind) {
  const shape = [
    '<circle cx="50" cy="50" r="34"/>',
    '<path d="M50 9L89 77H11Z"/>',
    '<rect x="17" y="17" width="66" height="66"/>',
  ][kind];
  return `<svg class="badge" aria-hidden="true" viewBox="0 0 100 100"><g fill="${RUNNERS[kind].fill}" stroke="#fffaf4" `
    + `stroke-width="16" stroke-linejoin="round" paint-order="stroke">${shape}</g></svg>`;
}

/**
 * @param {string} id
 * @returns {HTMLElement}
 */
export function byId(id) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: ${id}`);
  return element;
}

/**
 * Lettering for everything in the page marked with data-write.
 * @param {ParentNode} root
 */
export function writeAll(root) {
  for (const element of root.querySelectorAll('[data-write]')) {
    if (element instanceof HTMLElement) write(element, element.dataset.write ?? '');
  }
}

/** 1st, 2nd, 3rd, 4th. @param {number} place */
export function ordinal(place) {
  const tens = place % 100;
  if (tens >= 11 && tens <= 13) return `${place}th`;
  return `${place}${['th', 'st', 'nd', 'rd'][place % 10] ?? 'th'}`;
}

/**
 * 1480 becomes 1,480, whatever language the computer is set to.
 * @param {number} score
 */
export function formatScore(score) {
  return String(Math.round(score)).replace(/\B(?=(\d{3})+$)/g, ',');
}

/**
 * The score to beat next, in a few words.
 * @param {readonly {name: string, score: number}[]} lines the board, best first
 * @param {number} score
 */
export function chaseText(lines, score) {
  if (!lines.length) return '';
  const rival = rivalFor(lines, score);
  if (!rival) return 'Top of the board';
  const left = rival.score - score;
  return `${rival.name} ${formatScore(rival.score)}: ${left ? `${formatScore(left)} to go` : 'level'}`;
}

/**
 * The time left to call, as a bar that runs out. It is the same length whatever the round holds, so it says nothing
 * about where anybody is.
 * @param {import('../core/view.js').View | null} view
 */
export function drawFuse(view) {
  const fuse = byId('fuse');
  const burning = view?.phase === 'cover';
  fuse.hidden = !burning;
  if (!burning) return;
  const left = view.length - view.clock;
  fuse.classList.toggle('last', left <= LAST_CALL);
  /** @type {HTMLElement} */ (fuse.firstElementChild).style.transform = `scaleX(${Math.max(0, left / view.length)})`;
}

/** Opens the round that counts double. @param {import('../core/view.js').View | null} view */
export function drawFinale(view) {
  byId('stage').classList.toggle('double', view?.weight === 2);
  byId('finale').hidden = !(view?.weight === 2 && view.phase === 'intro');
}
