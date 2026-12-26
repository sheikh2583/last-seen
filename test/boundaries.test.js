import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../src/', import.meta.url);

/** @param {string} folder */
const filesIn = (folder) => readdirSync(new URL(folder, root)).filter((name) => name.endsWith('.js')).map((name) => folder + name);

/** The code without its comments. @param {string} file */
const codeOf = (file) => readFileSync(new URL(file, root), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

test('core code has no clock, no page and no unseeded randomness', () => {
  for (const file of filesIn('core/')) {
    const found = codeOf(file).match(
      /Math\.random|\b(?:Date|performance|window|document|localStorage|navigator|crypto|setTimeout|setInterval|requestAnimationFrame)\s*[.(]/,
    );
    assert.equal(found, null, `${file} uses ${found?.[0]}`);
  }
});

test('nothing that draws, and nothing in the crowd window, can reach a layout or a session', () => {
  const secret = /from\s+'[^']*\/(?:layout|session|kiosk|duel|duel-view)\.js'/;
  for (const file of [...filesIn('view/'), 'app/crowd.js']) {
    assert.doesNotMatch(codeOf(file), secret, `${file} must draw from viewFor() only`);
  }
});
