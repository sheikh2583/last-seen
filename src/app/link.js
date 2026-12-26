/**
 * The line between the player's window and the crowd window. Both run on the same computer and talk through the
 * browser, so no network is involved. Only views ever cross it.
 *
 * @typedef {object} Scoreline
 * @property {number} id
 * @property {string} name
 * @property {number} score
 * @property {number} place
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
 * @property {import('../core/duel.js').DuelResult | null} winner how a game for two ended
 * @property {import('../core/session.js').Pointer} hand which board this play is heading for
 */

const NAME = 'last-to-know';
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
      if (data?.type === 'hello') onHello();
      // A crowd window that follows another game cannot see this one.
      if (data?.type === 'here' && data.following === this.id) this.lastHeard = performance.now();
    });
  }

  /** Is a crowd window showing this game? */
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
    this.idle = true;
    this.lastHeard = -Infinity;
    this.channel.addEventListener('message', ({ data }) => {
      if (data?.type !== 'state') return;
      // With two games open by accident, stay with one until it goes quiet, or until someone plays on the other.
      const other = this.following !== data.from;
      if (other && this.connected && !(this.idle && (data.screen === 'play' || data.screen === 'duel'))) return;
      this.following = data.from;
      this.idle = data.screen === 'attract';
      this.lastHeard = performance.now();
      if (other) this.answer();
      onState(data);
    });
    this.channel.postMessage({ type: 'hello' });
    document.addEventListener('visibilitychange', () => this.answer());
    setInterval(() => (this.connected ? this.answer() : this.channel.postMessage({ type: 'hello' })), 700);
  }

  /** A window nobody can see, minimised or behind another, is not a crowd. */
  answer() {
    if (document.hidden) return;
    this.channel.postMessage({ type: 'here', following: this.following });
  }

  get connected() {
    return performance.now() - this.lastHeard < GONE_AFTER * 1000;
  }
}
