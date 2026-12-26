import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DUEL, DUEL_ROUNDS, FIELD, SCORING, TIMING } from '../src/core/config.js';
import {
  advanceDuel, callsIn, CHANGE, createDuel, createDuelLayout, duelPhaseLength, duelScores, firstIn, settle, tapDuel, upNext,
} from '../src/core/duel.js';
import { duelViewFor } from '../src/core/duel-view.js';
import {
  advanceKiosk, callOn, DUEL_GRACE, startDuel, startPlay, touchKiosk, typeLetter, warningFor, WINNER_TIME,
} from '../src/core/kiosk.js';
import { createLayout, runnerAt, SEEN } from '../src/core/layout.js';
import { distance } from '../src/core/path.js';
import { Random } from '../src/core/random.js';
import { multiplierAt } from '../src/core/scoring.js';
import { advanceView } from '../src/core/view.js';
import { marginText } from '../src/view/versus.js';

const crowd = { crowd: true };
/** @type {import('../src/core/session.js').Call} */
const somewhere = { x: 700, y: 600, pointer: 'mouse' };

/** @param {import('../src/core/duel.js').Duel} duel */
const roundOf = (duel) => duel.layout.rounds[duel.round];

/** Where the named runner is at this moment under cloud. @param {import('../src/core/duel.js').Duel} duel */
function truthNow(duel) {
  const { runners, target } = roundOf(duel);
  return runnerAt(runners[target], SEEN + duel.hidden + duel.clock);
}

/**
 * Runs on to the next moment somebody can call.
 * @param {import('../src/core/duel.js').Duel} duel
 * @param {number} [after] seconds into their time
 */
function toCall(duel, after = 1) {
  let next = duel;
  while (next.phase !== 'cover' && next.phase !== 'done') next = advanceDuel(next, duelPhaseLength(next) - next.clock, crowd);
  return next.phase === 'done' ? next : advanceDuel(next, after, crowd);
}

/**
 * A whole game in which each call is this far off, in the order the calls are made; null is no call.
 * @param {number} seed
 * @param {(number | null)[]} misses
 */
function playAll(seed, misses) {
  let duel = createDuel(createDuelLayout(seed));
  for (const miss of misses) {
    duel = toCall(duel, 1);
    const truth = truthNow(duel);
    // Towards the middle of the court, so that the call is always on it.
    const by = truth.x > 960 ? -1 : 1;
    duel = miss === null ? advanceDuel(duel, DUEL.turn - duel.clock, crowd)
      : tapDuel(duel, { x: truth.x + by * miss, y: truth.y, pointer: 'mouse' }, crowd);
  }
  return toCall(duel);
}

/**
 * Steps through a game in small steps, with calls at odd moments.
 * @param {number} seed
 * @param {(d: import('../src/core/duel.js').Duel) => void} check
 */
function stepThrough(seed, check) {
  const random = new Random(seed);
  let duel = createDuel(createDuelLayout(seed));
  while (duel.phase !== 'done') {
    check(duel);
    if (duel.phase === 'cover' && random.next() < 0.06) duel = tapDuel(duel, { x: 400 + seed, y: 600, pointer: 'touch' }, crowd);
    else duel = advanceDuel(duel, 0.1, crowd);
  }
}

/**
 * Every place anywhere inside a value.
 * @param {any} value
 * @returns {{x: number, y: number}[]}
 */
function pointsIn(value) {
  if (!value || typeof value !== 'object') return [];
  const own = typeof value.x === 'number' && typeof value.y === 'number' ? [value] : [];
  return own.concat(Object.values(value).flatMap(pointsIn));
}

/**
 * Every number anywhere inside a value.
 * @param {any} value
 * @returns {number[]}
 */
function numbersIn(value) {
  if (typeof value === 'number') return [value];
  return value && typeof value === 'object' ? Object.values(value).flatMap(numbersIn) : [];
}

