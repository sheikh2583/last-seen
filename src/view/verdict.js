import { COURT } from '../core/config.js';
import { formatMetres } from '../core/scoring.js';
import { REVEAL } from './arena.js';
import { clearestSpot, toSheet } from './frame.js';
import { byId, formatScore, write } from './hud.js';

/**
 * How the call went, shown once the replay has run. It is placed where it covers least of the replay, and a great call
 * looks nothing like a miss.
 * @param {import('../core/view.js').View | null} view
 * @param {import('./frame.js').Placement} court where the court is, in the units of the sign's own surroundings
 */
export function drawVerdict(view, court) {
  const reveal = view?.reveal ?? null;
  const verdict = byId('verdict');
  if (!view || !reveal || reveal.clock < REVEAL.verdict) {
    verdict.hidden = true;
    delete verdict.dataset.placed;
    return;
  }
  verdict.hidden = false;
  verdict.dataset.grade = reveal.grade.id;
  write(byId('grade'), reveal.grade.word, 21);
  write(byId('points'), reveal.points ? `+${formatScore(reveal.points)}` : 'No points');
  write(byId('detail'), reveal.miss === null
    ? 'The clouds cleared first'
    : `${formatMetres(reveal.miss)} off at ${reveal.multiplier.toFixed(1)}\u00d7${view.weight === 2 && reveal.points ? ', doubled' : ''}`);
  const streak = byId('streak');
  streak.hidden = reveal.streak < 2;
  if (reveal.streak >= 2) write(streak, `${reveal.streak} in a row`);

  const key = [view.round, court.scale, court.x, court.y, court.turned].join();
  if (verdict.dataset.placed === key) return;
  verdict.dataset.placed = key;
  const corners = [{ x: COURT.left, y: COURT.top }, { x: COURT.right, y: COURT.bottom }].map((corner) => toSheet(court, corner));
  const [left, right] = corners.map(({ x }) => x).sort((a, b) => a - b);
  const [top, bottom] = corners.map(({ y }) => y).sort((a, b) => a - b);
  const named = reveal.runners.find(({ kind }) => kind === reveal.target);
  const points = [
    { at: reveal.truth, matters: 9 },
    ...(reveal.call ? [{ at: reveal.call, matters: 6 }] : []),
    ...view.towers.map((at) => ({ at, matters: 2 })),
    ...(named?.trail ?? []).map((at) => ({ at, matters: 3 })),
  ].map(({ at, matters }) => ({ ...toSheet(court, at), matters }));
  const spot = clearestSpot(
    { width: verdict.offsetWidth, height: verdict.offsetHeight },
    { left: left + 14, right: right - 14, top: top + 14, bottom: bottom - 14 },
    points,
  );
  verdict.style.left = `${spot.x}px`;
  verdict.style.top = `${spot.y}px`;
}
