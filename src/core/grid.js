import { COURT } from './config.js';

/**
 * The squares the crowd shouts: A to F along the court, 1 to 3 down it. Only the crowd screen draws them, so they
 * never help the player.
 */
export const COLUMNS = 'ABCDEF';
export const ROWS = 3;

const width = (COURT.right - COURT.left) / COLUMNS.length;
const height = (COURT.bottom - COURT.top) / ROWS;

/**
 * @typedef {{name: string, x: number, y: number, width: number, height: number}} Square
 */

/** @type {readonly Square[]} */
export const SQUARES = Object.freeze([...COLUMNS].flatMap((letter, column) => Array.from({ length: ROWS }, (_, row) => (
  Object.freeze({ name: `${letter}${row + 1}`, x: COURT.left + column * width, y: COURT.top + row * height, width, height })
))));

/**
 * The square a place is in. Places off the court count for the nearest one.
 * @param {import('./path.js').Point} point
 * @returns {Square}
 */
export function squareAt({ x, y }) {
  const column = Math.min(COLUMNS.length - 1, Math.max(0, Math.floor((x - COURT.left) / width)));
  const row = Math.min(ROWS - 1, Math.max(0, Math.floor((y - COURT.top) / height)));
  return SQUARES[column * ROWS + row];
}
