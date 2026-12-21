// Home screen: "his design desk, alive". Owned by Builder A (home.js + home.css).
// A dark 3D field where his work floats as objects in eight clusters around his name in particles.
// Pure helpers (layout, fan, die, tangram, band, sampling) are exported for the node harness.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { DATA, img } from './data.js';

/* ======================================================================
   PURE HELPERS (no DOM, no WebGL)
   ====================================================================== */
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const easeOut3 = t => 1 - Math.pow(1 - t, 3);
export const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeBack = t => { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export const CL_R = 2.9;          // cluster radius (world units, unscaled)
export const SCENE_IDS = ['screen', 'c2c', 'zod', 'ocs', 'ocsd', 'acm', 'dsp', 'logs'];

/** Safe screen insets (px) the field must keep clear: status bar, dock, side rails / top widgets. */
export function insets(W, H) {
  const portrait = W / H < 1.05;
  const compact = portrait || W <= 700 || H < 560;   // rails hidden, widgets in a row under the bar
  return {
    top: 44 + (compact ? 68 : 14),
    bottom: 64 + 22 + 8,
    left: compact ? 10 : (W >= 1100 ? 168 : 132),
    right: compact ? 10 : (W >= 1100 ? 250 : 214),
    portrait, compact, small: compact,
  };
}

/**
 * Field layout for a viewport. Camera starts at (0,0,camZ) looking down -z.
 * Returns cluster centres, a cluster scale, the name width/position in world units and the label offset.
 * Labels hang below each cluster centre (labelDrop), so the bottom margin makes room for them.
 */
export function layoutField(W, H, phone) {
  const fov = phone ? 50 : 42, camZ = 30;
  const ins = insets(W, H);
  const visH = 2 * camZ * Math.tan(fov * Math.PI / 360), k = visH / H, visW = visH * W / H;
  const xL = -visW / 2 + ins.left * k, xR = visW / 2 - ins.right * k;
  const yT = visH / 2 - ins.top * k, yB = -visH / 2 + ins.bottom * k;
  const cx = (xL + xR) / 2, w = xR - xL;
  const zs = [1.6, -2.2, 2.2, -1.4, 1.2, -2.4, 2.0, -1.8];
  const LH = 48 * k;                       // label height in world units at the z=0 plane
  let pts = [], s = 1, nameW, nameY, drop = CL_R * 0.62;
  for (let it = 0; it < 5; it++) {
    drop = CL_R * s * 0.62;
    const top = yT - CL_R * s * 0.82, bot = yB + drop + LH;
    if (!ins.portrait && !ins.compact) {
      // wide ellipse ring of eight stations around the name
      const cy = (top + bot) / 2, ry = (top - bot) / 2, rx = w / 2 - CL_R * s * 0.95;
      pts = [];
      for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry }); }
      s = Math.min(1, minDist(pts) / (2.15 * CL_R), ry / (1.05 * CL_R));
      nameW = Math.max(6, Math.min(2 * (rx * Math.cos(Math.PI / 8) - CL_R * s * 1.05), w * 0.5));
      nameY = cy;
    } else if (ins.portrait) {
      // two columns, four rows, the name across the middle band
      const fr = [0, 0.29, 0.71, 1], cols = [cx - w / 4, cx + w / 4];
      pts = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) pts.push({ x: cols[c], y: lerp(top, bot, fr[r]) });
      s = Math.min(0.92, minDist(pts) / (2.1 * CL_R), (w / 2) / (2.15 * CL_R));
      nameW = w * 0.86; nameY = (pts[2].y - drop - LH + pts[4].y + CL_R * s) / 2;
    } else {
      // short landscape: four columns, two rows, the name between them
      pts = [];
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) pts.push({ x: cx + (c - 1.5) * w / 4, y: r ? bot : top });
      s = Math.min(0.9, (w / 4) / (2.15 * CL_R), (top - bot + CL_R * s * 0.82 + drop + LH) / (4.4 * CL_R));
      nameW = w * 0.42; nameY = (top - drop - LH + bot + CL_R * s) / 2;
    }
  }
  if (!ins.portrait && !ins.compact) pts = orderReading(pts, cx, nameY);
  // keep each station where it was planned on screen, whatever its depth
  const centres = pts.map((p, i) => { const f = (camZ - zs[i]) / camZ; return { x: p.x * f, y: p.y * f, z: zs[i] }; });
  return { fov, camZ, centres, s, nameW, nameY, nameX: cx, visW, visH, k, ins, labelDrop: CL_R * s * 0.62 };
}
function minDist(pts) { let m = Infinity; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) m = Math.min(m, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)); return m; }
function orderReading(pts, cx, cy) {
  // start top-left, go clockwise
  return pts.map(p => ({ p, a: Math.atan2(-(p.y - cy), p.x - cx) })) // screen angle, y down
    .map(o => ({ p: o.p, a: (o.a + Math.PI * 2 + Math.PI * 0.75) % (Math.PI * 2) })) // rotate so top-left ~ 0
    .sort((a, b) => a.a - b.a).map(o => o.p);
}

/** Simple pinhole projection for the start camera (harness + label clamping math). */
export function projectStart(p, L, W, H) {
  const d = L.camZ - p.z; if (d <= 0.01) return null;
  const f = (H / 2) / Math.tan(L.fov * Math.PI / 360);
  return { x: W / 2 + p.x * f / d, y: H / 2 - p.y * f / d, scale: f / d };
}

/** Clamp a label (centre x, top y, width lw, height lh) into the safe rect. */
export function clampLabel(x, y, lw, lh, W, H, ins, pad = 8) {
  const minX = pad + lw / 2, maxX = W - pad - lw / 2;
  const minY = 44 + pad, maxY = H - (64 + 18) - lh;
  const cx = clamp(x, minX, maxX), cy = clamp(y, minY, maxY);
  return { x: cx, y: cy, edge: Math.abs(cx - x) > 1 || Math.abs(cy - y) > 1 };
}

/** Fanned stack: spread 0 = tight hand of cards, 1 = spread open. Returns local transforms. */
export function fanLayout(sizes, spread) {
  const n = sizes.length, out = [];
  const avgW = sizes.reduce((a, s) => a + s.w, 0) / Math.max(1, n);
  const step = lerp(avgW * 0.22, avgW * 0.78, spread);
  const ang = lerp(0.07, 0.16, spread);
  for (let i = 0; i < n; i++) {
    const c = i - (n - 1) / 2;
    out.push({
      x: c * step, y: -Math.abs(c) * lerp(0.05, 0.22, spread) + 0.15,
      z: -Math.abs(c) * 0.12 + (n - Math.abs(c)) * 0.02,
      rz: -c * ang, ry: c * lerp(0.03, 0.1, spread),
    });
  }
  return out;
}

/** Tangram: seven pieces of a unit square (classic split). */
export const TANGRAM = [
  [[0, 0], [1, 0], [.5, .5]],                    // large 1
  [[0, 0], [.5, .5], [0, 1]],                    // large 2
  [[1, .5], [1, 1], [.5, 1]],                    // medium
  [[1, 0], [1, .5], [.75, .25]],                 // small 1
  [[.5, .5], [.75, .25], [1, .5], [.75, .75]],   // square
  [[.5, .5], [.75, .75], [.25, .75]],            // small 2
  [[0, 1], [.25, .75], [.75, .75], [.5, 1]],     // parallelogram
];
export function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; }
export function polyCentroid(p) { let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } return [x / p.length, y / p.length]; }

/** Rubber band on one axis: returns [value, velocity]. */
export function band(v, vel, min, max, dt, held, k = 90, fr = 5.5) {
  if (!held) {
    const out = v < min || v > max;
    if (v < min) vel += (min - v) * k * dt;
    else if (v > max) vel += (max - v) * k * dt;
    vel *= Math.exp(-(out ? Math.max(fr * 1.8, 2.1 * Math.sqrt(k)) : fr) * dt);
    v += vel * dt;
  }
  return [v, vel];
}
/** Drag delta with resistance past the bounds. */
export function resist(v, d, min, max) { return (v + d < min && d < 0) || (v + d > max && d > 0) ? d * 0.32 : d; }

/** Die faces: BoxGeometry group order +x,-x,+y,-y,+z,-z. Opposite faces add to 7. */
export const DIE_FACES = [3, 4, 1, 6, 2, 5];
const FACE_N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
/** Which face points up for a rotation matrix (column-major 3x3 as array of 9 = THREE elements). */
export function upFace(m) {
  // world up dot each rotated face normal = m * n, take y component
  let best = -2, bi = 0;
  for (let i = 0; i < 6; i++) {
    const n = FACE_N[i];
    const y = m[1] * n[0] + m[4] * n[1] + m[7] * n[2];
    if (y > best) { best = y; bi = i; }
  }
  return { index: bi, value: DIE_FACES[bi], dot: best };
}
/** One physics step for the die centre (sphere approximation on a floor with walls). */
export function dieStep(s, dt, floorY, half, r) {
  const g = -18;
  s.vy += g * dt;
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
  let hit = false;
  if (s.y < floorY + r) {
    s.y = floorY + r;
    if (s.vy < 0) { s.vy = -s.vy * 0.34; if (Math.abs(s.vy) < 0.6) s.vy = 0; hit = true; }
    const f = Math.exp(-4.2 * dt); s.vx *= f; s.vz *= f;
  }
  for (const ax of ['x', 'z']) {
    const vk = 'v' + ax;
    if (s[ax] > half) { s[ax] = half; s[vk] = -Math.abs(s[vk]) * 0.5; hit = true; }
    if (s[ax] < -half) { s[ax] = -half; s[vk] = Math.abs(s[vk]) * 0.5; hit = true; }
  }
  if (s.y > floorY + 6) { s.y = floorY + 6; s.vy = Math.min(0, s.vy); }
  return hit;
}

/** Sample n points from an alpha mask (Uint8 RGBA). Returns Float32Array xyz in world units. */
export function sampleMask(data, w, h, n, worldW, rand, thick = 0.35) {
  const idx = [];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (data[(y * w + x) * 4 + 3] > 120) idx.push(y * w + x);
  const out = new Float32Array(n * 3);
  if (!idx.length) return out;
  const sc = worldW / w;
  for (let i = 0; i < n; i++) {
    const p = idx[(rand() * idx.length) | 0], px = p % w, py = (p / w) | 0;
    out[i * 3] = (px + rand() - w / 2) * sc;
    out[i * 3 + 1] = -(py + rand() - h / 2) * sc;
    out[i * 3 + 2] = (rand() - 0.5) * thick;
  }
  return out;
}

export function hexRGB(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

/** Kind of physical object a work becomes. */
export function kindOf(k, w) {
  const ar = w.w / w.h2;
  if (k === 'logs-jiya') return 'ereader';
  if (ar < 0.6 && w.w < 500) return 'phone';
  if (k.startsWith('reel') || k === 'z-aftermovie') return 'screen';
  if (ar > 1.3 && ar < 1.6 && w.w >= 1280) return 'panel';
  return 'print';
}
export function cardSize(kind, ar) {
  if (kind === 'phone') return { h: 2.35, w: 2.35 * ar };
  if (kind === 'ereader') return { h: 2.3, w: 2.3 * ar };
  if (kind === 'panel' || kind === 'screen') return { w: 3.0, h: 3.0 / ar };
  if (ar >= 1.2) return { w: 3.1, h: 3.1 / ar };
  return { h: 2.25, w: 2.25 * ar };
}

/* ----------------------------------------------------------------------
   THE GATHERING CLOUD (my own take on gather.be-of-dao.com's sand cloud)
   Every name point also has a place in a project's key image. A drift line
   crosses the cloud, points on the fading side blow off like sand, hang,
   then gather into the next picture (swarm) or the picture melts down into
   the next one (melt). All of the motion runs in the vertex shader; these
   helpers prepare the targets and mirror the shader for the node harness.
   ---------------------------------------------------------------------- */

/** OKLCH -> sRGB (0..1, clamped). */
export function oklchToSRGB(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  return lin.map(v => { v = clamp(v, 0, 1); return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; });
}
/** The point lights. */
export const LIGHTS = [
  { n: 'Bone', l: 0.93, c: 0.022, h: 85 },
  { n: 'Ice', l: 0.88, c: 0.07, h: 228 },
  { n: 'Amber', l: 0.83, c: 0.15, h: 72 },
  { n: 'Ember', l: 0.7, c: 0.19, h: 36 },
  { n: 'Jade', l: 0.79, c: 0.13, h: 166 },
  { n: 'Violet', l: 0.72, c: 0.16, h: 302 },
];
export const lightCSS = L0 => `oklch(${L0.l} ${L0.c} ${L0.h})`;

/** How the sand travels into (or out of) a project's picture. Melt for the two projects built from pieces that slide into place and page refreshes. */
export const MELT = new Set(['ocsd', 'logs']);
export function travelOf(fromId, toId) { const id = toId || fromId; return id && MELT.has(id) ? 'melt' : 'swarm'; }

/** Timings (seconds). blow = drift line crossing, splash = kick, hang, gather = line crossing back, land. */
export function cloudParams(mode, snap = 0.5) {
  if (mode === 'melt') return { blow: 0.45, splash: 0.42, hang: 0.1, gather: 0.42, land: 0.42, kick: 1, melt: 1 };
  return { blow: 0.36, splash: lerp(0.5, 0.16, snap), hang: 0.16, gather: 0.44, land: 0.34, kick: lerp(0.85, 1.25, snap), melt: 0 };
}
export const JIT = 0.08;
/** Before this time no point has started towards the new picture, so the target can still change without a jump. */
export const cloudSafe = P => P.blow + P.splash + JIT;
export const cloudTotal = P => cloudSafe(P) + P.hang + P.gather + JIT + P.land;

/** Tones of an RGBA image, levelled to 0..1. When the paper is light the tones are inverted (negative), so ink becomes light on the dark field. */
export function toneMap(data, w, h) {
  const n = w * h, lum = new Float32Array(n), hist = new Uint32Array(256);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3] / 255;
    const l = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255 * a;
    lum[i] = l; sum += l;
  }
  const neg = sum / n > 0.5;
  for (let i = 0; i < n; i++) { if (neg) lum[i] = 1 - lum[i]; hist[Math.min(255, (lum[i] * 255) | 0)]++; }
  const pct = q => { let acc = 0; const lim = q * n; for (let b = 0; b < 256; b++) { acc += hist[b]; if (acc >= lim) return b / 255; } return 1; };
  const lo = pct(0.01); let hi = pct(0.995); if (hi - lo < 0.05) hi = lo + 0.05;
  for (let i = 0; i < n; i++) lum[i] = clamp((lum[i] - lo) / (hi - lo), 0, 1);
  return { tone: lum, w, h, neg };
}

/**
 * Sample n points on a tone map: more points on lighter tones, so the points sit on the picture's tones.
 * The picture fills a boxW x boxH box centred at 0; depth comes from brightness (light comes forward).
 * Returns Float32Array n*4: x, y, z, tone.
 */
export function samplePicture(tm, n, boxW, boxH, depth, rand) {
  const { tone, w, h } = tm, N = w * h, cdf = new Float32Array(N);
  let acc = 0;
  for (let i = 0; i < N; i++) { const t = tone[i]; acc += 0.012 + t * Math.sqrt(t); cdf[i] = acc; }
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const u = rand() * acc; let lo = 0, hi = N - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m; }
    const px = lo % w, py = (lo / w) | 0, t = tone[lo];
    out[i * 4] = ((px + rand()) / w - 0.5) * boxW;
    out[i * 4 + 1] = -((py + rand()) / h - 0.5) * boxH;
    out[i * 4 + 2] = (t - 0.5) * depth + (rand() - 0.5) * depth * 0.18;
    out[i * 4 + 3] = t;
  }
  return out;
}

/** A sparse set of tracker points: the lightest sampled point in each cell of a cols x rows grid, then `count` of them. Returns point indices. */
export function pickTrackers(arr, count, boxW, boxH, rand, cols = 7, rows = 5) {
  const n = arr.length / 4, best = new Int32Array(cols * rows).fill(-1), bt = new Float32Array(cols * rows);
  const tries = Math.min(n, 6000);
  for (let k = 0; k < tries; k++) {
    const i = (rand() * n) | 0, t = arr[i * 4 + 3]; if (t < 0.55) continue;
    const gx = clamp(Math.floor((arr[i * 4] / boxW + 0.5) * cols), 0, cols - 1), gy = clamp(Math.floor((0.5 - arr[i * 4 + 1] / boxH) * rows), 0, rows - 1), g = gy * cols + gx;
    const sc = t + rand() * 0.15;
    if (sc > bt[g]) { bt[g] = sc; best[g] = i; }
  }
  const got = [...best].filter(i => i >= 0);
  for (let i = got.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [got[i], got[j]] = [got[j], got[i]]; }
  return got.slice(0, count);
}

/** Thin links between near trackers: each joins its nearest one or two within maxD. pts = [[x,y],...]. Returns [[a,b],...] without repeats. */
export function linkPairs(pts, maxD, maxPer = 2) {
  const seen = new Set(), out = [];
  pts.forEach((p, a) => {
    pts.map((q, b) => ({ b, d: Math.hypot(p[0] - q[0], p[1] - q[1]) })).filter(o => o.b !== a && o.d <= maxD).sort((x, y) => x.d - y.d).slice(0, maxPer)
      .forEach(({ b }) => { const k = a < b ? a + ':' + b : b + ':' + a; if (!seen.has(k)) { seen.add(k); out.push(a < b ? [a, b] : [b, a]); } });
  });
  return out;
}

