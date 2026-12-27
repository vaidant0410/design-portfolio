// The old engravings from the ACM Connect screens (an hourglass, a key, a ticket, a pocket watch and a snow globe),
// lifted off their paper: each is cropped from a screen, its outline is closed and everything outside it is dropped.
// The red channel of the result is how much ink is on each pixel.
import { img } from '../../core.js';
import { clamp } from './util.js';
import { makeCanvas, loadImage } from './style-kit.js';

/* ---------------------------------------------------------------- the figures, from his screens */
// crop: [x, y, w, h] in the screen image; open: edges where the screen cut the drawing off (no flood from there);
// keep: optional circle [cx, cy, r] (crop px) that the figure must sit in (drops neighbouring UI).
const FIGS = {
  hourglass: { k: 'acm-splash', crop: [240, 520, 153, 260] },
  key: { k: 'acm-login', crop: [236, 661, 157, 169], opening: 0, close: 4 },
  ticket: { k: 'acm-signup', crop: [244, 740, 149, 112], open: 'rb', relief: 0 },
  watch: { k: 'acm-events', crop: [0, 640, 104, 190], open: 'l', keep: [37, 107, 60], keep2: [0, 10, 46, 70] },
  globe: { k: 'acm-error', crop: [116, 572, 182, 212], close: 6, relief: 0 },
};
const UP = 2; // work at twice the screen's resolution so the cut edges come out smooth

function processFigure(im, f) {
  const [cx, cy, cw, ch] = f.crop, W = cw * UP, H = ch * UP, n = W * H;
  const c = makeCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(im, cx, cy, cw, ch, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data;
  // paper (stone, about 0.84) to ink (about 0.14): how much ink is on each pixel
  const ink = new Float32Array(n);
  for (let i = 0; i < n; i++) { const L = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255; ink[i] = clamp((0.8 - L) / 0.62, 0, 1); }
  // keep only what lies in the figure's own area (some screens have UI next to the drawing)
  if (f.keep) {
    const [kx, ky, kr] = f.keep.map(v => v * UP), k2 = f.keep2?.map(v => v * UP);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const inC = (x - kx) ** 2 + (y - ky) ** 2 < kr * kr, inR = k2 && x >= k2[0] && y >= k2[1] && x < k2[0] + k2[2] && y < k2[1] + k2[3];
      if (!inC && !inR) ink[y * W + x] = 0;
    }
  }
  // close small gaps in the outline, then flood the outside from the edges that are not cut off
  const R = (f.close || 3) * UP, bin = new Uint8Array(n), dil = new Uint8Array(n);
  for (let i = 0; i < n; i++) bin[i] = ink[i] > 0.35 ? 1 : 0;
  dilate(bin, dil, W, H, R);
  const out = new Uint8Array(n), st = [], open = f.open || '';
  const seed = (x, y) => { const i = y * W + x; if (!dil[i] && !out[i]) { out[i] = 1; st.push(i); } };
  for (let x = 0; x < W; x++) { if (!open.includes('t')) seed(x, 0); if (!open.includes('b')) seed(x, H - 1); }
  for (let y = 0; y < H; y++) { if (!open.includes('l')) seed(0, y); if (!open.includes('r')) seed(W - 1, y); }
  while (st.length) {
    const i = st.pop(), x = i % W, y = (i / W) | 0;
    if (x > 0) seed(x - 1, y); if (x < W - 1) seed(x + 1, y); if (y > 0) seed(x, y - 1); if (y < H - 1) seed(x, y + 1);
  }
  // inside = not outside, shrunk back by the closing radius
  const ins0 = new Uint8Array(n), ins = new Uint8Array(n);
  for (let i = 0; i < n; i++) ins0[i] = out[i] ? 0 : 1;
  erode(ins0, ins, W, H, R - UP);
  // opening: thin strays that the closing joined on (a dashed line, a word) are too thin to survive this
  { const t = new Uint8Array(n), b = new Uint8Array(n); const o = (f.opening ?? 3) * UP; erode(ins, t, W, H, o); dilate(t, b, W, H, o); for (let i = 0; i < n; i++) ins[i] &= b[i]; }
  // drop specks and stray marks: keep the big pieces (the key and its lock plate are two)
  keepBig(ins, W, H, 0.1);
  // ink only inside (or just round) the figure
  const near = new Uint8Array(n); dilate(ins, near, W, H, 2 * UP);
  for (let i = 0; i < n; i++) if (!near[i]) ink[i] = 0;
  // height: distance from the outline, rounded like a dome, smoothed
  const dist = chamfer(ins, W, H); let mx = 1; for (let i = 0; i < n; i++) mx = Math.max(mx, dist[i]);
  // relief: how round the figure is carved; 0 = cut flat (glass and paper: only the drawing's own lines, so it stays readable)
  const hgt = new Float32Array(n), rel = f.relief ?? 1; for (let i = 0; i < n; i++) hgt[i] = Math.sqrt(Math.min(1, dist[i] / (mx * 0.8))) * rel;
  const mask = new Float32Array(n); for (let i = 0; i < n; i++) mask[i] = ins[i];
  blur(mask, W, H, 4 * UP); blur(mask, W, H, 4 * UP); blur(hgt, W, H, 2 * UP);
  const o = g.createImageData(W, H), d = o.data;
  for (let i = 0; i < n; i++) { d[i * 4] = ink[i] * 255; d[i * 4 + 1] = Math.min(1, mask[i] * 1.0) * 255; d[i * 4 + 2] = hgt[i] * 255; d[i * 4 + 3] = 255; }
  g.putImageData(o, 0, 0);
  return { c, w: cw, h: ch };
}

