// Real 3D letters from the site's own typeface: each glyph is drawn once, its outline is traced (marching squares on
// the anti-aliased edge, so it stays smooth) and extruded with a bevel. Built per letter and size, kept in a cache.
import * as THREE from 'three';

const PX = 170, GAP = 0.025, canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
export const setFont = (g, px, gap = GAP, weight = 820, wide = 'extra-condensed') => { g.font = `${weight} ${px}px Archivo, system-ui, sans-serif`; try { g.fontStretch = wide; g.letterSpacing = px * gap + 'px'; } catch { /* older engines */ } };
let mg = null; const ctx = () => mg ||= canvas(4, 4).getContext('2d');
/** cap: cap height, w: width, both for a font size of 1. */
export function measure(word) { const g = ctx(); setFont(g, 200); return { cap: (g.measureText('H').actualBoundingBoxAscent || 138) / 200, w: g.measureText(word).width / 200 }; }
/** Left edge of every letter, for a font size of 1. */
export function advances(word) { const g = ctx(); setFont(g, 200); return [...word].map((_, i) => g.measureText(word.slice(0, i)).width / 200); }

function simplify(p, eps) { // Douglas-Peucker on a closed loop
  const n = p.length, keep = new Uint8Array(n); let far = 0, fd = -1; for (let i = 1; i < n; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > fd) { fd = d; far = i; } }
  keep[0] = keep[far] = 1; const st = [[0, far], [far, n]];
  while (st.length) { const [a, b] = st.pop(), A = p[a], B = p[b % n], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; let m = -1, md = eps; for (let i = a + 1; i < b; i++) { const d = Math.abs((p[i][0] - A[0]) * dy - (p[i][1] - A[1]) * dx) / l; if (d > md) { md = d; m = i; } } if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); } }
  return p.filter((_, i) => keep[i]);
}
const outlines = {};
/** Outline loops of a letter, y up from the baseline, font size 1. Outer loops run anticlockwise, holes clockwise. */
function outline(ch) {
  if (outlines[ch]) return outlines[ch];
  const W = Math.ceil(PX * 0.9), H = Math.ceil(PX * 1.1), x0 = PX * 0.1, base = PX * 0.95, c = canvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
  setFont(g, PX, 0); g.textBaseline = 'alphabetic'; g.fillText(ch, x0, base); const d = g.getImageData(0, 0, W, H).data, v = (x, y) => d[(y * W + x) * 4 + 3] / 255;
  const next = new Map(), pt = new Map(), mid = (a, b) => (0.5 - a) / ((b - a) || 1);
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const a = v(x, y), b = v(x + 1, y), e = v(x + 1, y + 1), f = v(x, y + 1), k = (a > 0.5) | (b > 0.5) << 1 | (e > 0.5) << 2 | (f > 0.5) << 3; if (k === 0 || k === 15) continue;
    const T = (y * W + x) * 2, L = T + 1, B = ((y + 1) * W + x) * 2, R = (y * W + x + 1) * 2 + 1;
    const go = (s, t) => { next.set(s, t); for (const i of [s, t]) if (!pt.has(i)) pt.set(i, i === T ? [x + mid(a, b), y] : i === B ? [x + mid(f, e), y + 1] : i === L ? [x, y + mid(a, f)] : [x + 1, y + mid(b, e)]); };
    ({ 1: () => go(L, T), 2: () => go(T, R), 4: () => go(R, B), 8: () => go(B, L), 3: () => go(L, R), 6: () => go(T, B), 12: () => go(R, L), 9: () => go(B, T), 14: () => go(T, L), 13: () => go(R, T), 11: () => go(B, R), 7: () => go(L, B), 5: () => { go(L, T); go(R, B); }, 10: () => { go(T, R); go(B, L); } })[k]();
  }
  const loops = []; while (next.size) { const s = next.keys().next().value, l = []; let i = s; while (next.has(i)) { l.push(pt.get(i)); const n = next.get(i); next.delete(i); i = n; } if (l.length > 8) loops.push(simplify(l, 0.22).map(([x, y]) => [(x - x0) / PX, (base - y) / PX])); }
  return outlines[ch] = loops.map(p => ({ p, area: p.reduce((s, q, i) => { const n = p[(i + 1) % p.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0) / 2 }));
}
/** A letter standing on y = 0, its left edge at x = 0. cap: height of a capital in world units. Groups: 0 faces, 1 sides. */
export function letterGeometry(ch, cap, deep, rich) {
  const k = cap / measure('H').cap, ls = outline(ch), shapes = ls.filter(l => l.area > 0).map(l => new THREE.Shape(l.p.map(([x, y]) => new THREE.Vector2(x * k, y * k))));
  if (!shapes.length) return null; const holes = ls.filter(l => l.area < 0); for (const h of holes) shapes[0].holes.push(new THREE.Path(h.p.map(([x, y]) => new THREE.Vector2(x * k, y * k))));
  const b = cap * 0.018, g = new THREE.ExtrudeGeometry(shapes, { depth: deep, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b * 0.6, bevelSegments: rich ? 2 : 1, curveSegments: 1 }); g.translate(0, 0, -deep / 2); return g;
}
