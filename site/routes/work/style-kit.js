// Shared bits for the three hand-made header styles (Paper Cutout, Wood Block Print, Cardboard Diorama):
// seeded noise, paper fibre textures, image loading, the scroll position of the header and a tiny
// "draw on the next frame" scheduler. Nothing here runs until a style module is imported.
import { DPR } from './util.js';

/* ------------------------------------------------ seeded value noise */
export function noise2(seed = 1) {
  const P = new Uint8Array(512);
  let a = seed >>> 0 || 1;
  const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const V = new Float32Array(256).map(() => r() * 2 - 1);
  const s = t => t * t * (3 - 2 * t);
  // per: optional lattice period (tileable noise); 256 otherwise
  const n = (x, y, per = 256) => {
    per = Math.max(1, Math.min(256, Math.round(per)));
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const X0 = ((xi % per) + per) % per, Y0 = ((yi % per) + per) % per, X1 = (X0 + 1) % per, Y1 = (Y0 + 1) % per;
    const v00 = V[P[X0 + P[Y0]]], v10 = V[P[X1 + P[Y0]]], v01 = V[P[X0 + P[Y1]]], v11 = V[P[X1 + P[Y1]]];
    const u = s(xf), v = s(yf);
    return (v00 + (v10 - v00) * u) + ((v01 + (v11 - v01) * u) - (v00 + (v10 - v00) * u)) * v;
  };
  n.fbm = (x, y, o = 4, per = 256) => { let f = 0, amp = 0.5, fr = 1; for (let i = 0; i < o; i++) { f += amp * n(x * fr, y * fr, per * fr); fr *= 2; amp *= 0.5; } return f; };
  n.rand = r;
  return n;
}

/* ------------------------------------------------ canvases */
export const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

/**
 * A tile of paper texture: tooth (fine speckle) plus a few long fibres, light and dark, on transparent.
 * Drawn over a fill with 'source-atop' it makes a flat colour read as paper.
 */
export function fibreTile(size = 256, seed = 7, { light = 0.07, dark = 0.07, fibres = 70 } = {}) {
  const c = makeCanvas(size, size), g = c.getContext('2d'), n = noise2(seed), R = n.rand;
  const id = g.createImageData(size, size), d = id.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // tileable: blend noise at the wrap so the tile repeats without a seam
    const f = n.fbm(x / 8, y / 8, 3, size / 8) * 0.6 + (R() - 0.5) * 0.8;
    const i = (y * size + x) * 4;
    if (f > 0) { d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.min(255, f * light * 255 * 2.2); }
    else { d[i + 3] = Math.min(255, -f * dark * 255 * 2.2); }
  }
  g.putImageData(id, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < fibres; i++) {
    const x = R() * size, y = R() * size, len = 6 + R() * 22, a = R() * Math.PI * 2, bend = (R() - 0.5) * 0.9;
    g.strokeStyle = R() < 0.55 ? `rgba(255,255,255,${0.05 + R() * 0.08})` : `rgba(0,0,0,${0.04 + R() * 0.07})`;
    g.lineWidth = 0.4 + R() * 0.7;
    for (const [ox, oy] of [[0, 0], [-size, 0], [size, 0], [0, -size], [0, size]]) {
      g.beginPath(); g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + Math.cos(a + bend) * len * 0.5, y + oy + Math.sin(a + bend) * len * 0.5, x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len);
      g.stroke();
    }
  }
  return c;
}

/** Load one of his images (same origin, so its pixels can be read). */
const imgCache = new Map();
export function loadImage(src) {
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((ok, no) => { const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = no; im.src = src; });
  imgCache.set(src, p); return p;
}

/* ------------------------------------------------ the header in the page */
/** How far the header has scrolled up (px), and a callback when it changes. */
export function headerScroll(host, cb) {
  const sc = host.closest('.route') || window;
  const read = () => (sc === window ? window.scrollY : sc.scrollTop) || 0;
  const on = () => cb(read());
  sc.addEventListener('scroll', on, { passive: true });
  return { read, stop: () => sc.removeEventListener('scroll', on) };
}

/** One draw per frame at most; call k() as often as you like. */
export function scheduler(draw) {
  let raf = 0, dead = false;
  const k = () => { if (!raf && !dead) raf = requestAnimationFrame(t => { raf = 0; draw(t); }); };
  k.stop = () => { dead = true; cancelAnimationFrame(raf); };
  return k;
}

/** Size of a canvas for its CSS box at the capped DPR (phones 1.5). */
export function fitSize(el, cap) {
  const r = el.getBoundingClientRect(), d = Math.min(DPR(), cap || 9);
  return { w: r.width, h: r.height, d, W: Math.max(1, Math.round(r.width * d)), H: Math.max(1, Math.round(r.height * d)) };
}

/** Mark the header as drawn by a style (hides the gradient underneath and its mask). */
export function markStyled(host, on = true) { host?.classList.toggle('is-styled', on); }

export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Where the header's text sits (relative to the header): the right edge of the title's glyphs and the top of the text block. */
export function textBox(host) {
  const hr = host.getBoundingClientRect(), h1 = host.querySelector('.wk-title'), hi = host.querySelector('.wk-head-in');
  let right = null;
  if (h1) { const r = document.createRange(); r.selectNodeContents(h1); const b = r.getBoundingClientRect(); if (b.width) right = b.right - hr.left; }
  return { right, top: hi ? hi.getBoundingClientRect().top - hr.top : null };
}
