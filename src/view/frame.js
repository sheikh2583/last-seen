import { COURT, STAGE } from '../core/config.js';

/**
 * Where things go on screens of different shapes. The game itself always runs on the same 1920 x 1080 court; a frame
 * says how that court is laid on the page, and turns taps back into places on it. Everything here is plain arithmetic.
 *
 * wide: the 1920 x 1080 stage, scaled to fit. Booth screens, laptops and tablets on their side.
 * tall: anything upright. The court is turned a quarter, so its long side runs down the screen.
 * low:  a phone on its side. As wide as the screen, with keys big enough for a thumb.
 */

/** @typedef {import('../core/path.js').Point} Point */

/** @typedef {{top: number, right: number, bottom: number, left: number}} Insets */

/** @typedef {{turned: boolean, scale: number, x: number, y: number}} Placement where the court's corner (0, 0) lands */

/**
 * @typedef {object} Frame
 * @property {'wide' | 'tall' | 'low'} kind
 * @property {number} width of the page's own stage, in its own units
 * @property {number} height
 * @property {number} scale real pixels in one unit
 * @property {number} left real pixels
 * @property {number} top
 * @property {number} bar height kept for the round, prompt and score
 * @property {Insets} insets notch and home bar, in units
 * @property {Placement} court
 * @property {Placement} clouds stretched to cover the whole stage, which the court does not
 */

/** @type {Insets} */
const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
/** Paint round the court, drawn outside its edge. */
const EDGE = 16;
/** Below this many real pixels a screen on its side is a phone. */
const LOW = 500;
const UPRIGHT = 1.2;

/** The court as the game knows it, nothing moved. @type {Placement} */
export const PLAIN = Object.freeze({ turned: false, scale: 1, x: 0, y: 0 });

/**
 * @param {Placement} placement
 * @param {Point} point on the court
 * @returns {Point} on the page's stage
 */
export function toSheet({ turned, scale, x, y }, point) {
  return turned
    ? { x: x - point.y * scale, y: y + point.x * scale }
    : { x: x + point.x * scale, y: y + point.y * scale };
}

/**
 * The part of the stage the court covers.
 * @param {Placement} placement
 * @param {number} margin how far to stay inside its edges
 */
export function courtOn(placement, margin) {
  const corners = [{ x: COURT.left, y: COURT.top }, { x: COURT.right, y: COURT.bottom }].map((corner) => toSheet(placement, corner));
  const [left, right] = corners.map(({ x }) => x).sort((a, b) => a - b);
  const [top, bottom] = corners.map(({ y }) => y).sort((a, b) => a - b);
  return { left: left + margin, right: right - margin, top: top + margin, bottom: bottom - margin };
}

/**
 * @param {Placement} placement
 * @param {Point} point on the page's stage
 * @returns {Point} on the court
 */
export function toCourt({ turned, scale, x, y }, point) {
  return turned
    ? { x: (point.y - y) / scale, y: (x - point.x) / scale }
    : { x: (point.x - x) / scale, y: (point.y - y) / scale };
}

/**
 * The biggest court that fits a box, in the middle of it.
 * @param {{left: number, right: number, top: number, bottom: number}} box
 * @param {boolean} turned
 * @returns {Placement}
 */
function fitCourt(box, turned) {
  const long = COURT.right - COURT.left + EDGE * 2;
  const short = COURT.bottom - COURT.top + EDGE * 2;
  const [across, down] = turned ? [short, long] : [long, short];
  const scale = Math.min((box.right - box.left) / across, (box.bottom - box.top) / down);
  return centre({ x: (COURT.left + COURT.right) / 2, y: (COURT.top + COURT.bottom) / 2 },
    { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 }, scale, turned);
}

/**
 * @param {Point} from on the court
 * @param {Point} to on the stage
 * @param {number} scale
 * @param {boolean} turned
 * @returns {Placement}
 */
function centre(from, to, scale, turned) {
  const at = toSheet({ turned, scale, x: 0, y: 0 }, from);
  return { turned, scale, x: to.x - at.x, y: to.y - at.y };
}

/**
 * @param {number} width of the window, real pixels
 * @param {number} height
 * @param {Insets} [safe] real pixels kept clear for a notch or a home bar
 * @param {boolean} [phones] false for the crowd screen, which has no keys to make bigger
 * @returns {Frame}
 */
export function frameFor(width, height, safe = NONE, phones = true) {
  const tall = height >= width * UPRIGHT;
  const low = phones && !tall && height < LOW;
  if (!tall && !low) {
    const scale = Math.min(width / STAGE.width, height / STAGE.height);
    return {
      kind: 'wide', width: STAGE.width, height: STAGE.height, scale,
      left: (width - STAGE.width * scale) / 2, top: (height - STAGE.height * scale) / 2,
      bar: 144, insets: NONE, court: PLAIN, clouds: PLAIN,
    };
  }
  // The short side of a turned stage is the short side of the usual one.
  const [atLeastWide, atLeastHigh] = tall ? [STAGE.height, 0] : [STAGE.width, STAGE.height];
  const scale = Math.min(width / atLeastWide, atLeastHigh ? height / atLeastHigh : Infinity);
  const sheet = { width: width / scale, height: height / scale };
  const insets = { top: safe.top / scale, right: safe.right / scale, bottom: safe.bottom / scale, left: safe.left / scale };
  const bar = tall ? 286 : 146;
  const box = {
    left: insets.left + 8, right: sheet.width - insets.right - 8,
    top: insets.top + bar, bottom: sheet.height - insets.bottom - 10,
  };
  const across = tall ? STAGE.height : STAGE.width;
  const down = tall ? STAGE.width : STAGE.height;
  const cover = Math.max(sheet.width / across, sheet.height / down);
  return {
    kind: tall ? 'tall' : 'low', ...sheet, scale, left: 0, top: 0, bar, insets,
    court: fitCourt(box, tall),
    clouds: centre({ x: STAGE.width / 2, y: STAGE.height / 2 }, { x: sheet.width / 2, y: sheet.height / 2 }, cover, tall),
  };
}

/**
 * The spot for a sign where it hides least of what matters.
 * @param {{width: number, height: number}} sign
 * @param {{left: number, right: number, top: number, bottom: number}} area
 * @param {readonly {x: number, y: number, matters: number}[]} points things to keep in view
 * @returns {Point} the sign's top left corner
 */
export function clearestSpot(sign, area, points) {
  // Bottom and centre look best, so the other places start with a small handicap.
  const across = [0.5, 0, 1, 0.25, 0.75].map((along, i) => ({ x: area.left + (area.right - area.left - sign.width) * along, cost: i * 0.1 }));
  const down = [1, 0, 0.5, 0.75, 0.25].map((along, i) => ({ y: area.top + (area.bottom - area.top - sign.height) * along, cost: i * 0.2 }));
  const spots = down.flatMap(({ y, cost }) => across.map((spot) => ({ x: spot.x, y, cost: cost + spot.cost })));
  for (const spot of spots) {
    for (const { x, y, matters } of points) {
      const outside = Math.max(spot.x - x, x - spot.x - sign.width, spot.y - y, y - spot.y - sign.height);
      // Under the sign is worse than close beside it.
      if (outside < 60) spot.cost += outside < 0 ? matters * 2 : matters;
    }
  }
  const { x, y } = spots.reduce((best, spot) => (spot.cost < best.cost ? spot : best));
  return { x, y };
}
