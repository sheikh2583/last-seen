import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  advanceKiosk, BOARD_TIME, callOn, createKiosk, deleteLetter, onCourt, PLAY_GRACE, showBoard, startPlay, submitName, touchKiosk,
  typeLetter, warningFor,
} from '../src/core/kiosk.js';
import { Random } from '../src/core/random.js';

const IDLE = 25;
let seed = 100;
const around = { crowd: true, idleLimit: IDLE, newSeed: () => ++seed };
/** @type {import('../src/core/session.js').Call} */
const call = { x: 600, y: 600, pointer: 'touch' };

/**
 * @param {import('../src/core/kiosk.js').Kiosk} kiosk
 * @param {number} seconds
 * @param {number} [step] seconds a frame
 */
function run(kiosk, seconds, step = 0.1) {
  let next = kiosk;
  for (let t = 0; t < seconds - 1e-9; t += step) next = advanceKiosk(next, step, around);
  return next;
}

/** Plays to the result screen, calling once a round. */
function toResult() {
  let kiosk = startPlay(7);
  for (let i = 0; i < 2000 && kiosk.screen === 'play'; i++) {
    kiosk = advanceKiosk(kiosk, 0.1, around);
    if (kiosk.session.phase === 'cover' && kiosk.session.clock > 1) kiosk = callOn(kiosk, call, true);
  }
  assert.equal(kiosk.screen, 'result');
  return kiosk;
}

/** @param {import('../src/core/kiosk.js').Kiosk} kiosk */
function assertFresh(kiosk) {
  const { session, demo, ...rest } = kiosk;
  assert.deepEqual(rest, {
    hand: 'mouse',
    screen: 'attract', idle: 0, shown: 0, name: '', refused: false, summary: null, saved: null, duel: null, winner: null,
  });
  assert.ok(demo);
  assert.deepEqual([session.round, session.phase, session.clock, session.results.length], [0, 'intro', 0, 0]);
}

/** Runs until attract comes back and checks nothing is left over. @param {import('../src/core/kiosk.js').Kiosk} kiosk */
function untilAttract(kiosk, limit = 60) {
  let next = kiosk;
  for (let t = 0; t < limit; t += 0.1) {
    next = advanceKiosk(next, 0.1, around);
    if (next.screen === 'attract') {
      assertFresh(next);
      return t;
    }
  }
  assert.fail(`still on ${next.screen} after ${limit} s`);
}

test('attract plays itself, makes calls and starts over', () => {
  let kiosk = createKiosk(3);
  let calls = 0;
  let restarts = 0;
  for (let t = 0; t < 400; t += 0.05) {
    const next = advanceKiosk(kiosk, 0.05, around);
    if (next.session.results.length > kiosk.session.results.length && next.session.results.at(-1)?.call) calls++;
    if (next.session.layout !== kiosk.session.layout) restarts++;
    assert.equal(next.screen, 'attract');
    kiosk = next;
  }
  assert.ok(restarts >= 4);
  assert.ok(calls >= restarts * 6, 'the demonstration always calls');
});

test('taps in attract do not become calls', () => {
  const kiosk = run(createKiosk(3), 5);
  assert.equal(callOn(kiosk, call, true), kiosk);
});

test('walking off during a play leads back to a clean attract screen', () => {
  for (const after of [0, 2, 4, 9, 14, 30]) {
    let kiosk = touchKiosk(run(touchKiosk(startPlay(11)), Math.min(after, 20)));
    const waited = untilAttract(kiosk);
    assert.ok(waited <= IDLE + PLAY_GRACE + 0.2);
  }
});

test('letting one round go by is not walking off', () => {
  // Calls early in round 3, misses round 4, and holds out to the end of the clouds in round 5.
  let kiosk = startPlay(5);
  const reach = (/** @type {number} */ round, /** @type {number} */ clock) => {
    while (!(kiosk.session.round === round && kiosk.session.phase === 'cover' && kiosk.session.clock >= clock)) {
      kiosk = advanceKiosk(kiosk, 0.05, around);
      assert.equal(kiosk.screen, 'play');
      assert.equal(warningFor(kiosk, IDLE), null);
    }
  };
  for (const [round, clock] of [[0, 1], [1, 1], [2, 0.3], [4, 4.4]]) {
    reach(round, clock);
    kiosk = callOn(kiosk, { x: 900, y: 500, pointer: 'touch' }, true);
  }
});

test('walking off from the result, or half way through a name, leads back to a clean attract screen', () => {
  untilAttract(toResult());
  untilAttract(typeLetter(typeLetter(toResult(), 'a'), 'b'));
});

test('the saved board gives way to attract by itself', () => {
  const waited = untilAttract(showBoard(toResult(), { id: 1, rank: 1 }));
  assert.ok(Math.abs(waited - BOARD_TIME) < 0.3);
});

