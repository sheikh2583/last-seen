import { STAGE } from '../core/config.js';

/**
 * Fits the 1920 x 1080 stage into the window, centred, and keeps it fitted.
 * @param {HTMLElement} stage
 * @param {() => void} onResize
 */
export function fitStage(stage, onResize) {
  const fit = () => {
    const scale = Math.min(innerWidth / STAGE.width, innerHeight / STAGE.height);
    const x = (innerWidth - STAGE.width * scale) / 2;
    const y = (innerHeight - STAGE.height * scale) / 2;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    onResize();
  };
  addEventListener('resize', fit);
  fit();
}

/**
 * Calls back once a frame with the time since the last one. A frame that comes very late, after the computer slept or
 * the window was hidden, counts as a tenth of a second: the game waits rather than skipping ahead.
 * @param {(seconds: number, now: number) => void} step
 */
export function everyFrame(step) {
  let last = performance.now();
  const frame = (/** @type {number} */ now) => {
    const seconds = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    step(seconds, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
