import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closenessAt, formatMetres, gradeFor, multiplierAt, pointsFor, streakOf } from '../src/core/scoring.js';

test('the multiplier rises evenly from 1 to 3 over two and a half seconds and stops there', () => {
  assert.equal(multiplierAt(0), 1);
  assert.equal(multiplierAt(1.25), 2);
  assert.equal(multiplierAt(2.5), 3);
  assert.equal(multiplierAt(9), 3);
  assert.equal(multiplierAt(-1), 1);
});

test('a glimpse sends the multiplier back to 1x, and it climbs again once the clouds close', () => {
  assert.equal(multiplierAt(1.25, 2), 2);
  assert.equal(multiplierAt(2, 2), 1);
  assert.equal(multiplierAt(2.2, 2), 1);
  assert.ok(Math.abs(multiplierAt(3.55, 2) - 2) < 1e-9);
});

test('closeness is full within 60 px, nothing beyond 120 px, and even between', () => {
  assert.equal(closenessAt(0), 1);
  assert.equal(closenessAt(60), 1);
  assert.equal(closenessAt(90), 0.5);
  assert.equal(closenessAt(120), 0);
  assert.equal(closenessAt(900), 0);
});

test('points are base x closeness x multiplier x weight', () => {
  assert.equal(pointsFor(30, 1, 1), 100);
  assert.equal(pointsFor(90, 2, 1), 100);
  assert.equal(pointsFor(30, 3, 2), 600);
  assert.equal(pointsFor(121, 3, 2), 0);
});

test('a call within a metre is Dead on and earns 50 more, doubled in the last round', () => {
  assert.equal(pointsFor(20, 3, 1) - pointsFor(21, 3, 1), 50);
  assert.equal(pointsFor(0, 1, 1), 150);
  assert.equal(pointsFor(0, 3, 2), 700);
});

test('a run counts good calls up to the last one, and one bad call ends it', () => {
  const run = (/** @type {(number | null)[]} */ ...misses) => streakOf(misses.map((miss) => ({ grade: gradeFor(miss) })));
  assert.equal(run(), 0);
  assert.equal(run(5, 40, 60), 3);
  assert.equal(run(5, 40, 90), 0);
  assert.equal(run(5, null, 12), 1);
});

test('waiting is only worth it if the call stays close', () => {
  assert.ok(pointsFor(50, multiplierAt(3), 1) > pointsFor(50, multiplierAt(1), 1));
  assert.ok(pointsFor(110, multiplierAt(4.5), 1) < pointsFor(50, multiplierAt(1), 1));
});

test('grades follow the scoring bands', () => {
  assert.equal(gradeFor(20).word, 'Dead on');
  assert.equal(gradeFor(60).word, 'Close');
  assert.equal(gradeFor(61).word, 'Wide');
  assert.equal(gradeFor(120).word, 'Lost them');
  assert.equal(gradeFor(null).word, 'Too late');
});

test('a call graded Wide or better scores; Lost them never does', () => {
  for (let miss = 0; miss <= 200; miss++) {
    assert.equal(pointsFor(miss, 1, 1) > 0, !['lost', 'late'].includes(gradeFor(miss).id), `${miss} px`);
  }
});

test('distances are shown in metres', () => {
  assert.equal(formatMetres(64), '3.2 m');
});
