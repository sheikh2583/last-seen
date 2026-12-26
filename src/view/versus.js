import { formatMetres } from '../core/scoring.js';
import { DUEL_REVEAL } from './arena.js';
import { clearestSpot, courtOn, toSheet } from './frame.js';
import { byId, formatScore, write } from './hud.js';

/**
 * What a game for two puts on the page, on both screens: who is up, how each call went and who won. The players are
 * told apart by a number, a side and a word; the colours only repeat it.
 */

/** @typedef {0 | 1} Seat */

/** @param {Seat} seat */
export const nameOf = (seat) => `Player ${seat + 1}`;

/** A player's number, as it also stands on their pin on the court. @param {Seat} seat */
export function tag(seat) {
  const element = document.createElement('b');
  element.className = 'tag';
  element.dataset.seat = String(seat);
  write(element, String(seat + 1), 19);
  return element;
}

/**
 * Builds something once for as long as its key stays the same.
 * @param {HTMLElement} element
 * @param {string} key
 * @param {() => HTMLElement[]} build
 */
function once(element, key, build) {
  if (element.dataset.key === key) return;
  element.dataset.key = key;
  element.replaceChildren(...build());
}

/**
 * @param {string} className
 * @param {string} text
 */
function line(className, text) {
  const element = document.createElement('span');
  element.className = className;
  write(element, text);
  return element;
}

/**
 * The points of this round are added when the verdict lands.
 * @param {import('../core/view.js').DuelView} duel
 * @param {Seat} seat
 */
function scoreNow({ scores, reveal }, seat) {
  const pending = reveal && reveal.clock < DUEL_REVEAL.verdict;
  return scores[seat] - (pending ? reveal.calls.find((call) => call.seat === seat)?.points ?? 0 : 0);
}

/**
 * Both scores and whose turn it is.
 * @param {import('../core/view.js').View | null} view
 */
export function drawPlates(view) {
  const duel = view?.duel;
  byId('stage').classList.toggle('duel', Boolean(duel));
  const plates = byId('plates');
  plates.hidden = !duel;
  if (!view || !duel) return;
  once(plates, 'built', () => ([0, 1]).map((seat) => {
    const plate = document.createElement('div');
    plate.className = 'plate';
    const words = document.createElement('div');
    words.append(line('points', '0'), line('state', ''));
    plate.append(tag(/** @type {Seat} */ (seat)), words);
    return plate;
  }));
  [...plates.children].forEach((plate, i) => {
    const seat = /** @type {Seat} */ (i);
    const up = duel.up === seat && view.phase === 'cover';
    const next = duel.up === seat && (view.phase === 'change' || view.phase === 'closing');
    plate.classList.toggle('up', up);
    write(/** @type {HTMLElement} */ (plate.querySelector('.points')), formatScore(scoreNow(duel, seat)));
    write(/** @type {HTMLElement} */ (plate.querySelector('.state')),
      up ? 'Your turn' : next ? 'Get ready' : duel.locked[seat] && !duel.reveal ? 'Locked in' : nameOf(seat));
  });
}

/** Seconds the sign over the court stays up when a round opens. */
const OPENING = 1.35;
/** And how long when the players change places. */
const CHANGING = 1.15;

/**
 * The sign that says whose turn is coming: across the court as a round opens, and again when the players change places.
 * It is gone before the runner shows itself.
 * @param {import('../core/view.js').View | null} view
 */
export function drawTurn(view) {
  const sign = byId('turn');
  const duel = view?.duel;
  const opening = view?.phase === 'intro' && view.clock < OPENING;
  const changing = view?.phase === 'change' && view.clock < CHANGING;
  sign.hidden = !duel || duel.up === null || !(opening || changing);
  if (sign.hidden || !duel || duel.up === null || !view) return;
  const seat = duel.up;
  const last = view.round === view.rounds - 1;
  once(sign, `${view.round}/${view.phase}`, () => [
    tag(seat),
    line('who', nameOf(seat)),
    line('what', changing ? 'your turn' : `calls first${last ? ' in the last round' : ''}`),
  ]);
}

/**
 * How both calls went, one line each in the order they were made, with the better one lit up.
 * @param {import('../core/view.js').View | null} view
 * @param {import('./frame.js').Placement} court
 */
export function drawBoth(view, court) {
  const reveal = view?.duel?.reveal ?? null;
  const both = byId('both');
  both.hidden = !view || !reveal || reveal.clock < DUEL_REVEAL.verdict;
  if (both.hidden || !view || !reveal) {
    delete both.dataset.placed;
    return;
  }
  once(both, `${view.round}/${reveal.calls.map(({ points, miss }) => `${points},${miss}`)}`, () => reveal.calls.map((call) => {
    const row = document.createElement('div');
    row.className = 'row';
    row.dataset.grade = call.grade.id;
    row.classList.toggle('best', reveal.best === call.seat);
    row.append(
      tag(call.seat),
      line('grade', call.grade.word),
      line('points', call.points ? `+${formatScore(call.points)}` : '0'),
      line('detail', call.miss === null ? 'No call' : `${formatMetres(call.miss)} off at ${call.multiplier.toFixed(1)}\u00d7`),
    );
    return row;
  }));
  const key = [view.round, court.scale, court.x, court.y, court.turned, both.offsetWidth].join();
  if (both.dataset.placed === key) return;
  both.dataset.placed = key;
  const points = reveal.calls.flatMap(({ call, truth }) => [
    { at: truth, matters: 9 }, ...(call ? [{ at: call, matters: 8 }] : []),
  ]).map(({ at, matters }) => ({ ...toSheet(court, at), matters }));
  // The number on a pin stands above the place it points to.
  for (const { call } of reveal.calls) {
    if (!call) continue;
    const { x, y } = toSheet(court, call);
    points.push({ x, y: y - 80 * court.scale, matters: 9 });
  }
  const spot = clearestSpot(
    { width: both.offsetWidth, height: both.offsetHeight },
    courtOn(court, 14),
    points,
  );
  both.style.left = `${spot.x}px`;
  both.style.top = `${spot.y}px`;
}

/** What is said under the winner's name. @param {import('../core/duel.js').DuelResult} result */
export function marginText({ winner, lead, byDistance }) {
  if (winner === null) return 'Nothing between you';
  if (byDistance) return 'Level on points, but closer to the runners';
  return `by ${formatScore(lead)} ${lead === 1 ? 'point' : 'points'}`;
}

/** @param {import('../core/duel.js').DuelResult | null} result */
export function drawWinner(result) {
  const box = byId('outcome');
  if (!result) {
    delete box.dataset.key;
    return;
  }
  once(box, JSON.stringify(result), () => {
    const title = document.createElement('h2');
    if (result.winner !== null) title.append(tag(result.winner));
    title.append(line('who', result.winner === null ? 'A draw' : `${nameOf(result.winner)} wins`));
    const ends = document.createElement('div');
    ends.className = 'ends';
    ends.append(.../** @type {Seat[]} */ ([0, 1]).map((seat) => {
      const end = document.createElement('div');
      end.className = 'end';
      end.classList.toggle('best', result.winner === seat);
      end.append(tag(seat), line('points', formatScore(result.scores[seat])));
      return end;
    }));
    const { closest } = result;
    return [title, line('margin', marginText(result)), ends, line('closest',
      closest ? `Closest call: ${nameOf(closest.seat)}, ${formatMetres(closest.miss)} off` : 'Nobody made a call')];
  });
}
