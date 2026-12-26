import { COURT, SCORING, STAGE } from '../core/config.js';
import { SQUARES, squareAt } from '../core/grid.js';
import { headingAt, pathLength, pointAt } from '../core/path.js';
import { GAP_RADIUS } from '../core/view.js';
import { makeClouds, MARGIN } from './clouds.js';
import { PLAIN, toCourt } from './frame.js';
import { drawLettering } from './lettering.js';
import { COLOURS, RUNNERS, SUN } from './palette.js';

/** @typedef {import('../core/path.js').Point} Point */

/** @typedef {import('./frame.js').Placement} Placement */

/** @typedef {{width: number, height: number, court: Placement, clouds: Placement}} Sheet what is drawn on, in its own units */

/** @type {Sheet} */
const PLAIN_SHEET = { width: STAGE.width, height: STAGE.height, court: PLAIN, clouds: PLAIN };
/** The most pixels ever drawn: a full 1920 x 1080 screen's worth. */
const MOST_PIXELS = STAGE.width * STAGE.height;
/** Each step down draws fewer pixels, for a device that cannot keep up. */
export const SHARPNESS = [1, 0.75, 0.55];

/** Beats of the reveal, in seconds since the screen learned the answer. */
export const REVEAL = Object.freeze({ clear: 0.45, runFrom: 0.35, runTo: 1.15, line: 1.45, verdict: 1.5 });

/** The same for two calls: the runner goes to where it was at the first call, waits a beat, and goes on to the second. */
export const DUEL_REVEAL = Object.freeze({ first: [0.35, 1.05], second: [1.4, 2.1], line: 0.3, verdict: 2.4 });

const RUNNER_SIZE = 31;

/** @param {number} t */
const clamp01 = (t) => Math.min(1, Math.max(0, t));

/** @param {number} t */
const ease = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** Springs past the end a little and settles. @param {number} t */
const spring = (t) => {
  const x = clamp01(t) - 1;
  return x * x * (2.4 * x + 1.4) + 1;
};

/**
 * Outline of a runner. The kinds differ in shape as well as colour, and the triangle and square are drawn a
 * little larger so all three look the same size.
 * @param {CanvasRenderingContext2D} context
 * @param {number} kind
 * @param {number} size
 */
export function traceRunner(context, kind, size) {
  context.beginPath();
  if (kind === 0) {
    context.arc(0, 0, size, 0, Math.PI * 2);
  } else if (kind === 1) {
    for (let i = 0; i < 3; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      context.lineTo(Math.cos(angle) * size * 1.32, Math.sin(angle) * size * 1.32 + size * 0.2);
    }
    context.closePath();
  } else {
    context.rect(-size * 0.9, -size * 0.9, size * 1.8, size * 1.8);
  }
}

