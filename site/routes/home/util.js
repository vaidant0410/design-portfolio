// Home: pure helpers (no DOM, no WebGL). Ported from the earlier home screen (layout, fan, die, tangram, sand cloud, sampling).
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
  // the status bar and the dock grow with the reader's text size (Dynamic Type): --bar-h and --dock-h in tokens.css
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const bar = Math.max(44, 2.75 * rem), dock = Math.max(64, 4 * rem);
  return {
    top: bar + (compact ? 70 : 14),
    bottom: dock + 24 + 8,
    left: compact ? 10 : (W >= 1100 ? 168 : 132),
    right: compact ? 10 : (W >= 1100 ? 266 : 230),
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
  let pts = [], s = 1, nameW, nameY, picY = null, drop = CL_R * 0.62;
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
      // his name, its line and the page row across the top; two columns and four rows of projects below
      const band = 164 * k, t2 = top - band, fr = [0, 1 / 3, 2 / 3, 1], cols = [cx - w / 4, cx + w / 4];
      pts = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) pts.push({ x: cols[c], y: lerp(t2, bot, fr[r]) });
      s = Math.min(0.92, minDist(pts) / (2.1 * CL_R), (w / 2) / (2.15 * CL_R));
      nameW = w * 0.9; nameY = yT - 38 * k; picY = yT - 156 * k; // the picture takes the top band while the name makes way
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
  return { fov, camZ, centres, s, nameW, nameY, picY: picY ?? nameY, nameX: cx, visW, visH, k, ins, labelDrop: CL_R * s * 0.62 };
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
  const minY = 44 + pad, maxY = H - (64 + 24) - lh;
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
export const FACE_N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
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
  const cx = L.nameX, cy0 = L.picY ?? L.nameY;
  const xL = -visW / 2 + ins.left * k, xR = visW / 2 - ins.right * k, yT = visH / 2 - ins.top * k, yB = -visH / 2 + ins.bottom * k;
  if (ins.compact) {
    // in front of the dimmed clusters (z), scaled so it still looks the planned size
    const z = 3, f = (camZ - z) / camZ, w = Math.min(L.nameW * 0.96, ar * (yT - yB) * (ins.portrait ? 0.36 : 0.72), xR - xL) * f;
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

