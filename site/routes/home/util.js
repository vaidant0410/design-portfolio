// Home: small pure helpers.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
