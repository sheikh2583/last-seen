import assert from 'node:assert/strict';
import { test } from 'node:test';
import { warningStep } from '../src/view/hud.js';

test('the warning sounds four times, all in the last second under cloud', () => {
  const length = 4.5;
  let last = -1;
  const sounded = [];
  for (let frame = 0; frame < length * 60; frame++) {
    const clock = frame / 60;
    const step = warningStep({ phase: 'cover', clock, length });
    if (step > last) sounded.push(clock);
    last = step;
  }
  assert.equal(sounded.length, 4);
  assert.ok(sounded[0] >= length - 1);
  assert.equal(warningStep({ phase: 'watch', clock: 1.9, length: 2 }), -1);
});
