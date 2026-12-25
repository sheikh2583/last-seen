import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELD, GLIMPSE_WINDOW, ROUNDS, SPEED_JITTER, TIMING } from '../src/core/config.js';
import { createLayout, runnerAt, SEEN } from '../src/core/layout.js';
import { distance, pathLength, pointAt, slicePath } from '../src/core/path.js';

const layouts = Array.from({ length: 1500 }, (_, seed) => createLayout(seed * 7919));

/** @param {(round: import('../src/core/layout.js').Round, index: number) => void} check */
function everyRound(check) {
  for (const layout of layouts) layout.rounds.forEach(check);
}

test('points along a path, its corners and its ends', () => {
  const path = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }];
  assert.equal(pathLength(path), 150);
  assert.deepEqual(pointAt(path, 40), { x: 40, y: 0 });
  assert.deepEqual(pointAt(path, 120), { x: 100, y: 20 });
  assert.deepEqual(pointAt(path, 999), { x: 100, y: 50 });
  assert.deepEqual(slicePath(path, 50, 120), [{ x: 50, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 20 }]);
});

test('the same seed gives the same layout and another seed does not', () => {
  assert.deepEqual(createLayout(42), createLayout(42));
  assert.notDeepEqual(createLayout(42).rounds[0], createLayout(43).rounds[0]);
});

test('nobody leaves the field, and there is always lane left in front of them', () => {
  everyRound((round) => {
    for (const runner of round.runners) {
      for (let time = 0; time <= SEEN + round.spec.cover; time += 0.25) {
        const { x, y } = runnerAt(runner, time);
        assert.ok(x >= FIELD.left && x <= FIELD.right && y >= FIELD.top && y <= FIELD.bottom);
      }
      const run = runner.start + runner.speed * (SEEN + round.spec.cover);
      assert.ok(pathLength(runner.lane) - run > 30);
    }
  });
});

test('each round has the runners, speed and turns its difficulty calls for', () => {
  everyRound((round, index) => {
    const spec = ROUNDS[index];
    assert.equal(round.runners.length, spec.runners);
    assert.equal(new Set(round.runners.map((runner) => runner.kind)).size, spec.runners);
    for (const runner of round.runners) {
      assert.ok(Math.abs(runner.speed / spec.speed - 1) <= SPEED_JITTER + 1e-9);
      assert.equal(runner.tower !== null, spec.turn);
      assert.ok(runner.speed <= 240);
    }
  });
});

test('a turn always happens under cloud, with the tower known beforehand', () => {
  everyRound((round) => {
    for (const runner of round.runners) {
      if (!runner.tower) continue;
      const untilTurn = (distance(runner.lane[0], runner.tower) - runner.start) / runner.speed - SEEN;
      assert.ok(untilTurn >= 0.89 && untilTurn <= 2.91, `turn ${untilTurn} s after the clouds close`);
    }
  });
});

test('runners start and vanish far enough apart to be told apart', () => {
  everyRound((round) => {
    round.runners.forEach((a, i) => round.runners.slice(i + 1).forEach((b) => {
      assert.ok(distance(runnerAt(a, 0), runnerAt(b, 0)) >= 230);
      assert.ok(distance(runnerAt(a, SEEN), runnerAt(b, SEEN)) >= 230);
    }));
  });
});

test('every play has one glimpse from each quarter of the window, in no fixed order', () => {
  const orders = new Set();
  for (const { rounds } of layouts) {
    const quarters = rounds.flatMap(({ glimpseAt }) => (glimpseAt === null ? [] : [Math.floor(
      ((glimpseAt - GLIMPSE_WINDOW.earliest) / (GLIMPSE_WINDOW.latest - GLIMPSE_WINDOW.earliest)) * 4)]));
    assert.deepEqual([...quarters].sort(), [0, 1, 2, 3]);
    orders.add(quarters.join());
  }
  assert.equal(orders.size, 24, 'all 24 orders turn up');
});

test('glimpses fall inside the cover, at times that spread over the whole window', () => {
  /** @type {number[]} */
  const times = [];
  everyRound((round) => {
    assert.equal(round.glimpseAt !== null, round.spec.glimpse);
    if (round.glimpseAt === null) return;
    assert.ok(round.glimpseAt + TIMING.glimpse < round.spec.cover);
    times.push((round.glimpseAt - GLIMPSE_WINDOW.earliest) / (GLIMPSE_WINDOW.latest - GLIMPSE_WINDOW.earliest));
  });
  for (let quarter = 0; quarter < 4; quarter++) {
    const share = times.filter((time) => Math.floor(time * 4) === quarter).length / times.length;
    assert.ok(share > 0.22 && share < 0.28, `quarter ${quarter} holds ${share}`);
  }
});
