import { COURT, FIELD } from './config.js';
import { advanceDuel, createDuel, createDuelLayout, settle, tapDuel } from './duel.js';
import { createLayout, runnerAt, SEEN } from './layout.js';
import { checkName, cleanName } from './names.js';
import { Random } from './random.js';
import { advance, createSession, currentRound, summarise, tap } from './session.js';

/**
 * Everything around a play: attract, play, result, board and back again. Like the session it has no clock and
 * no randomness of its own; seeds are handed in.
 */

/** @typedef {'attract' | 'play' | 'result' | 'board' | 'duel' | 'winner'} Screen the last two belong to the game for two */

/**
 * @typedef {object} Kiosk
 * @property {Screen} screen
 * @property {import('./session.js').Session} session the play, or the demonstration behind the attract screen
 * @property {Demo | null} demo how the demonstration will play; null while a person is playing
 * @property {import('./session.js').Pointer} hand what the player started with
 * @property {number} idle seconds since anyone touched anything
 * @property {number} shown seconds on this screen
 * @property {string} name letters typed so far
 * @property {boolean} refused the last name was not allowed
 * @property {import('./session.js').Summary | null} summary
 * @property {{id: number, rank: number} | null} saved
 * @property {import('./duel.js').Duel | null} duel the game for two, while there is one
 * @property {import('./duel.js').DuelResult | null} winner how it ended
 */

/** @typedef {{at: number, dx: number, dy: number}[]} Demo when and how far off the demonstration calls, by round */

/** @typedef {{crowd: boolean, idleLimit: number, newSeed: () => number}} Surroundings */

/** Seconds the saved board stays up. */
export const BOARD_TIME = 9;
/** Seconds of warning before an unattended play is dropped. */
export const WARNING_TIME = 6;
/**
 * Extra seconds allowed during a play: the length of the longest round. There is nothing to touch between calls, so
 * someone who lets one round go by is still playing.
 */
export const PLAY_GRACE = 13;
/**
 * The same for two players. Someone whose partner has gone can have nothing to do for 23 seconds, from calling first in
 * one round to calling second in the next.
 */
export const DUEL_GRACE = 20;
/** Seconds the winner stays up. */
export const WINNER_TIME = 12;

/**
 * @param {number} seed
 * @returns {Kiosk}
 */
export function createKiosk(seed) {
  const random = new Random(seed ^ 0x5eed);
  const layout = createLayout(seed);
  return {
    screen: 'attract',
    session: createSession(layout),
    demo: layout.rounds.map((round) => ({
      at: round.spec.cover * random.between(0.45, 0.9),
      dx: random.normal(0, 30),
      dy: random.normal(0, 30),
    })),
    hand: 'mouse',
    idle: 0,
    shown: 0,
    name: '',
    refused: false,
    summary: null,
    saved: null,
    duel: null,
    winner: null,
  };
}

/**
 * Starts a play. Nothing is carried over from whatever came before.
 * @param {number} seed
 * @param {import('./session.js').Pointer} [hand]
 * @returns {Kiosk}
 */
export function startPlay(seed, hand = 'mouse') {
  return { ...createKiosk(seed), screen: 'play', demo: null, hand };
}

/**
 * Starts a game for two. It keeps no scores: the boards belong to the game for one.
 * @param {number} seed
 * @param {import('./session.js').Pointer} [hand]
 * @returns {Kiosk}
 */
export function startDuel(seed, hand = 'mouse') {
  return { ...createKiosk(seed), screen: 'duel', demo: null, hand, duel: createDuel(createDuelLayout(seed)) };
}

/**
 * The demonstration's call, if this step reaches it.
 * @param {Kiosk} kiosk
 * @param {number} seconds
 * @param {boolean} crowd
 */
function demoStep(kiosk, seconds, crowd) {
  const { session, demo } = kiosk;
  const plan = demo?.[session.round];
  if (plan && session.phase === 'cover' && session.clock < plan.at && session.clock + seconds >= plan.at) {
    const before = advance(session, plan.at - session.clock, { crowd });
    const round = currentRound(before);
    const truth = runnerAt(round.runners[round.target], SEEN + plan.at);
    const x = Math.min(FIELD.right, Math.max(FIELD.left, truth.x + plan.dx));
    const y = Math.min(FIELD.bottom, Math.max(FIELD.top, truth.y + plan.dy));
    return advance(
      tap(before, { x, y, pointer: 'mouse' }, { crowd }),
      seconds - (plan.at - session.clock),
      { crowd },
    );
  }
  return advance(session, seconds, { crowd });
}

/**
 * Moves time on by one frame.
 * @param {Kiosk} kiosk
 * @param {number} seconds
 * @param {Surroundings} around
 * @returns {Kiosk}
 */