/**
 * Where a picture of aspect ar can stand in the middle of the field (z = 0 plane), clear of the clusters on wide screens.
 * On compact screens the clusters around it dim while a picture shows, so it takes the name's width instead.
 */
export function pictureBox(L, ar) {
  const { camZ, visW, visH, k, ins } = L;
  const cx = L.nameX, cy0 = L.nameY;
  const xL = -visW / 2 + ins.left * k, xR = visW / 2 - ins.right * k, yT = visH / 2 - ins.top * k, yB = -visH / 2 + ins.bottom * k;
  if (ins.compact) {
    // in front of the dimmed clusters (z), scaled so it still looks the planned size
    const z = 3, f = (camZ - z) / camZ, w = Math.min(L.nameW * 0.96, ar * (yT - yB) * (ins.portrait ? 0.42 : 0.72), xR - xL) * f;
    return { x: cx * f, y: cy0 * f, z, w, h: w / ar };
  }
  const obs = L.centres.map(c => { const f = camZ / (camZ - c.z); return { x: c.x * f, y: c.y * f, r: CL_R * L.s * 0.7 * f }; });
  // the labels under each cluster (about 160px wide, 48px tall) and room for the marks and the frame name around the picture
  const labs = L.centres.map(c => { const f = camZ / (camZ - c.z), x = c.x * f, y = (c.y - L.labelDrop) * f; return { x0: x - 84 * k, x1: x + 84 * k, y0: y - 50 * k, y1: y + 2 * k }; });
  const m = 26 * k, mt = 34 * k;
  const fits = (h, cy) => {
    const w = ar * h, x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
    if (x0 < xL || x1 > xR || y1 > yT || y0 < yB) return false;
    for (const o of obs) { const dx = Math.max(x0 - o.x, 0, o.x - x1), dy = Math.max(y0 - o.y, 0, o.y - y1); if (dx * dx + dy * dy < o.r * o.r) return false; }
    for (const r of labs) if (x0 - m < r.x1 && r.x0 < x1 + m && y0 - m < r.y1 && r.y0 < y1 + mt) return false;
    return true;
  };
  // the biggest picture over a few heights around the name's line (it may sit a little lower or higher where there is room)
  let best = { h: 0, y: L.nameY };
  for (let j = -6; j <= 6; j++) {
    const cy = L.nameY + j * (yT - yB) * 0.025;
    let lo = 0, hi = visH;
    for (let i = 0; i < 24; i++) { const mm = (lo + hi) / 2; if (fits(mm, cy)) lo = mm; else hi = mm; }
    if (lo > best.h * 1.02 || (lo >= best.h * 0.98 && Math.abs(cy - L.nameY) < Math.abs(best.y - L.nameY) && lo >= best.h)) best = { h: lo, y: cy };
  }
  return { x: cx, y: best.y, z: 0, w: ar * best.h, h: best.h };
}

/** Wind (drift) direction in world xy from a screen-space pointer velocity (px/s, y down), or a fallback direction. */
export function windFrom(vx, vy, fb = [1, 0]) {
  const s = Math.hypot(vx, vy);
  if (s < 140) { const l = Math.hypot(fb[0], fb[1]) || 1; return [fb[0] / l, fb[1] / l]; }
  return [vx / s, -vy / s];
}

const fract = x => x - Math.floor(x);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/**
 * JS mirror of the cloud's vertex shader (for the node harness and previews; the browser does this on the GPU).
 * A, B: [x,y,z,tone] in field space; seed: [x,y]; U: uniforms { t, P (cloudParams), wind, boxC, boxR, far, time }.
 * Returns [x, y, z, tone, air, fade].
 */
export function sandAt(A, B, seed, U) {
  const P = U.P, W = U.wind, Pp = [-W[1], W[0]];
  const h1 = fract(seed[0] * 7.31 + seed[1] * 3.17), h2 = fract(seed[0] * 13.7 + seed[1] * 5.3), h3 = fract(seed[0] * 3.9 + seed[1] * 11.1);
  const j = seed[1] * JIT;
  let dA, dB;
  if (P.melt) {
    dA = fract(Math.sin(Math.floor((A[0] - U.boxC[0]) * 2.2) * 12.9898) * 43758.55);
    dB = fract(Math.sin(Math.floor((B[0] - U.boxC[0]) * 2.2) * 78.233) * 43758.55);
  } else {
    dA = clamp(((A[0] - U.boxC[0]) * W[0] + (A[1] - U.boxC[1]) * W[1]) / U.boxR * 0.5 + 0.5, 0, 1);
    dB = 1 - clamp(((B[0] - U.boxC[0]) * W[0] + (B[1] - U.boxC[1]) * W[1]) / U.boxR * 0.5 + 0.5, 0, 1);
  }
  const t0 = dA * P.blow + j, lin = clamp((U.t - t0) / P.splash, 0, 1);
  const sOut = P.melt ? lin * lin : 1 - Math.pow(1 - lin, 3);
  const hang = P.blow + P.splash + JIT, tIn = hang + P.hang + dB * P.gather + j;
  const sIn = Math.pow(1 - clamp((U.t - tIn) / P.land, 0, 1), 3);
  const g = sstep(hang, tIn, U.t);
  let oO, oI;
  if (P.melt) {
    const yA = clamp((A[1] - U.boxC[1]) / U.boxR * 0.5 + 0.5, 0, 1), yB = clamp((B[1] - U.boxC[1]) / U.boxR * 0.5 + 0.5, 0, 1);
    oO = [(h2 - 0.5) * 0.12, -U.far * (0.55 + 0.9 * (1 - yA)) * (0.7 + 0.6 * h1), (h3 - 0.5) * 0.2];
    oI = [(h3 - 0.5) * 0.12, U.far * (0.4 + 0.9 * yB) * (0.7 + 0.6 * h2), 0];
  } else {
    const far = U.far * (0.45 + 0.8 * h1);
    oO = [W[0] * far * P.kick + Pp[0] * (h2 - 0.5) * U.far * 0.7, W[1] * far * P.kick + Pp[1] * (h2 - 0.5) * U.far * 0.7, (h3 - 0.5) * U.far * 0.6];
    oI = [W[0] * far * 1.15 + Pp[0] * (h3 - 0.5) * U.far * 0.8, W[1] * far * 1.15 + Pp[1] * (h3 - 0.5) * U.far * 0.8, (h2 - 0.5) * U.far * 0.6];
  }
  const air = lerp(sOut, sIn, g), arc = Math.sin(g * Math.PI) * (1 - P.melt);
  const out = [0, 1, 2].map(i => lerp(A[i] + oO[i] * sOut, B[i] + oI[i] * sIn, g));
  out[0] += Pp[0] * arc * (h1 - 0.5) * U.far * 1.2; out[1] += Pp[1] * arc * (h1 - 0.5) * U.far * 1.2; out[2] += arc * (h2 - 0.5) * U.far * 0.8;
  const wob = 0.3 * air * (1 - P.melt), tm = U.time || 0;
  out[0] += Math.sin(tm * 1.7 + h1 * 40) * wob; out[1] += Math.cos(tm * 1.3 + h2 * 50) * wob; out[2] += Math.sin(tm * 1.1 + h3 * 30) * wob;
  return [out[0], out[1], out[2], lerp(A[3], B[3], g), air, P.melt ? 1 - 0.95 * air : 1 - 0.35 * air];
}

/* ======================================================================
   RUNTIME (browser only)
   ====================================================================== */
if (typeof window !== 'undefined' && window.APP && document.getElementById('home')) boot();

