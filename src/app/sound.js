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

  /** @param {import('../core/scoring.js').GradeId} grade */
  verdict(grade) {
    const tunes = {
      'dead-on': [523, 659, 784, 1047], close: [523, 659, 784], wide: [440, 523], lost: [294, 220], late: [220, 208],
    };
    tunes[grade].forEach((pitch, i) => this.tone(pitch, 0.32, { at: i * 0.08, level: 0.2 }));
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