function dilate(a, o, W, H, r) {
  const t = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { if (a[y * W + x]) last = x; t[y * W + x] = x - last <= r ? 1 : 0; } last = 1e9; for (let x = W - 1; x >= 0; x--) { if (a[y * W + x]) last = x; if (last - x <= r) t[y * W + x] = 1; } }
  for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (t[y * W + x]) last = y; o[y * W + x] = y - last <= r ? 1 : 0; } last = 1e9; for (let y = H - 1; y >= 0; y--) { if (t[y * W + x]) last = y; if (last - y <= r) o[y * W + x] = 1; } }
}
function erode(a, o, W, H, r) { const inv = a.map(v => 1 - v), t = new Uint8Array(W * H); dilate(inv, t, W, H, r); for (let i = 0; i < W * H; i++) o[i] = 1 - t[i]; }
function keepBig(a, W, H, frac) {
  const lab = new Int32Array(W * H), sizes = [0]; let id = 0;
  for (let s = 0; s < W * H; s++) {
    if (!a[s] || lab[s]) continue; id++; let cnt = 0; const st = [s]; lab[s] = id;
    while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; cnt++; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && a[j] && !lab[j]) { lab[j] = id; st.push(j); } }
    sizes.push(cnt);
  }
  const big = Math.max(...sizes);
  for (let i = 0; i < W * H; i++) if (a[i] && sizes[lab[i]] < big * frac) a[i] = 0;
}
function chamfer(a, W, H) {
  const d = new Float32Array(W * H); const BIG = 1e6;
  for (let i = 0; i < W * H; i++) d[i] = a[i] ? BIG : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : d[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414); }
  return d;
}
function blur(a, W, H, r) {
  const t = new Float32Array(W * H), line = new Float32Array(Math.max(W, H) + 1);
  for (let y = 0; y < H; y++) {
    const row = y * W; for (let x = 0; x < W; x++) line[x + 1] = line[x] + a[row + x];
    for (let x = 0; x < W; x++) { const lo = Math.max(0, x - r), hi = Math.min(W - 1, x + r); t[row + x] = (line[hi + 1] - line[lo]) / (hi - lo + 1); }
  }
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) line[y + 1] = line[y] + t[y * W + x];
    for (let y = 0; y < H; y++) { const lo = Math.max(0, y - r), hi = Math.min(H - 1, y + r); a[y * W + x] = (line[hi + 1] - line[lo]) / (hi - lo + 1); }
  }
}

const cache = {};
/** A figure from his screens, processed once. */
export const figure = name => cache[name] ||= loadImage(img(FIGS[name].k)).then(im => processFigure(im, FIGS[name]));
