// Colour helpers for the case effects. His palettes stay in OKLCH; shaders and three.js need RGB,
// so colours are written as oklch() strings and converted here. Mixing happens in OKLab.
import { hexToOklch } from './util.js';

const parse = s => {
  const m = String(s).match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  if (!m) return [0, 0, 0];
  const L = +m[1], C = +m[2], H = +m[3] * Math.PI / 180;
  return [L, C * Math.cos(H), C * Math.sin(H)];
};
const labToLinear = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ].map(v => Math.min(1, Math.max(0, v)));
};
const gamma = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** oklch() string to linear sRGB [r,g,b] 0..1 (three.js LinearSRGBColorSpace). */
export const oklchLinear = s => labToLinear(parse(s));
/** oklch() string to gamma sRGB [r,g,b] 0..1 (shader uniforms written straight to the canvas). */
export const oklchRgb = s => oklchLinear(s).map(gamma);
/** Mix two oklch() strings in OKLab; t = 0 gives a. Returns linear sRGB. */
export function mixLinear(a, b, t) { const A = parse(a), B = parse(b); return labToLinear(A.map((v, i) => v + (B[i] - v) * t)); }
export { hexToOklch };
