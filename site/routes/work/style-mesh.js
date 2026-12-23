// DSP's wireframe ground, the background of his event site, drawn as lines on a 2D canvas.
// The pointer raises a hill under it. It redraws only while the hill moves; tier 0 gets one still.
import { html, useEffect, useRef, RM } from '../../core.js';
import { quality, onQuality } from '../../lib/quality.js';
import { clamp, hexToOklch, visibility } from './util.js';

const GRID = [[26, 15], [32, 18], [40, 23], [48, 27]]; // columns, rows per tier

/** Draw the mesh into `canvas`; pointer events are read from `target`. Returns a stop function. */
export function mountMesh(canvas, { target, pal, horizon = 0.34, strength = 1, span = 3.4 }) {
  const g = canvas.getContext('2d'); if (!g) return () => {};
  const ink = hexToOklch(pal[2]), ink2 = hexToOklch(pal[3]);
  const bump = { x: 0, z: 4, a: 0 }, want = { x: 0, z: 4, a: 0 };
  const Z0 = 1.25, Z1 = 9.5, CAM = 1.3;
  let w = 0, h = 0, raf = 0, on = true, last = 0;
  const geo = () => ({ f: Math.max(w, 520) * 0.42, hor: h * horizon });
  const H = (x, z) => 0.3 * Math.sin(x * 1.7 + z * 0.9) + 0.2 * Math.sin(x * 3.1 - z * 1.7 + 1.3) + 0.1 * Math.sin(x * 5.3 + z * 2.9)
    + bump.a * Math.exp(-((x - bump.x) ** 2 + (z - bump.z) ** 2) / 0.8);
  function draw() {
    if (!w) return;
    const { f, hor } = geo(), [NX, NZ] = GRID[quality.tier] || GRID[0];
    g.clearRect(0, 0, w, h);
    const zs = Array.from({ length: NZ }, (_, j) => Z0 + (Z1 - Z0) * (j / (NZ - 1)) ** 1.35);
    const xs = Array.from({ length: NX }, (_, i) => -span + 2 * span * i / (NX - 1));
    const pts = zs.map(z => xs.map(x => [w / 2 + x * f / z, hor + (CAM - H(x, z)) * f / z]));
    g.lineWidth = 1;
    zs.forEach((z, j) => {
      g.strokeStyle = j < 6 ? ink : ink2; g.globalAlpha = (0.12 + 0.5 * (1 - j / (NZ - 1))) * strength;
      g.beginPath(); pts[j].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    });
    g.strokeStyle = ink2; g.globalAlpha = 0.3 * strength;
    g.beginPath(); xs.forEach((_, i) => pts.forEach((row, j) => j ? g.lineTo(row[i][0], row[i][1]) : g.moveTo(row[i][0], row[i][1]))); g.stroke();
    g.globalAlpha = 1;
  }
  const still = () => RM || quality.tier === 0;
  function loop(t) {
    raf = 0;
    if (t - last < 1000 / (quality.fps || 30) - 2) { kick(); return; }
    last = t;
    bump.x += (want.x - bump.x) * 0.16; bump.z += (want.z - bump.z) * 0.16; bump.a += (want.a - bump.a) * 0.12;
    draw();
    if (Math.abs(want.a - bump.a) > 0.004 || Math.abs(want.x - bump.x) > 0.004 || Math.abs(want.z - bump.z) > 0.004) kick();
  }
  function kick() { if (!raf && on && !still()) raf = requestAnimationFrame(loop); }
  function size() {
    const r = canvas.getBoundingClientRect(); if (!r.width) return;
    const d = quality.tier === 0 ? 1 : Math.min(quality.dpr, 1.5);
    w = r.width; h = r.height; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    g.setTransform(d, 0, 0, d, 0, 0); draw();
  }
  const aim = e => {
    const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, { f, hor } = geo();
    if (py < hor + 8) return;
    const z = clamp(f * CAM / (py - hor), Z0 + 0.2, Z1 - 1);
    want.x = clamp((px - w / 2) * z / f, -span, span); want.z = z; want.a = 0.95; kick();
  };
  const move = e => { if (e.pointerType === 'mouse' || (e.buttons & 1)) aim(e); };
  const down = e => { if (!e.target.closest('a,button')) aim(e); };
  const release = () => { want.a = 0; kick(); };
  const up = e => { if (e.pointerType !== 'mouse') release(); };
  const ev = [['pointermove', move], ['pointerdown', down], ['pointerleave', release], ['pointerup', up], ['pointercancel', release]];
  ev.forEach(([n, fn]) => target.addEventListener(n, fn, { passive: true }));
  const ro = new ResizeObserver(size); ro.observe(canvas);
  const unvis = visibility(canvas, v => { on = v; if (v) kick(); });
  const off = onQuality(size);
  return () => {
    cancelAnimationFrame(raf); ro.disconnect(); unvis(); off();
    ev.forEach(([n, fn]) => target.removeEventListener(n, fn));
  };
}

/** The header's ground. */
export default function MeshWorld({ s, hostRef }) {
  const cv = useRef(null);
  useEffect(() => mountMesh(cv.current, { target: hostRef.current, pal: s.pal }), []);
  return html`<canvas className="wk-terrain" ref=${cv} aria-hidden="true"></canvas>`;
}
