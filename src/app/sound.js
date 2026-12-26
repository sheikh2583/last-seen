/** Every sound in the game, made on the spot from tones and filtered noise. Nothing depends on hearing them. */
export class Sound {
  constructor() {
    /** @type {AudioContext | null} */
    this.context = null;
    /** @type {GainNode | null} */
    this.master = null;
    /** @type {AudioBuffer | null} */
    this.hiss = null;
    this.level = 0.7;
  }

  /** Browsers only allow sound after a touch or a click, so this is called from one. */
  wake() {
    if (!this.context) {
      this.context = new AudioContext();
      const limiter = this.context.createDynamicsCompressor();
      this.master = this.context.createGain();
      this.master.gain.value = this.level;
      this.master.connect(limiter).connect(this.context.destination);
      this.hiss = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
      const data = this.hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  /** @param {number} level 0 is silent */
  setLevel(level) {
    this.level = level;
    if (this.master) this.master.gain.value = level;
  }

  /**
   * @param {number} pitch Hz
   * @param {number} length seconds
   * @param {{at?: number, level?: number, shape?: OscillatorType, to?: number}} [options]
   */
  tone(pitch, length, { at = 0, level = 0.2, shape = 'triangle', to = pitch } = {}) {
    const { context, master } = this;
    if (!context || !master || this.level === 0) return;
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(pitch, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
  }

  /**
   * Wind: noise through a moving filter.
   * @param {number} from Hz
   * @param {number} to Hz
   * @param {number} length seconds
   * @param {number} [level]
   */
  wind(from, to, length, level = 0.25) {
    const { context, master, hiss } = this;
    if (!context || !master || !hiss || this.level === 0) return;
    const start = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + length);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + length * 0.4);
    gain.gain.linearRampToValueAtTime(0, start + length);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
    source.stop(start + length);
  }

  begin() {
    [392, 523, 659].forEach((pitch, i) => this.tone(pitch, 0.18, { at: i * 0.09 }));
  }

  close() {
    this.wind(1400, 240, 0.7);
  }

  /** Climbs with the multiplier. @param {number} multiplier */
  climb(multiplier) {
    this.tone(262 * 2 ** ((multiplier - 1) * 0.75), 0.07, { level: 0.1, shape: 'square' });
  }

  part() {
    this.wind(500, 2600, 0.32, 0.4);
    this.tone(1175, 0.25, { level: 0.08, shape: 'sine' });
  }

  lock() {
    this.tone(150, 0.16, { level: 0.5, shape: 'sine', to: 70 });
    this.tone(880, 0.05, { level: 0.12, shape: 'square' });
  }

  clear() {
    this.wind(260, 1500, 0.6);
  }

  /** A great call rings out; a miss falls flat. @param {import('../core/scoring.js').GradeId} grade */
  verdict(grade) {
    if (grade === 'dead-on') {
      this.tone(98, 0.4, { level: 0.5, shape: 'sine', to: 55 });
      this.wind(2400, 6400, 0.7, 0.16);
      [523, 659, 784, 1047].forEach((pitch, i) => this.tone(pitch, 0.22, { at: i * 0.06, level: 0.22 }));
      [1047, 1319, 1568, 2093].forEach((pitch) => this.tone(pitch, 0.9, { at: 0.26, level: 0.11 }));
    } else if (grade === 'close') {
      [523, 659, 784].forEach((pitch, i) => this.tone(pitch, 0.3, { at: i * 0.08, level: 0.2 }));
    } else if (grade === 'wide') {
      this.tone(330, 0.22, { level: 0.14, to: 294 });
    } else {
      this.tone(220, 0.5, { level: 0.2, shape: 'sine', to: 92 });
    }
  }

  /** The multiplier has nowhere left to go. */
  top() {
    [1047, 1568].forEach((pitch, i) => this.tone(pitch, 0.3, { at: i * 0.07, level: 0.15 }));
  }

  /** The last second under cloud, in quarters. @param {number} step 0 to 3 */
  hurry(step) {
    this.tone(740 + step * 90, 0.06, { level: 0.16, shape: 'square' });
  }

  /** A tap that came before there was anything to call. */
  wait() {
    this.tone(247, 0.12, { level: 0.12, shape: 'sine' });
  }

  /** The other player's turn is coming. */
  change() {
    [659, 494].forEach((pitch, i) => this.tone(pitch, 0.2, { at: 0.12 + i * 0.14, level: 0.16 }));
  }

  /** The last round opens. */
  finale() {
    [0, 0.16, 0.32].forEach((at) => this.tone(110, 0.16, { at, level: 0.45, shape: 'sine', to: 65 }));
    [392, 523, 659, 784].forEach((pitch) => this.tone(pitch, 0.7, { at: 0.48, level: 0.12 }));
  }

  /** The final score counting up. @param {number} along 0 to 1 */
  count(along) {
    this.tone(330 * 2 ** along, 0.05, { level: 0.09, shape: 'square' });
  }

  /** The final score lands. @param {boolean} best */
  total(best) {
    this.tone(98, 0.4, { level: 0.5, shape: 'sine', to: 55 });
    (best ? [523, 784, 1047, 1319] : [523, 659, 784]).forEach((pitch) => this.tone(pitch, best ? 1.1 : 0.6, { at: 0.04, level: 0.14 }));
  }

  key() {
    this.tone(660, 0.05, { level: 0.1 });
  }

  refuse() {
    this.tone(196, 0.2, { level: 0.2, shape: 'square', to: 147 });
  }

  save() {
    [523, 784, 1047].forEach((pitch, i) => this.tone(pitch, 0.25, { at: i * 0.1 }));
  }
}
