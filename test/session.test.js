import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROUNDS, TIMING } from '../src/core/config.js';
import { createLayout, runnerAt, SEEN } from '../src/core/layout.js';
import { advance, createSession, currentRound, summarise, tap, totalScore } from '../src/core/session.js';

const start = (seed = 5) => createSession(createLayout(seed));
const BEFORE_COVER = TIMING.intro + TIMING.watch + TIMING.closing;

/**
 * @param {import('../src/core/session.js').Session} state
 * @param {number} held
 * @param {'mouse' | 'touch'} [pointer]
 */
function perfectCall(state, held, pointer = 'mouse') {
  const covered = advance(state, BEFORE_COVER + held);
  assert.equal(covered.phase, 'cover');
  const round = currentRound(covered);
  return tap(covered, { ...runnerAt(round.runners[round.target], SEEN + held), pointer });
}

/** @param {import('../src/core/session.js').Session} state */
const toNextRound = (state) => advance(state, state.holdFor + TIMING.reveal);

test('a round runs intro, watch, closing, cover, hold, reveal', () => {
  let state = start();
  const seen = [state.phase];
  while (state.round === 0) {
    state = advance(state, 0.05);
    if (seen.at(-1) !== state.phase) seen.push(state.phase);
  }
  assert.deepEqual(seen, ['intro', 'watch', 'closing', 'cover', 'hold', 'reveal', 'intro']);
});

test('one huge step ends in the same place as many small ones', () => {
  const big = advance(start(), 40);
  let small = start();
  for (let i = 0; i < 4000; i++) small = advance(small, 0.01);
  assert.equal(big.round, small.round);
  assert.equal(big.phase, small.phase);
  assert.ok(Math.abs(big.clock - small.clock) < 1e-6);
});

test('a call where the runner is scores the full multiplier and the bonus', () => {
  const called = perfectCall(start(), 1.25);
  assert.equal(called.phase, 'hold');
  assert.equal(called.results[0].points, 250, '100 at 2x, and 50 for Dead on');
  assert.equal(called.results[0].grade.word, 'Dead on');
});

test('taps before the clouds close and after the call do nothing', () => {
  const call = { x: 500, y: 500, pointer: /** @type {const} */ ('mouse') };
  for (const at of [0, 1, TIMING.intro + 1, BEFORE_COVER - 0.01]) {
    const state = advance(start(), at);
    assert.equal(tap(state, call), state);
  }
  const called = perfectCall(start(), 1);
  assert.equal(tap(called, call), called);
  const revealed = advance(called, called.holdFor + 0.1);
  assert.equal(revealed.phase, 'reveal');
  assert.equal(tap(revealed, call), revealed);
});

test('no call before the clouds clear scores nothing', () => {
  const state = advance(start(), BEFORE_COVER + ROUNDS[0].cover);
  assert.equal(state.phase, 'hold');
  assert.equal(state.results[0].call, null);
  assert.equal(state.results[0].points, 0);
  assert.equal(state.results[0].grade.word, 'Too late');
});

test('the wait before the reveal is 1.5 s with a crowd window and short without one', () => {
  const covered = advance(start(), BEFORE_COVER + 1);
  const call = { x: 0, y: 0, pointer: /** @type {const} */ ('mouse') };
  assert.equal(tap(covered, call, { crowd: true }).holdFor, 1.5);
  assert.equal(tap(covered, call, { crowd: false }).holdFor, TIMING.holdAlone);
});

test('six perfect calls add up, and the last round counts double', () => {
  let state = start();
  for (const _ of ROUNDS) state = toNextRound(perfectCall(state, 0.625));
  assert.equal(state.phase, 'done');
  assert.deepEqual(state.results.map((result) => result.points), [200, 200, 200, 200, 200, 400]);
  assert.equal(totalScore(state.results), 1400);
});

test('the longest possible play is well under three minutes', () => {
  let state = start();
  let seconds = 0;
  while (state.phase !== 'done') {
    state = advance(state, 0.1, { crowd: true });
    seconds += 0.1;
  }
  assert.ok(seconds < 85, `${seconds} s`);
});

test('the summary averages only the calls that were made', () => {
  let state = toNextRound(perfectCall(start(), 1, 'touch'));
  state = advance(state, 60);
  const summary = summarise(state);
  assert.ok((summary.averageMiss ?? 99) < 0.001);
  assert.equal(summary.best?.round, 0);
  assert.equal(summary.pointer, 'touch');
});

test('one mouse call puts the play on the mouse board', () => {
  let state = toNextRound(perfectCall(start(), 1, 'touch'));
  state = toNextRound(perfectCall(state, 1, 'mouse'));
  state = toNextRound(perfectCall(state, 1, 'touch'));
  assert.equal(summarise(state).pointer, 'mouse');
});

test('a play with no calls has no average and no best call', () => {
  const summary = summarise(advance(start(), 500));
  assert.deepEqual([summary.score, summary.averageMiss, summary.best], [0, null, null]);
});
