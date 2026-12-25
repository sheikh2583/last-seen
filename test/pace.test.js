import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pace } from '../src/view/pace.js';

/**
 * @param {Pace} pace
 * @param {number} seconds
 * @param {(level: number) => number} frameAt how long a frame takes at each level
 */
function run(pace, seconds, frameAt) {
  const seen = new Set([pace.level]);
  for (let time = 0; time < seconds;) {
    const frame = frameAt(pace.level);
    seen.add(pace.frame(frame));
    time += frame;
  }
  return seen;
}

test('a machine that keeps up is left alone', () => {
  const pace = new Pace(3);
  assert.deepEqual([...run(pace, 60, () => 1 / 60)], [0]);
});

test('one long frame, as after the window was hidden, changes nothing', () => {
  const pace = new Pace(3);
  run(pace, 5, () => 1 / 60);
  pace.frame(0.1);
  assert.deepEqual([...run(pace, 5, () => 1 / 60)], [0]);
});

test('a slow machine gets a coarser picture, and only as coarse as it needs', () => {
  const pace = new Pace(3);
  run(pace, 20, (level) => [0.045, 0.018, 0.01][level]);
  assert.equal(pace.level, 1);
  const slower = new Pace(3);
  run(slower, 20, (level) => [0.09, 0.05, 0.03][level]);
  assert.equal(slower.level, 2);
});

test('a screen that shows 30 pictures a second ends up sharp and stays sharp', () => {
  const pace = new Pace(3);
  run(pace, 6, () => 1 / 30);
  assert.equal(pace.level, 0);
  assert.deepEqual([...run(pace, 600, () => 1 / 30)], [0]);
});

test('a slow spell is forgiven between players, after a while', () => {
  const pace = new Pace(3);
  run(pace, 3, () => 0.05);
  run(pace, 100, () => 1 / 60);
  assert.ok(pace.rest() > 0);
  run(pace, 250, () => 1 / 60);
  assert.equal(pace.rest(), 0);
});
