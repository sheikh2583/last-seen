import { advanceView, kindName } from '../core/view.js';
import { Arena, REVEAL } from '../view/arena.js';
import { fillBoard } from '../view/boards.js';
import { badge, byId, formatScore, ordinal, write, writeAll } from '../view/hud.js';
import { everyFrame, fitStage } from '../view/stage.js';
import { showVerdict } from '../view/verdict.js';
import { CrowdLink } from './link.js';

/**
 * The second screen. It knows only what the player's window sends it, which never includes the answer before the call
 * is locked. It has no controls: a double click makes it fill the screen.
 */

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const arena = new Arena(/** @type {HTMLCanvasElement} */ (byId('arena')), { calm });

/** @type {import('./link.js').CrowdState | null} */
let state = null;
const link = new CrowdLink((next) => { state = next; });

/**
 * What to say to the queue.
 * @param {import('./link.js').CrowdState} state
 * @returns {{line: string, subline: string, kind?: number | null, told?: boolean}}
 */
function wordsFor({ screen, view, result, saved }) {
  if (screen === 'result' && result) {
    return { line: 'The final score', subline: `Good for ${ordinal(result.rank)} today, by ${result.pointer}` };
  }
  if (screen === 'board' && result) {
    return { line: `${ordinal(result.rank)} today, by ${result.pointer}`, subline: saved === null ? '' : 'Who is next?' };
  }
  const name = kindName(view.target ?? 0);
  if (view.reveal) {
    const playerKnows = view.phase === 'reveal';
    if (!playerKnows) return { line: 'You know first', subline: 'Keep a straight face', kind: view.target, told: true };
    return { line: `There is the ${name}`, subline: `${formatScore(view.score)} points so far`, kind: view.target, told: true };
  }
  if (view.phase === 'cover') {
    return {
      line: `Where is the ${name}?`, subline: `Point to it now. The call is worth ${(view.multiplier ?? 1).toFixed(1)}\u00d7`, kind: view.target,
    };
  }
  if (screen === 'attract') return { line: 'Your turn', subline: 'Step up and tap to play' };
  return { line: `Round ${view.round + 1} of ${view.rounds}`, subline: 'Watch them. The clouds are coming' };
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
fitStage(byId('stage'), () => arena.resize());
everyFrame((seconds, now) => {
  if (!state || !link.connected) {
    arena.draw(null, now);
    showVerdict(null);
    byId('big').hidden = true;
    say({ line: 'Waiting for the game', subline: 'Open Last Seen in another window on this computer' });
    return;
  }
  state = { ...state, view: advanceView(state.view, seconds * state.speed) };
  const { screen, view, boards, result, saved } = state;
  const playing = screen === 'attract' || screen === 'play';
  arena.draw(playing ? view : null, now);
  showVerdict(playing && view.reveal && view.reveal.clock >= REVEAL.verdict ? view.reveal : null);
  say(wordsFor(state));
  const big = byId('big');
  big.hidden = playing || !result;
  if (result) write(big, formatScore(result.score), 17);
  fillBoard(byId('top-mouse'), boards.mouse, { count: 5, highlight: saved, empty: 'Nobody yet' });
  fillBoard(byId('top-touch'), boards.touch, { count: 5, highlight: saved, empty: 'Nobody yet' });
});

addEventListener('dblclick', () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
});

if (new URLSearchParams(location.search).has('test')) {
  Object.defineProperty(window, 'crowdState', { get: () => state });
}
