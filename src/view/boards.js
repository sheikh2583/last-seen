import { formatScore, write } from './hud.js';

/**
 * Fills a list with scores: place, name, score.
 * @param {HTMLElement} list
 * @param {readonly import('../app/link.js').Scoreline[]} entries
 * @param {{highlight?: number | null, empty: string}} options
 */
export function fillBoard(list, entries, { highlight = null, empty }) {
  const key = JSON.stringify([entries, highlight, empty]);
  if (list.dataset.shows === key) return;
  list.dataset.shows = key;
  if (!entries.length) {
    const line = document.createElement('li');
    line.className = 'empty';
    write(line, empty);
    list.replaceChildren(line);
    return;
  }
  list.replaceChildren(...entries.map((entry) => {
    const line = document.createElement('li');
    if (entry.id === highlight) line.className = 'mine';
    for (const [part, text] of [['place', String(entry.place)], ['name', entry.name], ['score', formatScore(entry.score)]]) {
      const cell = document.createElement('span');
      cell.className = part;
      write(cell, text);
      line.append(cell);
    }
    return line;
  }));
}
