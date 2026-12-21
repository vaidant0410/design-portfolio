// Colour helpers: OKLCH <-> sRGB, for showing hex next to tokens and for the fallback gradient presets.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Parse "oklch(L C H / A)" (L as number or %) to [L, C, H, A]. */
export function parseOklch(s) {
  const m = /oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+)(%?))?\s*\)/i.exec(s || '');
  if (!m) return null;
  const L = +m[1] / (m[2] ? 100 : 1), a = m[5] == null ? 1 : +m[5] / (m[6] ? 100 : 1);
  return [L, +m[3], +m[4], a];
}

/** OKLCH to sRGB 0..255 (gamut clipped). */
export function oklchToRgb(L, C, H) {
  const h = H * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  return lin.map(x => { x = clamp(x, 0, 1); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); });
}

const hex2 = n => n.toString(16).padStart(2, '0');
export function oklchToHex(str) {
  const p = parseOklch(str); if (!p) return '';
  const [r, g, b] = oklchToRgb(p[0], p[1], p[2]);
  return ('#' + hex2(r) + hex2(g) + hex2(b) + (p[3] < 1 ? hex2(Math.round(p[3] * 255)) : '')).toUpperCase();
}
export function oklchToCssRgb(str, fallback = 'rgb(0 0 0)') {
  const p = parseOklch(str); if (!p) return fallback;
  return `rgb(${oklchToRgb(p[0], p[1], p[2]).join(' ')})`;
}

/** sRGB hex to an oklch() string. */
export function hexToOklch(hex) {
  const n = hex.replace('#', ''), v = [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * v[0] + 0.5363325363 * v[1] + 0.0514459929 * v[2]);
  const m = Math.cbrt(0.2119034982 * v[0] + 0.6806995451 * v[1] + 0.1073969566 * v[2]);
  const s = Math.cbrt(0.0883024619 * v[0] + 0.2817188376 * v[1] + 0.6299787005 * v[2]);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const b = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  const C = Math.hypot(a, b); let H = Math.atan2(b, a) * 180 / Math.PI; if (H < 0) H += 360;
  return `oklch(${L.toFixed(3)} ${C.toFixed(3)} ${C < 0.002 ? 0 : H.toFixed(1)})`;
}

/** Read a custom property from an element (default: the document root). */
export function cssVar(name, el = document.documentElement) {
  try { return getComputedStyle(el).getPropertyValue(name).trim(); } catch { return ''; }
}