test('four rounds, eight calls, and the players take turns at calling first', () => {
  let duel = createDuel(createDuelLayout(4));
  const order = [];
  while (duel.phase !== 'done') {
    duel = toCall(duel);
    if (duel.phase === 'done') break;
    order.push(upNext(duel));
    duel = tapDuel(duel, somewhere, crowd);
  }
  assert.deepEqual(order, [0, 1, 1, 0, 0, 1, 1, 0]);
  assert.deepEqual(duel.calls.map(({ seat }) => seat), order);
});

test('each pair of rounds is of one kind, with each player calling first in one of them', () => {
  assert.equal(DUEL_ROUNDS.length % 2, 0);
  for (let round = 0; round < DUEL_ROUNDS.length; round += 2) {
    const [{ hint: _, ...one }, { hint: __, ...two }] = [DUEL_ROUNDS[round], DUEL_ROUNDS[round + 1]];
    assert.deepEqual(one, two);
    assert.notEqual(firstIn(round), firstIn(round + 1));
  }
});

test('both calls are made on the same runner, each at the place it had reached by then', () => {
  for (let seed = 0; seed < 200; seed++) {
    let duel = toCall(createDuel(createDuelLayout(seed)), 0.4 + (seed % 5) * 0.5);
    const first = truthNow(duel);
    duel = toCall(tapDuel(duel, { ...first, pointer: 'mouse' }, crowd), 0.7 + (seed % 3) * 0.8);
    const second = truthNow(duel);
    duel = tapDuel(duel, { ...second, pointer: 'mouse' }, crowd);
    const [one, two] = callsIn(duel);
    assert.ok(distance(one.truth, first) < 1e-6 && distance(two.truth, second) < 1e-6);
    assert.ok(Number(one.miss) < 1e-6 && Number(two.miss) < 1e-6);
    // Time passed, so the first call is no guide to the second.
    assert.ok(two.at - one.at >= CHANGE);
    assert.equal(roundOf(duel).runners.length <= 2, true);
  }
});

test('the second player starts from the same multiplier and has the same time', () => {
  let duel = toCall(createDuel(createDuelLayout(8)), 2.2);
  duel = toCall(tapDuel(duel, somewhere, crowd), 0);
  assert.equal(duel.clock, 0);
  assert.equal(duelPhaseLength(duel), DUEL.turn);
  duel = tapDuel(advanceDuel(duel, 1.1, crowd), somewhere, crowd);
  assert.equal(callsIn(duel)[1].multiplier, multiplierAt(1.1));
  assert.ok(DUEL.turn > SCORING.multiplierTime, 'there is time to reach the top');
});

test('a call counts only in a player\'s own time, and only once', () => {
  let duel = createDuel(createDuelLayout(2));
  for (const phase of ['intro', 'watch', 'closing']) {
    assert.equal(duel.phase, phase);
    assert.equal(tapDuel(duel, somewhere, crowd), duel);
    duel = advanceDuel(duel, duelPhaseLength(duel), crowd);
  }
  duel = tapDuel(duel, somewhere, crowd);
  assert.equal(duel.phase, 'change');
  assert.equal(tapDuel(duel, somewhere, crowd), duel, 'a second tap by the first player is not the second player\'s call');
  duel = tapDuel(toCall(duel), somewhere, crowd);
  assert.equal(duel.phase, 'hold');
  assert.equal(tapDuel(duel, somewhere, crowd), duel);
});

test('a player who lets the time run out scores nothing, and the other still gets a turn', () => {
  let duel = toCall(createDuel(createDuelLayout(12)), 0);
  duel = advanceDuel(duel, DUEL.turn, crowd);
  assert.equal(duel.phase, 'change');
  assert.deepEqual([duel.calls[0].call, duel.calls[0].points, duel.calls[0].grade.id], [null, 0, 'late']);
  duel = toCall(duel, 1);
  assert.equal(upNext(duel), 1);
  duel = tapDuel(duel, { ...truthNow(duel), pointer: 'mouse' }, crowd);
  assert.deepEqual(duelScores(duel.calls).map((score) => score > 0), [false, true]);
});