export function advanceKiosk(kiosk, seconds, { crowd, idleLimit, newSeed }) {
  const next = { ...kiosk, idle: kiosk.idle + seconds, shown: kiosk.shown + seconds };
  switch (kiosk.screen) {
    case 'attract': {
      const session = demoStep(kiosk, seconds, crowd);
      return session.phase === 'done' ? createKiosk(newSeed()) : { ...next, session };
    }
    case 'play': {
      if (next.idle >= limitFor(kiosk, idleLimit)) return createKiosk(newSeed());
      const session = advance(kiosk.session, seconds, { crowd });
      return session.phase === 'done'
        ? { ...next, session, screen: 'result', shown: 0, idle: 0, summary: summarise(session, kiosk.hand) }
        : { ...next, session };
    }
    case 'result':
      return next.idle >= idleLimit ? createKiosk(newSeed()) : next;
    case 'board':
      return next.shown >= BOARD_TIME ? createKiosk(newSeed()) : next;
    case 'duel': {
      if (!kiosk.duel || next.idle >= limitFor(kiosk, idleLimit)) return createKiosk(newSeed());
      const duel = advanceDuel(kiosk.duel, seconds, { crowd });
      return duel.phase === 'done'
        ? { ...next, duel, screen: 'winner', shown: 0, idle: 0, winner: settle(duel) }
        : { ...next, duel };
    }
    case 'winner':
      return next.shown >= WINNER_TIME ? createKiosk(newSeed()) : next;
  }
}

/**
 * Someone is there.
 * @param {Kiosk} kiosk
 * @returns {Kiosk}
 */
export function touchKiosk(kiosk) {
  return { ...kiosk, idle: 0 };
}

/** How far outside the painted court a tap still counts. */
const REACH = 20;

/** @param {import('./path.js').Point} point */
export function onCourt({ x, y }) {
  return x >= COURT.left - REACH && x <= COURT.right + REACH && y >= COURT.top - REACH && y <= COURT.bottom + REACH;
}

/**
 * A tap on the score or anywhere else outside the court is not a call.
 * @param {Kiosk} kiosk
 * @param {import('./session.js').Call} call
 * @param {boolean} crowd
 * @returns {Kiosk}
 */
export function callOn(kiosk, call, crowd) {
  if (kiosk.screen !== 'play' && kiosk.screen !== 'duel') return kiosk;
  if (!onCourt(call)) return touchKiosk(kiosk);
  if (kiosk.duel) return { ...kiosk, idle: 0, duel: tapDuel(kiosk.duel, call, { crowd }) };
  return { ...kiosk, idle: 0, session: tap(kiosk.session, call, { crowd }) };
}

/**
 * @param {Kiosk} kiosk
 * @param {string} letter
 * @returns {Kiosk}
 */
export function typeLetter(kiosk, letter) {
  if (kiosk.screen !== 'result') return kiosk;
  // A refused name is replaced by the next letter, so nobody has to find the delete key.
  const name = kiosk.refused ? '' : kiosk.name;
  return { ...kiosk, idle: 0, refused: false, name: cleanName(name + letter) };
}

/**
 * @param {Kiosk} kiosk
 * @returns {Kiosk}
 */
export function deleteLetter(kiosk) {
  if (kiosk.screen !== 'result') return kiosk;
  return { ...kiosk, idle: 0, refused: false, name: kiosk.name.slice(0, -1) };
}

/**
 * Marks the name refused, or leaves it ready to save.
 * @param {Kiosk} kiosk
 * @returns {{kiosk: Kiosk, ok: boolean}}
 */
export function submitName(kiosk) {
  if (kiosk.screen !== 'result') return { kiosk, ok: false };
  const verdict = checkName(kiosk.name);
  return { ok: verdict === 'ok', kiosk: { ...kiosk, idle: 0, refused: verdict === 'blocked' } };
}

/**
 * @param {Kiosk} kiosk
 * @param {{id: number, rank: number}} saved
 * @returns {Kiosk}
 */
export function showBoard(kiosk, saved) {
  return { ...kiosk, screen: 'board', shown: 0, idle: 0, saved };
}

/**
 * @param {Kiosk} kiosk
 * @param {number} idleLimit
 */
const limitFor = ({ screen }, idleLimit) => idleLimit + (screen === 'play' ? PLAY_GRACE : screen === 'duel' ? DUEL_GRACE : 0);

/**
 * Seconds left before an unattended play or result is dropped, or null if that is not close.
 * @param {Kiosk} kiosk
 * @param {number} idleLimit
 */
export function warningFor(kiosk, idleLimit) {
  if (kiosk.screen !== 'play' && kiosk.screen !== 'result' && kiosk.screen !== 'duel') return null;
  const left = limitFor(kiosk, idleLimit) - kiosk.idle;
  return left <= WARNING_TIME ? Math.max(0, left) : null;
}
