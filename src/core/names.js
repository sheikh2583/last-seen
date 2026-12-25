/** Three letters, A to Z. */
export const NAME_LENGTH = 3;

/**
 * Letters we do not want on a big screen at an event: slurs, swearing and hate groups. Stored rotated by 13
 * so nobody reads them by browsing the source. Staff can remove anything this misses.
 */
const BLOCKED = new Set((
  'NOB NAY NEF NFF NMM OWF OHZ PYG PAG PBP PBX PBD PEC PHX PHZ PHA QPX QVP QVR QVX QVK QZA QLX SNT SNC '
  + 'SPX SPH SSF STG SXX SXA SXH SBX SHP SHX SHD SHH SHK TSL TBX TBL TLC UVI UBR UBE WNC WVM WMZ XVX XXX '
  + 'XZF XAG XBX XBK XHX XHZ XLX XLF YFQ ZSS ANM ATN ATE AVT AMV CRQ CRR CVF CXV CZF CAF CBB CEX CHQ CHF '
  + 'ENC ECR FRK FUV FUG FYG FZQ FBO FCP FCX FFF FGQ FHP FHX FHK GVG GEQ GGF GJG INT IWW JNC JUE JAX JBT '
  + 'JBC JGS KKK MBT'
).split(' ').map(rotate));

/** Rotates A to Z by 13 places; doing it twice gives the original. @param {string} text */
function rotate(text) {
  return text.replace(/[A-Z]/g, (letter) => String.fromCharCode((letter.charCodeAt(0) - 52) % 26 + 65));
}

/** Upper case letters only, at most three. @param {string} text */
export function cleanName(text) {
  return text.toUpperCase().replace(/[^A-Z]/g, '').slice(0, NAME_LENGTH);
}

/**
 * @param {string} name
 * @returns {'ok' | 'short' | 'blocked'}
 */
export function checkName(name) {
  const clean = cleanName(name);
  if (clean.length < NAME_LENGTH) return 'short';
  return BLOCKED.has(clean) ? 'blocked' : 'ok';
}
