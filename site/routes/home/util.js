// Home: small pure helpers.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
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
export function polyCentroid(p) { let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } return [x / p.length, y / p.length]; }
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

export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut3 = t => 1 - Math.pow(1 - t, 3);
export const easeBack = t => { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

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

/* ----------------------------------------------------------------------
   THE GATHERING CLOUD (my own take on gather.be-of-dao.com's sand cloud)
   Every name point also has a place in a project's key image. A drift line
   crosses the cloud, points on the fading side blow off like sand, hang,
   then gather into the next picture (swarm) or the picture melts down into
   the next one (melt). All of the motion runs in the vertex shader; these
   helpers prepare the targets and mirror the shader for the node harness.
   ---------------------------------------------------------------------- */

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

/** Wind (drift) direction in world xy from a screen-space pointer velocity (px/s, y down), or a fallback direction. */
export function windFrom(vx, vy, fb = [1, 0]) {
  const s = Math.hypot(vx, vy);
  if (s < 140) { const l = Math.hypot(fb[0], fb[1]) || 1; return [fb[0] / l, fb[1] / l]; }
  return [vx / s, -vy / s];
}
