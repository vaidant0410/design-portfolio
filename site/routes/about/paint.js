// paint.js: colour maths and a small CPU gradient painter for the ID card's print.
// The card's textures are drawn once into canvases, so the gradients here are painted on the CPU
// (at low resolution, then scaled up with grain on top) rather than with the shared WebGL gradient engine.
// Colours mix in OKLab (his rule 4), stops are OKLCH (rule 3).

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
export function hex2lab(hex) {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => toLin(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
// "oklch(0.84 0.165 84)" or [L, C, h] to a canvas colour string
export function ok(L, C, h, a = 1) { const [r, g, b] = lab2rgb(lch2lab(L, C, h)); return a < 1 ? `rgba(${r},${g},${b},${a})` : `rgb(${r},${g},${b})`; }
export function parseOklch(s) { const m = /oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/.exec(s); if (!m) return null; return [+m[1] / (m[2] ? 100 : 1), +m[3], +m[4]]; }

// A ramp of OKLCH stops, sampled in OKLab. stops: [[L, C, h, pos], ...] with pos 0..1
export function ramp(stops) {
  const S = stops.map(s => ({ lab: lch2lab(s[0], s[1], s[2]), p: s[3] }));
  return t => {
    t = clamp(t);
    let i = 0; while (i < S.length - 2 && t > S[i + 1].p) i++;
    const a = S[i], b = S[i + 1], k = clamp((t - a.p) / ((b.p - a.p) || 1));
    return [a.lab[0] + (b.lab[0] - a.lab[0]) * k, a.lab[1] + (b.lab[1] - a.lab[1]) * k, a.lab[2] + (b.lab[2] - a.lab[2]) * k];
  };
}

// getgradients.com presets, converted from their sRGB stops to OKLCH (L, C, h, position).
// Indigo Hero (Silk), Aurora Silk (Domain Warping), and a pink to blue pair taken from his portrait's two inks.
export const PAL = {
  indigo: [[0.11, 0.026, 289, 0], [0.21, 0.084, 281, 0.25], [0.37, 0.157, 283, 0.5], [0.66, 0.168, 288, 0.75], [0.92, 0.042, 294, 1]],
  aurora: [[0.13, 0.027, 271, 0], [0.27, 0.067, 253, 0.25], [0.54, 0.089, 206, 0.5], [0.84, 0.114, 175, 0.75], [0.93, 0.044, 307, 1]],
  molten: [[0.14, 0.038, 353, 0], [0.34, 0.124, 21, 0.25], [0.6, 0.211, 28, 0.5], [0.75, 0.167, 51, 0.75], [0.92, 0.071, 79, 1]],
  violet: [[0.21, 0.089, 290, 0], [0.31, 0.139, 290, 0.17], [0.44, 0.19, 292, 0.33], [0.6, 0.184, 295, 0.5], [0.76, 0.118, 298, 0.67], [0.89, 0.054, 299, 0.83], [0.97, 0.019, 302, 1]],
  // his portrait's two inks (blue hair, pink face), as a ramp for the photo plate
  portrait: [[0.14, 0.03, 285, 0], [0.42, 0.17, 262, 0.28], [0.68, 0.15, 252, 0.5], [0.69, 0.19, 5, 0.76], [0.93, 0.05, 20, 1]]
};

// ---- noise ----
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 4) { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 3.7; a *= 0.5; } return s; }

/** Paint a gradient field into a new canvas (w x h). kind: 'warp' (domain warping) or 'silk' (folded fabric).
 *  opt: { stops, seed, scale, angle, folds, sheen } */
export function paintField(mk, w, h, kind, opt = {}) {
  const cv = mk(w, h), g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data, R = ramp(opt.stops || PAL.indigo);
  const seed = opt.seed || 0, sc = opt.scale || 2.2, ang = (opt.angle ?? 26) * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang), folds = opt.folds || 1.5, sheen = opt.sheen ?? 0.3, aspect = w / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w * aspect, v = y / h; let t;
    if (kind === 'warp') {
      const qx = fbm(u * sc + seed, v * sc), qy = fbm(u * sc + 5.2, v * sc + 1.3 + seed);
      const rx = fbm(u * sc + 3.4 * qx + 1.7, v * sc + 3.4 * qy + 9.2), ry = fbm(u * sc + 3.4 * qx + 8.3, v * sc + 3.4 * qy + 2.8);
      t = fbm(u * sc + 3.4 * rx, v * sc + 3.4 * ry);
      t = smooth(0.18, 0.82, t);
    } else {
      // silk: long folds across the field, each fold lit on one side (the sheen)
      const p = u * ca + v * sa, q = -u * sa + v * ca, wob = fbm(q * 0.9 + seed, p * 0.5) * 1.4;
      const f = Math.sin((p * folds * 0.9 + wob) * Math.PI), lit = 0.5 + 0.5 * f;
      const base = (1 - v) * 0.15 + (u / aspect) * 0.25;
      t = clamp(0.1 + base + lit * 0.5 + sheen * Math.pow(Math.max(0, f), 8) * 0.5);
    }
    const [r, gg, b] = lab2rgb(R(t)), i = (y * w + x) * 4;
    d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return cv;
}

/** Fine grain over a canvas region (getgradients' Grain effect). */
export function grain(g, x, y, w, h, amt = 0.06, seed = 3) {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
  const cg = c.getContext('2d'), im = cg.createImageData(N, N), d = im.data;
  for (let i = 0; i < N * N; i++) { const v = hash(i + seed * 9973, seed) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255 * amt; }
  cg.putImageData(im, 0, 0);
  g.save(); g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(x, y, w, h); g.restore();
}
