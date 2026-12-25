import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COURT } from '../src/core/config.js';
import { clearestSpot, frameFor, PLAIN, toCourt, toSheet } from '../src/view/frame.js';

const SIZES = [
  [320, 568], [360, 640], [375, 812], [412, 915], [568, 320], [640, 360], [812, 375], [915, 412], [768, 1024], [1024, 768],
  [1180, 820], [1366, 768], [1920, 1080],
];

test('a place on the court comes back unchanged from every shape of screen', () => {
  for (const [width, height] of SIZES) {
    const { court } = frameFor(width, height, { top: 47, right: 12, bottom: 34, left: 12 });
    for (let x = 0; x <= 1920; x += 137) {
      for (let y = 0; y <= 1080; y += 101) {
        const back = toCourt(court, toSheet(court, { x, y }));
        assert.ok(Math.hypot(back.x - x, back.y - y) < 1e-6, `${width} x ${height}: ${x}, ${y}`);
      }
    }
  }
});

test('distances keep their proportions, so a miss is the same miss on every screen', () => {
  for (const [width, height] of SIZES) {
    const { court } = frameFor(width, height);
    const [a, b] = [{ x: 200, y: 300 }, { x: 260, y: 380 }].map((point) => toSheet(court, point));
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 100 * court.scale) < 1e-6);
  }
});

test('the whole court is on the screen, clear of the bar, the notch and the home bar', () => {
  const safe = { top: 47, right: 20, bottom: 34, left: 20 };
  for (const [width, height] of SIZES) {
    const { kind, court, bar, insets, ...frame } = frameFor(width, height, safe);
    if (kind === 'wide') continue;
    for (const x of [COURT.left, COURT.right]) {
      for (const y of [COURT.top, COURT.bottom]) {
        const at = toSheet(court, { x, y });
        assert.ok(at.x >= insets.left && at.x <= frame.width - insets.right, `${width} x ${height}`);
        assert.ok(at.y >= insets.top + bar && at.y <= frame.height - insets.bottom, `${width} x ${height}`);
      }
    }
    assert.ok(Math.abs(frame.width * frame.scale - width) < 1e-6 && Math.abs(frame.height * frame.scale - height) < 1e-6, 'fills the screen');
  }
});

test('booth screens, laptops and tablets on their side keep the 1920 x 1080 stage', () => {
  for (const [width, height] of [[1024, 768], [1180, 820], [1366, 768], [1920, 1080], [3840, 2160]]) {
    const frame = frameFor(width, height);
    assert.equal(frame.kind, 'wide');
    assert.deepEqual([frame.width, frame.height, frame.court], [1920, 1080, PLAIN]);
  }
});

test('the kind of layout follows the shape of the window', () => {
  assert.equal(frameFor(375, 812).kind, 'tall');
  assert.equal(frameFor(768, 1024).kind, 'tall');
  assert.equal(frameFor(812, 375).kind, 'low');
  assert.equal(frameFor(812, 375, undefined, false).kind, 'wide');
});

test('turning the court makes it at least half as big again on an upright phone', () => {
  for (const [width, height] of [[360, 640], [375, 812], [412, 915]]) {
    const { court, scale } = frameFor(width, height);
    assert.ok(court.turned);
    assert.ok(court.scale * scale > 1.5 * (width / 1920), `${width} x ${height}: ${((court.scale * scale) / (width / 1920)).toFixed(2)}`);
  }
});

test('a sign goes where it hides least', () => {
  const area = { left: 0, right: 1000, top: 0, bottom: 1000 };
  const sign = { width: 400, height: 200 };
  assert.deepEqual(clearestSpot(sign, area, []), { x: 300, y: 800 });
  assert.deepEqual(clearestSpot(sign, area, [{ x: 500, y: 900, matters: 9 }]), { x: 0, y: 800 });
  const alongTheBottom = [100, 500, 900].map((x) => ({ x, y: 900, matters: 3 }));
  assert.deepEqual(clearestSpot(sign, area, alongTheBottom), { x: 300, y: 0 });
});
