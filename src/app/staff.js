import { removeEntry, startDay, toCsv, topEntries } from '../core/board.js';
import { byId, formatScore } from '../view/hud.js';
import { IDLE_RANGE, today } from './storage.js';

/**
 * The panel for booth staff. Everything that throws something away asks a second time on the same button.
 *
 * @typedef {object} Staff
 * @property {import('./storage.js').Storage} storage
 * @property {() => boolean} crowdOpen
 * @property {() => void} onChange settings were changed
 */

/** @type {Staff | null} */
let staff = null;

/**
 * Runs the action on the second press. The question goes away by itself after three seconds, and a double-click
 * counts as one press.
 * @param {HTMLButtonElement} button
 * @param {string} question
 * @param {() => void} action
 */
function askTwice(button, question, action) {
  const label = button.textContent ?? '';
  let timer = 0;
  let asked = 0;
  const calmDown = () => {
    clearTimeout(timer);
    button.textContent = label;
    button.classList.remove('sure');
  };
  button.addEventListener('click', () => {
    if (button.classList.contains('sure')) {
      if (performance.now() - asked < 500) return;
      calmDown();
      action();
      return;
    }
    asked = performance.now();
    button.textContent = question;
    button.classList.add('sure');
    timer = window.setTimeout(calmDown, 3000);
  });
}

function listScores() {
  if (!staff) return;
  const { storage } = staff;
  const list = byId('staff-list');
  const entries = [...topEntries(storage.board, 'mouse'), ...topEntries(storage.board, 'touch')];
  if (!entries.length) {
    list.textContent = 'No scores yet today.';
    return;
  }
  list.replaceChildren(...entries.map((entry) => {
    const line = document.createElement('li');
    for (const text of [entry.name, formatScore(entry.score), entry.pointer]) {
      const cell = document.createElement('span');
      cell.textContent = text;
      line.append(cell);
    }
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${entry.name}, ${entry.score}`);
    askTwice(remove, 'Sure?', () => {
      storage.changeBoard((board) => ({ board: removeEntry(board, entry.id), value: undefined }));
      listScores();
    });
    line.append(remove);
    return line;
  }));
}

function showStatus() {
  if (!staff) return;
  byId('staff-status').textContent = [
    staff.crowdOpen() ? 'The crowd screen is connected.' : 'The crowd screen is not open.',
    staff.storage.trouble || 'Scores are kept on this computer.',
  ].join(' ');
}

function saveCsv() {
  if (!staff) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([toCsv(staff.storage.board)], { type: 'text/csv' }));
  link.download = `last-to-know-scores-${today()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

const dialog = /** @type {HTMLDialogElement} */ (byId('staff'));
const soundBox = /** @type {HTMLInputElement} */ (byId('sound'));
const crowdButton = /** @type {HTMLInputElement} */ (byId('crowd-button'));
const volume = /** @type {HTMLInputElement} */ (byId('volume'));
const idle = /** @type {HTMLInputElement} */ (byId('idle'));

/** @param {Partial<import('./storage.js').Settings>} change */
function saveSettings(change) {
  if (!staff) return;
  staff.storage.changeSettings(change);
  staff.onChange();
}

const showIdle = () => { byId('idle-value').textContent = `${idle.value} seconds`; };

/**
 * Opens the crowd screen in a window of its own, in the far corner, so that the game stays in sight on a single screen.
 * @returns {boolean} false if the browser would not
 */
export function openCrowd() {
  const [width, height] = [960, 540];
  const place = `left=${Math.max(0, screen.availWidth - width)},top=${Math.max(0, screen.availHeight - height)}`;
  return window.open(`crowd.html${location.search}`, 'last-to-know-crowd', `popup,width=${width},height=${height},${place}`) !== null;
}

byId('open-crowd').addEventListener('click', openCrowd);
byId('full-screen').addEventListener('click', () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
});
byId('export').addEventListener('click', saveCsv);
askTwice(/** @type {HTMLButtonElement} */ (byId('new-day')), 'Clear today\'s board?', () => {
  staff?.storage.changeBoard((board) => ({ board: startDay(board, today()), value: undefined }));
  listScores();
});
soundBox.addEventListener('change', () => saveSettings({ sound: soundBox.checked }));
crowdButton.addEventListener('change', () => saveSettings({ crowdButton: crowdButton.checked }));
volume.addEventListener('input', () => saveSettings({ volume: Number(volume.value) }));
idle.addEventListener('input', () => {
  saveSettings({ idleLimit: Number(idle.value) });
  showIdle();
});
setInterval(() => { if (dialog.open) showStatus(); }, 1000);

/** @param {Staff} next */
export function openStaffPanel(next) {
  staff = next;
  if (dialog.open) return;
  const { settings } = next.storage;
  soundBox.checked = settings.sound;
  crowdButton.checked = settings.crowdButton;
  volume.value = String(settings.volume);
  idle.min = String(IDLE_RANGE.min);
  idle.max = String(IDLE_RANGE.max);
  idle.value = String(settings.idleLimit);
  showIdle();
  showStatus();
  listScores();
  dialog.showModal();
}
