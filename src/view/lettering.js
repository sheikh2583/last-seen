/**
 * The game's own lettering: one thick stroke a letter, like lines painted on a court. Drawn for this game, so
 * there is no font file to load or license. Each glyph is [width, path] on a grid where capitals run from 10 to
 * 90 and small letters from 38 to 90, measured along the middle of the stroke.
 */
const BOWL = 'M0 64A25 26 0 1 0 50 64A25 26 0 1 0 0 64';

/** @type {Record<string, [number, string]>} */
const GLYPHS = {
  A: [60, 'M0 90L30 10L60 90M10 64H50'],
  B: [52, 'M0 10H29A19 19 0 0 1 29 48H0M29 48A21 21 0 0 1 29 90H0V10'],
  C: [54, 'M54 28A28 28 0 0 0 0 38V62A28 28 0 0 0 54 72'],
  D: [54, 'M0 10H24A30 30 0 0 1 54 40V60A30 30 0 0 1 24 90H0Z'],
  E: [44, 'M44 10H0V90H44M0 49H38'],
  F: [44, 'M44 10H0V90M0 50H38'],
  G: [56, 'M54 28A28 28 0 0 0 0 38V62A28 28 0 0 0 56 62V54H34'],
  H: [54, 'M0 10V90M54 10V90M0 49H54'],
  I: [0, 'M0 10V90'],
  J: [42, 'M42 10V67A21 23 0 0 1 0 67'],
  K: [52, 'M0 10V90M50 10L0 58M19 41L52 90'],
  L: [42, 'M0 10V90H42'],
  M: [70, 'M0 90V10L35 60L70 10V90'],
  N: [56, 'M0 90V10L56 90V10'],
  O: [56, 'M0 38A28 28 0 0 1 56 38V62A28 28 0 0 1 0 62Z'],
  P: [51, 'M0 90V10H28A23 23 0 0 1 28 56H0'],
  Q: [56, 'M0 38A28 28 0 0 1 56 38V62A28 28 0 0 1 0 62ZM34 66L60 94'],
  R: [52, 'M0 90V10H28A22 22 0 0 1 28 54H0M28 54L52 90'],
  S: [50, 'M48 27A24 18 0 0 0 26 10H20A20 20 0 0 0 20 49H30A20.5 20.5 0 0 1 30 90H24A24 18 0 0 1 0 73'],
  T: [54, 'M0 10H54M27 10V90'],
  U: [54, 'M0 10V63A27 27 0 0 0 54 63V10'],
  V: [58, 'M0 10L29 90L58 10'],
  W: [84, 'M0 10L21 90L42 28L63 90L84 10'],
  X: [56, 'M0 10L56 90M56 10L0 90'],
  Y: [58, 'M0 10L29 52L58 10M29 52V90'],
  Z: [50, 'M0 10H50L0 90H50'],
  a: [50, `M50 38V90${BOWL}`],
  b: [50, `M0 10V90${BOWL}`],
  c: [44, 'M44 47A26 26 0 1 0 44 81'],
  d: [50, `M50 10V90${BOWL}`],
  e: [50, 'M0 64H50A25 26 0 1 0 43 82'],
  f: [30, 'M32 10H29A17 17 0 0 0 12 27V90M0 40H30'],
  g: [50, `M50 38V93A24 24 0 0 1 4 104${BOWL}`],
  h: [46, 'M0 10V90M0 61A23 23 0 0 1 46 61V90'],
  i: [0, 'M0 38V90M0 11V12'],
  j: [14, 'M14 38V100A16 16 0 0 1 0 116M14 11V12'],
  k: [44, 'M0 10V90M42 38L0 70M15 59L44 90'],
  l: [0, 'M0 10V90'],
  m: [76, 'M0 38V90M0 57A19 19 0 0 1 38 57V90M38 57A19 19 0 0 1 76 57V90'],
  n: [46, 'M0 38V90M0 61A23 23 0 0 1 46 61V90'],
  o: [50, BOWL],
  p: [50, `M0 38V118${BOWL}`],
  q: [50, `M50 38V118${BOWL}`],
  r: [28, 'M0 38V90M0 61A23 23 0 0 1 28 39'],
  s: [40, 'M39 49A20 12 0 0 0 21 38H16A13 13 0 0 0 16 64H24A13 13 0 0 1 24 90H19A20 12 0 0 1 0 79'],
  t: [30, 'M12 16V74A16 16 0 0 0 28 90H31M0 40H30'],
  u: [46, 'M0 38V67A23 23 0 0 0 46 67M46 38V90'],
  v: [48, 'M0 38L24 90L48 38'],
  w: [72, 'M0 38L18 90L36 48L54 90L72 38'],
  x: [46, 'M0 38L46 90M46 38L0 90'],
  y: [48, 'M0 38L24 88M48 38L17 118'],
  z: [42, 'M0 38H42L0 90H42'],
  0: [50, 'M0 35A25 25 0 0 1 50 35V65A25 25 0 0 1 0 65Z'],
  1: [50, 'M10 26L30 10V90'],
  2: [50, 'M2 33A23 23 0 1 1 43 47L2 90H50'],
  3: [50, 'M4 10H46L24 40A25 25 0 1 1 1 73'],
  4: [50, 'M38 90V10L0 68H50'],
  5: [50, 'M45 10H8L5 46A25 25 0 1 1 1 74'],
  6: [50, 'M41 10L6 50M0 65A25 25 0 1 0 50 65A25 25 0 1 0 0 65'],
  7: [50, 'M0 10H50L18 90'],
  8: [50, 'M5 29A20 19 0 1 0 45 29A20 19 0 1 0 5 29M0 69A25 21 0 1 0 50 69A25 21 0 1 0 0 69'],
  9: [50, 'M9 90L44 50M50 35A25 25 0 1 0 0 35A25 25 0 1 0 50 35'],
  '.': [0, 'M0 89V90'],
  ',': [4, 'M4 88L0 102'],
  '!': [0, 'M0 10V60M0 89V90'],
  '?': [46, 'M0 32A22 22 0 1 1 36 49L24 62V66M24 89V90'],
  '-': [26, 'M0 58H26'],
  '\'': [0, 'M0 10V24'],
  ':': [0, 'M0 48V49M0 85V86'],
  '\u00d7': [36, 'M0 47L36 83M36 47L0 83'],
  '+': [40, 'M0 62H40M20 42V82'],
};

