import { formatScore, write } from './hud.js';

/**
 * Fills a list with scores: place, name, score. Empty places are left out.
 * @param {HTMLElement} list
 * @param {readonly import('../app/link.js').Scoreline[]} entries
 * @param {{count: number, highlight?: number | null, empty: string}} options
 */
export function fillBoard(list, entries, { count, highlight = null, empty }) {
  const shown = entries.slice(0, count);
  const key = JSON.stringify([shown, highlight, empty]);
  if (list.dataset.shows === key) return;
  list.dataset.shows = key;
  if (!shown.length) {
    const line = document.createElement('li');
    line.className = 'empty';
    write(line, empty);
    list.replaceChildren(line);
    return;
  }
  list.replaceChildren(...shown.map((entry, i) => {
    const line = document.createElement('li');
    if (entry.id === highlight) line.className = 'mine';
    for (const [part, text] of [['place', String(i + 1)], ['name', entry.name], ['score', formatScore(entry.score)]]) {
      const cell = document.createElement('span');
      cell.className = part;
      write(cell, text);
      line.append(cell);
    }
    return line;
  }));
}
