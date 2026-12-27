// paint.js: the few colour and grain helpers the ID card's print needs. Stops are OKLCH.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- OKLab / OKLCH <-> sRGB ----
const toLin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGam = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
export function lab2rgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]
    .map(v => Math.round(255 * clamp(toGam(clamp(v)))));
}
export const lch2lab = (L, C, h) => { const r = h * Math.PI / 180; return [L, C * Math.cos(r), C * Math.sin(r)]; };
// "oklch(0.84 0.165 84)" or [L, C, h] to a canvas colour string
export function ok(L, C, h, a = 1) { const [r, g, b] = lab2rgb(lch2lab(L, C, h)); return a < 1 ? `rgba(${r},${g},${b},${a})` : `rgb(${r},${g},${b})`; }

function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

/** Fine grain over a canvas region. */
export function grain(g, x, y, w, h, amt = 0.06, seed = 3) {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
  const cg = c.getContext('2d'), im = cg.createImageData(N, N), d = im.data;
  for (let i = 0; i < N * N; i++) { const v = hash(i + seed * 9973, seed) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255 * amt; }
  cg.putImageData(im, 0, 0);
  g.save(); g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(x, y, w, h); g.restore();
}
