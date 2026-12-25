import { FIELD, SCORING, STAGE } from '../core/config.js';
import { headingAt, pathLength, pointAt } from '../core/path.js';
import { GAP_RADIUS } from '../core/view.js';
import { makeClouds, MARGIN } from './clouds.js';
import { drawLettering } from './lettering.js';
import { COLOURS, RUNNERS, SUN } from './palette.js';

/** @typedef {import('../core/path.js').Point} Point */

/** Beats of the reveal, in seconds since the screen learned the answer. */
export const REVEAL = Object.freeze({ clear: 0.45, runFrom: 0.35, runTo: 1.15, line: 1.45, verdict: 1.5 });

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
   * @param {{calm?: boolean}} [options] calm swaps rolling clouds for a fade
   */
  constructor(canvas, { calm = false } = {}) {
    this.canvas = canvas;
    this.context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { alpha: false }));
    this.calm = calm;
    this.clouds = makeClouds();
    this.ground = makeGround();
    /** The banks are put together here when a hole has to be cut out of them. */
    this.weather = new OffscreenCanvas(1, 1);
    this.resize();
  }

  /** Matches the drawing to the size on screen, up to the size of the stage. */
  resize() {
    const box = this.canvas.getBoundingClientRect();
    const width = Math.round(Math.min(STAGE.width, Math.max(320, box.width * globalThis.devicePixelRatio)));
    const height = Math.round((width * STAGE.height) / STAGE.width);
    // Setting a size wipes a canvas, so only when it changes. Each is checked on its own: they start out different.
    for (const surface of [this.canvas, this.weather]) {
      if (surface.width !== width) surface.width = width;
      if (surface.height !== height) surface.height = height;
    }
  }

  /**
   * @param {import('../core/view.js').View | null} view null draws cloud and nothing else
   * @param {number} now seconds, only for idle movement
   */
  draw(view, now) {
    const { context } = this;
    const scale = this.canvas.width / STAGE.width;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    if (!view) {
      this.drawClouds(1, null, 0, now);
      return;
    }

    const cover = coverOf(view);
    if (cover < 1 || view.gap) {
      context.drawImage(this.ground, 0, 0, STAGE.width, STAGE.height);
      const fade = view.phase === 'intro' ? ease(view.clock / 0.3) : 1;
      this.drawLanes(view, fade);
      for (const tower of view.towers) this.drawTowerShadow(tower, 1);
      if (view.reveal) this.drawTrails(view.reveal);
      for (const runner of view.runners) {
        const along = runner.speed * (view.clock - runner.since);
        const hop = runner.speed ? Math.abs(Math.sin(now * 9)) * 5 : 0;
        const pop = view.phase === 'intro' ? spring((view.clock - 0.1) / 0.4) : 1;
        this.drawRunner(pointAt(runner.path, along), runner.kind, pop, hop);
      }
    }

    if (cover > 0) this.drawClouds(cover, view, scale, now);
    for (const tower of view.towers) {
      if (cover > 0.5) this.drawTowerShadow(tower, 0.45);
      this.drawTower(tower);
    }
    if (view.multiplier !== null && cover === 1 && !view.gap) this.drawMultiplier(view);
    if (view.call && !view.reveal) this.drawCall(view.call, view.phase === 'hold' ? view.clock : 1);
    if (view.reveal) this.drawMiss(view.reveal);
  }

  /**
   * @param {number} cover 0 clear, 1 closed
   * @param {import('../core/view.js').View | null} view
   * @param {number} scale
   * @param {number} now
   */
  drawClouds(cover, view, scale, now) {
    const { left, right, hole } = this.clouds;
    const shift = this.calm ? 0 : (1 - ease(cover)) * (left.width + 160);
    const sway = this.calm ? 0 : Math.sin(now * 0.55) * 9;
    const alpha = this.calm ? ease(cover) : 1;
    const { context } = this;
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
      return;
    }

    const through = view.clock - gap.since;
    const open = spring(through / 0.07) * ease((gap.length - through) / 0.05);
    const reach = GAP_RADIUS * hole.radius * Math.max(0.01, open);
    const weather = /** @type {OffscreenCanvasRenderingContext2D} */ (this.weather.getContext('2d'));
    weather.setTransform(scale, 0, 0, scale, 0, 0);
    weather.globalCompositeOperation = 'source-over';
    weather.drawImage(right.cloud, rightX, -MARGIN, right.width, right.height);
    weather.drawImage(left.cloud, leftX, -MARGIN, left.width, left.height);
    weather.globalCompositeOperation = 'destination-out';
    weather.drawImage(hole.cut, gap.at.x - reach, gap.at.y - reach, reach * 2, reach * 2);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(this.weather, 0, 0);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.drawImage(hole.rim, gap.at.x - reach, gap.at.y - reach, reach * 2, reach * 2);
    context.globalAlpha = 1;
  }

  /**
   * Painted lanes, with arrows showing which way each is run. Edges go down first, so lanes join where they cross.
   * @param {import('../core/view.js').View} view
   * @param {number} alpha
   */
  drawLanes({ lanes, runners, reveal, target }, alpha) {
    const { context } = this;
    context.save();
    context.beginPath();
    context.rect(FIELD.left - 40, FIELD.top - 40, FIELD.right - FIELD.left + 80, FIELD.bottom - FIELD.top + 80);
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
    traceRunner(context, kind, RUNNER_SIZE);
    context.fillStyle = COLOURS.shadow;
    context.fill();
    context.restore();

    context.save();
    context.translate(at.x, at.y - hop);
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

  /** The multiplier, as a shadow lying on the clouds. @param {import('../core/view.js').View} view */
  drawMultiplier(view) {
    const value = view.multiplier ?? 1;
    const top = value >= SCORING.multiplierEnd;
    const { context } = this;
    context.save();
    context.globalCompositeOperation = 'multiply';
    context.globalAlpha = view.phase === 'hold' ? 0.55 : 0.85;
    drawLettering(context, `${value.toFixed(1)}\u00d7`, STAGE.width / 2, 610, 300 + (value - 1) * 36, {
      weight: 20,
      colour: top ? '#c9a3dd' : '#b9b4e2',
    });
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

  /** Where everybody went while they were hidden. @param {import('../core/view.js').RevealView} reveal */
  drawTrails(reveal) {
    const { context } = this;
    const along = ease((reveal.clock - REVEAL.runFrom) / (REVEAL.runTo - REVEAL.runFrom));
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
  if (view.reveal) return 1 - ease(view.reveal.clock / REVEAL.clear);
  if (view.phase === 'closing') return clamp01(view.clock / view.length);
  return view.phase === 'cover' || view.phase === 'hold' ? 1 : 0;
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

/** The court and the ground around it, drawn once. */
function makeGround() {
  const canvas = new OffscreenCanvas(STAGE.width, STAGE.height);
  const context = /** @type {OffscreenCanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const left = FIELD.left - 40;
  const top = FIELD.top - 40;
  const width = FIELD.right - FIELD.left + 80;
  const height = FIELD.bottom - FIELD.top + 80;
  const middle = { x: left + width / 2, y: top + height / 2 };

  context.fillStyle = COLOURS.apron;
  context.fillRect(0, 0, STAGE.width, STAGE.height);
  context.fillStyle = COLOURS.apronDeep;
  for (let x = -STAGE.height; x < STAGE.width; x += 180) {
    context.beginPath();
    context.moveTo(x, STAGE.height);
    context.lineTo(x + STAGE.height, 0);
    context.lineTo(x + STAGE.height + 60, 0);
    context.lineTo(x + 60, STAGE.height);
    context.globalAlpha = 0.35;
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
