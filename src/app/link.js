/**
 * The line between the player's window and the crowd window. Both run on the same computer and talk through the
 * browser, so no network is involved. Only views ever cross it.
 *
 * @typedef {object} Scoreline
 * @property {number} id
 * @property {string} name
 * @property {number} score
 */

/** @typedef {{mouse: Scoreline[], touch: Scoreline[]}} Boards */

/**
 * @typedef {object} CrowdState
 * @property {'state'} type
 * @property {string} from which player window sent it
 * @property {import('../core/kiosk.js').Screen} screen
 * @property {import('../core/view.js').View} view
 * @property {number} speed game seconds in a real second; 1 except in tests
 * @property {Boards} boards
 * @property {{score: number, rank: number, pointer: import('../core/session.js').Pointer} | null} result
 * @property {number | null} saved id of the score just added
 */

const NAME = 'last-seen';
/** Seconds without a sign of life before the other window counts as gone. */
const GONE_AFTER = 2.5;

/** The player's end. */
export class PlayerLink {
  /** @param {() => void} onHello a crowd window has just opened and needs the current state */
  constructor(onHello) {
    this.id = globalThis.crypto.randomUUID();
    this.channel = new BroadcastChannel(NAME);
    this.lastHeard = -Infinity;
    this.channel.addEventListener('message', ({ data }) => {
      if (data?.type !== 'hello' && data?.type !== 'here') return;
      this.lastHeard = performance.now();
      if (data.type === 'hello') onHello();
    });
  }

  /** Is a crowd window open? */
  get connected() {
    return performance.now() - this.lastHeard < GONE_AFTER * 1000;
  }

  /** @param {Omit<CrowdState, 'type' | 'from'>} state */
  send(state) {
    this.channel.postMessage({ type: 'state', from: this.id, ...state });
  }
}

/** The crowd's end. */
export class CrowdLink {
  /** @param {(state: CrowdState) => void} onState */
  constructor(onState) {
    this.channel = new BroadcastChannel(NAME);
    this.following = '';
    this.lastHeard = -Infinity;
    this.channel.addEventListener('message', ({ data }) => {
      if (data?.type !== 'state') return;
      // With two games open by accident, stay with one until it goes quiet.
      if (this.following !== data.from && this.connected) return;
      this.following = data.from;
      this.lastHeard = performance.now();
      onState(data);
    });
    this.channel.postMessage({ type: 'hello' });
    setInterval(() => this.channel.postMessage({ type: this.connected ? 'here' : 'hello' }), 700);
  }

  get connected() {
    return performance.now() - this.lastHeard < GONE_AFTER * 1000;
  }
}