/** Draws one view of the arena. Holds pictures made at start-up and nothing about the play. */
export class Arena {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{calm?: boolean, grid?: boolean}} [options] calm swaps rolling clouds for a fade; grid draws the crowd's squares
   */
  constructor(canvas, { calm = false, grid = false } = {}) {
    this.canvas = canvas;
    this.context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { alpha: false }));
    this.calm = calm;
    this.grid = grid;
    this.clouds = makeClouds();
    this.sheet = PLAIN_SHEET;
    /** Real pixels in one unit of the sheet. */
    this.density = 1;
    this.sharpness = 0;
    /** @type {OffscreenCanvas | null} */
    this.ground = null;
    /** When the multiplier last reached the top, on the clock used for idle movement. */
    this.topSince = -1;
    /** The banks are put together here when a hole has to be cut out of them. */
    this.weather = new OffscreenCanvas(1, 1);
    this.resize();
  }

  /** @param {Sheet} sheet */
  fit(sheet) {
    this.sheet = sheet;
    this.ground = null;
    this.resize();
  }

  /** Matches the drawing to the size on screen, up to a full screen's worth of pixels. */
  resize() {
    const box = this.canvas.getBoundingClientRect();
    const { width: across, height: down } = this.sheet;
    const most = Math.sqrt(MOST_PIXELS / (across * down));
    const wanted = Math.min(most, (Math.max(320, box.width) * globalThis.devicePixelRatio) / across);
    this.density = wanted * SHARPNESS[this.sharpness];
    const width = Math.round(across * this.density);
    const height = Math.round(down * this.density);
    // Setting a size wipes a canvas, so only when it changes. Each is checked on its own: they start out different.
    for (const surface of [this.canvas, this.weather]) {
      if (surface.width !== width) surface.width = width;
      if (surface.height !== height) surface.height = height;
    }
    if (this.ground?.width !== width || this.ground?.height !== height) {
      this.ground = makeGround(width, height, this.sheet.court, this.density);
    }
  }

  /** @param {number} level how coarsely to draw, 0 being the finest */
  drawAt(level) {
    if (level === this.sharpness) return;
    this.sharpness = level;
    this.resize();
  }

  /**
   * @param {import('../core/view.js').View | null} view null draws cloud and nothing else
   * @param {number} now seconds, only for idle movement
   * @param {number} [party] seconds since a new best score landed
   */
  draw(view, now, party = 0) {
    const { context } = this;
    const { court } = this.sheet;
    if (!view) {
      this.drawClouds(1, null, now);
      const { width, height } = this.sheet;
      const at = court.turned ? { x: width / 2, y: height * 0.2 } : { x: width * 0.24, y: height * 0.45 };
      if (!this.calm) this.drawBurst(toCourt(court, at), 0, party);
      return;
    }
    place(context, court, this.density);

    const cover = coverOf(view);
    const reveal = view.reveal ?? view.duel?.reveal ?? null;
    const answers = view.duel ? (view.duel.reveal?.calls ?? []).map(({ truth }) => truth) : view.reveal ? [view.reveal.truth] : [];
    if (cover < 1 || view.gap) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      if (this.ground) context.drawImage(this.ground, 0, 0);
      place(context, court, this.density);
      const fade = view.phase === 'intro' ? ease(view.clock / 0.3) : 1;
      this.drawLanes(view, fade);
      if (this.grid && cover === 0) this.drawGrid(answers);
      for (const tower of view.towers) this.drawTowerShadow(tower, 1);
      if (reveal) this.drawTrails(reveal, view.duel?.reveal ? duelAlong(view.duel.reveal) : null);
      for (const runner of view.runners) {
        const along = runner.speed * (view.clock - runner.since);
        const hop = runner.speed ? Math.abs(Math.sin(now * 9)) * 5 : 0;
        const pop = view.phase === 'intro' ? spring((view.clock - 0.1) / 0.4) : 1;
        this.drawRunner(pointAt(runner.path, along), runner.kind, pop, hop);
      }
    }

    if (cover > 0) this.drawClouds(cover, view, now);
    if (this.grid && cover > 0) this.drawGrid(answers);
    for (const tower of view.towers) {
      if (cover > 0.5) this.drawTowerShadow(tower, 0.45);
      this.drawTower(tower);
    }
    if (view.multiplier !== null && cover === 1 && !view.gap) this.drawMultiplier(view, now);
    else this.topSince = -1;
    if (view.call && !view.reveal) this.drawCall(view.call, view.phase === 'hold' ? view.clock : 1);
    if (view.reveal) {
      this.drawMiss(view.reveal);
      const { grade, truth, target, clock } = view.reveal;
      if (grade.id === 'dead-on') this.drawBurst(truth, target, clock - REVEAL.line);
    }
    if (view.duel?.reveal) this.drawCalls(view.duel.reveal);
  }

  /** Runs what follows the right way up, whichever way the court is turned. */
  upright() {
    if (this.sheet.court.turned) this.context.rotate(-Math.PI / 2);
  }

  /**
   * @param {number} cover 0 clear, 1 closed
   * @param {import('../core/view.js').View | null} view
   * @param {number} now
   */
  drawClouds(cover, view, now) {
    const { left, right, hole } = this.clouds;
    const shift = this.calm ? 0 : (1 - ease(cover)) * (left.width + 160);
    const sway = this.calm ? 0 : Math.sin(now * 0.55) * 9;
    const alpha = this.calm ? ease(cover) : 1;
    const { context } = this;
    const { court, clouds } = this.sheet;
    place(context, clouds, this.density);
    const leftX = -MARGIN - shift + sway;
    const rightX = STAGE.width + MARGIN - right.width + shift + sway * 0.6;

    context.globalAlpha = 0.34 * alpha;
    if (cover < 1) {
      context.drawImage(left.shadow, leftX + 95 * SUN.x, -MARGIN + 95 * SUN.y, left.width, left.height);
      context.drawImage(right.shadow, rightX + 95 * SUN.x, -MARGIN + 95 * SUN.y, right.width, right.height);
    }
    context.globalAlpha = alpha;

    const gap = view?.gap;
    if (!gap || !view) {
      context.drawImage(right.cloud, rightX, -MARGIN, right.width, right.height);
      context.drawImage(left.cloud, leftX, -MARGIN, left.width, left.height);
      context.globalAlpha = 1;
      place(context, court, this.density);
      return;
    }

    const through = view.clock - gap.since;
    const open = spring(through / 0.07) * ease((gap.length - through) / 0.05);
    const reach = GAP_RADIUS * hole.radius * Math.max(0.01, open);
    const weather = /** @type {OffscreenCanvasRenderingContext2D} */ (this.weather.getContext('2d'));
    place(weather, clouds, this.density);
    weather.globalCompositeOperation = 'source-over';
    weather.drawImage(right.cloud, rightX, -MARGIN, right.width, right.height);
    weather.drawImage(left.cloud, leftX, -MARGIN, left.width, left.height);
    place(weather, court, this.density);
    weather.globalCompositeOperation = 'destination-out';
    weather.drawImage(hole.cut, gap.at.x - reach, gap.at.y - reach, reach * 2, reach * 2);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(this.weather, 0, 0);
    place(context, court, this.density);
    context.drawImage(hole.rim, gap.at.x - reach, gap.at.y - reach, reach * 2, reach * 2);
    context.globalAlpha = 1;
  }

  /**
   * Painted lanes, with arrows showing which way each is run. Edges go down first, so lanes join where they cross.
   * @param {import('../core/view.js').View} view
   * @param {number} alpha
   */
  drawLanes({ lanes, runners, reveal: solo, duel, target }, alpha) {
    const { context } = this;
    const reveal = solo ?? duel?.reveal;
    context.save();
    context.beginPath();
    context.rect(COURT.left, COURT.top, COURT.right - COURT.left, COURT.bottom - COURT.top);
    context.clip();
    context.globalAlpha = alpha;
    context.lineJoin = 'round';
    for (const [width, colour] of [[76, COLOURS.paint], [62, COLOURS.courtDeep]]) {
      context.lineWidth = Number(width);
      context.strokeStyle = String(colour);
      for (const lane of lanes) {
        context.beginPath();
        for (const point of extend(lane, 160)) context.lineTo(point.x, point.y);
        context.stroke();
      }
    }
    context.lineWidth = 6;
    context.lineCap = 'round';
    lanes.forEach((lane, i) => {
      // During a glimpse some runners may be out of sight, and their arrows must not say who runs where.
      const kind = reveal?.runners[i]?.kind ?? (runners.length === lanes.length ? runners[i].kind : null);
      context.strokeStyle = kind === null ? COLOURS.paint : RUNNERS[kind].fill;
      if (lanes.length === 1 && target !== null) context.strokeStyle = RUNNERS[target].fill;
      const length = pathLength(lane);
      for (let along = 40; along < length; along += 92) {
        const at = pointAt(lane, along);
        context.save();
        context.translate(at.x, at.y);
        context.rotate(headingAt(lane, along));
        context.beginPath();
        context.moveTo(-7, -13);
        context.lineTo(7, 0);
        context.lineTo(-7, 13);
        context.stroke();
        context.restore();
      }
    });
    context.restore();
  }

  /**
   * @param {Point} at
   * @param {number} kind
   * @param {number} [size]
   * @param {number} [hop] px off the ground
   */
  drawRunner(at, kind, size = 1, hop = 0) {
    if (size <= 0) return;
    const { context } = this;
    context.save();
    context.translate(at.x + (24 + hop) * SUN.x, at.y + (24 + hop) * SUN.y);
    context.scale(size, size);
    this.upright();
    traceRunner(context, kind, RUNNER_SIZE);
    context.fillStyle = COLOURS.shadow;
    context.fill();
    context.restore();

    context.save();
    context.translate(at.x, at.y);
    this.upright();
    context.translate(0, -hop);
    context.scale(size * (1 + hop / 160), size * (1 + hop / 160));
    context.lineJoin = 'round';
    traceRunner(context, kind, RUNNER_SIZE);
    context.lineWidth = 13;
    context.strokeStyle = COLOURS.paint;
    context.stroke();
    context.fillStyle = RUNNERS[kind].fill;
    context.fill();
    context.restore();
  }

  /**
   * @param {Point} at
   * @param {number} height 1 on the ground, less on top of cloud
   */
  drawTowerShadow({ x, y }, height) {
    const { context } = this;
    const reach = 150 * height;
    context.save();
    context.translate(x, y);
    context.rotate(Math.atan2(SUN.y, SUN.x));
    context.fillStyle = COLOURS.shadow;
    context.beginPath();
    context.moveTo(0, -36);
    context.lineTo(reach, -36);
    context.arc(reach, 0, 36, -Math.PI / 2, Math.PI / 2);
    context.lineTo(0, 36);
    context.fill();
    context.restore();
  }

  /** A round tower with a yellow roof, tall enough to stand clear of the clouds. @param {Point} at */
  drawTower({ x, y }) {
    const { context } = this;
    context.save();
    context.translate(x, y);
    const discs = [[8, 7, 38, COLOURS.towerSide], [0, 0, 38, COLOURS.paint], [0, 0, 31, COLOURS.tower]];
    for (const [dx, dy, radius, colour] of discs) {
      context.beginPath();
      context.arc(Number(dx), Number(dy), Number(radius), 0, Math.PI * 2);
      context.fillStyle = String(colour);
      context.fill();
    }
    context.beginPath();
    context.arc(0, 0, 13, 0, Math.PI * 2);
    context.lineWidth = 7;
    context.strokeStyle = COLOURS.ink;
    context.stroke();
    context.restore();
  }

  /**
   * The multiplier, as a shadow lying on the clouds. At the top it turns solid and beats: there is nothing more to
   * wait for.
   * @param {import('../core/view.js').View} view
   * @param {number} now
   */
  drawMultiplier(view, now) {
    const value = view.multiplier ?? 1;
    const top = value >= SCORING.multiplierEnd;
    if (!top) this.topSince = -1;
    else if (this.topSince < 0) this.topSince = now;
    const { context } = this;
    const { turned } = this.sheet.court;
    context.save();
    context.translate(STAGE.width / 2, 610);
    this.upright();
    if (turned) context.scale(0.72, 0.72);
    if (top && view.phase === 'cover') {
      const since = now - this.topSince;
      const beat = this.calm ? 1 : 1 + 0.32 * Math.max(0, 1 - since / 0.22) + 0.035 * Math.max(0, Math.cos(since * 9));
      context.scale(beat, beat);
      drawLettering(context, `${value.toFixed(1)}\u00d7`, 0, 0, 372, {
        weight: 20, colour: COLOURS.tower, outline: COLOURS.ink, outlineWidth: 9,
      });
      drawLettering(context, 'Top. Call it', 0, 262, 62, { colour: COLOURS.ink });
    } else {
      context.globalCompositeOperation = 'multiply';
      context.globalAlpha = view.phase === 'hold' ? 0.55 : 0.85;
      drawLettering(context, `${value.toFixed(1)}\u00d7`, 0, 0, 300 + (value - 1) * 36, { weight: 20, colour: '#b9b4e2' });
    }
    context.restore();
  }

  /**
   * The squares the crowd shouts, and the right ones once the crowd may know them.
   * @param {readonly Point[]} answers
   */
  drawGrid(answers) {
    const { context } = this;
    const named = answers.map((truth) => squareAt(truth).name);
    context.save();
    context.lineWidth = 4;
    context.strokeStyle = COLOURS.ink;
    for (const { name, x, y, width, height } of SQUARES) {
      const right = named.includes(name);
      if (right) {
        context.globalAlpha = 0.55;
        context.fillStyle = COLOURS.tower;
        context.fillRect(x, y, width, height);
      }
      context.globalAlpha = 0.28;
      context.strokeRect(x, y, width, height);
      context.globalAlpha = right ? 1 : named.length ? 0.3 : 0.62;
      drawLettering(context, name, x + 56, y + 50, 46, { colour: COLOURS.ink });
    }
    context.restore();
  }

  /**
   * Pieces flying out of a call that was dead on. The calm version is a ring of them that stays put.
   * @param {Point} at
   * @param {number} kind
   * @param {number} since seconds
   */
  drawBurst(at, kind, since) {
    if (since <= 0 || since > 1.5) return;
    const { context } = this;
    const out = this.calm ? 0.55 : 1 - Math.exp(-5 * since);
    const count = this.calm ? 14 : 34;
    const colours = [COLOURS.tower, RUNNERS[kind].fill, COLOURS.ink];
    context.save();
    context.globalAlpha = clamp01((1.5 - since) / 0.5);
    for (let i = 0; i < count; i++) {
      const angle = i * 2.39996;
      const reach = this.calm ? 150 : 120 + ((i * 53) % 17) * 17;
      const size = 11 + ((i * 7) % 5) * 3;
      context.save();
      context.translate(at.x + Math.cos(angle) * reach * out, at.y + Math.sin(angle) * reach * out);
      context.rotate(this.calm ? 0 : angle + since * (i % 2 ? 5 : -5));
      traceRunner(context, i % 3, size);
      context.fillStyle = colours[(i * 5) % 3];
      context.fill();
      context.restore();
    }
    if (!this.calm) {
      context.lineWidth = 26 * (1 - clamp01(since / 0.5));
      if (context.lineWidth > 0.5 && since < 0.5) {
        context.strokeStyle = COLOURS.tower;
        context.beginPath();
        context.arc(at.x, at.y, 60 + 420 * ease(since / 0.5), 0, Math.PI * 2);
        context.stroke();
      }
    }
    context.restore();
  }

  /**
   * Where the player tapped, while the answer is still hidden.
   * @param {Point} at
   * @param {number} since
   */
  drawCall(at, since) {
    const { context } = this;
    const size = spring(since / 0.25);
    context.save();
    context.translate(at.x, at.y);
    context.scale(size, size);
    context.strokeStyle = COLOURS.ink;
    context.lineCap = 'round';
    context.lineWidth = 9;
    context.beginPath();
    context.arc(0, 0, 40, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      context.moveTo(dx * 14, dy * 14);
      context.lineTo(dx * 58, dy * 58);
    }
    context.stroke();
    if (!this.calm) {
      context.globalAlpha = 0.5 * (1 - ((since * 0.9) % 1));
      context.lineWidth = 5;
      context.beginPath();
      context.arc(0, 0, 40 + 90 * ((since * 0.9) % 1), 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
  }

  /**
   * Where everybody went while they were hidden.
   * @param {Pick<import('../core/view.js').RevealView, 'clock' | 'target' | 'runners'>} reveal
   * @param {number | null} [share] of the trail to draw, if it is not to follow the clock of a single call
   */
  drawTrails(reveal, share = null) {
    const { context } = this;
    const along = share ?? ease((reveal.clock - REVEAL.runFrom) / (REVEAL.runTo - REVEAL.runFrom));
    for (const runner of [...reveal.runners].sort((a) => (a.kind === reveal.target ? 1 : -1))) {
      const named = runner.kind === reveal.target;
      const length = pathLength(runner.trail) * along;
      context.save();
      context.globalAlpha = named ? 1 : 0.45;
      context.fillStyle = RUNNERS[runner.kind].dark;
      for (let at = 0; at < length; at += 26) {
        const { x, y } = pointAt(runner.trail, at);
        context.beginPath();
        context.arc(x, y, named ? 7 : 5, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }
  }

  /** Two calls on one runner: each player's pin, and a line to where the runner was when they called. @param {import('../core/view.js').DuelReveal} reveal */
  drawCalls(reveal) {
    const { context } = this;
    const { clock, calls } = reveal;
    const along = duelAlong(reveal);
    const shown = ease((clock - 0.1) / 0.25);
    const times = [DUEL_REVEAL.first, DUEL_REVEAL.second];

    context.save();
    context.globalAlpha = shown;
    context.lineWidth = 5;
    context.strokeStyle = COLOURS.ink;
    context.fillStyle = 'rgba(255, 250, 244, 0.5)';
    for (const { call } of calls) {
      if (!call) continue;
      // Inside the ring every call earns the same: all the points.
      context.beginPath();
      context.arc(call.x, call.y, SCORING.full, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
    context.restore();

    for (const runner of [...reveal.runners].sort((a) => (a.kind === reveal.target ? 1 : -1))) {
      const named = runner.kind === reveal.target;
      context.save();
      context.globalAlpha = shown * (named ? 1 : 0.6);
      // It stays behind, faintly, where it was at the first call.
      if (named && clock > times[1][0]) {
        context.globalAlpha = 0.55;
        this.drawRunner(calls[0].truth, runner.kind, 0.85);
        context.globalAlpha = 1;
      }
      this.drawRunner(pointAt(runner.trail, pathLength(runner.trail) * along), runner.kind, named ? 1 : 0.8);
      context.restore();
    }

    calls.forEach(({ call, truth }, i) => {
      const drawn = ease((clock - times[i][1]) / DUEL_REVEAL.line);
      if (!call || drawn <= 0) return;
      context.save();
      context.lineCap = 'round';
      for (const [colour, width] of [[COLOURS.paint, 18], [COLOURS.ink, 8]]) {
        context.strokeStyle = String(colour);
        context.lineWidth = Number(width);
        context.beginPath();
        context.moveTo(call.x, call.y);
        context.lineTo(call.x + (truth.x - call.x) * drawn, call.y + (truth.y - call.y) * drawn);
        context.stroke();
      }
      context.restore();
    });
    for (const { call, seat } of calls) if (call) this.drawPin(call, seat, spring((clock - 0.1) / 0.3));
    calls.forEach(({ grade, truth }, i) => {
      if (grade.id === 'dead-on') this.drawBurst(truth, reveal.target, clock - times[i][1] - DUEL_REVEAL.line);
    });
  }

  /**
   * A player's pin, its point on the place they called.
   * @param {Point} at
   * @param {0 | 1} seat
   * @param {number} size
   */
  drawPin(at, seat, size) {
    if (size <= 0) return;
    const { context } = this;
    const [ground, ink] = seat ? [COLOURS.paint, COLOURS.ink] : [COLOURS.ink, COLOURS.paint];
    context.save();
    context.translate(at.x, at.y);
    this.upright();
    context.scale(size, size);
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(-20, -34);
    context.lineTo(-40, -34);
    context.lineTo(-40, -122);
    context.lineTo(40, -122);
    context.lineTo(40, -34);
    context.lineTo(20, -34);
    context.closePath();
    // Edged in both colours, so that it stands out on the court and on a runner alike.
    context.lineWidth = 22;
    context.strokeStyle = seat ? COLOURS.ink : COLOURS.paint;
    context.stroke();
    context.fillStyle = ground;
    context.fill();
    drawLettering(context, String(seat + 1), 0, -78, 72, { weight: 19, colour: ink });
    context.restore();
  }

  /** The call, the truth and the gap between them. @param {import('../core/view.js').RevealView} reveal */
  drawMiss(reveal) {
    const { context } = this;
    const { call, truth, clock } = reveal;
    const along = ease((clock - REVEAL.runFrom) / (REVEAL.runTo - REVEAL.runFrom));

    if (call) {
      const shown = ease((clock - 0.2) / 0.4);
      context.save();
      context.translate(call.x, call.y);
      context.globalAlpha = shown;
      // The two rings are the scoring: all the points inside the first, none outside the second.
      context.fillStyle = 'rgba(255, 250, 244, 0.5)';
      context.beginPath();
      context.arc(0, 0, SCORING.zero, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(0, 0, SCORING.full, 0, Math.PI * 2);
      context.fill();
      context.lineWidth = 5;
      context.strokeStyle = COLOURS.ink;
      context.stroke();
      context.setLineDash([12, 12]);
      context.beginPath();
      context.arc(0, 0, SCORING.zero, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }

    for (const runner of [...reveal.runners].sort((a) => (a.kind === reveal.target ? 1 : -1))) {
      const named = runner.kind === reveal.target;
      const at = pointAt(runner.trail, pathLength(runner.trail) * along);
      context.save();
      context.globalAlpha = ease((clock - 0.1) / 0.25) * (named ? 1 : 0.6);
      const landed = named ? 1 + 0.25 * Math.sin(Math.PI * clamp01((clock - REVEAL.runTo) / 0.3)) : 0.8;
      this.drawRunner(at, runner.kind, landed);
      context.restore();
    }

    if (call) {
      const drawn = ease((clock - REVEAL.runTo) / (REVEAL.line - REVEAL.runTo));
      if (drawn > 0) {
        context.save();
        context.lineCap = 'round';
        const end = { x: call.x + (truth.x - call.x) * drawn, y: call.y + (truth.y - call.y) * drawn };
        for (const [colour, width] of [[COLOURS.paint, 18], [COLOURS.ink, 8]]) {
          context.strokeStyle = String(colour);
          context.lineWidth = Number(width);
          context.beginPath();
          context.moveTo(call.x, call.y);
          context.lineTo(end.x, end.y);
          context.stroke();
        }
        context.fillStyle = COLOURS.ink;
        context.beginPath();
        context.arc(call.x, call.y, 13, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
    }
  }
}

/** How much cloud there is over the field. @param {import('../core/view.js').View} view */
function coverOf(view) {
  const reveal = view.reveal ?? view.duel?.reveal;
  if (reveal) return 1 - ease(reveal.clock / REVEAL.clear);
  if (view.phase === 'closing') return clamp01(view.clock / view.length);
  return view.phase === 'cover' || view.phase === 'hold' || view.phase === 'change' ? 1 : 0;
}

/** How much of the trail the runner has covered, from its last sighting to the second call. @param {import('../core/view.js').DuelReveal} reveal */
function duelAlong({ clock, calls }) {
  const { first, second } = DUEL_REVEAL;
  const half = calls[0].along / Math.max(1, calls[1].along);
  const leg = (/** @type {readonly number[]} */ [from, to]) => ease((clock - from) / (to - from));
  return half * leg(first) + (1 - half) * leg(second);
}

/**
 * Runs both ends of a lane on past the edge of the field.
 * @param {readonly Point[]} lane
 * @param {number} by
 * @returns {Point[]}
 */
function extend(lane, by) {
  const first = headingAt(lane, 0);
  const last = headingAt(lane, pathLength(lane) - 1);
  const [start, end] = [lane[0], lane[lane.length - 1]];
  return [
    { x: start.x - Math.cos(first) * by, y: start.y - Math.sin(first) * by },
    ...lane,
    { x: end.x + Math.cos(last) * by, y: end.y + Math.sin(last) * by },
  ];
}

/**
 * Draws in court coordinates from here on.
 * @param {CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D} context
 * @param {Placement} placement
 * @param {number} density
 */
function place(context, { turned, scale, x, y }, density) {
  const by = scale * density;
  if (turned) context.setTransform(0, by, -by, 0, x * density, y * density);
  else context.setTransform(by, 0, 0, by, x * density, y * density);
}

/**
 * The court and the ground around it, drawn once for each size of window.
 * @param {number} across pixels
 * @param {number} down
 * @param {Placement} placement
 * @param {number} density
 */
function makeGround(across, down, placement, density) {
  const canvas = new OffscreenCanvas(across, down);
  const context = /** @type {OffscreenCanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const { left, top } = COURT;
  const width = COURT.right - left;
  const height = COURT.bottom - top;
  // How far the page reaches in court coordinates, which on a phone is well past the edge of the court.
  const corners = [{ x: 0, y: 0 }, { x: across / density, y: down / density }].map((corner) => toCourt(placement, corner));
  const [west, east] = corners.map(({ x }) => x).sort((a, b) => a - b);
  const [north, south] = corners.map(({ y }) => y).sort((a, b) => a - b);
  const middle = { x: left + width / 2, y: top + height / 2 };

  place(context, placement, density);
  context.fillStyle = COLOURS.apron;
  context.fillRect(west, north, east - west, south - north);
  context.fillStyle = COLOURS.apronDeep;
  context.globalAlpha = 0.35;
  const reach = south - north;
  const lean = STAGE.height - south;
  for (let x = Math.floor((west - lean - reach) / 180 - 1) * 180; x + lean < east; x += 180) {
    context.beginPath();
    context.moveTo(x + lean, south);
    context.lineTo(x + lean + reach, north);
    context.lineTo(x + lean + reach + 60, north);
    context.lineTo(x + lean + 60, south);
    context.fill();
  }
  context.globalAlpha = 1;

  context.fillStyle = COLOURS.court;
  context.fillRect(left, top, width, height);
  context.save();
  context.beginPath();
  context.rect(left, top, width, height);
  context.clip();
  context.fillStyle = COLOURS.courtDeep;
  context.globalAlpha = 0.55;
  for (const x of [left, left + width]) {
    context.beginPath();
    context.arc(x, middle.y, 300, 0, Math.PI * 2);
    context.fill();
  }
  context.beginPath();
  context.arc(middle.x, middle.y, 190, 0, Math.PI * 2);
  context.fill();
  context.globalAlpha = 1;
  context.strokeStyle = COLOURS.paint;
  context.lineWidth = 8;
  context.beginPath();
  context.arc(middle.x, middle.y, 190, 0, Math.PI * 2);
  context.moveTo(middle.x, top);
  context.lineTo(middle.x, top + height);
  context.stroke();
  for (const x of [left, left + width]) {
    context.beginPath();
    context.arc(x, middle.y, 300, 0, Math.PI * 2);
    context.stroke();
  }
  // The wall round the court throws its shadow inwards from the top and the left.
  context.fillStyle = COLOURS.shadow;
  context.beginPath();
  context.moveTo(left, top);
  context.lineTo(left + width, top);
  context.lineTo(left + width, top + 26);
  context.lineTo(left + 37, top + 26);
  context.lineTo(left + 37, top + height);
  context.lineTo(left, top + height);
  context.fill();
  context.restore();

  context.strokeStyle = COLOURS.paint;
  context.lineWidth = 16;
  context.strokeRect(left - 8, top - 8, width + 16, height + 16);
  return canvas;
}
