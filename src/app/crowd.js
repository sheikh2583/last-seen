import { STAGE } from '../core/config.js';
import { squareAt } from '../core/grid.js';
import { advanceView, kindName } from '../core/view.js';
import { Arena } from '../view/arena.js';
import { fillBoard } from '../view/boards.js';
import { PLAIN } from '../view/frame.js';
import {
  badge, byId, chaseText, drawFinale, drawFuse, formatScore, ordinal, write, writeAll,
} from '../view/hud.js';
import { everyFrame, fitStage } from '../view/stage.js';
import { drawVerdict } from '../view/verdict.js';
import { drawBoth, drawPlates, drawTurn, drawWinner, marginText, nameOf } from '../view/versus.js';
import { CrowdLink } from './link.js';

/**
 * The second screen. It knows only what the player's window sends it, which never includes the answer before the call
 * is locked. It has no controls: a double click makes it fill the screen.
 */

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const arena = new Arena(/** @type {HTMLCanvasElement} */ (byId('arena')), { calm, grid: true });
/** The court's place in the box that also holds the verdict. */
let court = PLAIN;
/** When the final score came up, on the clock used for idle movement. */
let scoredAt = -1;

/** @type {import('./link.js').CrowdState | null} */
let state = null;
const link = new CrowdLink((next) => { state = next; });

/**
 * What to say to the queue.
 * @param {import('./link.js').CrowdState} state
 * @returns {{line: string, subline: string, kind?: number | null, told?: boolean}}
 */
function wordsFor({ screen, view, result, saved, winner }) {
  if (screen === 'winner' && winner) {
    return { line: winner.winner === null ? 'A draw' : `${nameOf(winner.winner)} wins`, subline: `${marginText(winner)}. Who is next?` };
  }
  if (view.duel) return wordsForTwo(view, view.duel);
  if (screen === 'attract') return { line: 'Your turn', subline: 'One tap starts it. This is the game playing itself' };
  if (screen === 'result' && result) {
    return { line: 'The final score', subline: `Good for ${ordinal(result.rank)} today, by ${result.pointer}` };
  }
  if (screen === 'board' && result) {
    return { line: `${ordinal(result.rank)} today, by ${result.pointer}`, subline: saved === null ? '' : 'Who is next?' };
  }
  if (view.reveal) {
    const playerKnows = view.phase === 'reveal';
    return {
      line: `It was in ${squareAt(view.reveal.truth).name}`,
      subline: playerKnows ? 'Who shouted it?' : 'You know first. Keep a straight face',
      kind: view.target,
      told: true,
    };
  }
  if (view.phase === 'cover') {
    return { line: 'Shout a spot, like D2', subline: `Where is the ${kindName(view.target ?? 0)} now?`, kind: view.target };
  }
  return { line: `Round ${view.round + 1} of ${view.rounds}`, subline: view.hint };
}

/**
 * @param {import('../core/view.js').View} view
 * @param {import('../core/view.js').DuelView} duel
 */
function wordsForTwo(view, { first, up, reveal }) {
  if (reveal) {
    const [one, two] = reveal.calls.map(({ truth }) => squareAt(truth).name);
    const known = view.phase === 'reveal';
    return {
      line: one === two ? `It was in ${one}` : `It was in ${one}, then ${two}`,
      subline: !known ? 'You know first. Keep straight faces' : reveal.best === null ? 'All square this round' : `${nameOf(reveal.best)} takes the round`,
      kind: view.target,
      told: true,
    };
  }
  if (view.phase === 'cover' && up !== null) {
    return { line: 'Shout a spot, like D2', subline: `${nameOf(up)} calls the ${kindName(view.target ?? 0)}`, kind: view.target };
  }
  if (view.phase === 'change' && up !== null) return { line: `${nameOf(up)} is next`, subline: 'Same runner, still running' };
  return { line: `Round ${view.round + 1} of ${view.rounds}`, subline: `${nameOf(first)} calls first` };
}

/** @param {{line: string, subline: string, kind?: number | null, told?: boolean}} words */
function say({ line, subline, kind = null, told = false }) {
  const element = byId('line');
  const key = `${line}/${kind}`;
  if (element.dataset.key !== key) {
    element.dataset.key = key;
    element.innerHTML = kind === null ? '' : badge(kind);
    const words = document.createElement('div');
    write(words, line);
    element.append(words);
  }
  write(byId('subline'), subline);
  byId('call').classList.toggle('told', told);
}

writeAll(document);
fitStage(byId('stage'), (frame) => {
  court = { ...PLAIN, scale: (frame.kind === 'tall' ? frame.width : 1456) / STAGE.width };
  arena.resize();
}, false);
everyFrame((seconds, now) => {
  if (!state || !link.connected) {
    arena.draw(null, now);
    drawVerdict(null, court);
    drawFuse(null);
    drawFinale(null);
    drawPlates(null);
    drawTurn(null);
    drawBoth(null, court);
    byId('winner').hidden = true;
    byId('big').hidden = true;
    byId('tally').hidden = true;
    say({ line: 'Waiting for the game', subline: 'Open Last to Know beside this, on the same computer' });
    return;
  }
  state = { ...state, view: advanceView(state.view, seconds * state.speed) };
  const { screen, view, boards, result, saved, hand, winner } = state;
  const playing = screen === 'attract' || screen === 'play' || screen === 'duel';
  const shown = playing ? view : null;
  if (screen !== 'result' && screen !== 'winner') scoredAt = -1;
  else if (scoredAt < 0) scoredAt = now;
  arena.draw(shown, now, (screen === 'winner' && winner?.winner !== null) || (screen === 'result' && result?.rank === 1 && result.score) ? now - scoredAt : 0);
  drawVerdict(shown, court);
  drawFuse(shown);
  drawFinale(shown);
  drawPlates(shown);
  drawTurn(shown);
  drawBoth(shown, court);
  drawWinner(winner);
  byId('winner').hidden = screen !== 'winner';
  byId('tally').hidden = screen !== 'play';
  write(byId('score'), formatScore(view.score));
  write(byId('rival'), chaseText(boards[hand], view.score));
  say(wordsFor(state));
  const big = byId('big');
  big.hidden = playing || !result;
  if (result) write(big, formatScore(result.score), 17);
  fillBoard(byId('top-mouse'), boards.mouse, { highlight: saved, empty: 'Nobody yet' });
  fillBoard(byId('top-touch'), boards.touch, { highlight: saved, empty: 'Nobody yet' });
});

addEventListener('dblclick', () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
});

if (new URLSearchParams(location.search).has('test')) {
  Object.defineProperty(window, 'crowdState', { get: () => state });
}
