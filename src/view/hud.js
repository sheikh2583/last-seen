import { letteringSvg } from './lettering.js';
import { RUNNERS } from './palette.js';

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
