import { createBoard, parseBoard, startDay } from '../core/board.js';

const BOARD = 'last-to-know.board';
const SETTINGS = 'last-to-know.settings';

/** @typedef {{sound: boolean, volume: number, idleLimit: number, crowdButton: boolean}} Settings crowdButton: offer the crowd screen on the attract screen */

/** @type {Settings} */
export const DEFAULTS = Object.freeze({ sound: true, volume: 0.7, idleLimit: 25, crowdButton: true });
export const IDLE_RANGE = Object.freeze({ min: 20, max: 60 });

/** Today by the clock on the wall, YYYY-MM-DD. */
export function today(now = new Date()) {
  const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Scores and settings on this computer. If the browser will not store them, the game carries on without. */
export class Storage {
  constructor() {
    /** What staff should know, or empty. */
    this.trouble = '';
    /** The last change did not reach the disk, so the copy in memory is the newer one. */
    this.ahead = false;
    this.board = this.readBoard();
    /** @type {Settings} */
    this.settings = this.readSettings();
    addEventListener('storage', (event) => {
      if (event.key === BOARD) this.board = this.readBoard();
    });
  }

  readBoard() {
    const text = this.read(BOARD);
    if (text === null) return createBoard(today());
    const board = parseBoard(text);
    if (board) return board;
    // Keep the damaged copy: someone may be able to rescue it.
    this.write(`${BOARD}.damaged`, text);
    this.trouble = 'The saved scores were damaged. A copy was kept and a new board started.';
    return createBoard(today());
  }

  /** @returns {Settings} */
  readSettings() {
    try {
      const stored = JSON.parse(this.read(SETTINGS) ?? '{}');
      const idle = Number(stored.idleLimit);
      const volume = Number(stored.volume);
      return {
        sound: typeof stored.sound === 'boolean' ? stored.sound : DEFAULTS.sound,
        volume: volume >= 0 && volume <= 1 ? volume : DEFAULTS.volume,
        idleLimit: idle >= IDLE_RANGE.min && idle <= IDLE_RANGE.max ? idle : DEFAULTS.idleLimit,
        crowdButton: typeof stored.crowdButton === 'boolean' ? stored.crowdButton : DEFAULTS.crowdButton,
      };
    } catch {
      return { ...DEFAULTS };
    }
  }

  /**
   * Changes the board as it is on disk now, not as this window last saw it.
   * @template T
   * @param {(board: import('../core/board.js').Board) => {board: import('../core/board.js').Board, value: T}} change
   * @returns {T}
   */
  changeBoard(change) {
    const text = this.ahead ? null : this.read(BOARD);
    const { board, value } = change((text && parseBoard(text)) || this.board);
    this.board = board;
    this.ahead = !this.write(BOARD, JSON.stringify(board));
    return value;
  }

  /** @param {Partial<Settings>} change */
  changeSettings(change) {
    this.settings = { ...this.settings, ...change };
    this.write(SETTINGS, JSON.stringify(this.settings));
  }

  /** Puts yesterday away. Called on the attract screen only, so a day never changes under a player. */
  turnDay() {
    const date = today();
    if (this.board.today.date !== date) {
      this.changeBoard((board) => ({ board: startDay(board, date), value: undefined }));
    }
  }

  /** @param {string} key */
  read(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      this.trouble = 'This browser will not store scores. They will be lost when the window closes.';
      return null;
    }
  }

  /**
   * @param {string} key
   * @param {string} text
   * @returns {boolean} whether it was kept
   */
  write(key, text) {
    try {
      localStorage.setItem(key, text);
      return true;
    } catch {
      this.trouble = 'This browser will not store scores. They will be lost when the window closes.';
      return false;
    }
  }
}