test('one long step ends in the same place as many short ones', () => {
  const start = createDuel(createDuelLayout(31));
  let many = start;
  for (let i = 0; i < 400; i++) many = advanceDuel(many, 0.05, crowd);
  const one = advanceDuel(start, 20, crowd);
  assert.equal(one.phase, many.phase);
  assert.equal(one.round, many.round);
  assert.ok(Math.abs(one.clock - many.clock) < 1e-6 && Math.abs(one.hidden - many.hidden) < 1e-6);
  assert.deepEqual(one.calls.map(({ at }) => Number(at.toFixed(6))), many.calls.map(({ at }) => Number(at.toFixed(6))));
});

test('most points wins', () => {
  const wide = 90;
  // Player 1 makes calls 0, 3, 4 and 7.
  const one = settle(playAll(5, [5, wide, wide, 5, 5, wide, wide, 5]));
  assert.equal(one.winner, 0);
  assert.equal(one.lead, one.scores[0] - one.scores[1]);
  assert.equal(settle(playAll(5, [wide, 5, 5, wide, wide, 5, 5, wide])).winner, 1);
  assert.equal(one.byDistance, false);
});

test('level on points, the closer player wins; with nothing between them it is a draw', () => {
  const close = settle(playAll(9, [30, 40, 40, 30, 30, 40, 40, 30]));
  assert.equal(close.scores[0], close.scores[1]);
  assert.deepEqual([close.winner, close.byDistance, close.lead], [0, true, 0]);
  const far = settle(playAll(9, [300, null, null, 300, 300, null, null, 300]));
  assert.deepEqual([far.scores, far.winner], [[0, 0], 0], 'calling and missing beats not calling');
  const none = settle(playAll(9, Array(8).fill(null)));
  assert.deepEqual([none.winner, none.byDistance, none.closest], [null, false, null]);
});

test('the result says who won in words', () => {
  const base = { scores: /** @type {[number, number]} */ ([1200, 1199]), closest: null };
  assert.equal(marginText({ ...base, winner: 0, lead: 1, byDistance: false }), 'by 1 point');
  assert.equal(marginText({ ...base, winner: 1, lead: 1240, byDistance: false }), 'by 1,240 points');
  assert.match(marginText({ ...base, winner: 1, lead: 0, byDistance: true }), /Level on points/);
  assert.match(marginText({ ...base, winner: null, lead: 0, byDistance: false }), /Nothing between you/);
});

test('runners stay on the field for as long as two players can take', () => {
  for (let seed = 0; seed < 300; seed++) {
    for (const { runners, spec } of createDuelLayout(seed * 97).rounds) {
      assert.equal(runners.length, spec.runners);
      for (const runner of runners) {
        for (let t = 0; t <= SEEN + spec.cover; t += 0.25) {
          const { x, y } = runnerAt(runner, t);
          assert.ok(x >= FIELD.left - 1e-6 && x <= FIELD.right + 1e-6 && y >= FIELD.top - 1e-6 && y <= FIELD.bottom + 1e-6);
        }
        // Still running at the very end, so the end of the lane is never the answer.
        assert.ok(distance(runnerAt(runner, SEEN + spec.cover - 0.1), runnerAt(runner, SEEN + spec.cover)) > 1);
      }
    }
  }
});

