import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { CrowdLink, PlayerLink } from '../src/app/link.js';

/** Long enough for a message to cross. */
const CROSS = 40;

test('an idle crowd window moves to the game somebody starts, for one or for two, and stays with it', async () => {
  for (const playing of ['play', 'duel']) {
    const timers = globalThis.setInterval;
    /** @type {any} */ (globalThis).document = { hidden: false, addEventListener() {} };
    /** @type {any} */ (globalThis).setInterval = () => 0;
    /** @type {string[]} */
    const shown = [];
    const [one, other] = [new PlayerLink(() => {}), new PlayerLink(() => {})];
    const crowd = new CrowdLink(({ from }) => shown.push(from === one.id ? 'one' : 'other'));
    try {
      const send = async (/** @type {PlayerLink} */ link, /** @type {string} */ screen) => {
        link.send(/** @type {any} */ ({ screen }));
        await sleep(CROSS);
      };
      await send(one, 'attract');
      await send(other, 'attract');
      assert.deepEqual(shown, ['one']);
      assert.deepEqual([one.connected, other.connected], [true, false]);
      await send(other, playing);
      await send(one, playing);
      assert.deepEqual(shown, ['one', 'other'], `while the other game shows "${playing}"`);
      assert.equal(other.connected, true);
    } finally {
      for (const link of [one, other, crowd]) link.channel.close();
      globalThis.setInterval = timers;
      delete (/** @type {any} */ (globalThis).document);
    }
  }
});