function boot() {
  const APP = window.APP;
  const RM = APP.RM;
  const homeEl = document.getElementById('home');
  const stage = document.getElementById('home-stage');
  const appsEl = document.getElementById('home-apps');
  const phoneQ = matchMedia('(pointer: coarse), (max-width: 900px)');
  const PHONE = phoneQ.matches;
  const FINE = matchMedia('(pointer: fine)').matches && !PHONE;
  const scenes = DATA.scenes;

  /* ---------- renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.setClearColor(0x0e0e11, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  stage.appendChild(canvas);
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0e0e11, 34, 78);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xf2f0ff, 0x1a1820, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-6, 10, 12); scene.add(sun);

  const field = new THREE.Group(); scene.add(field);

  let W = innerWidth, H = innerHeight, L = layoutField(W, H, PHONE);

  /* ---------- shared shader bits ---------- */
  const FIGMA = new THREE.Color('#0d99ff');
  const T = { time: { value: 0 } };
  const faceVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
  const faceFS = `
    uniform sampler2D map; uniform float uHas, uHover, uAspect, uTime, uOn, uDim, uCorner, uCrt;
    uniform vec3 uC0, uC1, uBlue; uniform vec2 uTexel, uPtr, uPtr2; uniform vec4 uWin;
    varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
    vec3 tex(vec2 uv){ return texture2D(map, uWin.xy + uv * uWin.zw).rgb; }
    void main(){
      vec2 uv = vUv;
      vec2 a = vec2(uAspect, 1.);
      vec2 q = abs(uv - .5) * a; vec2 hb = a * .5 - uCorner;
      if (length(max(q - hb, 0.)) - uCorner > 0.) discard;
      vec3 col = uHas > .5 ? tex(uv) : mix(uC1, uC0, uv.y);
      if (uHover > .002 && uHas > .5) {
        vec2 p = (uv - uPtr) * a, p2 = (uv - uPtr2) * a;
        float ang = atan(p.y, p.x);
        float r1 = .17 * uHover * (1. + .1 * sin(ang * 3. + uTime * 2.2) + .06 * sin(ang * 5. - uTime * 3.1));
        float r2 = .11 * uHover;
        float f = r1 * r1 / (dot(p, p) + 1e-5) + r2 * r2 / (dot(p2, p2) + 1e-5);
        float inside = smoothstep(.92, 1.08, f);
        vec2 e = uTexel * 1.6;
        float tl = lum(tex(uv + e * vec2(-1., 1.))), tc = lum(tex(uv + e * vec2(0., 1.))), tr = lum(tex(uv + e * vec2(1., 1.)));
        float ml = lum(tex(uv + e * vec2(-1., 0.))), mr = lum(tex(uv + e * vec2(1., 0.)));
        float bl = lum(tex(uv + e * vec2(-1., -1.))), bc = lum(tex(uv + e * vec2(0., -1.))), br = lum(tex(uv + e * vec2(1., -1.)));
        float gx = (tr + 2. * mr + br) - (tl + 2. * ml + bl), gy = (tl + 2. * tc + tr) - (bl + 2. * bc + br);
        float edge = smoothstep(.08, .45, length(vec2(gx, gy)));
        vec3 wire = mix(vec3(.012, .02, .045), uBlue, edge);
        col = mix(col, wire, inside);
        float rim = smoothstep(.75, .95, f) - smoothstep(.98, 1.25, f);
        col = mix(col, uBlue, clamp(rim, 0., 1.) * .9 * uHover);
      }
      if (uCrt > .5 && uOn < 1.) {
        float w = smoothstep(0., .35, uOn), h = smoothstep(.3, 1., uOn);
        float vis = step(abs(uv.x - .5), w * .5) * step(abs(uv.y - .5), max(h * .5, .004));
        col = col * vis + vis * (1. - h) * vec3(.85, .9, 1.);
      }
      col *= uDim;
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`;
  function faceMat(o) {
    return new THREE.ShaderMaterial({
      vertexShader: faceVS, fragmentShader: faceFS,
      uniforms: {
        map: { value: null }, uHas: { value: 0 }, uHover: { value: 0 }, uAspect: { value: o.aspect }, uTime: T.time,
        uOn: { value: 1 }, uDim: { value: 1 }, uCorner: { value: o.corner || 0 }, uCrt: { value: o.crt ? 1 : 0 },
        uC0: { value: new THREE.Color(o.c0) }, uC1: { value: new THREE.Color(o.c1) }, uBlue: { value: FIGMA },
        uTexel: { value: new THREE.Vector2(1 / 1000, 1 / 1000) }, uPtr: { value: new THREE.Vector2(.5, .5) }, uPtr2: { value: new THREE.Vector2(.5, .5) },
        uWin: { value: new THREE.Vector4(0, 0, 1, 1) },
      },
    });
  }
  // engraved stone (ACM)
  const stoneFS = `
    uniform sampler2D map; uniform float uHas, uDim; uniform vec3 uStone, uInk; uniform vec2 uTexel; varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    void main(){
      vec3 col = uStone;
      if (uHas > .5) {
        float l0 = lum(texture2D(map, vUv).rgb), l1 = lum(texture2D(map, vUv + uTexel * vec2(1.4, -1.4)).rgb);
        float i0 = 1. - smoothstep(.28, .6, l0), i1 = 1. - smoothstep(.28, .6, l1);
        col = mix(uStone, uInk, i0 * .92) + (i1 - i0) * .16;
      }
      col *= .93 + .07 * hash(floor(vUv * 220.));
      gl_FragColor = vec4(col * uDim, 1.);
      #include <colorspace_fragment>
    }`;

  /* ---------- texture loading (lazy, per cluster) ---------- */
  const loader = new THREE.TextureLoader();
  function prepTex(t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
  const imgCache = {}, texCache = {};
  // phones: cap card textures at 1024px on the long side (a card never fills more than ~600 device px there), so ~20 textures fit mid-phone GPU memory
  const TEX_CAP = PHONE ? 1024 : 2048;
  function shrink(t) {
    const im = t.image, s = im && im.width ? Math.min(1, TEX_CAP / Math.max(im.width, im.height)) : 1;
    if (s < 1) { const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; }
    return t;
  }
  function texFor(key) { return texCache[key] || (texCache[key] = loader.loadAsync(img(key)).then(shrink).then(prepTex)); }
  function loadImage(src) {
    if (!imgCache[src]) imgCache[src] = new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
    return imgCache[src];
  }
  function cropTex(src, [x, y, w, h], scale = 2) {
    return loadImage(src).then(im => {
      const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, w * scale, h * scale);
      return prepTex(new THREE.CanvasTexture(c));
    });
  }

  /* ---------- shared geometries ---------- */
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  const geoCache = {};
  function rbox(w, h, d, r) {
    const key = [w, h, d, r].map(v => v.toFixed(3)).join();
    return geoCache[key] || (geoCache[key] = new RoundedBoxGeometry(w, h, d, 3, r));
  }

  /* ======================================================================
     CLUSTERS
     ====================================================================== */
  const clusters = [];
  const faces = [];         // pickable card faces
  const pickables = [];     // everything raycastable (faces + motifs)
  const spheres = [];       // one invisible hit sphere per cluster
  const hitGeo = new THREE.SphereGeometry(CL_R * 0.92, 16, 12), hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const maxCards = PHONE ? 3 : 5;

  function mkCard(c, key, i) {
    const w = DATA.works[key], ar = w.w / w.h2, kind = kindOf(key, w), sz = cardSize(kind, ar);
    const pal = c.scene.pal;
    const g = new THREE.Group();
    let body, bm, faceZ, corner = 0, m = { x: 0.06, y: 0.06, yb: 0.06, d: 0.03, r: 0.03, col: '#efeeea' };
    if (kind === 'phone') m = { x: 0.08, y: 0.08, yb: 0.08, d: 0.12, r: 0.26, col: '#141418' }, corner = 0.2;
    else if (kind === 'ereader') m = { x: 0.16, y: 0.16, yb: 0.42, d: 0.12, r: 0.14, col: '#2a2a2c' };
    else if (kind === 'panel') m = { x: 0.07, y: 0.07, yb: 0.07, d: 0.06, r: 0.06, col: '#1c1c21' };
    else if (kind === 'screen') m = { x: 0.08, y: 0.08, yb: 0.08, d: 0.08, r: 0.07, col: '#121216' };
    const bw = sz.w + m.x * 2, bh = sz.h + m.y + m.yb;
    bm = new THREE.MeshStandardMaterial({ color: m.col, roughness: kind === 'print' ? 0.9 : 0.45, metalness: kind === 'phone' ? 0.3 : 0.05 });
    body = new THREE.Mesh(rbox(bw, bh, m.d, m.r), bm);
    body.position.y = (m.yb - m.y) / 2;
    g.add(body);
    const fm = faceMat({ aspect: ar, corner: corner / sz.h, crt: kind === 'screen' || kind === 'panel', c0: pal[0], c1: pal[1] });
    const face = new THREE.Mesh(unitPlane, fm);
    face.scale.set(sz.w, sz.h, 1); faceZ = m.d / 2 + 0.002; face.position.z = faceZ;
    face.userData = { card: true, key, cluster: c, w: sz.w, h: sz.h };
    g.add(face);
    c.mats.push(bm); c.smats.push(fm);
    faces.push(face); pickables.push(face);
    c.root.add(g);
    return { g, face, key, kind, size: { w: bw, h: bh }, hover: 0, ptr: new THREE.Vector2(.5, .5), ptr2: new THREE.Vector2(.5, .5), seed: i * 1.7 + c.i, loaded: false };
  }

  function buildCluster(sc, i) {
    const c = { scene: sc, id: sc.id, i, root: new THREE.Group(), base: new THREE.Vector3(), mats: [], smats: [], cards: [], focus: 0, dim: 1, appear: 0, loaded: false, motif: {}, update: null, tap: null };
    c.root.userData.cluster = c;
    const keys = sc.order.slice(0, maxCards);
    c.cards = keys.map((k, j) => mkCard(c, k, j));
    c.cardsY = 0.25;
    field.add(c.root);
    const B = MOTIFS[sc.id]; if (B) B(c);
    // invisible hit sphere so the whole cluster responds to hover and taps
    const hs = new THREE.Mesh(hitGeo, hitMat); hs.userData.motif = c; c.root.add(hs); spheres.push(hs);
    return c;
  }

  function regMat(c, m) { if (m.uniforms) c.smats.push(m); else c.mats.push(m); return m; }
  function std(c, color, o = {}) { return regMat(c, new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...o })); }
  function basic(c, color, o = {}) { return regMat(c, new THREE.MeshBasicMaterial({ color, ...o })); }

  /* ---------- motifs per project ---------- */
  const MOTIFS = {
    // Instagram: film frames cut from his two reels orbit the screens
    screen(c) {
      const n = PHONE ? 6 : 10, frames = [];
      const mats = ['reel1-a', 'reel2-a'].map(k => { const m = faceMat({ aspect: 1, c0: c.scene.pal[0], c1: c.scene.pal[1] }); m.userData.key = k; regMat(c, m); return m; });
      for (let i = 0; i < n; i++) {
        const src = mats[i % 2];
        const m = src.clone(); m.uniforms.uTime = T.time; m.userData.key = src.userData.key;
        const u = (i * 0.37) % 0.7, v = (i * 0.23) % 0.5;
        m.uniforms.uWin.value.set(u, v, 0.3, 0.5);
        const ar = (0.3 * 1106) / (0.5 * 586); m.uniforms.uAspect.value = ar;
        regMat(c, m);
        const mesh = new THREE.Mesh(unitPlane, m); mesh.scale.set(0.62 * ar, 0.62, 1);
        frames.push({ mesh, a: i / n * Math.PI * 2, r: 3.1 + (i % 3) * 0.35, y: ((i * 7) % 5 - 2) * 0.32, sp: 0.07 + (i % 4) * 0.015 });
        c.root.add(mesh);
      }
      c.motif.frames = frames;
      c.load = async () => {
        for (const k of ['reel1-a', 'reel2-a']) {
          const t = await texFor(k);
          for (const f of frames) if (f.mesh.material.userData.key === k) { f.mesh.material.uniforms.map.value = t; f.mesh.material.uniforms.uHas.value = 1; }
        }
      };
      c.update = (t) => { for (const f of frames) { const a = f.a + t * f.sp; f.mesh.position.set(Math.cos(a) * f.r, f.y + Math.sin(t * .4 + f.a) * .15, Math.sin(a) * f.r * 0.55 - 0.6); f.mesh.lookAt(camera.position); } };
    },

    // Code2Create: petals, paper lanterns, twinkling stars, a shooting star now and then
    c2c(c) {
      // petals
      const ps = new THREE.Shape(); ps.moveTo(0, -0.5); ps.bezierCurveTo(0.42, -0.25, 0.36, 0.32, 0.1, 0.5); ps.lineTo(0, 0.38); ps.lineTo(-0.1, 0.5); ps.bezierCurveTo(-0.36, 0.32, -0.42, -0.25, 0, -0.5);
      const pg = new THREE.ShapeGeometry(ps, 6);
      const np = PHONE ? 18 : 46;
      const pm = basic(c, 0xffffff, { side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
      const petals = new THREE.InstancedMesh(pg, pm, np);
      const pcol = ['#E38AAB', '#F2B8CC', '#B44E75', '#F7D3DF'].map(h => new THREE.Color(h));
      const pd = [];
      const R = rng(7);
      for (let i = 0; i < np; i++) { petals.setColorAt(i, pcol[i % 4]); pd.push({ x: (R() - .5) * 7, y: R() * 8 - 4, z: (R() - .5) * 4, s: 0.12 + R() * 0.1, sp: 0.35 + R() * 0.35, ph: R() * 6.28, rx: R() * 3, ry: R() * 3 }); }
      c.root.add(petals);
      // lanterns
      const prof = []; for (let k = 0; k <= 14; k++) { const t = k / 14; prof.push(new THREE.Vector2(0.06 + Math.sin(t * Math.PI) * 0.36, (t - .5) * 0.82)); }
      const lg = new THREE.LatheGeometry(prof, 18);
      const lanterns = [];
      const nl = PHONE ? 2 : 4;
      const lpos = [[-2.7, 1.9, -0.6], [2.6, 2.3, -0.9], [-2.1, -1.9, -1.2], [2.9, -0.6, -0.3]];
      for (let i = 0; i < nl; i++) {
        const m = std(c, i % 2 ? '#E38AAB' : '#F2B8CC', { emissive: new THREE.Color(i % 2 ? '#B44E75' : '#E38AAB'), emissiveIntensity: 0.85, roughness: 0.9, side: THREE.DoubleSide });
        const l = new THREE.Mesh(lg, m); l.scale.setScalar(0.85 + (i % 2) * 0.2);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), std(c, '#2a1520'));
        cap.position.y = 0.44; l.add(cap); const cap2 = cap.clone(); cap2.position.y = -0.44; l.add(cap2);
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 3, 4), basic(c, '#6A4359')); str.position.y = 1.95; l.add(str);
        l.position.fromArray(lpos[i]); l.userData.base = l.position.clone();
        c.root.add(l); lanterns.push(l); pickables.push(l); l.userData.motif = c;
      }
      // stars
      const ns = PHONE ? 140 : 420, sp = new Float32Array(ns * 3), sa = new Float32Array(ns);
      for (let i = 0; i < ns; i++) { const r = 3.2 + R() * 3.2, a = R() * 6.28, b = (R() - .5) * 2.2; sp.set([Math.cos(a) * r, b * 2.2, Math.sin(a) * r * 0.6 - 1.5], i * 3); sa[i] = R(); }
      const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sgeo.setAttribute('aR', new THREE.BufferAttribute(sa, 1));
      const smat = regMat(c, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uTime: T.time, uDim: { value: 1 }, uPx: { value: 1 } },
        vertexShader: `attribute float aR; uniform float uTime, uPx; varying float vT;
          void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vT = pow(.5+.5*sin(uTime*(1.2+aR*2.5)+aR*40.), 3.);
          gl_PointSize = uPx*(1.4+aR*2.2)*(1.+vT*.8)*24./max(-mv.z,1.); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform float uDim; varying float vT; void main(){ vec2 p = gl_PointCoord-.5; float d = length(p);
          float a = smoothstep(.5,.0,d) * (.25+.75*vT); a += smoothstep(.06,.0,abs(p.x))*smoothstep(.5,.0,abs(p.y))*vT*.5 + smoothstep(.06,.0,abs(p.y))*smoothstep(.5,.0,abs(p.x))*vT*.5;
          gl_FragColor = vec4(vec3(1.,.93,.96)*uDim, a); }`,
      }));
      const stars = new THREE.Points(sgeo, smat); c.root.add(stars); c.starMat = smat;
      // shooting star: a streak plane with gradient alpha
      const shm = regMat(c, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uA: { value: 0 }, uDim: { value: 1 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float uA, uDim; varying vec2 vUv; void main(){ float a = pow(vUv.x, 3.) * (1.-abs(vUv.y-.5)*2.) * uA; gl_FragColor = vec4(vec3(1.,.95,.97)*uDim, a); }`,
      }));
      const shoot = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.035), shm); shoot.visible = false; c.root.add(shoot);
      let next = 2.5 + R() * 4, st = -1;
      c.motif.shoot = () => { st = 0; shoot.visible = true; shoot.position.set(-1 + R() * 3, 2.4 + R(), -1.6); shoot.rotation.z = -0.5 - R() * 0.3; };
      const dummy = new THREE.Object3D();
      c.update = (t, dt) => {
        for (let i = 0; i < np; i++) {
          const p = pd[i]; p.y -= p.sp * dt; if (p.y < -4) { p.y = 4; p.x = (R() - .5) * 7; }
          dummy.position.set(p.x + Math.sin(t * .8 + p.ph) * 0.5, p.y, p.z + Math.cos(t * .6 + p.ph) * 0.3);
          dummy.rotation.set(p.rx + t * 1.3, p.ry + t * 0.9, Math.sin(t + p.ph)); dummy.scale.setScalar(p.s); dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix);
        }
        petals.instanceMatrix.needsUpdate = true;
        for (const l of lanterns) { const b = l.userData.base; l.position.y = b.y + Math.sin(t * .7 + b.x) * 0.12; l.rotation.z = Math.sin(t * .6 + b.x) * 0.05; l.rotation.y = t * 0.2; }
        if (st < 0) { next -= dt; if (next < 0) { c.motif.shoot(); next = 6 + R() * 6; } }
        else { st += dt / 0.9; shoot.position.x += dt * 5.2 * Math.cos(shoot.rotation.z); shoot.position.y += dt * 5.2 * Math.sin(shoot.rotation.z); shm.uniforms.uA.value = Math.sin(Math.min(st, 1) * Math.PI); if (st >= 1) { st = -1; shoot.visible = false; } }
      };
      c.tap = () => c.motif.shoot();
    },

    // z0d1ak: bubbles that burst on tap, a small school of fish that scatter, one fish with an eye that follows you
    zod(c) {
      const R = rng(11);
      const nb = PHONE ? 16 : 40;
      const bm = regMat(c, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uDim: { value: 1 } },
        vertexShader: `attribute float aPop; varying float vF; varying float vP; void main(){ vec4 mv = modelViewMatrix*instanceMatrix*vec4(position,1.); vec3 n = normalize(normalMatrix*mat3(instanceMatrix)*normal); vF = 1.-abs(dot(n, normalize(-mv.xyz))); vP = aPop; gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform float uDim; varying float vF; varying float vP; void main(){ float a = pow(vF, 2.5)*.85 + .04; a *= 1.-vP; gl_FragColor = vec4(mix(vec3(.53,.79,.91), vec3(.95,1.,1.), vF)*uDim, a); }`,
      }));
      const bgeo = new THREE.IcosahedronGeometry(1, 2);
      const pop = new Float32Array(nb); bgeo.setAttribute('aPop', new THREE.InstancedBufferAttribute(pop, 1));
      const bubbles = new THREE.InstancedMesh(bgeo, bm, nb);
      const bd = []; for (let i = 0; i < nb; i++) bd.push({ x: (R() - .5) * 6, y: R() * 7 - 3.5, z: (R() - .5) * 3, s: 0.05 + R() * 0.12, sp: 0.4 + R() * 0.5, ph: R() * 6, pop: 0 });
      c.root.add(bubbles); bubbles.userData.motif = c; pickables.push(bubbles);
      // fish
      const fs = new THREE.Shape(); fs.moveTo(0.5, 0); fs.bezierCurveTo(0.3, 0.26, -0.15, 0.24, -0.32, 0.02); fs.lineTo(-0.55, 0.2); fs.lineTo(-0.5, 0); fs.lineTo(-0.55, -0.2); fs.lineTo(-0.32, -0.02); fs.bezierCurveTo(-0.15, -0.24, 0.3, -0.26, 0.5, 0);
      const fg = new THREE.ExtrudeGeometry(fs, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 8 }); fg.center();
      const nf = PHONE ? 6 : 14;
      const fm = std(c, '#ffffff', { roughness: 0.5 });
      const fish = new THREE.InstancedMesh(fg, fm, nf);
      const fcol = ['#87C9E7', '#2395C7', '#D6D1C6', '#005A7D'].map(h => new THREE.Color(h));
      const fd = []; for (let i = 0; i < nf; i++) { fish.setColorAt(i, fcol[i % 4]); fd.push({ p: new THREE.Vector3((R() - .5) * 6, (R() - .5) * 4, R()), v: new THREE.Vector3(), a: R() * 6.28, r: 2.9 + R() * 1.2, h: (R() - .5) * 3.6, sp: (0.25 + R() * 0.2) * (i % 3 ? 1 : -1), s: 0.32 + R() * 0.18, scat: 0 }); }
      c.root.add(fish);
      // the lead fish with an eye that follows the pointer
      const lead = new THREE.Group();
      const lb = new THREE.Mesh(fg, std(c, '#2395C7')); lb.scale.setScalar(1); lead.add(lb);
      const eyeW = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), basic(c, '#f4f2ec')); eyeW.position.set(0.25, 0.05, 0.08); lead.add(eyeW);
      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.036, 16), basic(c, '#06121c')); pupil.position.set(0.25, 0.05, 0.085); lead.add(pupil);
      lead.scale.setScalar(1.25); c.root.add(lead);
      const leadD = { p: new THREE.Vector3(2.2, 1.6, 0.8), v: new THREE.Vector3(), a: 0.8, r: 3.3, h: 1.4, sp: 0.18, scat: 0 };
      c.motif.eye = { lead, pupil, eyeW };
      const dummy = new THREE.Object3D(), tmp = new THREE.Vector3(), tgt = new THREE.Vector3();
      function steer(f, t, dt) {
        const a = f.a + t * f.sp;
        tgt.set(Math.cos(a) * f.r, f.h + Math.sin(t * .5 + f.a) * 0.4, Math.sin(a) * f.r * 0.5 + 0.3);
        tmp.copy(tgt).sub(f.p).multiplyScalar(1.6 * (1 - f.scat * 0.8));
        f.v.lerp(tmp, 1 - Math.exp(-dt * 2.2)); f.scat = Math.max(0, f.scat - dt * 0.6);
        f.p.addScaledVector(f.v, dt);
      }
      function orient(o, f) { o.rotation.set(0, f.v.x < 0 ? Math.PI : 0, Math.atan2(f.v.y, Math.abs(f.v.x)) * 0.6); }
      c.update = (t, dt) => {
        for (let i = 0; i < nb; i++) {
          const b = bd[i]; b.y += b.sp * dt; if (b.pop > 0) { b.pop += dt * 5; if (b.pop >= 1) { b.pop = 0; b.y = -3.6; } }
          if (b.y > 3.8) { b.y = -3.6; b.x = (R() - .5) * 6; }
          pop[i] = b.pop;
          dummy.position.set(b.x + Math.sin(t * 1.3 + b.ph) * 0.12, b.y, b.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(b.s * (1 + b.pop * 1.6)); dummy.updateMatrix(); bubbles.setMatrixAt(i, dummy.matrix);
        }
        bubbles.instanceMatrix.needsUpdate = true; bgeo.attributes.aPop.needsUpdate = true;
        for (let i = 0; i < nf; i++) { const f = fd[i]; steer(f, t, dt); dummy.position.copy(f.p); orient(dummy, f); dummy.scale.setScalar(f.s); dummy.updateMatrix(); fish.setMatrixAt(i, dummy.matrix); }
        fish.instanceMatrix.needsUpdate = true;
        steer(leadD, t, dt); lead.position.copy(leadD.p);
        lead.scale.x = damp(lead.scale.x, leadD.v.x < 0 ? -1.25 : 1.25, 10, dt); // mirror, so the eye stays on our side
        lead.rotation.z = Math.atan2(leadD.v.y, Math.abs(leadD.v.x)) * 0.6 * Math.sign(lead.scale.x);
      };
      c.tap = (localPt) => {
        for (const b of bd) { if (b.pop === 0 && Math.hypot(b.x - localPt.x, b.y - localPt.y) < 2.2) b.pop = 0.001; }
        for (const f of [...fd, leadD]) { tmp.copy(f.p).sub(localPt); const d = Math.max(0.4, tmp.length()); if (d < 4) { f.v.addScaledVector(tmp.normalize(), 9 / d); f.scat = 1; } }
      };
    },

    // OCS: a board of tiles and a die you can grab, throw and roll
    ocs(c) {
      const board = new THREE.Group(); board.position.set(0, -2.0, 0.2); c.root.add(board); c.cardsY = 0.6;
      const tileCols = ['#5a5046', '#f2c14e', '#e5533d', '#6b6156', '#7a6e60'];
      const tg = rbox(1.02, 0.14, 1.02, 0.05);
      const tiles = [];
      for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
        const k = (ix + 1) * 3 + (iz + 1);
        const m = std(c, tileCols[k === 4 ? 1 : (k % 2 ? 0 : (k === 2 ? 2 : 3))], { roughness: 0.8 });
        const t = new THREE.Mesh(tg, m); t.position.set(ix * 1.1, 0, iz * 1.1); board.add(t); tiles.push(t);
      }
      board.rotation.x = 0.55;
      // die with pips drawn to canvas, ivory faces with dark pips, red one-face like a classic die
      const pipsFor = n => ({ 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] })[n];
      const dmats = DIE_FACES.map(n => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
        g.fillStyle = '#f3efe6'; g.fillRect(0, 0, 128, 128); g.fillStyle = n === 1 ? '#e5533d' : '#1a1612';
        for (const p of pipsFor(n)) { const x = 28 + (p % 3) * 36, y = 28 + ((p / 3) | 0) * 36; g.beginPath(); g.arc(x, y, n === 1 ? 15 : 11, 0, 6.283); g.fill(); }
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
        return std(c, '#ffffff', { map: t, roughness: 0.35 });
      });
      const die = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.62, 4, 0.11), dmats);
      board.add(die); die.userData.die = c; pickables.push(die);
      const s = { x: 0.4, y: 1.5, z: 0, vx: 0, vy: 0, vz: 0 }, w = new THREE.Vector3(), tq = new THREE.Quaternion();
      const floorY = 0.07, half = 1.45, r = 0.31;
      let settled = false, held = false, rolled = null;
      const st = c.motif.die = { mesh: die, board, s, w, get held() { return held; }, set held(v) { held = v; if (v) settled = false; } };
      st.throw = (vx, vy, vz) => { held = false; settled = false; s.vx = clamp(vx, -9, 9); s.vy = clamp(vy, -2, 12); s.vz = clamp(vz, -9, 9); w.set((Math.random() - .5) * 18, (Math.random() - .5) * 10, (Math.random() - .5) * 18); };
      st.roll = () => { s.y = Math.max(s.y, 0.9); st.throw((Math.random() - .5) * 6, 6 + Math.random() * 3, (Math.random() - .5) * 6); };
      st.onLand = null;
      const axis = new THREE.Vector3(), dq = new THREE.Quaternion(), m3 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
      c.update = (t, dt, ctx) => {
        board.rotation.x = damp(board.rotation.x, 0.55 + (ctx.tilt ? ctx.tilt.y * 0.12 : 0), 4, dt);
        board.rotation.z = damp(board.rotation.z, ctx.tilt ? -ctx.tilt.x * 0.12 : 0, 4, dt);
        if (held) { die.position.set(s.x, s.y, s.z); die.rotation.x += dt * 2; die.rotation.y += dt * 1.4; return; }
        if (settled) return;
        const steps = 3;
        for (let k = 0; k < steps; k++) {
          const h = dt / steps;
          dieStep(s, h, floorY, half, r);
          const onFloor = s.y <= floorY + r + 0.001;
          if (onFloor) { // rolling couples spin to motion
            w.x = damp(w.x, s.vz / r, 6, h); w.z = damp(w.z, -s.vx / r, 6, h); w.y = damp(w.y, 0, 3, h);
          }
          const ang = w.length() * h; if (ang > 1e-5) { axis.copy(w).normalize(); dq.setFromAxisAngle(axis, ang); die.quaternion.premultiply(dq); }
          if (onFloor && Math.hypot(s.vx, s.vz) < 0.5 && Math.abs(s.vy) < 0.1 && w.length() < 3) {
            // settle on the nearest face
            m3.makeRotationFromQuaternion(die.quaternion);
            const e = m3.elements; const f = upFace([e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]]);
            const n = new THREE.Vector3(...FACE_N[f.index]).applyQuaternion(die.quaternion);
            tq.setFromUnitVectors(n, up).multiply(die.quaternion);
            die.quaternion.slerp(tq, 1 - Math.exp(-h * 14)); w.multiplyScalar(Math.exp(-h * 8)); s.vx *= .9; s.vz *= .9;
            if (die.quaternion.angleTo(tq) < 0.01) { die.quaternion.copy(tq); settled = true; s.vx = s.vz = 0; w.set(0, 0, 0); rolled = f.value; st.onLand?.(rolled); st.onLand = null; break; }
          }
        }
        die.position.set(s.x, s.y, s.z);
      };
      c.tap = () => { if (settled || !held) st.roll(); };
      c.motif.tiles = tiles;
    },

    // OCS Design: the seven tangram pieces in the file colours, they assemble into a square on focus
    ocsd(c) {
      const cols = ['#FF793E', '#F0A3C2', '#5AA635', '#FFD82E', '#FF793E', '#F0A3C2', '#5AA635'];
      const S = 2.2, R = rng(5);
      const pieces = TANGRAM.map((poly, i) => {
        const [gx, gy] = polyCentroid(poly);
        const sh = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2((x - gx) * S, (y - gy) * S)));
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
        const m = new THREE.Mesh(geo, std(c, cols[i], { roughness: 0.55 }));
        const home = new THREE.Vector3((gx - .5) * S, (gy - .5) * S, 0);
        const a = i / 7 * Math.PI * 2 + R();
        const scatter = new THREE.Vector3(Math.cos(a) * (2.6 + R()), Math.sin(a) * (2.2 + R() * 0.8), -0.4 + R() * 1.2);
        const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - .5) * 1.4, (R() - .5) * 1.4, R() * 6.28));
        m.userData.motif = c; pickables.push(m);
        c.root.add(m);
        return { m, home, scatter, sq, hq: new THREE.Quaternion(), ph: R() * 6 };
      });
      const assembleAt = new THREE.Vector3(2.5, -1.25, -0.9);
      let amt = 0, pin = false;
      const pos = new THREE.Vector3(), q = new THREE.Quaternion();
      c.update = (t, dt) => {
        amt = damp(amt, (c.focus > 0.5 || pin) ? 1 : 0, 5, dt);
        for (const p of pieces) {
          const a = easeIO(clamp(amt * 1.15 - (p.ph % 1) * 0.15, 0, 1));
          pos.copy(p.scatter); pos.x += Math.sin(t * .4 + p.ph) * .2; pos.y += Math.cos(t * .33 + p.ph) * .2;
          pos.lerp(p.home.clone().add(assembleAt), a);
          q.copy(p.sq).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), t * 0.15 * (1 - a)));
          q.slerp(p.hq, a);
          p.m.position.copy(pos); p.m.quaternion.copy(q);
        }
      };
      c.tap = () => { pin = !pin; };
    },

    // ACM Connect: engraved objects cut from his app screens, on stone tablets, linked by a dashed line
    acm(c) {
      const crops = [
        ['acm-splash', [250, 525, 143, 250]],   // hourglass
        ['acm-login', [235, 670, 158, 170]],    // key
        ['acm-signup', [250, 750, 143, 102]],   // ticket
        ['x-engravings', [238, 36, 52, 68]],    // pocket watch (same engraving library, larger copy)
        ['acm-error', [110, 580, 180, 195]],    // snow globe
      ];
      const stone = new THREE.Color('#DDD9C8'), ink = new THREE.Color('#22201E');
      const tabs = crops.map(([k, r], i) => {
        const ar = r[2] / r[3], h = 1.15, w = h * ar;
        const g = new THREE.Group();
        const body = new THREE.Mesh(rbox(w + 0.16, h + 0.16, 0.22, 0.07), std(c, '#C4C4B6', { roughness: 0.95 }));
        const fm = regMat(c, new THREE.ShaderMaterial({ vertexShader: faceVS, fragmentShader: stoneFS, uniforms: { map: { value: null }, uHas: { value: 0 }, uDim: { value: 1 }, uStone: { value: stone }, uInk: { value: ink }, uTexel: { value: new THREE.Vector2(1 / 300, 1 / 300) } } }));
        const face = new THREE.Mesh(unitPlane, fm); face.scale.set(w, h, 1); face.position.z = 0.112;
        g.add(body, face);
        const a = Math.PI * (0.92 - i * 0.21);
        g.position.set(Math.cos(a) * 3.25, Math.sin(a) * 2.2 + 0.6, -0.9 - (i % 2) * 0.5);
        g.userData.base = g.position.clone(); g.userData.motif = c; pickables.push(body);
        body.userData.motif = c;
        c.root.add(g);
        return { g, fm, k, r };
      });
      // dashed line through the tablets
      const N = 60, lp = new Float32Array(N * 3), lgeo = new THREE.BufferGeometry(); lgeo.setAttribute('position', new THREE.BufferAttribute(lp, 3));
      const lm = regMat(c, new THREE.LineDashedMaterial({ color: '#979488', dashSize: 0.12, gapSize: 0.09, transparent: true, opacity: 0.9 }));
      const line = new THREE.Line(lgeo, lm); c.root.add(line);
      const curve = new THREE.CatmullRomCurve3(tabs.map(t => t.g.position.clone()));
      c.load = async () => {
        await Promise.all(tabs.map(async t => {
          const src = t.k === 'x-engravings' ? 'i/x-engravings.webp' : img(t.k);
          const tex = await cropTex(src, t.r, t.k === 'x-engravings' ? 3 : 2);
          t.fm.uniforms.map.value = tex; t.fm.uniforms.uHas.value = 1; t.fm.uniforms.uTexel.value.set(1 / tex.image.width, 1 / tex.image.height);
        }));
      };
      c.update = (t) => {
        tabs.forEach((tb, i) => { const b = tb.g.userData.base; tb.g.position.set(b.x, b.y + Math.sin(t * .5 + i) * 0.12, b.z); tb.g.rotation.set(Math.sin(t * .3 + i) * 0.08, Math.sin(t * .27 + i * 2) * 0.22, Math.sin(t * .2 + i) * 0.04); curve.points[i].copy(tb.g.position); curve.points[i].z -= 0.12; });
        for (let i = 0; i < N; i++) { const p = curve.getPoint(i / (N - 1)); lp[i * 3] = p.x; lp[i * 3 + 1] = p.y; lp[i * 3 + 2] = p.z; }
        lgeo.attributes.position.needsUpdate = true; line.computeLineDistances();
      };
    },

    // DSP: a wireframe globe over wireframe terrain
    dsp(c) {
      const col = new THREE.Color('#CECFCF'), col2 = new THREE.Color('#6F8197');
      const gp = [];
      const seg = 48;
      for (let m = 0; m < 12; m++) { const lo = m / 12 * Math.PI * 2; for (let k = 0; k < seg; k++) { const a1 = k / seg * Math.PI, a2 = (k + 1) / seg * Math.PI; gp.push(Math.sin(a1) * Math.cos(lo), Math.cos(a1), Math.sin(a1) * Math.sin(lo), Math.sin(a2) * Math.cos(lo), Math.cos(a2), Math.sin(a2) * Math.sin(lo)); } }
      for (let p = 1; p < 8; p++) { const la = p / 8 * Math.PI, y = Math.cos(la), rr = Math.sin(la); for (let k = 0; k < seg; k++) { const a1 = k / seg * Math.PI * 2, a2 = (k + 1) / seg * Math.PI * 2; gp.push(Math.cos(a1) * rr, y, Math.sin(a1) * rr, Math.cos(a2) * rr, y, Math.sin(a2) * rr); } }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
      const gm = regMat(c, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.55 }));
      const globe = new THREE.LineSegments(gg, gm); globe.scale.setScalar(1.05); globe.position.set(2.5, 1.55, -0.8); c.root.add(globe);
      globe.userData.motif = c; pickables.push(globe);
      // terrain grid displaced in the vertex shader
      const tp = [], n = PHONE ? 16 : 26, size = 7;
      for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) {
        const x = (i / n - .5) * size, z1 = (j / n - .5) * size, z2 = ((j + 1) / n - .5) * size; tp.push(x, 0, z1, x, 0, z2);
        tp.push(z1, 0, x, z2, 0, x);
      }
      const tgeo = new THREE.BufferGeometry(); tgeo.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
      const tm = regMat(c, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uTime: T.time, uDim: { value: 1 }, uC: { value: col2 } },
        vertexShader: `uniform float uTime; varying float vA; void main(){ vec3 p = position; float t = uTime*.25;
          p.y = sin(p.x*1.1 + t)*.22 + sin(p.z*.9 - t*1.3)*.28 + sin((p.x+p.z)*1.7 + t*.6)*.1;
          vA = 1. - smoothstep(2.2, 3.5, length(p.xz)); gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
        fragmentShader: `uniform vec3 uC; uniform float uDim; varying float vA; void main(){ gl_FragColor = vec4(uC*1.4*uDim, vA*.75);
          #include <colorspace_fragment>
        }`,
      }));
      const terr = new THREE.LineSegments(tgeo, tm); terr.position.set(0, -2.3, -0.6); terr.rotation.x = 0.18; c.root.add(terr);
      let spin = 0.15;
      c.update = (t, dt, ctx) => { spin = damp(spin, 0.15, 1.2, dt); globe.rotation.y += (spin + Math.min(4, Math.abs(ctx.flyV) * 0.12)) * dt; globe.rotation.z = 0.35; }; // flying spins it
      c.tap = () => { spin = 3.2; };
    },

    // LOGS: pages cut from the published LOGS posts drift past
    logs(c) {
      const crops = [[95, 130, 405, 255], [688, 135, 400, 200], [1270, 140, 400, 245]];
      const pages = crops.map((r, i) => {
        const ar = r[2] / r[3], h = 1.0, w = h * ar;
        const m = faceMat({ aspect: ar, c0: '#2a2a2c', c1: '#141414' }); regMat(c, m);
        const g = new THREE.Group();
        const back = new THREE.Mesh(rbox(w + 0.08, h + 0.08, 0.025, 0.012), std(c, '#2a2a2c'));
        const face = new THREE.Mesh(unitPlane, m); face.scale.set(w, h, 1); face.position.z = 0.014;
        g.add(back, face); c.root.add(g);
        g.userData.motif = c; back.userData.motif = c; pickables.push(back);
        return { g, m, r, ph: i * 2.1, rad: 3.2 + i * 0.25, flutter: 0 };
      });
      c.load = async () => {
        await Promise.all(pages.map(async p => {
          const tex = await cropTex(img('pub-logs'), p.r, 1);
          p.m.uniforms.map.value = tex; p.m.uniforms.uHas.value = 1; p.m.uniforms.uTexel.value.set(1 / p.r[2], 1 / p.r[3]);
        }));
      };
      c.update = (t, dt, ctx) => {
        for (const p of pages) {
          p.flutter = Math.max(Math.min(1, Math.abs(ctx.flyV) * 0.05), p.flutter - dt * 0.8);
          const a = p.ph + t * (0.09 + p.flutter * 0.8);
          p.g.position.set(Math.cos(a) * p.rad, Math.sin(a * 1.3) * 1.6 + 0.3, Math.sin(a) * 1.4 - 0.8);
          p.g.rotation.set(Math.sin(t * .4 + p.ph) * 0.25 + p.flutter * Math.sin(t * 14) * 0.4, Math.cos(a) * 0.5, Math.sin(t * .3 + p.ph) * 0.15);
        }
      };
      c.tap = () => { for (const p of pages) p.flutter = 1; };
    },
  };

  scenes.forEach((s, i) => clusters.push(buildCluster(s, i)));

  /* ======================================================================
     PARTICLES: the name + dust around each cluster
     ====================================================================== */
  const NAME_N = PHONE ? 22000 : 88000, DUST_N = PHONE ? 8000 : 32000;
  const PN = NAME_N + DUST_N;
  const pgeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(PN * 3), pStart = new Float32Array(PN * 3), pSeed = new Float32Array(PN * 4);
  {
    const R = rng(42);
    for (let i = 0; i < PN; i++) {
      const isName = i < NAME_N;
      const r = 26 + R() * 24, a = R() * 6.283, b = Math.acos(2 * R() - 1);
      pStart.set([Math.sin(b) * Math.cos(a) * r, Math.sin(b) * Math.sin(a) * r * 0.7, Math.cos(b) * r * 0.6], i * 3);
      pSeed.set([R(), R(), isName ? 0.7 + R() * 0.6 : 0.5 + R() * 1.1, isName ? 0 : 1], i * 4);
      if (!isName) {
        const ci = i % 9; // 8 clusters + free field
        const rr = 2.6 + Math.pow(R(), 0.6) * 3.6, aa = R() * 6.283;
        if (ci < 8) pPos.set([Math.cos(aa) * rr, (R() - .5) * 5, Math.sin(aa) * rr * 0.7], i * 3);
        else pPos.set([(R() - .5) * 60, (R() - .5) * 36, (R() - .5) * 40 - 6], i * 3);
        pSeed[i * 4 + 3] = 1 + ci; // type 1..9
      }
    }
  }
  pgeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pgeo.setAttribute('aStart', new THREE.BufferAttribute(pStart, 3));
  pgeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 4));
  // the gathering cloud: every name point has a place in the picture it comes from and the one it goes to (xyz + tone)
  const aFrom = new THREE.BufferAttribute(new Float32Array(PN * 4), 4), aTo = new THREE.BufferAttribute(new Float32Array(PN * 4), 4);
  aFrom.setUsage(THREE.DynamicDrawUsage); aTo.setUsage(THREE.DynamicDrawUsage);
  pgeo.setAttribute('aFrom', aFrom); pgeo.setAttribute('aTo', aTo);
  const PU = {
    uTime: T.time, uAsm: { value: RM.matches ? 2 : 0 }, uNameA: { value: 0 }, uPx: { value: 1 }, uThermal: { value: 0 },
    uPtr: { value: new THREE.Vector2(9, 9) }, uAspect: { value: 1 }, uDust: { value: new THREE.Vector3() },
    uCl: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, uClDim: { value: new Float32Array(9).fill(1) },
    // cloud timeline + drift
    uT: { value: 99 }, uBlow: { value: 0.36 }, uSplash: { value: 0.3 }, uHang: { value: 0.16 }, uGather: { value: 0.44 }, uLand: { value: 0.34 },
    uKick: { value: 1 }, uMelt: { value: 0 }, uFar: { value: 3 }, uWind: { value: new THREE.Vector2(1, 0) }, uBoxC: { value: new THREE.Vector2() }, uBoxR: { value: 6 },
    uScan: { value: new THREE.Vector2(0, 0) }, uLight: { value: new THREE.Color(1, 1, 1) },
  };
  const pmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: PU,
    vertexShader: `
      uniform float uTime, uAsm, uNameA, uPx, uThermal, uAspect; uniform vec2 uPtr; uniform vec3 uCl[9]; uniform float uClDim[9];
      uniform float uT, uBlow, uSplash, uHang, uGather, uLand, uKick, uMelt, uFar, uBoxR; uniform vec2 uWind, uBoxC, uScan;
      attribute vec3 aStart; attribute vec4 aSeed; attribute vec4 aFrom; attribute vec4 aTo;
      varying float vHeat; varying float vA; varying float vT; varying float vTone; varying float vScan;
      // the drift line crosses the cloud: sand blows off the fading side, hangs, then gathers into the next picture
      vec3 cloud(out float tone, out float air, out float fade){
        vec3 A = aFrom.xyz, B = aTo.xyz;
        float h1 = fract(aSeed.x*7.31 + aSeed.y*3.17), h2 = fract(aSeed.x*13.7 + aSeed.y*5.3), h3 = fract(aSeed.x*3.9 + aSeed.y*11.1);
        float j = aSeed.y * .08;
        vec2 W = uWind, P = vec2(-W.y, W.x);
        float dA, dB;
        if (uMelt > .5) {
          dA = fract(sin(floor((A.x - uBoxC.x)*2.2)*12.9898)*43758.55);
          dB = fract(sin(floor((B.x - uBoxC.x)*2.2)*78.233)*43758.55);
        } else {
          dA = clamp(dot(A.xy - uBoxC, W)/uBoxR*.5 + .5, 0., 1.);
          dB = 1. - clamp(dot(B.xy - uBoxC, W)/uBoxR*.5 + .5, 0., 1.);
        }
        float t0 = dA*uBlow + j, lin = clamp((uT - t0)/uSplash, 0., 1.);
        float sOut = uMelt > .5 ? lin*lin : 1. - pow(1. - lin, 3.);
        float hang = uBlow + uSplash + .08, tIn = hang + uHang + dB*uGather + j;
        float sIn = pow(1. - clamp((uT - tIn)/uLand, 0., 1.), 3.);
        float g = smoothstep(hang, tIn, uT);
        vec3 oO, oI;
        if (uMelt > .5) {
          float yA = clamp((A.y - uBoxC.y)/uBoxR*.5 + .5, 0., 1.), yB = clamp((B.y - uBoxC.y)/uBoxR*.5 + .5, 0., 1.);
          oO = vec3((h2 - .5)*.12, -uFar*(.55 + .9*(1. - yA))*(.7 + .6*h1), (h3 - .5)*.2);
          oI = vec3((h3 - .5)*.12, uFar*(.4 + .9*yB)*(.7 + .6*h2), 0.);
        } else {
          float far = uFar*(.45 + .8*h1);
          oO = vec3(W*far*uKick + P*(h2 - .5)*uFar*.7, (h3 - .5)*uFar*.6);
          oI = vec3(W*far*1.15 + P*(h3 - .5)*uFar*.8, (h2 - .5)*uFar*.6);
        }
        air = mix(sOut, sIn, g);
        float arc = sin(g*3.14159)*(1. - uMelt);
        vec3 p = mix(A + oO*sOut, B + oI*sIn, g);
        p += vec3(P*arc*(h1 - .5)*uFar*1.2, arc*(h2 - .5)*uFar*.8);
        p += vec3(sin(uTime*1.7 + h1*40.), cos(uTime*1.3 + h2*50.), sin(uTime*1.1 + h3*30.)) * .3*air*(1. - uMelt);
        tone = mix(aFrom.w, aTo.w, g);
        fade = uMelt > .5 ? 1. - .95*air : 1. - .35*air;
        return p;
      }
      void main(){
        float isName = step(aSeed.w, .5);
        float delay = aSeed.y * .45;
        float a = clamp(((isName > .5 ? uNameA : uAsm) - delay) / .6, 0., 1.); a = 1. - pow(1. - a, 3.);
        vec3 tgt; float dim = 1., tone = 1., air = 0., fade = 1.;
        vScan = 0.;
        if (isName > .5) {
          tgt = cloud(tone, air, fade);
          tgt += vec3(sin(uTime*.6 + aSeed.x*40.), cos(uTime*.5 + aSeed.x*30.), sin(uTime*.4 + aSeed.x*20.)*2.5) * .028;
          float sd = (tgt.y - uScan.x) / .22;
          vScan = exp(-sd*sd) * uScan.y * (1. - air);
        } else {
          int ci = clamp(int(aSeed.w + .5) - 1, 0, 8);
          float ang = uTime * (.04 + aSeed.x * .1) * (fract(aSeed.x*7.)>.5 ? 1. : -1.);
          float c = cos(ang), s = sin(ang);
          vec3 o = vec3(c*position.x - s*position.z, position.y + sin(uTime*.3 + aSeed.x*9.)*.25, s*position.x + c*position.z);
          if (ci == 8) o = position + vec3(sin(uTime*.05+aSeed.x*6.)*1.5, cos(uTime*.04+aSeed.x*5.)*1.2, 0.);
          tgt = uCl[ci] + o; dim = uClDim[ci];
        }
        vec3 p = mix(aStart, tgt, a);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vec4 cp = projectionMatrix * mv;
        vec2 sp = cp.xy / cp.w; vec2 d = (sp - uPtr) * vec2(uAspect, 1.);
        float dist = length(d);
        float heat = exp(-dist*dist / .028) * uThermal;
        // the pointer nudges points away a touch (in view space)
        mv.xy += normalize(d + 1e-5) * heat * .18 * (-mv.z) * .03;
        mv.z += heat * .25;
        vHeat = heat;
        float depth = -mv.z;
        gl_Position = projectionMatrix * mv;
        float sz = isName > .5 ? 2.1 * mix(.7, 1., tone) * (1. - .2*air) : 1.6;
        gl_PointSize = uPx * aSeed.z * sz * 30. / max(depth, .6);
        float na = isName > .5 ? .9 * mix(.22, 1., tone) * fade + vScan*.35 : .5;
        vA = smoothstep(.4, 2.5, depth) * (1. - smoothstep(45., 80., depth)) * (.25 + .75 * a) * na * dim;
        vT = isName; vTone = tone;
      }`,
    fragmentShader: `
      uniform vec3 uLight;
      varying float vHeat; varying float vA; varying float vT; varying float vTone; varying float vScan;
      vec3 thermal(float h){
        vec3 c = mix(vec3(.12,.05,.45), vec3(.75,.08,.55), smoothstep(.0,.3,h));
        c = mix(c, vec3(1.,.32,.08), smoothstep(.25,.55,h));
        c = mix(c, vec3(1.,.85,.2), smoothstep(.5,.8,h));
        return mix(c, vec3(1.,1.,.92), smoothstep(.8,1.,h));
      }
      void main(){
        float d = length(gl_PointCoord - .5); if (d > .5) discard;
        float a = smoothstep(.5, .2, d) * vA;
        vec3 lit = uLight * mix(.3, 1., vTone) + uLight * vScan * .6;
        vec3 base = mix(vec3(.62,.62,.68), lit, vT);
        vec3 col = mix(base, thermal(vHeat), smoothstep(.04, .35, vHeat));
        gl_FragColor = vec4(col, a * (1. + vHeat*.6));
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(pgeo, pmat); points.frustumCulled = false; field.add(points);

  // the name, sampled from Archivo drawn to a canvas
  async function buildName() {
    try { await Promise.race([document.fonts.load('800 120px Archivo'), new Promise(r => setTimeout(r, 1400))]); } catch { }
    const cw = PHONE ? 900 : 1800, ch = PHONE ? 180 : 300;
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d');
    let fs = ch * 0.72;
    const font = px => `semi-condensed 800 ${px}px Archivo, system-ui, sans-serif`;
    g.font = font(fs);
    const text = 'Vaidant Tyagi';
    const tw = g.measureText(text).width; if (tw > cw * 0.96) { fs *= cw * 0.96 / tw; g.font = font(fs); }
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cw / 2, ch / 2 + fs * 0.04);
    const data = g.getImageData(0, 0, cw, ch).data;
    // trim to ink bounds so worldW maps to the visible text width
    let x0 = cw, x1 = 0; for (let y = 0; y < ch; y += 2) for (let x = 0; x < cw; x++) if (data[(y * cw + x) * 4 + 3] > 120) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
    const inkW = Math.max(1, x1 - x0);
    const pts = sampleMask(data, cw, ch, NAME_N, L.nameW * cw / inkW, rng(3), 0.4);
    const offX = ((x0 + x1) / 2 - cw / 2) * (L.nameW / inkW);
    for (let i = 0; i < NAME_N; i++) {
      const x = pts[i * 3] - offX + L.nameX, y = pts[i * 3 + 1] + L.nameY, z = pts[i * 3 + 2];
      pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
      nameArr[i * 4] = x; nameArr[i * 4 + 1] = y; nameArr[i * 4 + 2] = z; nameArr[i * 4 + 3] = 1;
    }
    pgeo.attributes.position.needsUpdate = true;
    settleCloud();
    if (!nameReady) nameReady = performance.now();
    wakeAt = performance.now();
  }
  let nameReady = 0;

  /* ======================================================================
     THE GATHERING CLOUD: the name's points take the shape of a project's key image
     ====================================================================== */
  const nameArr = new Float32Array(NAME_N * 4);
  const toneRes = {}, toneJob = {}, picCache = {};
  const cloud = { from: 'name', to: 'name', t: 99, P: cloudParams('swarm'), speed: 1, queued: undefined, landed: true, landT: 0, want: 'name', wantSince: 0, rect: null };
  cloud.total = cloudTotal(cloud.P);
  const keyCluster = k => clusters.find(c => c.scene.key === k) || null;
  const workOf = k => DATA.works[k];
  /** Brightness of a key image on a small canvas (cached). */
  function loadTones(key) {
    if (toneJob[key]) return toneJob[key];
    return (toneJob[key] = loadImage(img(key)).then(im => {
      const w = workOf(key), ar = w.w / w.h2, long = PHONE ? 150 : 220;
      const tw = ar >= 1 ? long : Math.max(8, Math.round(long * ar)), th = ar >= 1 ? Math.max(8, Math.round(long / ar)) : long;
      const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
      const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, tw, th);
      toneRes[key] = toneMap(g.getImageData(0, 0, tw, th).data, tw, th);
      return toneRes[key];
    }).catch(() => { toneRes[key] = null; return null; }));
  }
  /** Targets for a picture in the current layout: positions, box, trackers and their links (cached until resize). */
  function picture(key) {
    if (picCache[key]) return picCache[key];
    const tm = toneRes[key]; if (!tm) return null;
    const w = workOf(key), box = pictureBox(L, w.w / w.h2);
    let hs = 7; for (const ch of key) hs = (hs * 31 + ch.charCodeAt(0)) >>> 0;
    const arr = samplePicture(tm, NAME_N, box.w, box.h, Math.min(box.w, box.h) * 0.16, rng(hs));
    const tr = PHONE ? [] : pickTrackers(arr, 18, box.w, box.h, rng(hs + 1));
    const links = linkPairs(tr.map(i => [arr[i * 4], arr[i * 4 + 1]]), box.w * 0.3);
    for (let i = 0; i < NAME_N; i++) { arr[i * 4] += box.x; arr[i * 4 + 1] += box.y; arr[i * 4 + 2] += box.z; }
    return (picCache[key] = { key, arr, box, tr, links, w });
  }
  const targetOf = k => k === 'name' ? nameArr : picture(k)?.arr;
  // only the name's part of the buffers ever changes (the dust's slots stay empty)
  function upload(at) { at.clearUpdateRanges(); at.addUpdateRange(0, NAME_N * 4); at.needsUpdate = true; }
  function uploadCloud() { upload(aFrom); upload(aTo); }
  /** Cut to a resting shape (first build, resize, reduced motion). */
  function settleCloud(key = cloud.to) {
    let src = targetOf(key); if (!src) { key = 'name'; src = nameArr; }
    aFrom.array.set(src); aTo.array.set(src); uploadCloud();
    cloud.from = cloud.to = key; cloud.queued = undefined; cloud.speed = 1; cloud.t = 99; PU.uT.value = 99;
    if (!cloud.landed) { cloud.landed = true; cloud.landT = performance.now(); }
  }
  function layoutCloud() {
    let r = L.nameW / 2;
    for (const sc of scenes) { const w = workOf(sc.key), b = pictureBox(L, w.w / w.h2); r = Math.max(r, b.w / 2, b.h / 2); }
    PU.uBoxR.value = r; PU.uFar.value = r * 0.5; PU.uBoxC.value.set(L.nameX, L.nameY);
    for (const k in picCache) delete picCache[k];
  }
  function startCloud(key, o) {
    const src = targetOf(key); if (!src) return false;
    aFrom.array.set(aTo.array.subarray(0, NAME_N * 4)); aTo.array.set(src); uploadCloud();
    const idOf = k => k === 'name' ? null : keyCluster(k)?.id;
    const mode = travelOf(idOf(cloud.to), idOf(key));
    const P = cloud.P = cloudParams(mode, o.snap); cloud.total = cloudTotal(P);
    const wd = mode === 'melt' ? [0, -1] : o.wind;
    PU.uWind.value.set(wd[0], wd[1]);
    PU.uBlow.value = P.blow; PU.uSplash.value = P.splash; PU.uHang.value = P.hang; PU.uGather.value = P.gather; PU.uLand.value = P.land;
    PU.uKick.value = P.kick; PU.uMelt.value = P.melt;
    cloud.from = cloud.to; cloud.to = key; cloud.t = 0; cloud.speed = 1; cloud.landed = false;
    return true;
  }
  /** Ask the cloud to become a picture (or the name). Retargets while no point has left yet, otherwise lands first (a little faster) and goes next. */
  function requestCloud(key, o) {
    if (key === cloud.to) { if (cloud.queued !== undefined) { cloud.queued = undefined; cloud.speed = 1; } return; }
    if (key === cloud.queued) return;
    const src = targetOf(key);
    if (!src) { loadTones(key); return; }
    if (RM.matches) { cloud.landed = false; settleCloud(key); return; }
    if (cloud.t >= cloud.total) startCloud(key, o);
    else if (cloud.t < cloudSafe(cloud.P) - 0.03) { aTo.array.set(src); upload(aTo); cloud.to = key; }
    else { cloud.queued = key; cloud.speed = 1.8; }
  }
  function stepCloud(dt, now) {
    if (cloud.t < 99) {
      cloud.t = Math.min(99, cloud.t + dt * cloud.speed);
      if (cloud.t >= cloud.total) {
        cloud.t = 99;
        if (!cloud.landed) { cloud.landed = true; cloud.landT = now; }
        if (cloud.queued !== undefined) { const q = cloud.queued; cloud.queued = undefined; startCloud(q, lastWish); }
      }
    }
    PU.uT.value = cloud.t;
  }
  let lastWish = { wind: [1, 0], snap: 0.4 };
  /** What the cloud should be from what has focus. Short waits so passing over the gaps doesn't blow it around. */
  function wishCloud(focusC, now) {
    const want = focusC ? focusC.scene.key : 'name';
    if (want !== cloud.want) { cloud.want = want; cloud.wantSince = now; }
    const wait = flyingId ? 0 : want === 'name' ? 260 : 70;
    if (!nameReady || now - cloud.wantSince < wait) return;
    if (want === cloud.to && cloud.queued === undefined) return;
    // wind: the pointer's direction, or from the project we leave towards the one we pick
    const prev = cloud.to === 'name' ? null : keyCluster(cloud.to);
    const a = prev ? [prev.sx, prev.sy] : [W / 2, H / 2], b = focusC ? [focusC.sx, focusC.sy] : [W / 2, H / 2];
    let fb = [b[0] - a[0], -(b[1] - a[1])]; if (Math.hypot(fb[0], fb[1]) < 1) fb = [-PU.uWind.value.x || 1, -PU.uWind.value.y];
    const sp = Math.hypot(ptrV.x, ptrV.y);
    lastWish = { wind: windFrom(ptrV.x, ptrV.y, fb), snap: ptr.inside ? clamp((sp - 300) / 1200, 0, 1) : 0.3 };
    requestCloud(want, lastWish);
  }
  let preloadAt = 0;
  function preloadPictures(now) {
    if (now < preloadAt) return;
    const sc = scenes.find(s => !toneJob[s.key]); if (!sc) return;
    preloadAt = Infinity;
    loadTones(sc.key).then(() => setTimeout(() => { picture(sc.key); preloadAt = performance.now() + 250; }, 0), () => { preloadAt = performance.now() + 250; });
  }

  /* ======================================================================
     SILK CLOTH far behind
     ====================================================================== */
  const silkU = { uTime: T.time, uP: { value: new THREE.Vector2(0, 0) }, uPA: { value: 0 }, uCol: { value: new THREE.Color('#1d1a24') }, uSheen: { value: new THREE.Color('#E38AAB') }, uBg: { value: new THREE.Color('#0e0e11') } };
  const silk = new THREE.Mesh(new THREE.PlaneGeometry(140, 90, PHONE ? 70 : 140, PHONE ? 45 : 90), new THREE.ShaderMaterial({
    uniforms: silkU, depthWrite: false,
    vertexShader: `uniform float uTime, uPA; uniform vec2 uP; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      float h(vec2 p){ float t = uTime*.22;
        float v = sin(p.x*.11 + p.y*.05 + t)*2.2 + sin(p.x*.06 - p.y*.12 + t*.7)*2.6 + sin(p.x*.23 + p.y*.17 - t*1.1)*.55;
        vec2 d = p - uP; v -= uPA * 3.2 * exp(-dot(d,d) / 90.); return v; }
      void main(){ vec3 p = position; float z = h(p.xy), e = .6; float hx = h(p.xy + vec2(e,0.)) - z, hy = h(p.xy + vec2(0.,e)) - z;
        vN = normalize(mat3(modelMatrix) * normalize(vec3(-hx/e, -hy/e, 1.))); p.z += z; vec4 w = modelMatrix * vec4(p,1.); vW = w.xyz; vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uCol, uSheen, uBg; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vW), Lg = normalize(vec3(-.35,.55,.75)), Hh = normalize(Lg + V);
        float dif = .55 + .45*dot(N, Lg); float spec = pow(max(dot(N, Hh), 0.), 30.) * .55; float rim = pow(1. - max(dot(N, V), 0.), 3.) * .18;
        vec3 col = uCol * dif + uSheen * (spec*.32 + rim*.5);
        float e = smoothstep(0., .22, vUv.x) * smoothstep(1., .78, vUv.x) * smoothstep(0., .25, vUv.y) * smoothstep(1., .75, vUv.y);
        gl_FragColor = vec4(mix(uBg, col, e), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  silk.position.set(0, 0, -46); silk.renderOrder = -1; scene.add(silk);

  /* ======================================================================
     FISHEYE pass (desktop)
     ====================================================================== */
  let rt = null, post = null, fish = 0;
  if (!PHONE) {
    rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
    post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { tD: { value: rt.texture }, uK: { value: 0 }, uAspect: { value: 1 } }, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `uniform sampler2D tD; uniform float uK, uAspect; varying vec2 vUv;
        void main(){ vec2 c = vUv - .5; vec2 a = c * vec2(uAspect, 1.); float r2 = dot(a, a);
          vec2 uv = .5 + c * (1. - uK * .32 + uK * r2) ; gl_FragColor = texture2D(tD, clamp(uv, 0., 1.));
          #include <colorspace_fragment>
        }`,
    }));
  }
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  if (post) postScene.add(post);

  /* ======================================================================
     DOM: labels, fixed apps, widgets, overlays
     ====================================================================== */
  appsEl.innerHTML = '';
  const labels = clusters.map(c => {
    const a = document.createElement('a');
    a.className = 'ha-lab'; a.href = '#/work/' + c.id; a.dataset.id = c.id;
    a.style.setProperty('--c', c.scene.pal[2]);
    a.innerHTML = '<span class="ha-sw" aria-hidden="true"></span><span class="ha-t"></span>';
    a.querySelector('.ha-t').textContent = c.scene.nav;
    appsEl.appendChild(a); c.label = a; c.lw = 120; c.lh = 44;
    return a;
  });
  const fixed = document.createElement('div'); fixed.className = 'ha-fixed';
  for (const [r, t] of [['/about', 'About'], ['/notes', 'Notes'], ['/refs', 'References'], ['/contact', 'Contact']]) {
    const a = document.createElement('a'); a.href = '#' + r; a.dataset.go = r; a.className = 'ha-fix' + (r === '/contact' ? ' ha-fix-c' : ''); a.textContent = t; fixed.appendChild(a);
  }
  appsEl.appendChild(fixed);

  const wid = document.createElement('div'); wid.className = 'h-wid'; wid.setAttribute('aria-label', 'Widgets'); wid.setAttribute('role', 'group');
  wid.innerHTML = `
    <button type="button" class="h-die" aria-label="Roll for a project">
      <span class="h-die-cube" aria-hidden="true">${'<i></i>'.repeat(9)}</span>
      <span class="h-die-t"><span class="h-die-a">Roll for a project</span></span>
    </button>
    <div class="h-col" role="group" aria-label="Colours">
      <span class="h-col-n"></span>
      <div class="h-col-sw"></div>
      <div class="h-lt" role="group" aria-label="Point light">
        <span class="h-lt-n" aria-hidden="true"><span class="h-lt-k">Light</span><span class="h-lt-v"></span></span>
        <div class="h-lt-sw"></div>
        <button type="button" class="h-lt-cy"><span class="h-lt-d"></span></button>
      </div>
    </div>`;
  homeEl.appendChild(wid);
  const ov = document.createElement('div'); ov.className = 'h-ov'; ov.setAttribute('aria-hidden', 'true');
  ov.innerHTML = `
    <div class="h-sel"><span class="h-sel-n"></span><span class="h-sel-d"></span><i></i><i></i><i></i><i></i></div>
    <div class="h-cur"><svg class="h-cur-a" viewBox="0 0 20 22"><path d="M2 1.5l15 8.2-6.6 1.6-3.2 6.2z"/></svg><svg class="h-cur-e" viewBox="0 0 24 24"><path d="M15.5 3.5a2.8 2.8 0 014 4l-2 2 1 1-1.6 1.6-1-1-7.2 7.2-3.4.9.9-3.4 7.2-7.2-1-1 1.6-1.6 1 1z"/></svg><span class="h-cur-n">Vaidant</span></div>
    <div class="h-chip"><i></i><span></span></div>`;
  homeEl.appendChild(ov);
  const fx = document.createElement('canvas'); fx.className = 'h-fx'; ov.prepend(fx);
  const fxg = fx.getContext('2d');
  const sel = ov.querySelector('.h-sel'), selN = ov.querySelector('.h-sel-n'), selD = ov.querySelector('.h-sel-d');
  const cur = ov.querySelector('.h-cur'), chip = ov.querySelector('.h-chip');
  const dieBtn = wid.querySelector('.h-die'), dieCube = wid.querySelector('.h-die-cube'), dieT = wid.querySelector('.h-die-t');
  const colN = wid.querySelector('.h-col-n'), colSw = wid.querySelector('.h-col-sw');

  function measureLabels() { for (const c of clusters) { c.lw = c.label.offsetWidth || 120; c.lh = c.label.offsetHeight || 44; } }

  /* ---------- colour widget ---------- */
  let colFor = null;
  function swatchesOf(sc) { return (sc.sw && sc.sw.length ? sc.sw : sc.pal).map(h => h.toUpperCase()); }
  function setColours(c, pulseHex) {
    if (!c) return;
    if (colFor !== c) {
      colFor = c;
      const old = colSw.querySelector('.h-sw-set');
      const set = document.createElement('div'); set.className = 'h-sw-set is-in';
      for (const hex of swatchesOf(c.scene)) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'h-sw'; b.style.setProperty('--c', hex);
        b.setAttribute('aria-label', 'Copy ' + hex); b.dataset.hex = hex; b.title = hex;
        b.innerHTML = '<span aria-hidden="true"></span>';
        set.appendChild(b);
      }
      if (old) { old.classList.add('is-out'); old.querySelectorAll('button').forEach(b => b.tabIndex = -1); setTimeout(() => old.remove(), 220); }
      colSw.appendChild(set); requestAnimationFrame(() => set.classList.remove('is-in'));
      colN.textContent = c.scene.nav;
    }
    if (pulseHex) { const b = colSw.querySelector(`.h-sw-set:last-child [data-hex="${pulseHex}"]`); if (b) { b.classList.remove('is-pulse'); void b.offsetWidth; b.classList.add('is-pulse'); } }
  }
  colSw.addEventListener('click', e => {
    const b = e.target.closest('.h-sw'); if (!b) return;
    const hex = b.dataset.hex; APP.copy(hex, 'Copied ' + hex);
    b.classList.remove('is-pulse'); void b.offsetWidth; b.classList.add('is-pulse');
  });

  /* ---------- light widget: the colour of the light on the points ---------- */
  const ltSw = wid.querySelector('.h-lt-sw'), ltV = wid.querySelector('.h-lt-v'), ltCy = wid.querySelector('.h-lt-cy');
  const lightTarget = new THREE.Color();
  let lightI = 0;
  try { const v = +localStorage.getItem('vt-light'); if (v >= 0 && v < LIGHTS.length) lightI = v | 0; } catch { }
  LIGHTS.forEach((l, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'h-lt-b'; b.dataset.i = i;
    b.style.setProperty('--c', lightCSS(l)); b.setAttribute('aria-label', l.n + ' light'); b.setAttribute('aria-pressed', 'false');
    b.innerHTML = '<span aria-hidden="true"></span>';
    ltSw.appendChild(b);
  });
  function swapIn(host, cls, make) {
    const old = [...host.children].filter(x => !x.classList.contains('is-out'));
    const n = make(); n.classList.add(cls, 'is-in'); host.appendChild(n);
    requestAnimationFrame(() => n.classList.remove('is-in'));
    for (const o of old) { o.classList.add('is-out'); setTimeout(() => o.remove(), 220); }
  }
  function setLight(i, pulse) {
    lightI = i; const l = LIGHTS[i];
    lightTarget.setRGB(...oklchToSRGB(l.l, l.c, l.h), THREE.SRGBColorSpace);
    ltSw.querySelectorAll('.h-lt-b').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.i === i)));
    swapIn(ltV, 'h-lt-a', () => { const e = document.createElement('span'); e.textContent = l.n; return e; });
    swapIn(ltCy, 'h-lt-d', () => { const e = document.createElement('span'); e.style.setProperty('--c', lightCSS(l)); return e; });
    const nx = LIGHTS[(i + 1) % LIGHTS.length];
    ltCy.setAttribute('aria-label', `Light: ${l.n}. Change to ${nx.n}`);
    if (pulse) { pulse.classList.remove('is-pulse'); void pulse.offsetWidth; pulse.classList.add('is-pulse'); }
    try { localStorage.setItem('vt-light', String(i)); } catch { }
  }
  ltSw.addEventListener('click', e => { const b = e.target.closest('.h-lt-b'); if (b) setLight(+b.dataset.i, b); });
  ltCy.addEventListener('click', () => setLight((lightI + 1) % LIGHTS.length, ltCy));
  ltCy.innerHTML = '';
  setLight(lightI);
  PU.uLight.value.copy(lightTarget);

  /* ---------- die widget ---------- */
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function showPips(n) { [...dieCube.children].forEach((p, i) => p.classList.toggle('on', PIPS[n].includes(i))); }
  showPips(5);
  let rolling = false;
  dieBtn.addEventListener('click', () => {
    if (rolling) return;
    const idx = (Math.random() * clusters.length) | 0, c = clusters[idx];
    const face = (idx % 6) + 1;
    if (RM.matches) { showPips(face); openCluster(c, dieBtn); return; }
    rolling = true; dieBtn.classList.add('is-roll');
    clusters.find(x => x.id === 'ocs')?.motif.die?.roll();  // secondary action: the board's die rolls too
    let k = 0; const iv = setInterval(() => showPips(1 + (k++ % 6)), 55);
    setTimeout(() => {
      clearInterval(iv); showPips(face); dieBtn.classList.remove('is-roll'); dieBtn.classList.add('is-land');
      swapText(dieT, c.scene.nav);
      setTimeout(() => { dieBtn.classList.remove('is-land'); rolling = false; openCluster(c, dieBtn); }, 160);
      setTimeout(() => swapText(dieT, 'Roll for a project'), 1600);
    }, 380);
  });
  function swapText(host, text) {
    const old = host.firstElementChild; const n = document.createElement('span'); n.className = 'h-die-a is-in'; n.textContent = text;
    host.appendChild(n); requestAnimationFrame(() => n.classList.remove('is-in'));
    if (old) { old.classList.add('is-out'); setTimeout(() => old.remove(), 220); }
  }

  /* ======================================================================
     CAMERA RIG: drag orbits, wheel / pinch flies, momentum + rubber band
     ====================================================================== */
  const rig = { yaw: 0, pitch: 0, z: 30, vy: 0, vp: 0, vz: 0, held: false };
  const B = { yaw: [-0.75, 0.75], pitch: [-0.42, 0.42], z: [-16, 30] };
  function zBounds() { return [-16, L.camZ + 2]; }
  function rigPose(r, out) {
    const Pz = Math.min(0, r.z - 14), D = r.z - Pz;
    const piv = new THREE.Vector3(0, 0, Pz);
    out.pos.set(Math.sin(r.yaw) * Math.cos(r.pitch) * D, Math.sin(r.pitch) * D, Pz + Math.cos(r.yaw) * Math.cos(r.pitch) * D);
    out.look.copy(piv); return out;
  }
  const pose = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  let flight = null, savedRig = null;

  function setCamera() {
    if (flight) {
      const t = clamp((performance.now() - flight.t0) / flight.dur, 0, 1), e = easeIO(t);
      // quadratic bezier arc
      const a = flight.from, b = flight.to, m = flight.mid;
      const u = 1 - e;
      camera.position.set(u * u * a.x + 2 * u * e * m.x + e * e * b.x, u * u * a.y + 2 * u * e * m.y + e * e * b.y, u * u * a.z + 2 * u * e * m.z + e * e * b.z);
      const lk = flight.lookFrom.clone().lerp(flight.lookTo, easeIO(Math.min(1, t * 1.3)));
      camera.lookAt(lk);
      if (t >= 0.62 && !flight.went) { flight.went = true; flight.onArrive?.(); }
      if (t >= 1) { flight.done = true; if (flight.back) flight = null; }
      return;
    }
    rigPose(rig, pose); camera.position.copy(pose.pos); camera.lookAt(pose.look);
  }

  function flyTo(c, onArrive, ms = 650) {
    const centre = c.root.getWorldPosition(new THREE.Vector3());
    const dir = camera.position.clone().sub(centre).normalize();
    const dist = (PHONE ? 6.2 : 7.2) * L.s + 2;
    const to = centre.clone().addScaledVector(dir, dist); to.y += 0.3;
    const from = camera.position.clone();
    const mid = from.clone().lerp(to, 0.5); mid.y += from.distanceTo(to) * 0.18; mid.x += (to.x - from.x) * 0.15;
    const lookFrom = camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(20));
    savedRig = savedRig || { ...rig };
    flight = { t0: performance.now(), dur: ms, from, to, mid, lookFrom, lookTo: centre, onArrive, id: c.id };
  }
  function flyBack() {
    if (!savedRig) { flight = null; return; }
    Object.assign(rig, savedRig, { vy: 0, vp: 0, vz: 0, held: false }); savedRig = null;
    if (RM.matches || !flight) { flight = null; return; }
    rigPose(rig, pose);
    const from = camera.position.clone();
    const lookFrom = camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(8));
    const mid = from.clone().lerp(pose.pos, .5); mid.y += from.distanceTo(pose.pos) * .12;
    flight = { t0: performance.now(), dur: 520, from, to: pose.pos.clone(), mid, lookFrom, lookTo: pose.look.clone(), back: true, went: true };
  }
  function cancelFlight() { if (flight && !flight.went) { flight = null; savedRig && Object.assign(rig, savedRig); savedRig = null; flyingId = null; } }

  let flyingId = null;
  function openCluster(c, fromEl) {
    if (RM.matches) { APP.go('/work/' + c.id, fromEl); return; }
    flyingId = c.id;
    flyTo(c, () => APP.go('/work/' + c.id, fromEl));
  }

  /* ======================================================================
     INPUT
     ====================================================================== */
  const ptr = { x: 0, y: 0, nx: 9, ny: 9, inside: false, moved: false };
  const ray = new THREE.Raycaster(); ray.params.Line.threshold = 0.06;
  const ndc = new THREE.Vector2();
  const pointers = new Map();
  let drag = null, pinch = null, lastInput = performance.now(), hoverCard = null, hoverCluster = null, focusLabel = null, pickC = null, onPic = false;
  const ptrV = { x: 0, y: 0, t: 0, px: 0, py: 0 };

  function setNDC(e) { const r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.nx = ptr.x / r.width * 2 - 1; ptr.ny = -(ptr.y / r.height) * 2 + 1; }
  function pick(list) { ndc.set(ptr.nx, ptr.ny); ray.setFromCamera(ndc, camera); return ray.intersectObjects(list, false)[0] || null; }
  function clusterOf(o) { while (o) { if (o.userData.cluster) return o.userData.cluster; o = o.parent; } return null; }

  canvas.addEventListener('pointerdown', e => {
    if (!routeActive()) return;
    lastInput = performance.now(); cancelFlight();
    if (document.activeElement?.closest?.('#home-apps')) document.activeElement.blur();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setNDC(e);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; drag = null; return;
    }
    const h = pick(pickables);
    const dieSt = clusters.find(c => c.id === 'ocs')?.motif.die;
    if (h && h.object.userData.die && dieSt) {
      dieSt.held = true; drag = { die: dieSt, x: e.clientX, y: e.clientY, t: performance.now(), hist: [] }; canvas.classList.add('is-grab');
      return;
    }
    drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: false, hit: h || pick(spheres), hist: [], pt: e.pointerType };
    rig.held = true; rig.vy = rig.vp = 0;
  });
  const plane = new THREE.Plane(), hitP = new THREE.Vector3(), tmpV = new THREE.Vector3();
  canvas.addEventListener('pointermove', e => {
    setNDC(e); ptr.inside = true; lastInput = performance.now();
    { // pointer velocity (px/s) for the wind direction of the sand
      const t = performance.now(), d = Math.max(4, t - ptrV.t);
      if (t - ptrV.t < 120) { ptrV.x = lerp(ptrV.x, (ptr.x - ptrV.px) / d * 1000, 0.35); ptrV.y = lerp(ptrV.y, (ptr.y - ptrV.py) / d * 1000, 0.35); }
      ptrV.t = t; ptrV.px = ptr.x; ptrV.py = ptr.y;
    }
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const dz = (d - pinch.d) * 0.06; rig.z += resist(rig.z, -dz, ...zBounds());
      rig.yaw -= (mx - pinch.mx) * 0.004; rig.pitch += (my - pinch.my) * 0.004;
      pinch.d = d; pinch.mx = mx; pinch.my = my; return;
    }
    if (!drag) return;
    const now = performance.now();
    if (drag.die) {
      const dieSt = drag.die, board = dieSt.board;
      // move the die in the board plane under the pointer (raised)
      ndc.set(ptr.nx, ptr.ny); ray.setFromCamera(ndc, camera);
      board.updateMatrixWorld(); const n = new THREE.Vector3(0, 1, 0).transformDirection(board.matrixWorld);
      const o = board.localToWorld(new THREE.Vector3(0, 1.1, 0));
      plane.setFromNormalAndCoplanarPoint(n, o);
      if (ray.ray.intersectPlane(plane, hitP)) { board.worldToLocal(hitP); dieSt.s.x = clamp(hitP.x, -1.45, 1.45); dieSt.s.z = clamp(hitP.z, -1.45, 1.45); dieSt.s.y = 1.1; }
      drag.hist.push({ t: now, x: dieSt.s.x, z: dieSt.s.z }); if (drag.hist.length > 6) drag.hist.shift();
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > (e.pointerType === 'touch' ? 10 : 6)) { drag.moved = true; canvas.classList.add('is-drag'); }
    if (drag.moved) {
      const k = 2.4 / Math.max(H, 500);
      rig.yaw = rig.yaw - resist(rig.yaw, dx * k, ...B.yaw) * 1;
      const dp = dy * k; rig.pitch = rig.pitch + resist(rig.pitch, dp, ...B.pitch);
      drag.hist.push({ t: now, dx: -dx * k, dy: dp }); if (drag.hist.length > 6) drag.hist.shift();
    }
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (e.pointerType !== 'mouse') ptr.inside = false;
    if (pinch) { if (pointers.size < 2) pinch = null; return; }
    if (!drag) return;
    canvas.classList.remove('is-drag', 'is-grab');
    const now = performance.now();
    if (drag.die) {
      const h = drag.hist.filter(p => now - p.t < 120), dieSt = drag.die;
      if (h.length >= 2) { const a = h[0], b = h[h.length - 1], dt = Math.max(0.016, (b.t - a.t) / 1000); dieSt.throw((b.x - a.x) / dt, 4 + Math.random() * 2, (b.z - a.z) / dt); }
      else dieSt.throw((Math.random() - .5) * 4, 5, (Math.random() - .5) * 4);
      drag = null; return;
    }
    rig.held = false;
    if (drag.moved) {
      const h = drag.hist.filter(p => now - p.t < 100);
      if (h.length) { const dt = Math.max(0.016, (now - h[0].t) / 1000); rig.vy = h.reduce((a, p) => a + p.dx, 0) / dt; rig.vp = h.reduce((a, p) => a + p.dy, 0) / dt; }
    } else if (e.type === 'pointerup') click(drag.hit, drag.pt);
    drag = null;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => { ptr.inside = false; });

  function click(h, pt) {
    if (h && !h.object.userData.card && L.ins.compact && inPicture()) h = null; // on small screens the picture stands in front of the dimmed clusters
    if (!h) {
      // the picture in the middle opens its project; a tap on empty field lets a touch pick go
      if (inPicture()) { const c = keyCluster(cloud.to), r = cloud.rect; if (c) APP.go('/work/' + c.id, { getBoundingClientRect: () => new DOMRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0) }); }
      else if (pt !== 'mouse') pickC = null;
      return;
    }
    const o = h.object;
    if (o.userData.card) {
      const sc = o.userData.cluster.scene, i = sc.order.indexOf(o.userData.key);
      const proxy = { getBoundingClientRect: () => sel.classList.contains('on') ? sel.getBoundingClientRect() : new DOMRect(ptr.x - 20, ptr.y - 20, 40, 40), focus: () => o.userData.cluster.label.focus({ preventScroll: true }) };
      APP.lightbox(sc.order, Math.max(0, i), proxy);
      return;
    }
    const c = o.userData.motif || clusterOf(o);
    if (!c) return;
    setColours(c);
    if (pt && pt !== 'mouse') pickC = c; // touch has no hover: a tap on a project picks it for the cloud
    if (c.tap) { const lp = c.root.worldToLocal(h.point.clone()); c.tap(lp); }
  }

  homeEl.addEventListener('wheel', e => {
    if (!routeActive()) return;
    e.preventDefault(); lastInput = performance.now(); cancelFlight();
    const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * H : e.deltaY;
    const [mn, mx] = zBounds();
    const out = (rig.z < mn && d > 0) || (rig.z > mx && d < 0);
    rig.vz += -clamp(d, -120, 120) * (e.ctrlKey ? 0.9 : 0.28) * (out ? 0.3 : 1);
  }, { passive: false });
  // no page scroll / pull-to-refresh on the home screen
  homeEl.addEventListener('touchmove', e => { if (e.target === canvas) e.preventDefault(); }, { passive: false });

  /* labels: hover + keyboard */
  appsEl.addEventListener('click', e => {
    const a = e.target.closest('.ha-lab'); if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    a.classList.remove('is-press'); void a.offsetWidth; a.classList.add('is-press');
    openCluster(clusters.find(c => c.id === a.dataset.id), a);
  });
  appsEl.addEventListener('pointerover', e => { const a = e.target.closest('.ha-lab'); focusLabel = a ? clusters.find(c => c.id === a.dataset.id) : focusLabel; });
  appsEl.addEventListener('pointerout', e => { const a = e.target.closest('.ha-lab'); if (a && document.activeElement !== a) focusLabel = null; });
  appsEl.addEventListener('focusin', e => { const a = e.target.closest('.ha-lab'); if (a) focusLabel = clusters.find(c => c.id === a.dataset.id); });
  appsEl.addEventListener('focusout', e => { if (e.target.closest('.ha-lab')) focusLabel = null; });
  homeEl.addEventListener('keydown', e => {
    if (!routeActive() || !/^Arrow/.test(e.key)) return;
    const curA = document.activeElement?.closest?.('.ha-lab');
    if (!curA && !homeEl.contains(document.activeElement) && document.activeElement !== document.body) return;
    if (document.activeElement?.closest?.('.h-wid')) return;
    e.preventDefault();
    if (!curA) { labels[0].focus({ preventScroll: true }); return; }
    const from = clusters.find(c => c.id === curA.dataset.id);
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    let best = null, bs = Infinity;
    for (const c of clusters) {
      if (c === from) continue;
      const dx = c.sx - from.sx, dy = c.sy - from.sy, along = dx * dir[0] + dy * dir[1];
      if (along <= 4) continue;
      const across = Math.abs(dx * dir[1] - dy * dir[0]), score = along + across * 2.2;
      if (score < bs) { bs = score; best = c; }
    }
    if (!best) { const i = clusters.indexOf(from), n = clusters.length; best = clusters[(i + (dir[0] + dir[1] > 0 ? 1 : n - 1)) % n]; }
    best.label.focus({ preventScroll: true });
  });
  // Space: the cloud gathers into the next project's picture (focus moves to that project, so it is the same as the arrows)
  document.addEventListener('keydown', e => {
    if (e.key !== ' ' && e.code !== 'Space') return;
    if (!routeActive() || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY)$/.test(t.tagName || '') || t.closest?.('[role="button"],dialog'))) return;
    if (document.getElementById('lb')?.open) return;
    e.preventDefault();
    const cur = focusLabel || keyCluster(cloud.queued ?? cloud.to);
    const i = cur ? clusters.indexOf(cur) : -1;
    labels[(i + 1) % clusters.length].focus({ preventScroll: true });
  });
  document.addEventListener('keydown', e => {
    // from anywhere on the home screen, arrows start on the first project
    if (!routeActive() || !/^Arrow/.test(e.key) || document.activeElement !== document.body) return;
    e.preventDefault(); labels[0].focus({ preventScroll: true });
  });

  /* ======================================================================
     THE VAIDANT CURSOR (ambient; never takes input)
     ====================================================================== */
  const cursorS = { on: false, t: 0, next: 9 + Math.random() * 5, x: -60, y: -60, steps: null };
  function projectWorld(v, out = {}) { tmpV.copy(v).project(camera); out.x = (tmpV.x + 1) / 2 * W; out.y = (1 - tmpV.y) / 2 * H; out.behind = tmpV.z > 1; return out; }
  function startCursorAct() {
    const acts = [];
    const ocs = clusters.find(c => c.id === 'ocs');
    const dieSt = ocs.motif.die;
    if (dieSt && !dieSt.held) acts.push('die');
    acts.push('drop');
    const act = acts[(Math.random() * acts.length) | 0];
    const start = { x: W * (Math.random() < .5 ? -0.05 : 1.05), y: H * (0.25 + Math.random() * 0.5) };
    cursorS.x = start.x; cursorS.y = start.y;
    cur.classList.remove('is-drop'); cur.classList.add('on');
    if (act === 'die') {
      const wp = () => dieSt.mesh.getWorldPosition(new THREE.Vector3());
      cursorS.steps = [
        { dur: 900, to: () => projectWorld(wp()) },
        { dur: 160, to: () => projectWorld(wp()), press: true, run: () => { dieSt.held = true; dieSt.s.y = 1.1; } },
        { dur: 260, to: () => projectWorld(wp()), run: () => dieSt.throw((Math.random() - .5) * 7, 6, (Math.random() - .5) * 7) },
        { dur: 700, to: () => ({ x: start.x, y: start.y }), out: true },
      ];
    } else {
      const cand = clusters.filter(c => c.scene.sw.length && !c.focusLock);
      const c = cand[(Math.random() * cand.length) | 0];
      const card = c.cards[0];
      const hexes = swatchesOf(c.scene); const hex = hexes[(Math.random() * hexes.length) | 0];
      const wp = () => card.face.getWorldPosition(new THREE.Vector3());
      cursorS.steps = [
        { dur: 900, to: () => projectWorld(wp()), run: () => cur.classList.add('is-drop') },
        { dur: 200, to: () => projectWorld(wp()), press: true, run: () => { chip.style.setProperty('--c', hex); chip.querySelector('span').textContent = hex; chip.classList.add('on'); if (!focusLabel && !hoverCluster) setColours(c, hex); } },
        { dur: 900, to: () => projectWorld(wp()) },
        { dur: 700, to: () => ({ x: start.x, y: start.y }), out: true, run: () => { chip.classList.remove('on'); cur.classList.remove('is-drop'); } },
      ];
    }
    cursorS.on = true; cursorS.i = 0; cursorS.st = performance.now(); cursorS.from = { x: cursorS.x, y: cursorS.y };
  }
  function updateCursor(now) {
    if (!cursorS.on) return;
    const s = cursorS.steps[cursorS.i];
    const t = clamp((now - cursorS.st) / s.dur, 0, 1), e = easeIO(t), to = s.to();
    cursorS.x = lerp(cursorS.from.x, to.x, e); cursorS.y = lerp(cursorS.from.y, to.y, e);
    // slight arc
    const arc = Math.sin(t * Math.PI) * 24 * (s.dur > 500 ? 1 : 0);
    cur.style.transform = `translate3d(${cursorS.x}px, ${cursorS.y - arc}px, 0)`;
    cur.classList.toggle('is-press', !!s.press && t < 1);
    chip.style.transform = `translate3d(${cursorS.x + 14}px, ${cursorS.y + 22}px, 0)`;
    if (t >= 1) {
      s.run?.(); cursorS.i++; cursorS.st = now; cursorS.from = { x: cursorS.x, y: cursorS.y };
      if (cursorS.i >= cursorS.steps.length) { cursorS.on = false; cur.classList.remove('on'); cursorS.next = 14 + Math.random() * 8; }
    }
  }

  /* ======================================================================
     LOOP
     ====================================================================== */
  let running = false, raf = 0, last = 0, tAmb = 0, appearT = RM.matches ? 9 : 0, keepAlive = 0;
  const ctx = { tilt: null, flyV: 0 };
  const camWorld = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();

  function routeActive() { const r = APP.route(); return !r || r.base === '/'; }

  function resize() {
    W = innerWidth; H = innerHeight;
    const phoneNow = matchMedia('(pointer: coarse), (max-width: 900px)').matches;
    const dpr = Math.min(devicePixelRatio || 1, phoneNow ? 1.5 : 2);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    L = layoutField(W, H, PHONE);
    camera.fov = L.fov; camera.aspect = W / H; camera.updateProjectionMatrix();
    clusters.forEach((c, i) => { const p = L.centres[i]; c.base.set(p.x, p.y, p.z); c.root.scale.setScalar(L.s); });
    PU.uPx.value = dpr * (H / 900) * (PHONE ? 1.15 : 1); PU.uAspect.value = W / H;
    clusters.forEach(c => { if (c.starMat) c.starMat.uniforms.uPx.value = dpr * H / 900; });
    for (let i = 0; i < 8; i++) PU.uCl.value[i].copy(clusters[i].base); PU.uCl.value[8].set(0, 0, 0);
    if (rt) { rt.setSize(Math.floor(W * dpr), Math.floor(H * dpr)); post.material.uniforms.uAspect.value = W / H; }
    rig.z = clamp(rig.z, -16, L.camZ + 2);
    layoutCloud();
    fxDpr = Math.min(devicePixelRatio || 1, phoneNow ? 1.5 : 2); fx.width = Math.round(W * fxDpr); fx.height = Math.round(H * fxDpr); fxDirty = true;
    if (nameReady) buildName();
    measureLabels();
  }

  // reduced motion: nothing moves by itself, so once input has been quiet for 2s the loop only ticks (no work, no draw)
  let wakeAt = performance.now();
  for (const t of ['pointermove', 'pointerdown', 'pointerup', 'pointerout', 'wheel', 'keydown', 'keyup', 'focusin', 'focusout', 'click']) homeEl.addEventListener(t, () => { wakeAt = performance.now(); }, { passive: true, capture: true });
  addEventListener('resize', () => { wakeAt = performance.now(); });
  function frame(now) {
    if (!routeActive() && now > keepAlive) { stop(); return; }
    raf = requestAnimationFrame(frame);
    if (RM.matches && !flight && !drag && now - wakeAt > 2000 && loadingNow === 0) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const motion = !RM.matches;
    if (motion) tAmb += dt;
    T.time.value = tAmb;
    appearT += dt;

    // appear: dust converges and clusters assemble, all within ~1.2s
    PU.uAsm.value = motion ? Math.min(2, appearT * 1.25) : 2;
    if (nameReady) PU.uNameA.value = motion ? Math.min(2, (now - nameReady) / 1000 * 1.4) : 2;

    // camera rig physics
    if (!flight) {
      if (!rig.held) {
        [rig.yaw, rig.vy] = band(rig.yaw, rig.vy, ...B.yaw, dt, false);
        [rig.pitch, rig.vp] = band(rig.pitch, rig.vp, ...B.pitch, dt, false);
      }
      [rig.z, rig.vz] = band(rig.z, rig.vz, ...zBounds(), dt, false, 60, 3.6);
    }
    setCamera();
    camera.updateMatrixWorld();
    camWorld.copy(camera.position);

    // pointer hover (only when the pointer is over the field and not dragging)
    let hc = null, hcl = null, hpt = null;
    if (ptr.inside && !(drag && drag.moved) && !flight) {
      const h = pick(pickables) || pick(spheres);
      if (h) { hcl = h.object.userData.cluster || h.object.userData.motif || clusterOf(h.object); if (h.object.userData.card) { hc = h.object; hpt = h.uv; } }
    }
    if (!ptr.inside) hcl = null;
    // over the picture in the middle: it stays, and it opens its project
    onPic = (!hcl || (L.ins.compact && !hc)) && ptr.inside && !(drag && drag.moved) && !flight && inPicture();
    if (onPic) hcl = keyCluster(cloud.to);
    hoverCard = hc; hoverCluster = hcl;
    const cs = drag?.moved ? 'grabbing' : hc ? 'zoom-in' : onPic ? 'pointer' : (hcl && hcl.tap) ? 'pointer' : 'grab';
    if (canvas._cs !== cs) { canvas.style.cursor = cs; canvas._cs = cs; }

    const focusC = flyingId ? clusters.find(c => c.id === flyingId) : (focusLabel || hoverCluster || pickC);
    if (focusC && focusC !== colFor) setColours(focusC);
    // the cloud follows what has focus
    ptrV.x *= Math.exp(-dt * 5); ptrV.y *= Math.exp(-dt * 5);
    wishCloud(focusC, now);
    stepCloud(dt, now);
    if (appearT > 2.5) preloadPictures(now);
    PU.uLight.value.lerp(lightTarget, motion ? 1 - Math.exp(-dt * 6) : 1);

    // ocs board tilts toward the pointer when hovered
    ctx.tilt = hoverCluster?.id === 'ocs' ? { x: ptr.nx, y: ptr.ny } : null;
    ctx.flyV = flight ? 0 : rig.vz;

    // clusters: drift, fan, appear, dim
    const clDim = PU.uClDim.value;
    clusters.forEach((c, i) => {
      const isF = focusC === c;
      c.focus = damp(c.focus, isF ? 1 : 0, 9, dt);
      c.dim = damp(c.dim, focusC && !isF ? 0.32 : 1, 8, dt);
      const ap = motion ? clamp((appearT - 0.18 - i * 0.07) / 0.5, 0, 1) : 1;
      const sc = L.s * (0.55 + 0.45 * easeBack(ap));
      c.root.scale.setScalar(sc);
      c.root.position.set(
        c.base.x + (motion ? Math.sin(tAmb * .13 + i) * 0.22 : 0),
        c.base.y + (motion ? Math.cos(tAmb * .17 + i * 2) * 0.26 : 0),
        c.base.z + (motion ? Math.sin(tAmb * .11 + i * 3) * 0.3 : 0));
      c.root.rotation.y = (motion ? Math.sin(tAmb * .07 + i) * 0.12 : 0) + (camera.position.x - c.root.position.x) * 0.012;
      c.root.visible = ap > 0;
      // fan spreads on hover/focus
      const sizes = c.cards.map(k => k.size);
      const fan = fanLayout(sizes, easeOut3(c.focus));
      c.cards.forEach((k, j) => {
        const f = fan[j];
        k.g.position.set(f.x, f.y + c.cardsY + (motion ? Math.sin(tAmb * .6 + k.seed) * 0.05 : 0), f.z + c.focus * 0.4 * (j === Math.floor(c.cards.length / 2) ? 1 : 0.3));
        k.g.rotation.set(motion ? Math.sin(tAmb * .4 + k.seed) * 0.03 : 0, f.ry, f.rz);
        const u = k.face.material.uniforms;
        const isH = hc === k.face;
        k.hover = damp(k.hover, isH ? 1 : 0, isH ? 10 : 6, dt);
        if (isH && hpt) { k.ptr.lerp(hpt, 1 - Math.exp(-dt * 22)); k.ptr2.lerp(hpt, 1 - Math.exp(-dt * 6)); }
        u.uHover.value = k.hover; u.uPtr.value.copy(k.ptr); u.uPtr2.value.copy(k.ptr2);
        u.uOn.value = motion ? clamp((appearT - 0.3 - i * 0.07 - j * 0.05) / 0.55, 0, 1) : 1;
      });
      // dim
      const d = c.dim;
      for (const m of c.mats) { if (!m.userData.base) m.userData.base = { c: m.color.clone(), e: m.emissive ? m.emissive.clone() : null }; m.color.copy(m.userData.base.c).multiplyScalar(d); if (m.emissive) m.emissive.copy(m.userData.base.e).multiplyScalar(d); }
      for (const m of c.smats) if (m.uniforms.uDim) m.uniforms.uDim.value = d;
      clDim[i] = d;
      PU.uCl.value[i].copy(c.root.position);
      if (motion || !c.updatedOnce || c.id === 'ocs') { c.update?.(tAmb, motion || c.id === 'ocs' ? dt : 0, ctx); c.updatedOnce = true; }
      // lazy texture loading once the cluster is on screen
      if (!c.loaded && appearT > 0.1) {
        projectWorld(c.root.position, tmpP);
        if (!tmpP.behind && tmpP.x > -W * .2 && tmpP.x < W * 1.2 && tmpP.y > -H * .2 && tmpP.y < H * 1.2 && loadingNow < 2) loadCluster(c);
      }
    });

    // zod: the lead fish looks at the pointer
    const zod = clusters.find(c => c.id === 'zod');
    if (zod?.motif.eye) {
      const { lead, pupil, eyeW } = zod.motif.eye;
      ndc.set(ptr.inside ? ptr.nx : 0, ptr.inside ? ptr.ny : 0); ray.setFromCamera(ndc, camera);
      const ep = eyeW.getWorldPosition(tmpA);
      const along = tmpB.copy(ep).sub(ray.ray.origin).dot(ray.ray.direction);
      const tgtW = ray.ray.at(Math.max(1, along), tmpB);
      const loc = lead.worldToLocal(tgtW.clone());
      const dx = loc.x - eyeW.position.x, dy = loc.y - eyeW.position.y, dl = Math.hypot(dx, dy) || 1, m = Math.min(1, dl / 0.6) * 0.036;
      pupil.position.x = damp(pupil.position.x, eyeW.position.x + dx / dl * m, 14, dt);
      pupil.position.y = damp(pupil.position.y, eyeW.position.y + dy / dl * m, 14, dt);
    }

    // particles: thermal under the pointer on desktop
    PU.uThermal.value = damp(PU.uThermal.value, FINE && ptr.inside && !drag?.moved ? 1 : 0, 6, dt);
    PU.uPtr.value.set(ptr.nx, ptr.ny);

    // silk: follows the pointer softly, tinted by the focused project
    const sp = silkPoint();
    if (sp) { silkU.uP.value.x = damp(silkU.uP.value.x, sp.x, 2.2, dt); silkU.uP.value.y = damp(silkU.uP.value.y, sp.y, 2.2, dt); }
    silkU.uPA.value = damp(silkU.uPA.value, ptr.inside && motion ? 1 : 0, 1.5, dt);
    tmpCol.set(focusC ? focusC.scene.pal[2] : '#8f8f95');
    silkU.uSheen.value.lerp(tmpCol, 1 - Math.exp(-dt * 3));
    tmpCol.set(focusC ? focusC.scene.pal[1] : '#17161a'); tmpCol.lerp(silkBase, 0.45);
    silkU.uCol.value.lerp(tmpCol, 1 - Math.exp(-dt * 3));

    // field breathes very slightly (not a camera move)
    field.rotation.y = motion ? Math.sin(tAmb * 0.05) * 0.03 : 0;

    // labels + selection box + the cloud's overlays
    placeLabels();
    placeSelection();
    field.updateMatrixWorld();
    drawFx(now, dt, motion);
    if (motion && !PHONE) {
      if (!cursorS.on && !RM.matches && now - lastInput > 4500 && !flight) { cursorS.next -= dt; if (cursorS.next <= 0) startCursorAct(); }
      updateCursor(now);
    }

    // render, with a fisheye pass during fast pans on desktop
    const speed = (Math.abs(rig.yaw - prevRig.yaw) + Math.abs(rig.pitch - prevRig.pitch) + Math.abs(rig.z - prevRig.z) * 0.02) / dt;
    prevRig.yaw = rig.yaw; prevRig.pitch = rig.pitch; prevRig.z = rig.z;
    fish = damp(fish, rt && motion && !flight ? clamp((speed - 0.5) * 0.14, 0, 0.3) : 0, 6, dt);
    if (rt && fish > 0.004) {
      post.material.uniforms.uK.value = fish;
      renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    } else renderer.render(scene, camera);
  }
  const tmpP = {}, tmpCol = new THREE.Color(), silkBase = new THREE.Color('#1d1a24'), prevRig = { yaw: 0, pitch: 0, z: 30 };
  const silkPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 46);
  function silkPoint() { if (!ptr.inside) return null; ndc.set(ptr.nx, ptr.ny); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(silkPlane, hitP) ? { x: hitP.x, y: hitP.y } : null; }

  let loadingNow = 0;
  function loadCluster(c) {
    c.loaded = true; loadingNow++;
    const jobs = c.cards.map(k => texFor(k.key).then(t => {
      const u = k.face.material.uniforms; u.map.value = t; u.uHas.value = 1; u.uTexel.value.set(1 / t.image.width, 1 / t.image.height);
    }).catch(() => { }));
    if (c.load) jobs.push(c.load().catch(() => { }));
    Promise.all(jobs).finally(() => { loadingNow--; wakeAt = performance.now(); });
  }

  /* ---------- the cloud's overlays: marks, trackers, links, one scan (a 2D canvas over the field) ---------- */
  let fxDpr = 1, fxDirty = true, ovA = 0;
  const fxP = new THREE.Vector3();
  function fieldToScreen(x, y, z, out) { fxP.set(x, y, z).applyMatrix4(field.matrixWorld).project(camera); out[0] = (fxP.x + 1) / 2 * W; out[1] = (1 - fxP.y) / 2 * H; return out; }
  const fxC = [[0, 0], [0, 0], [0, 0], [0, 0]];
  function inPicture() { const r = cloud.rect; return !!r && ptr.x >= r.x0 && ptr.x <= r.x1 && ptr.y >= r.y0 && ptr.y <= r.y1; }
  function drawFx(now, dt, motion) {
    const pic = cloud.to !== 'name' ? picture(cloud.to) : null;
    cloud.rect = null;
    if (pic) {
      const b = pic.box;
      [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sy], i) => fieldToScreen(b.x + sx * b.w / 2, b.y + sy * b.h / 2, b.z, fxC[i]));
      cloud.rect = { x0: Math.min(...fxC.map(p => p[0])), x1: Math.max(...fxC.map(p => p[0])), y0: Math.min(...fxC.map(p => p[1])), y1: Math.max(...fxC.map(p => p[1])) };
    }
    const show = !!pic && cloud.landed;
    ovA = motion ? damp(ovA, show ? 1 : 0, show ? 9 : 20, dt) : (show ? 1 : 0);
    PU.uScan.value.y = 0;
    if (ovA < 0.01 || !pic) { if (fxDirty) { fxg.setTransform(1, 0, 0, 1, 0, 0); fxg.clearRect(0, 0, fx.width, fx.height); fxDirty = false; } return; }
    fxg.setTransform(fxDpr, 0, 0, fxDpr, 0, 0); fxg.clearRect(0, 0, W, H); fxDirty = true;
    const [r, g, bb] = hexRGB(keyCluster(pic.key)?.scene.pal[2] || '#ffffff').map(v => Math.round(v * 255));
    const ink = a => `rgb(${r} ${g} ${bb} / ${(a * ovA).toFixed(3)})`;
    const since = (now - cloud.landT) / 1000;
    fxg.lineWidth = 1; fxg.lineCap = 'square';
    // registration marks at the four corners
    const mk = motion ? easeOut3(clamp(since / 0.22, 0, 1)) : 1;
    fxC.forEach(([x, y], i) => {
      const ox = (i === 0 || i === 3) ? -12 : 12, oy = i < 2 ? -12 : 12, cx = x + ox, cy = y + oy, R = 4.5 * mk, A = 10 * mk;
      fxg.strokeStyle = ink(0.78);
      fxg.beginPath(); fxg.moveTo(cx - A, cy); fxg.lineTo(cx + A, cy); fxg.moveTo(cx, cy - A); fxg.lineTo(cx, cy + A); fxg.stroke();
      fxg.beginPath(); fxg.arc(cx, cy, R, 0, Math.PI * 2); fxg.stroke();
    });
    if (PHONE) return; // phones: marks only
    // frame name and size, Figma style
    fxg.font = '500 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'; fxg.textBaseline = 'bottom';
    fxg.fillStyle = ink(0.86); fxg.textAlign = 'left'; fxg.fillText(pic.w.t, fxC[0][0] + 14, fxC[0][1] - 8);
    fxg.fillStyle = ink(0.6); fxg.textAlign = 'right'; fxg.fillText(`${pic.w.w} \u00d7 ${pic.w.h2}`, fxC[1][0] - 14, fxC[1][1] - 8);
    // trackers lock on, one after another
    const arr = pic.arr, n = pic.tr.length, pos = [];
    fxg.textAlign = 'left'; fxg.textBaseline = 'top'; fxg.font = '500 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    pic.tr.forEach((i, k) => {
      const p = fieldToScreen(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2], [0, 0]); pos.push(p);
      const tk = motion ? clamp((since - 0.1 - k * 0.035) / 0.18, 0, 1) : 1; if (tk <= 0) return;
      const sz = lerp(22, 9, easeOut3(tk)) / 2, arm = 3.2;
      fxg.strokeStyle = ink(0.9 * tk);
      fxg.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = p[0] + sx * sz, y = p[1] + sy * sz; fxg.moveTo(x - sx * arm, y); fxg.lineTo(x, y); fxg.lineTo(x, y - sy * arm); }
      fxg.stroke();
      if (k < 3) { // where this point sits in the image, in its own pixels
        const px = Math.round(((arr[i * 4] - pic.box.x) / pic.box.w + 0.5) * pic.w.w), py = Math.round((0.5 - (arr[i * 4 + 1] - pic.box.y) / pic.box.h) * pic.w.h2);
        fxg.fillStyle = ink(0.62 * tk); fxg.fillText(`${px}, ${py}`, p[0] + 9, p[1] + 7);
      }
    });
    // links draw in between near trackers
    const lk = motion ? clamp((since - 0.15 - n * 0.035) / 0.3, 0, 1) : 1;
    if (lk > 0) {
      fxg.strokeStyle = ink(0.3); fxg.beginPath();
      for (const [a, b] of pic.links) { const p = pos[a], q = pos[b]; fxg.moveTo(p[0], p[1]); fxg.lineTo(lerp(p[0], q[0], easeOut3(lk)), lerp(p[1], q[1], easeOut3(lk))); }
      fxg.stroke();
    }
    // one scan once the picture has gathered
    const sk = since / 0.75;
    if (motion && sk > 0 && sk < 1) {
      const e = easeIO(sk), b = pic.box;
      const lx = [lerp(fxC[0][0], fxC[3][0], e), lerp(fxC[0][1], fxC[3][1], e)], rx = [lerp(fxC[1][0], fxC[2][0], e), lerp(fxC[1][1], fxC[2][1], e)];
      const fadeIn = Math.min(1, sk * 6) * Math.min(1, (1 - sk) * 5);
      const gr = fxg.createLinearGradient(0, lx[1] - 34, 0, lx[1]); gr.addColorStop(0, ink(0)); gr.addColorStop(1, ink(0.14 * fadeIn));
      fxg.fillStyle = gr; fxg.beginPath(); fxg.moveTo(lx[0], lx[1] - 34); fxg.lineTo(rx[0], rx[1] - 34); fxg.lineTo(rx[0], rx[1]); fxg.lineTo(lx[0], lx[1]); fxg.fill();
      fxg.strokeStyle = ink(0.85 * fadeIn); fxg.beginPath(); fxg.moveTo(lx[0] - 12, lx[1]); fxg.lineTo(rx[0] + 12, rx[1]); fxg.stroke();
      PU.uScan.value.set(b.y + b.h / 2 - b.h * e, fadeIn);
    }
  }

  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function placeLabels() {
    for (const c of clusters) {
      tmpA.copy(c.root.position); tmpA.y -= L.labelDrop * (c.root.scale.x / L.s);
      tmpA.applyMatrix4(field.matrixWorld);
      tmpB.copy(tmpA).applyMatrix4(camera.matrixWorldInverse);
      const behind = tmpB.z > -0.2;
      tmpA.project(camera);
      let x = (tmpA.x + 1) / 2 * W, y = (1 - tmpA.y) / 2 * H;
      if (behind) { x = W - x; y = H - 1; }
      const cl = clampLabel(x, y, c.lw, c.lh, W, H, L.ins);
      c.sx = cl.x; c.sy = cl.y;
      const tr = `translate3d(${(cl.x - c.lw / 2).toFixed(1)}px, ${cl.y.toFixed(1)}px, 0)`;
      if (c._tr !== tr) { c.label.style.transform = tr; c._tr = tr; }
      const edge = cl.edge || behind;
      if (c._edge !== edge) { c.label.classList.toggle('is-edge', edge); c._edge = edge; }
      const dim = c.dim < 0.6;
      if (c._dim !== dim) { c.label.classList.toggle('is-dim', dim); c._dim = dim; }
      const on = c.focus > 0.5;
      if (c._on !== on) { c.label.classList.toggle('is-on', on); c._on = on; }
    }
  }
  function placeSelection() {
    let face = hoverCard;
    if (!face && focusLabel && !flight) face = focusLabel.cards[Math.floor(focusLabel.cards.length / 2)]?.face;
    if (!face || flight) { if (sel._on) { sel.classList.remove('on'); sel._on = false; } return; }
    face.updateMatrixWorld();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].forEach(([u, v], i) => { corners[i].set(u, v, 0).applyMatrix4(face.matrixWorld).project(camera); const x = (corners[i].x + 1) / 2 * W, y = (1 - corners[i].y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    const key = face.userData.key, w = DATA.works[key];
    if (sel._key !== key) { selN.textContent = w.t; selD.textContent = `${w.w} \u00d7 ${w.h2}`; sel._key = key; }
    sel.style.transform = `translate3d(${x0.toFixed(1)}px, ${y0.toFixed(1)}px, 0)`;
    sel.style.width = (x1 - x0).toFixed(1) + 'px'; sel.style.height = (y1 - y0).toFixed(1) + 'px';
    if (!sel._on) { sel.classList.add('on'); sel._on = true; }
  }

  function start() { if (running || document.hidden || !routeActive()) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  addEventListener('resize', () => { resize(); if (!running) renderer.render(scene, camera); });
  RM.addEventListener?.('change', () => { if (RM.matches) { PU.uAsm.value = 2; appearT = 9; } });

  APP.on('/', {
    enter() {
      homeEl.classList.add('is-live'); wakeAt = performance.now();
      if (flyingId) { flyingId = null; flyBack(); }
      focusLabel = null;
      start();
    },
    leave() {
      homeEl.classList.remove('is-live');
      ptr.inside = false; sel.classList.remove('on'); sel._on = false; pickC = null;
      cursorS.on = false; cur.classList.remove('on'); chip.classList.remove('on');
      // let the flight finish behind the opening tab, then sleep
      keepAlive = flight && !RM.matches ? performance.now() + 520 : 0;
    },
  });

  resize();
  setColours(clusters[1]);
  buildName();
  document.fonts?.ready?.then(measureLabels);
  // first render even if the route isn't home yet (tab opens over it)
  setCamera(); renderer.render(scene, camera);
  start();
}
