/** The whole palette. Sunlight on a painted court, and white cloud over it. */
export const COLOURS = Object.freeze({
  ink: '#2a1a4a',
  court: '#f3cfc3',
  courtDeep: '#ecbdb0',
  apron: '#a8d0c3',
  apronDeep: '#93bfb1',
  paint: '#fffaf4',
  cloud: '#ffffff',
  cloudShade: '#aaa9d6',
  tower: '#ffc42e',
  towerSide: '#d98a12',
  shadow: 'rgba(58, 28, 88, 0.30)',
});

/** By runner kind, in the order of KINDS. Dark is used for text and trails on pale ground. */
export const RUNNERS = Object.freeze([
  Object.freeze({ fill: '#2350e8', dark: '#1a3cb4' }),
  Object.freeze({ fill: '#f4600c', dark: '#b84300' }),
  Object.freeze({ fill: '#00875c', dark: '#006344' }),
]);

/** Where the light comes from: every shadow falls this way, in units of the object's height. */
export const SUN = Object.freeze({ x: 0.82, y: 0.57 });