test('until both calls are in, neither screen is told where any runner is or where the first call went', () => {
  let looks = 0;
  for (let seed = 0; seed < 150; seed++) {
    stepThrough(seed, (duel) => {
      if (duel.phase !== 'cover' && duel.phase !== 'change') return;
      const towers = roundOf(duel).runners.flatMap(({ tower }) => (tower ? [tower] : []));
      for (const audience of /** @type {const} */ (['player', 'crowd'])) {
        const view = duelViewFor(duel, audience);
        assert.deepEqual([view.call, view.reveal, view.duel?.reveal], [null, null, null]);
        assert.deepEqual(view.duel?.scores, duelScores(duel.calls.slice(0, duel.round * 2)));
        if (view.gap) {
          looks++;
          assert.equal(audience, 'player', 'only the players see the runner between the calls');
          assert.ok(duel.phase === 'change' && duel.clock >= DUEL.change);
          continue;
        }
        assert.deepEqual([view.runners, view.lanes], [[], []]);
        for (const point of pointsIn(view)) assert.ok(towers.some((tower) => distance(tower, point) < 1e-9));
        // Nothing else about the calls is in there either, and the multiplier the first one got is gone.
        assert.deepEqual(Object.keys(view.duel ?? {}).sort(), ['first', 'locked', 'reveal', 'scores', 'up']);
        assert.equal(view.multiplier, duel.phase === 'cover' ? multiplierAt(duel.clock) : null);
        // Nor a number that would tell: how far off the first call was, or when it was made.
        const [first] = callsIn(duel);
        if (first) {
          const told = numbersIn({ ...view, towers: [], length: 0, clock: 0 });
          if (first.miss !== null) assert.ok(!told.includes(first.miss) && !told.includes(first.at));
        }
      }
    });
  }
  assert.ok(looks > 100);
});

test('the crowd learns both answers as the second call is locked, the players a second and a half later', () => {
  let duel = tapDuel(toCall(createDuel(createDuelLayout(3))), somewhere, crowd);
  duel = tapDuel(toCall(duel), somewhere, crowd);
  assert.equal(duel.phase, 'hold');
  const told = duelViewFor(duel, 'crowd').duel?.reveal;
  assert.equal(told?.calls.length, 2);
  assert.ok(told && told.calls[0].along < told.calls[1].along);
  assert.equal(duelViewFor(duel, 'player').duel?.reveal, null);
  duel = advanceDuel(duel, TIMING.hold - 0.01, crowd);
  assert.equal(duelViewFor(duel, 'player').duel?.reveal, null);
  duel = advanceDuel(duel, 0.02, crowd);
  assert.equal(duelViewFor(duel, 'player').duel?.reveal?.calls.length, 2);
  const seen = duelViewFor(duel, 'crowd').duel?.reveal?.clock ?? 0;
  assert.ok(Math.abs(seen - TIMING.hold - 0.01) < 1e-6);
});

test('the crowd window moves a game for two on by itself, as the game would', () => {
  let duel = toCall(createDuel(createDuelLayout(6)), 0.5);
  const ahead = advanceView(duelViewFor(duel, 'crowd'), 0.8);
  assert.ok(Math.abs(Number(ahead.multiplier) - Number(duelViewFor(advanceDuel(duel, 0.8, crowd), 'crowd').multiplier)) < 1e-9);
  duel = tapDuel(toCall(tapDuel(duel, somewhere, crowd)), somewhere, crowd);
  const later = advanceView(duelViewFor(duel, 'crowd'), 0.6);
  assert.ok(Math.abs((later.duel?.reveal?.clock ?? 0) - 0.6) < 1e-9);
});

/* At the booth ------------------------------------------------------------------------------------------------ */

const IDLE = 25;
let seeds = 900;
const around = { crowd: true, idleLimit: IDLE, newSeed: () => ++seeds };

/** @param {import('../src/core/kiosk.js').Kiosk} kiosk */
function assertClean(kiosk) {
  assert.deepEqual([kiosk.screen, kiosk.duel, kiosk.winner, kiosk.summary, kiosk.saved, kiosk.name, kiosk.refused, kiosk.idle, kiosk.shown],
    ['attract', null, null, null, null, '', false, 0, 0]);
  assert.ok(kiosk.demo);
}

/**
 * @param {import('../src/core/kiosk.js').Kiosk} kiosk
 * @param {(kiosk: import('../src/core/kiosk.js').Kiosk) => import('../src/core/kiosk.js').Kiosk} act
 * @param {number} [limit] seconds
 */
