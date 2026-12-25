import { STAGE } from '../core/config.js';
import { Random } from '../core/random.js';
import { SUN } from './palette.js';

/**
 * Clouds from above, built once at start-up. A bank is thousands of overlapping domes, big ones with smaller ones
 * piled on them, lit from the side like the rest of the scene. Two banks roll in from the left and the right and
 * overlap in the middle; a third piece is the rim of the hole that opens for a glimpse.
 */

/** Pictures are made at half size: clouds are soft, and this keeps start-up short. */
const SCALE = 0.5;
/** How far each bank reaches past the middle of the stage. */
const OVERLAP = 390;
/** Extra cloud beyond the edges of the stage, so a drifting bank never shows its outer side. */
export const MARGIN = 60;

/**
 * @typedef {object} Heights
 * @property {number} width
 * @property {number} height
 * @property {Float32Array} z
 */

/**
 * Raises a dome out of whatever is there already.
 * @param {Heights} field
 * @param {number} cx
 * @param {number} cy
 * @param {number} radius
 * @param {number} base height of the dome's centre
 */
function dome({ width, height, z }, cx, cy, radius, base) {
  const top = Math.max(0, Math.floor(cy - radius));
  const bottom = Math.min(height - 1, Math.ceil(cy + radius));
  const left = Math.max(0, Math.floor(cx - radius));
  const right = Math.min(width - 1, Math.ceil(cx + radius));
  const r2 = radius * radius;
  for (let y = top; y <= bottom; y++) {
    const dy2 = (y - cy) ** 2;
    for (let x = left; x <= right; x++) {
      const d2 = (x - cx) ** 2 + dy2;
      if (d2 >= r2) continue;
      const lift = base + Math.sqrt(r2 - d2);
      if (lift > z[y * width + x]) z[y * width + x] = lift;
    }
  }
}

/**
 * @param {Heights} field
 * @param {Random} random
 * @param {(x: number, y: number) => boolean} inside where cloud may grow
 * @param {[number, number, number][]} layers radius, how many per million pixels, how deep each sits in the one below
 */
function pile(field, random, inside, layers) {
  const { width, height, z } = field;
  const area = (width * height) / 1e6;
  for (const [radius, count, sink] of layers) {
    for (let i = 0; i < count * area; i++) {
      const x = random.between(-20, width + 20);
      const y = random.between(-20, height + 20);
      const r = radius * random.between(0.6, 1.25);
      const at = z[Math.min(height - 1, Math.max(0, Math.round(y))) * width + Math.min(width - 1, Math.max(0, Math.round(x)))];
      // Big domes keep to the outline. Small ones grow on any cloud, but never on bare sky, so edges stay round.
      if (radius > 24 ? !inside(x, y) : at <= 0) continue;
      dome(field, x, y, r, Math.max(0, at - r * sink));
    }
  }
}

/**
 * Lights a height field and returns it as a picture. Bare sky stays see-through.
 * @param {Heights} field
 */
function light({ width, height, z }) {
  const canvas = new OffscreenCanvas(width, height);
  const context = /** @type {OffscreenCanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const picture = context.createImageData(width, height);
  const out = picture.data;

  // A wide average of the heights says how deep a pixel lies compared with the cloud around it.
  const around = blur(z, width, height, 34);
  const soft = blur(z, width, height, 2);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (z[i] <= 0) continue;
      const left = soft[y * width + Math.max(0, x - 1)];
      const right = soft[y * width + Math.min(width - 1, x + 1)];
      const above = soft[Math.max(0, y - 1) * width + x];
      const below = soft[Math.min(height - 1, y + 1) * width + x];
      const nx = (left - right) * 0.42;
      const ny = (above - below) * 0.42;
      const length = Math.sqrt(nx * nx + ny * ny + 1);
      const lit = (-nx * SUN.x - ny * SUN.y + 0.95) / length / 1.38;
      const depth = Math.min(1, Math.max(0, 0.66 + (soft[i] - around[i]) / 62));
      const shade = Math.min(1, Math.max(0, lit * 0.56 + depth * 0.56));
      const curve = shade * shade * (3 - 2 * shade);
      out[i * 4] = 170 + 85 * curve;
      out[i * 4 + 1] = 172 + 82 * curve;
      out[i * 4 + 2] = 219 + 35 * curve;
      out[i * 4 + 3] = Math.min(255, z[i] * 40);
    }
  }
  context.putImageData(picture, 0, 0);
  return canvas;
}

/**
 * Box blur, two passes each way.
 * @param {Float32Array} source
 * @param {number} width
 * @param {number} height
 * @param {number} radius
 */
function blur(source, width, height, radius) {
  let from = source;
  for (let pass = 0; pass < 2; pass++) {
    const across = new Float32Array(from.length);
    const down = new Float32Array(from.length);
    const size = radius * 2 + 1;
    for (let y = 0; y < height; y++) {
      let sum = 0;
      for (let x = -radius; x <= radius; x++) sum += from[y * width + Math.min(width - 1, Math.max(0, x))];
      for (let x = 0; x < width; x++) {
        across[y * width + x] = sum / size;
        sum += from[y * width + Math.min(width - 1, x + radius + 1)] - from[y * width + Math.max(0, x - radius)];
      }
    }
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let y = -radius; y <= radius; y++) sum += across[Math.min(height - 1, Math.max(0, y)) * width + x];
      for (let y = 0; y < height; y++) {
        down[y * width + x] = sum / size;
        sum += across[Math.min(height - 1, y + radius + 1) * width + x] - across[Math.max(0, y - radius) * width + x];
      }
    }
    from = down;
  }
  return from;
}

