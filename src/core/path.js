/** @typedef {{x: number, y: number}} Point */

/**
 * @param {Point} a
 * @param {Point} b
 */
export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** @param {readonly Point[]} path */
export function pathLength(path) {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += distance(path[i - 1], path[i]);
  return total;
}

/**
 * The point `along` pixels from the start of a path. Clamped to its ends.
 * @param {readonly Point[]} path
 * @param {number} along
 * @returns {Point}
 */
export function pointAt(path, along) {
  let left = Math.max(0, along);
  for (let i = 1; i < path.length; i++) {
    const length = distance(path[i - 1], path[i]);
    if (left <= length && length > 0) {
      const f = left / length;
      return {
        x: path[i - 1].x + (path[i].x - path[i - 1].x) * f,
        y: path[i - 1].y + (path[i].y - path[i - 1].y) * f,
      };
    }
    left -= length;
  }
  const end = path[path.length - 1];
  return { x: end.x, y: end.y };
}

/**
 * Direction of travel, in radians.
 * @param {readonly Point[]} path
 * @param {number} along
 */
export function headingAt(path, along) {
  let left = Math.max(0, along);
  for (let i = 1; i < path.length; i++) {
    const length = distance(path[i - 1], path[i]);
    if (left < length || i === path.length - 1) {
      return Math.atan2(path[i].y - path[i - 1].y, path[i].x - path[i - 1].x);
    }
    left -= length;
  }
  return 0;
}

/**
 * The part of a path between two distances, corners included.
 * @param {readonly Point[]} path
 * @param {number} from
 * @param {number} to
 * @returns {Point[]}
 */
export function slicePath(path, from, to) {
  const result = [pointAt(path, from)];
  let travelled = 0;
  for (let i = 1; i < path.length - 1; i++) {
    travelled += distance(path[i - 1], path[i]);
    if (travelled > from && travelled < to) result.push({ x: path[i].x, y: path[i].y });
  }
  result.push(pointAt(path, to));
  return result;
}
