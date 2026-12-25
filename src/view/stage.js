import { frameFor } from './frame.js';

/**
 * Fits the stage to the window and keeps it fitted, also while a phone is turned or its address bar slides away.
 * @param {HTMLElement} stage
 * @param {(frame: import('./frame.js').Frame) => void} onFit
 * @param {boolean} [phones] whether there is a layout for a phone on its side
 */
export function fitStage(stage, onFit, phones = true) {
  // An empty box as big as the visible page, whose padding is the notch and the home bar.
  const probe = document.createElement('div');
  probe.className = 'probe';
  document.body.append(probe);
  let last = '';
  const fit = () => {
    const box = probe.getBoundingClientRect();
    const style = getComputedStyle(probe);
    const [top, right, bottom, left] = [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat);
    const key = [box.width, box.height, top, right, bottom, left, devicePixelRatio].join();
    if (key === last || !box.width || !box.height) return;
    last = key;
    const frame = frameFor(box.width, box.height, { top, right, bottom, left }, phones);
    stage.dataset.layout = frame.kind;
    stage.classList.toggle('short', frame.kind === 'tall' ? frame.height < 1960 : frame.kind === 'low' && frame.width < 2200);
    stage.classList.toggle('squat', frame.kind === 'tall' && frame.height < 1560);
    stage.style.width = `${frame.width}px`;
    stage.style.height = `${frame.height}px`;
    stage.style.transform = `translate(${frame.left}px, ${frame.top}px) scale(${frame.scale})`;
    stage.style.setProperty('--bar', `${frame.bar}px`);
    for (const [side, by] of Object.entries(frame.insets)) stage.style.setProperty(`--in-${side}`, `${by}px`);
    onFit(frame);
  };
  addEventListener('resize', fit);
  globalThis.visualViewport?.addEventListener('resize', fit);
  new ResizeObserver(fit).observe(probe);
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