/** Height of the drawing grid. An em of lettering is this tall, descenders included. */
export const GRID = 128;
const SPACE = 30;

/**
 * @typedef {object} Lettering
 * @property {number} width on the glyph grid, stroke included
 * @property {number} weight stroke width on the glyph grid
 * @property {{x: number, path: string}[]} glyphs
 */

/**
 * @param {string} text
 * @param {number} [weight]
 * @returns {Lettering}
 */
export function letter(text, weight = 17) {
  /** @type {Lettering['glyphs']} */
  const glyphs = [];
  let x = weight / 2 + 1;
  for (const character of text) {
    if (character === ' ') {
      x += SPACE;
      continue;
    }
    const [width, path] = GLYPHS[character] ?? GLYPHS['?'];
    glyphs.push({ x, path });
    x += width + weight + 9;
  }
  return { width: Math.max(1, x - weight / 2 - 8), weight, glyphs };
}

/**
 * Lettering for the page. The words stay in the page as text for screen readers.
 * @param {string} text
 * @param {number} [weight]
 */
export function letteringSvg(text, weight) {
  const { width, weight: stroke, glyphs } = letter(text, weight);
  const paths = glyphs.map(({ x, path }) => `<path transform="translate(${x} 0)" d="${path}"/>`).join('');
  return `<svg aria-hidden="true" viewBox="0 0 ${width} ${GRID}" style="width:${(width / GRID).toFixed(4)}em">`
    + `<g fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
}

/**
 * Adds lettering to a canvas, centred on x, with y at the middle of the capitals.
 * @param {CanvasRenderingContext2D} context
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {number} size height of the capitals, px
 * @param {{weight?: number, colour?: string, outline?: string, outlineWidth?: number}} [style]
 */
export function drawLettering(context, text, x, y, size, { weight = 17, colour = '#000', outline, outlineWidth = 14 } = {}) {
  const lettering = letter(text, weight);
  const scale = size / 98;
  context.save();
  context.translate(x - (lettering.width * scale) / 2, y - 50 * scale);
  context.scale(scale, scale);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const [strokeStyle, lineWidth] of outline ? [[outline, weight + outlineWidth], [colour, weight]] : [[colour, weight]]) {
    context.strokeStyle = /** @type {string} */ (strokeStyle);
    context.lineWidth = /** @type {number} */ (lineWidth);
    for (const glyph of lettering.glyphs) {
      context.save();
      context.translate(glyph.x, 0);
      context.stroke(pathFor(glyph.path));
      context.restore();
    }
  }
  context.restore();
}

/** @type {Map<string, Path2D>} */
const paths = new Map();

/** @param {string} data */
function pathFor(data) {
  let path = paths.get(data);
  if (!path) {
    path = new Path2D(data);
    paths.set(data, path);
  }
  return path;
}
