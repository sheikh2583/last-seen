/**
 * Every tunable number in the game. Distances are stage pixels, times are seconds.
 * The reasons behind changed values are in docs/design.md.
 */

export const STAGE = Object.freeze({ width: 1920, height: 1080 });

/** Players see metres. 20 px a metre makes 200 px/s a 10 m/s sprint. */
export const PX_PER_METRE = 20;

/** Runners stay inside this box, clear of the bar along the top. */
export const FIELD = Object.freeze({ left: 80, right: 1840, top: 200, bottom: 1010 });

/** The painted court. A tap outside it is not a call. */
export const COURT = Object.freeze({ left: 40, right: 1880, top: 160, bottom: 1050 });

export const TIMING = Object.freeze({
  intro: 1.3,
  watch: 2,
  closing: 0.5,
  /** How long the crowd knows the answer and the player does not. */
  hold: 1.5,
  /** The same wait when no crowd window is open. */
  holdAlone: 0.45,
  reveal: 3,
  glimpse: 0.3,
});

export const SCORING = Object.freeze({
  full: 60,
  zero: 120,
  base: 100,
  multiplierStart: 1,
  multiplierEnd: 3,
  /** Seconds to climb from start to end. A glimpse starts the climb again. */
  multiplierTime: 2.5,
  /** Within this many pixels a call is Dead on, and earns the bonus on top. */
  deadOn: 20,
  bonus: 50,
});

/** When the clouds may part, in seconds after they close. A late one is the price of holding out too long. */
export const GLIMPSE_WINDOW = Object.freeze({ earliest: 1, latest: 4.1 });

/**
 * @typedef {object} RoundSpec
 * @property {string} hint one line shown as the round opens
 * @property {number} speed
 * @property {number} cover seconds under cloud
 * @property {number} runners
 * @property {boolean} turn lanes bend at a tower
 * @property {boolean} glimpse the clouds part once
 * @property {number} weight multiplies the points
 * @property {{earliest: number, latest: number}} [turning] when runners reach their towers, in seconds after the clouds close
 */

/** Each round adds something to the one before. @type {readonly RoundSpec[]} */
export const ROUNDS = Object.freeze([
  { hint: 'Keep track of the runner', speed: 160, cover: 4, runners: 1, turn: false, glimpse: false, weight: 1 },
  { hint: 'Faster. Waiting pays more', speed: 190, cover: 4.5, runners: 1, turn: false, glimpse: false, weight: 1 },
  { hint: 'A glimpse resets your multiplier', speed: 190, cover: 4.5, runners: 1, turn: false, glimpse: true, weight: 1 },
  { hint: 'Runners turn at towers', speed: 190, cover: 4.5, runners: 1, turn: true, glimpse: true, weight: 1 },
  { hint: 'Watch both. We ask for one', speed: 180, cover: 4.5, runners: 2, turn: true, glimpse: true, weight: 1 },
  { hint: 'Three runners, double points', speed: 160, cover: 4.5, runners: 3, turn: true, glimpse: true, weight: 2 },
]);

/**
 * Two players, one runner. After the first call the runner shows itself for a moment and the second player's time
 * starts, so both call the same number of seconds after their last look, at the same multiplier.
 */
export const DUEL = Object.freeze({
  intro: 1.7,
  /** Seconds each player has. */
  turn: 3,
  /** Seconds for changing places under cloud, before the runner shows itself. */
  change: 1.3,
  reveal: 4.6,
});

/** Seconds of cloud over a round when both players use all their time. */
const DUEL_COVER = 2 * DUEL.turn + DUEL.change + TIMING.glimpse;

/**
 * The rounds come in pairs of a kind, and the players swap who calls first inside each pair. Nothing counts double:
 * a double round could not be shared out evenly.
 * @type {readonly RoundSpec[]}
 */
export const DUEL_ROUNDS = Object.freeze([
  { hint: 'Same runner for both players', speed: 145, cover: DUEL_COVER, runners: 1, turn: false, glimpse: false, weight: 1 },
  { hint: 'Now player 2 calls first', speed: 145, cover: DUEL_COVER, runners: 1, turn: false, glimpse: false, weight: 1 },
  { hint: 'Watch both. They turn at towers', speed: 135, cover: DUEL_COVER, runners: 2, turn: true, glimpse: false, weight: 1, turning: { earliest: 0.9, latest: 6 } },
  { hint: 'The last round decides it', speed: 135, cover: DUEL_COVER, runners: 2, turn: true, glimpse: false, weight: 1, turning: { earliest: 0.9, latest: 6 } },
]);

/** Speeds vary this much either way, so the pace has to be read, not remembered. */
export const SPEED_JITTER = 0.08;

/** The order fixes which kind is which everywhere: art, names and keyboard. */
export const KINDS = Object.freeze([
  Object.freeze({ id: 'circle', name: 'blue circle' }),
  Object.freeze({ id: 'triangle', name: 'orange triangle' }),
  Object.freeze({ id: 'square', name: 'green square' }),
]);
