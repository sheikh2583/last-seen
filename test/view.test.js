import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TIMING } from '../src/core/config.js';
import { squareAt, SQUARES } from '../src/core/grid.js';
import { createLayout, runnerAt, SEEN } from '../src/core/layout.js';
import { distance, pointAt } from '../src/core/path.js';
import { advance, createSession, currentRound, tap } from '../src/core/session.js';
import { viewFor } from '../src/core/view.js';

/**
 * Every point anywhere inside a value.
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

/**
 * Steps through whole plays, calling now and then.
 * @param {number} seed
 * @param {(s: import('../src/core/session.js').Session) => void} check
 */
function playThrough(seed, check) {
  let state = createSession(createLayout(seed));
  while (state.phase !== 'done') {
    check(state);
    if (state.phase === 'cover' && state.clock > 1 + (seed % 7) * 0.5 && seed % 5) {
      state = tap(state, { x: 400, y: 600, pointer: 'mouse' }, { crowd: true });
    } else {
      state = advance(state, 0.1, { crowd: true });
    }
  }
}

test('under cloud, neither screen is told anything about where the runners are', () => {
  for (let seed = 0; seed < 150; seed++) {
    playThrough(seed, (state) => {
      if (state.phase !== 'cover') return;
      const round = currentRound(state);
      for (const audience of /** @type {const} */ (['player', 'crowd'])) {
        const view = viewFor(state, audience);
        assert.equal(view.reveal, null);
        assert.equal(view.call, null);
        if (view.gap) continue;
        assert.deepEqual(view.runners, []);
        assert.deepEqual(view.lanes, []);
        // Towers stand above the clouds and are the only places either screen may know.
        assert.deepEqual(pointsIn(view), round.runners.flatMap((runner) => (runner.tower ? [runner.tower] : [])));
      }
    });
  }
});

test('the seed, the glimpse time and the runner speeds are never in a view under cloud', () => {
  for (let seed = 1000; seed < 1100; seed++) {
    playThrough(seed, (state) => {
      if (state.phase !== 'cover') return;
      const round = currentRound(state);
      const view = viewFor(state, 'crowd');
      if (view.gap) return;
      const numbers = numbersIn(view);
      assert.ok(!numbers.includes(state.layout.seed));
      if (round.glimpseAt !== null) assert.ok(!numbers.includes(round.glimpseAt));
      for (const runner of round.runners) assert.ok(!numbers.includes(runner.speed));
    });
  }
});

test('before the clouds close, no screen is sent a position beyond the last sighting', () => {
  for (let seed = 0; seed < 100; seed++) {
    playThrough(seed, (state) => {
      if (!['intro', 'watch', 'closing'].includes(state.phase)) return;
      const round = currentRound(state);
      viewFor(state, 'crowd').runners.forEach((runner, index) => {
        const end = pointAt(runner.path, 1e6);
        assert.ok(distance(end, runnerAt(round.runners[index], 0)) <= round.runners[index].speed * SEEN + 1e-6);
      });
      assert.equal(viewFor(state, 'crowd').target, null, 'the named runner is not given away early');
    });
  }
});

test('a glimpse shows the named runner for 0.3 s and says nothing about later', () => {
  let seen = 0;
  for (let seed = 0; seed < 60; seed++) {
    playThrough(seed, (state) => {
      const view = viewFor(state, 'crowd');
      if (!view.gap) return;
      seen++;
      const round = currentRound(state);
      const target = view.runners.find((runner) => runner.kind === view.target);
      assert.ok(target);
      const now = pointAt(target.path, target.speed * (view.clock - target.since));
      assert.ok(distance(now, runnerAt(round.runners[round.target], SEEN + state.clock)) < 1e-6);
      const end = pointAt(target.path, 1e6);
      const close = runnerAt(round.runners[round.target], SEEN + (round.glimpseAt ?? 0) + TIMING.glimpse);
      assert.ok(distance(end, close) < 1e-6);
    });
  }
  assert.ok(seen > 200);
});

test('the crowd learns the answer at the lock and the player 1.5 s later', () => {
  let state = createSession(createLayout(9));
  state = advance(state, TIMING.intro + SEEN + 2);
  assert.equal(viewFor(state, 'crowd').reveal, null);
  state = tap(state, { x: 700, y: 700, pointer: 'touch' }, { crowd: true });
  assert.ok(viewFor(state, 'crowd').reveal);
  assert.equal(viewFor(state, 'player').reveal, null);
  assert.deepEqual(viewFor(state, 'player').lanes, []);
  state = advance(state, 1.49);
  assert.equal(viewFor(state, 'player').reveal, null);
  state = advance(state, 0.02);
  const player = viewFor(state, 'player').reveal;
  const crowd = viewFor(state, 'crowd').reveal;
  assert.ok(player && crowd);
  assert.ok(Math.abs(crowd.clock - player.clock - 1.5) < 1e-9);
});

test('while the player waits for the reveal, their score does not give the answer away', () => {
  let state = advance(createSession(createLayout(9)), TIMING.intro + SEEN + 2);
  const round = currentRound(state);
  const before = viewFor(state, 'player').score;
  state = tap(state, { ...runnerAt(round.runners[round.target], SEEN + 2), pointer: 'mouse' }, { crowd: true });
  assert.equal(viewFor(state, 'player').score, before);
  assert.ok(viewFor(state, 'crowd').score > before);
});

test('the squares cover the court once, and every place is in the square drawn round it', () => {
  assert.equal(SQUARES.length, 18);
  assert.equal(squareAt({ x: 41, y: 161 }).name, 'A1');
  assert.equal(squareAt({ x: 1879, y: 1049 }).name, 'F3');
  assert.equal(squareAt({ x: 0, y: 2000 }).name, 'A3');
  for (let x = 45; x < 1880; x += 61) {
    for (let y = 165; y < 1050; y += 47) {
      const square = squareAt({ x, y });
      assert.ok(x >= square.x && x <= square.x + square.width && y >= square.y && y <= square.y + square.height);
    }
  }
});

test('a run of good calls reaches a screen only together with the answer', () => {
  let state = createSession(createLayout(9));
  for (let round = 0; round < 2; round++) {
    while (state.phase !== 'cover') state = advance(state, 0.05, { crowd: true });
    assert.equal(viewFor(state, 'crowd').reveal, null);
    const { runners, target } = currentRound(state);
    state = tap(state, { ...runnerAt(runners[target], SEEN), pointer: 'mouse' }, { crowd: true });
  }
  assert.equal(viewFor(state, 'player').reveal, null);
  assert.equal(viewFor(state, 'crowd').reveal?.streak, 2);
});