function runUntilAttract(kiosk, act, limit = 200) {
  let next = kiosk;
  const screens = new Set([kiosk.screen]);
  for (let t = 0; t < limit; t += 0.1) {
    next = act(advanceKiosk(next, 0.1, around));
    screens.add(next.screen);
    if (next.screen === 'attract') return { kiosk: next, seconds: t, screens };
  }
  assert.fail(`still on ${next.screen}`);
}

test('both players walk off: the game warns, then starts clean', () => {
  let warned = false;
  const { kiosk, seconds } = runUntilAttract(startDuel(4), (now) => {
    if (warningFor(now, IDLE) !== null) warned = true;
    return now;
  });
  assertClean(kiosk);
  assert.ok(warned);
  assert.ok(Math.abs(seconds - IDLE - DUEL_GRACE) < 0.3);
});

test('one player walks off: the other can finish without being warned, wins, and the machine starts clean', () => {
  for (const stays of [0, 1]) {
    /** @type {any} */
    let winner = null;
    const { kiosk, screens } = runUntilAttract(startDuel(40 + stays), (now) => {
      winner = now.winner ?? winner;
      assert.equal(warningFor(now, IDLE), null);
      const { duel } = now;
      // As late as possible, which is the longest anyone can go without a touch.
      if (duel?.phase !== 'cover' || upNext(duel) !== stays || duel.clock < DUEL.turn - 0.15) return now;
      return callOn(now, { ...truthNow(duel), pointer: 'touch' }, true);
    });
    assertClean(kiosk);
    assert.ok(screens.has('winner'));
    assert.equal(winner.winner, stays);
  }
});

test('the winner gives way to the start screen by itself', () => {
  let kiosk = startDuel(3);
  while (kiosk.screen === 'duel') kiosk = touchKiosk(advanceKiosk(kiosk, 0.1, around));
  assert.equal(kiosk.screen, 'winner');
  assert.equal(typeLetter(kiosk, 'A'), kiosk, 'there is no name to type');
  assert.equal(warningFor(kiosk, IDLE), null);
  const { kiosk: after, seconds } = runUntilAttract(kiosk, (now) => now);
  assertClean(after);
  assert.ok(Math.abs(seconds - WINNER_TIME) < 0.3);
});

test('a tap off the court is not a call', () => {
  let kiosk = startDuel(3);
  while (kiosk.duel?.phase !== 'cover') kiosk = advanceKiosk(kiosk, 0.1, around);
  assert.equal(callOn(kiosk, { x: 900, y: 40, pointer: 'mouse' }, true).duel, kiosk.duel);
  assert.equal(callOn(kiosk, somewhere, true).duel?.phase, 'change');
});

test('a game for two takes about a minute', () => {
  const random = new Random(5);
  const lengths = Array.from({ length: 60 }, (_, i) => {
    let kiosk = startDuel(i);
    let seconds = 0;
    let wait = 1.5;
    while (kiosk.screen === 'duel') {
      kiosk = advanceKiosk(kiosk, 0.05, around);
      seconds += 0.05;
      if (kiosk.duel?.phase === 'cover' && kiosk.duel.clock >= wait) {
        kiosk = callOn(kiosk, somewhere, true);
        wait = random.between(0.8, 2.8);
      }
    }
    return seconds;
  });
  assert.ok(Math.min(...lengths) > 50 && Math.max(...lengths) < 76, `${Math.min(...lengths)} to ${Math.max(...lengths)}`);
});

test('the game for one is dealt the same rounds as before', () => {
  // Taken from the version published before there was a game for two.
  const { rounds } = createLayout(20260101);
  const told = rounds.map(({ runners, target, glimpseAt }) => [
    runners.length, target, glimpseAt === null ? null : Number(glimpseAt.toFixed(4)), Math.round(runnerAt(runners[target], 5).x),
  ]);
  assert.deepEqual(told, [[1, 0, null, 444], [1, 0, null, 534], [1, 0, 2.0688, 1069], [1, 0, 3.4185, 343], [2, 0, 3.1152, 1087], [3, 0, 1.7499, 405]]);
  assert.equal(startPlay(1).duel, null);
});
