import { formatMetres } from '../core/scoring.js';
import { REVEAL } from './arena.js';
import { byId, formatScore, write } from './hud.js';

/**
 * The one-word grade and the numbers behind it, shown once the replay has run. Keeps clear of the runner: if the
 * answer is low on the screen the word goes high.
 * @param {import('../core/view.js').View | null} view
 */
export function drawVerdict(view) {
  const reveal = view?.reveal ?? null;
  const verdict = byId('verdict');
  const due = reveal !== null && reveal.clock >= REVEAL.verdict;
  verdict.hidden = !due;
  if (!due) return;
  verdict.classList.toggle('high', reveal.truth.y > 590);
  write(byId('grade'), reveal.grade.word, 21);
  write(byId('detail'), reveal.miss === null
    ? 'The clouds cleared before the call'
    : `${formatMetres(reveal.miss)} off at ${reveal.multiplier.toFixed(1)}\u00d7${view?.weight === 2 && reveal.points ? ', doubled' : ''}   +${formatScore(reveal.points)}`);
}