test('a player who calls every round is never warned or dropped', () => {
  let kiosk = startPlay(21);
  while (kiosk.screen === 'play') {
    kiosk = advanceKiosk(kiosk, 0.1, around);
    assert.equal(kiosk.screen === 'play' ? warningFor(kiosk, IDLE) : null, null);
    // The worst case that still counts as playing: call at once, then at the last moment.
    const late = kiosk.session.round % 2;
    const { cover } = kiosk.session.layout.rounds[kiosk.session.round].spec;
    if (kiosk.session.phase === 'cover' && kiosk.session.clock > (late ? cover - 0.2 : 0)) {
      kiosk = callOn(kiosk, call, true);
    }
  }
  assert.equal(kiosk.screen, 'result');
});

test('the warning counts down before the drop', () => {
  const kiosk = { ...startPlay(1), idle: IDLE + PLAY_GRACE - 3 };
  assert.equal(warningFor(kiosk, IDLE), 3);
  assert.equal(warningFor({ ...toResult(), idle: IDLE - 3 }, IDLE), 3);
  assert.equal(warningFor(touchKiosk(kiosk), IDLE), null);
});

test('typing a name', () => {
  let kiosk = toResult();
  for (const letter of ['s', 'k', 'y', 'x']) kiosk = typeLetter(kiosk, letter);
  assert.equal(kiosk.name, 'SKY', 'a fourth letter is ignored');
  kiosk = deleteLetter(kiosk);
  assert.equal(kiosk.name, 'SK');
  assert.equal(submitName(kiosk).ok, false, 'two letters are not enough');
  assert.equal(submitName(typeLetter(kiosk, 'I')).ok, true);
});

test('a refused name is replaced by the next letter typed', () => {
  let kiosk = toResult();
  for (const letter of 'KKK') kiosk = typeLetter(kiosk, letter);
  const refused = submitName(kiosk);
  assert.equal(refused.ok, false);
  assert.equal(refused.kiosk.refused, true);
  assert.equal(typeLetter(refused.kiosk, 'J').name, 'J');
});

test('3,000 plays by careless people always come back to a clean attract screen', () => {
  const random = new Random(2026);
  let finished = 0;
  let abandoned = 0;
  for (let play = 0; play < 3000; play++) {
    let kiosk = startPlay(random.index(2 ** 31));
    const leavesAt = random.next() < 0.35 ? random.between(0, 95) : Infinity;
    let resulted = false;
    for (let t = 0; kiosk.screen !== 'attract'; t += 0.25) {
      assert.ok(t < 200, 'a play must end');
      kiosk = advanceKiosk(kiosk, random.between(0.01, 0.49), around);
      if (t > leavesAt) continue;
      if (random.next() < 0.12) kiosk = callOn(kiosk, { ...call, x: random.between(-50, 2000) }, random.next() < 0.5);
      if (kiosk.screen === 'result') {
        resulted = true;
        kiosk = random.next() < 0.7
          ? typeLetter(kiosk, String.fromCharCode(65 + random.index(26)))
          : deleteLetter(kiosk);
        const entered = submitName(kiosk);
        kiosk = entered.ok ? showBoard(entered.kiosk, { id: play, rank: 1 }) : entered.kiosk;
      }
    }
    assertFresh(kiosk);
    if (resulted) finished++; else abandoned++;
  }
  assert.ok(finished > 1500 && abandoned > 300, `${finished} finished, ${abandoned} walked off`);
});

test('a tap on the score bar is not a call, and one on the court still is', () => {
  let kiosk = startPlay(7);
  while (kiosk.session.phase !== 'cover') kiosk = advanceKiosk(kiosk, 0.1, around);
  const onScore = callOn(kiosk, { x: 1700, y: 60, pointer: 'mouse' }, true);
  assert.equal(onScore.session, kiosk.session);
  assert.equal(onScore.idle, 0, 'but someone is there');
  assert.equal(callOn(onScore, call, true).session.phase, 'hold');
  assert.ok(onCourt({ x: 40, y: 160 }) && onCourt({ x: 1880, y: 1050 }));
  assert.ok(!onCourt({ x: 900, y: 130 }) && !onCourt({ x: 900, y: 1090 }));
});

test('a play without a single call goes on the board of whatever started it', () => {
  for (const hand of /** @type {const} */ (['mouse', 'touch'])) {
    let kiosk = startPlay(9, hand);
    for (let i = 0; i < 900 && kiosk.screen === 'play'; i++) kiosk = run(touchKiosk(kiosk), 0.1);
    assert.equal(kiosk.screen, 'result');
    assert.equal(kiosk.summary?.score, 0);
    assert.equal(kiosk.summary?.pointer, hand);
  }
});