/**
 * A flat, soft-edged copy in the shadow colour.
 * @param {OffscreenCanvas} cloud
 */
function shadowOf(cloud) {
  // A quarter of the size, so stretching it back softens the edge for nothing.
  const canvas = new OffscreenCanvas(Math.ceil(cloud.width / 6), Math.ceil(cloud.height / 6));
  const context = /** @type {OffscreenCanvasRenderingContext2D} */ (canvas.getContext('2d'));
  context.imageSmoothingQuality = 'high';
  context.filter = 'blur(2px)';
  context.drawImage(cloud, 0, 0, canvas.width, canvas.height);
  context.filter = 'none';
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = '#4a2a6e';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * @param {number} width
 * @param {number} height
 * @returns {Heights}
 */
const emptyField = (width, height) => ({ width, height, z: new Float32Array(width * height) });

/**
 * One bank. The left one covers the left of the stage and ends in a ragged edge past the middle.
 * @param {number} seed
 * @param {boolean} fromLeft
 */
function makeBank(seed, fromLeft) {
  const random = new Random(seed);
  const width = Math.round((STAGE.width / 2 + OVERLAP + MARGIN) * SCALE);
  const height = Math.round((STAGE.height + MARGIN * 2) * SCALE);
  const field = emptyField(width, height);
  const wobble = [random.between(0, 6), random.between(0, 6), random.between(0, 6)];
  /** @param {number} y */
  const edge = (y) => 150 + 26 * Math.sin(y / 71 + wobble[0]) + 18 * Math.sin(y / 29 + wobble[1]) + 9 * Math.sin(y / 13 + wobble[2]);
  /**
   * @param {number} x
   * @param {number} y
   */
  const inside = (x, y) => (fromLeft ? width - x : x) > edge(y);
  // Solid floor first: nothing may show through, however the domes fall.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) if (inside(x, y)) field.z[y * width + x] = 7;
  }
  pile(field, random, inside, [[105, 150, 0.86], [58, 420, 0.72], [34, 900, 0.62], [19, 2000, 0.55], [11, 2600, 0.5]]);
  const cloud = light(field);
  return { cloud, shadow: shadowOf(cloud), width: width / SCALE, height: height / SCALE };
}

/** Outer size of the rim picture, in units of the hole's radius. */
const RIM_SIZE = 2;

/** The hole for a glimpse: what to cut out of the banks, and the cloud that curls round it. */
function makeRim() {
  const random = new Random(31);
  const radius = 170 * SCALE;
  const size = Math.round(radius * RIM_SIZE * 2);
  const middle = size / 2;
  const field = emptyField(size, size);
  /** @param {number} angle */
  const wave = (angle) => 1 + 0.05 * Math.sin(angle * 5 + 1) + 0.035 * Math.sin(angle * 9);
  /**
   * @param {number} x
   * @param {number} y
   */
  const inside = (x, y) => {
    const dx = x - middle;
    const dy = y - middle;
    const d = Math.hypot(dx, dy) / radius / wave(Math.atan2(dy, dx));
    return d > 1.3 && d < 1.56;
  };
  pile(field, random, inside, [[30, 3600, 0.7], [18, 6000, 0.6], [10, 7000, 0.5]]);
  const rim = light(field);

  const cut = new OffscreenCanvas(size, size);
  const context = /** @type {OffscreenCanvasRenderingContext2D} */ (cut.getContext('2d'));
  context.beginPath();
  for (let i = 0; i <= 90; i++) {
    const angle = (i / 90) * Math.PI * 2;
    const r = radius * 1.2 * wave(angle);
    context.lineTo(middle + Math.cos(angle) * r, middle + Math.sin(angle) * r);
  }
  context.fill();
  return { rim, cut, radius: RIM_SIZE };
}

/** Everything the arena needs to draw weather. Takes a fraction of a second; call it once. */
export function makeClouds() {
  return { left: makeBank(11, true), right: makeBank(12, false), hole: makeRim() };
}

/** @typedef {ReturnType<typeof makeClouds>} Clouds */
