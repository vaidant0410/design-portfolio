// The small things in the air of every page: dust in the lamp light, and pieces that belong to what is on show, such as
// bubbles for z0d1ak, petals for Code2Create or the seven tangram shapes for OCS Design. The pointer pushes them, scrolling
// carries them, and a change of project blows one kind away and lets the next one in. One plain 2D canvas, so it also
// works without WebGL. It draws only while it can be seen; with reduced motion, and on the slowest computers, it is a still.
import { html, useEffect, useRef, useRouteCtx, RM } from '../core.js';
import { quality, onQuality } from './quality.js';

const S = 96, TAU = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x * S, y * S) : g.moveTo(x * S, y * S)); g.closePath(); };
const tile = (c, w = 0.6, h = 0.6) => g => { g.fillStyle = c; g.fillRect((1 - w) / 2 * S, (1 - h) / 2 * S, w * S, h * S); };
const PETAL = (c, d) => g => { g.beginPath(); g.moveTo(48, 90); g.bezierCurveTo(6, 66, 10, 18, 42, 10); g.lineTo(48, 20); g.lineTo(54, 10); g.bezierCurveTo(86, 18, 90, 66, 48, 90); g.fillStyle = c; g.fill(); g.strokeStyle = d; g.lineWidth = 3; g.beginPath(); g.moveTo(48, 84); g.quadraticCurveTo(44, 52, 48, 30); g.stroke(); };
const CARD = c => g => { g.fillStyle = '#e4dcc8'; g.fillRect(24, 10, 48, 76); g.fillStyle = c; g.fillRect(28, 14, 40, 68); g.fillStyle = '#e4dcc8'; g.beginPath(); g.arc(48, 48, 11, 0, TAU); g.fill(); };
const DIE = g => { g.fillStyle = '#e9e2d2'; g.beginPath(); g.roundRect(20, 20, 56, 56, 9); g.fill(); g.fillStyle = '#b8402f'; for (const [x, y] of [[34, 34], [62, 62], [48, 48]]) { g.beginPath(); g.arc(x, y, 5.5, 0, TAU); g.fill(); } };
const FRAME = c => g => { g.fillStyle = '#1d1a20'; g.fillRect(8, 20, 80, 56); g.fillStyle = c; g.fillRect(16, 32, 64, 32); g.fillStyle = '#e4dcc8'; for (let i = 0; i < 6; i++) { g.fillRect(13 + i * 13, 23, 6, 5); g.fillRect(13 + i * 13, 68, 6, 5); } };
const LETTER = t => g => { g.fillStyle = '#e4dcc8'; g.font = '600 88px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 48, 52); };
const BUBBLE = g => { const r = g.createRadialGradient(40, 36, 4, 48, 48, 40); r.addColorStop(0, 'rgba(220,242,250,.05)'); r.addColorStop(0.8, 'rgba(190,226,240,.12)'); r.addColorStop(1, 'rgba(214,238,246,.5)'); g.fillStyle = r; g.beginPath(); g.arc(48, 48, 40, 0, TAU); g.fill(); g.strokeStyle = 'rgba(226,244,250,.75)'; g.lineWidth = 2.5; g.stroke(); g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(48, 48, 29, 3.5, 4.5); g.stroke(); };
const DOT = c => g => { g.fillStyle = c; g.beginPath(); g.arc(48, 48, 26, 0, TAU); g.fill(); };
const ENGRAVED = g => { g.strokeStyle = '#ddd9c8'; g.lineWidth = 6; g.setLineDash([15, 11]); g.lineCap = 'round'; g.beginPath(); g.moveTo(8, 62); g.bezierCurveTo(30, 14, 60, 92, 88, 34); g.stroke(); };
const DIAMOND = g => { poly(g, [[0.5, 0.12], [0.76, 0.5], [0.5, 0.88], [0.24, 0.5]]); g.fillStyle = '#ddd9c8'; g.fill(); };

// v: speed in px/s [across, down]; sway: how far it wanders; size in px; spin and flip in turns a second; n: how many
const KINDS = {
  chips: { art: [tile('#e6decb', 0.56, 0.56), tile('#d2c8b2', 0.7, 0.4), tile('#c9a55f', 0.44, 0.44), tile('#e6decb', 0.36, 0.7)], v: [5, 11], sway: 16, size: [9, 26], spin: 0.09, flip: 0.24, n: 1 },
  zod: { art: [BUBBLE], v: [0, -34], sway: 15, size: [9, 42], spin: 0, flip: 0, n: 1 },
  c2c: { art: [PETAL('#e79ab6', '#c9708f'), PETAL('#d97f9f', '#b45f80'), PETAL('#f1b7ca', '#d78aa5')], v: [16, 26], sway: 26, size: [13, 34], spin: 0.1, flip: 0.3, n: 1.05 },
  ocs: { art: [CARD('#d9503f'), CARD('#8f79c9'), CARD('#3aa07f'), CARD('#d8487c'), CARD('#3f8fc4'), DIE], v: [4, 13], sway: 14, size: [20, 44], spin: 0.06, flip: 0.17, n: 0.6 },
  ocsd: { art: [g => { poly(g, [[0.08, 0.84], [0.92, 0.84], [0.5, 0.42]]); g.fillStyle = '#e2572f'; g.fill(); }, g => { poly(g, [[0.12, 0.88], [0.12, 0.12], [0.88, 0.88]]); g.fillStyle = '#5aa635'; g.fill(); }, tile('#e8c51f', 0.58, 0.58), g => { poly(g, [[0.3, 0.3], [0.96, 0.3], [0.7, 0.7], [0.04, 0.7]]); g.fillStyle = '#e792b4'; g.fill(); }, g => { poly(g, [[0.2, 0.2], [0.86, 0.2], [0.2, 0.86]]); g.fillStyle = '#7a5cc0'; g.fill(); }, g => { poly(g, [[0.14, 0.5], [0.5, 0.86], [0.86, 0.5]]); g.fillStyle = '#23a0dd'; g.fill(); }], v: [5, 10], sway: 15, size: [17, 44], spin: 0.07, flip: 0.13, n: 0.75 },
  screen: { art: [FRAME('#2a7d95'), FRAME('#8c6a4a'), FRAME('#4d6f8f')], v: [9, 8], sway: 14, size: [24, 50], spin: 0.05, flip: 0.15, n: 0.55 },
  acm: { art: [ENGRAVED, DIAMOND, DOT('#c9c4b2'), ENGRAVED], v: [6, 8], sway: 18, size: [13, 42], spin: 0.05, flip: 0.1, n: 0.7 },
  dsp: { art: [DOT('#a9c4d2'), DOT('#6f98ad')], v: [6, 4], sway: 13, size: [5, 11], spin: 0, flip: 0, n: 1.05, net: 118 },
  logs: { art: ['L', 'O', 'G', 'S'].map(LETTER), v: [5, 10], sway: 16, size: [18, 44], spin: 0.05, flip: 0.12, n: 0.65 }
};

const art = new Map();
/** One piece drawn once at this blur (0 sharp, 1 out of focus), with a darker one for its far side. */
function sprite(kind, i, soft) {
  const key = kind + i + soft; let c = art.get(key); if (c) return c;
  const base = document.createElement('canvas'); base.width = base.height = S; KINDS[kind].art[i](base.getContext('2d'));
  const make = dark => { const o = document.createElement('canvas'); o.width = o.height = S + 32; const g = o.getContext('2d'); if (soft) g.filter = 'blur(5px)'; g.drawImage(base, 16, 16); g.filter = 'none'; if (dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(20,14,10,.34)'; g.fillRect(0, 0, S + 32, S + 32); } return o; };
  // each at full, half and a quarter of the size, so a small piece keeps clean edges
  const sizes = o => { const all = [o]; for (let k = 1; k < 3; k++) { const h = document.createElement('canvas'); h.width = h.height = (S + 32) >> k; const g = h.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(all[k - 1], 0, 0, h.width, h.height); all.push(h); } return all; };
  const a = sizes(make(false)); c = [a, KINDS[kind].flip ? sizes(make(true)) : a]; art.set(key, c); return c;
}
let speck = null;
const dustSprite = () => { if (speck) return speck; speck = document.createElement('canvas'); speck.width = speck.height = 32; const g = speck.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,232,196,1)'); r.addColorStop(0.35, 'rgba(255,224,180,.55)'); r.addColorStop(1, 'rgba(255,214,160,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return speck; };

/** Words on the page: a piece that passes behind one of these goes faint, so that it never gets in the way of reading. */
const WORDS = 'h1,h2,h3,p,dl,figcaption,li>a,li>button,.rh-sub,.btn-ink,.lnk';

/** o: { kind, amount (1 = a full screen's worth), lamp: [x, y] in parts of the canvas, where the dust is brightest } */
export function mountMotes(canvas, o = {}) {
  const g = canvas.getContext('2d'); if (!g) return null;
  let kind = KINDS[o.kind] ? o.kind : 'chips', W = 0, H = 0, dpr = 1, raf = 0, last = 0, acc = 0, t = rnd(50), seen = false, active = o.active !== false, dead = false, gust = 0, lift = 0;
  const lamp = o.lamp || [0.36, 0.2], pieces = [], dust = [], mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0, at: 0 };
  const still = () => RM || quality.tier === 0;
  const much = () => clamp(W * H / 1296000, 0.34, 1.5) * (o.amount ?? 1) * [0.4, 0.5, 0.8, 1][quality.tier];

  let words = [], read = 0;
  const findWords = () => { read = t; const r = canvas.getBoundingClientRect(), root = canvas.closest('.route-layer'); words = []; if (!root) return; for (const el of root.querySelectorAll(WORDS)) { const b = el.getBoundingClientRect(); if (b.width && b.bottom > r.top && b.top < r.bottom && !el.closest('.pc-card')) words.push([b.left - r.left, b.top - r.top, b.right - r.left, b.bottom - r.top]); } };
  const clear = (x, y, s) => { let k = 1; for (const b of words) { const d = Math.max(b[0] - x, x - b[2], b[1] - y, y - b[3]) - s * 0.5; if (d < 16) k = Math.min(k, Math.max(0, d / 16)); } return 0.1 + 0.9 * k; };
  const birth = (p, k, any) => { // any: anywhere; otherwise it comes in from the side its kind comes from
    const K = KINDS[k], up = K.v[1] < 0; Object.assign(p, { k, z: Math.random(), i: Math.random() * K.art.length | 0, a: rnd(TAU), va: rnd(1, -1) * K.spin * TAU, f: rnd(TAU), vf: rnd(1.3, 0.5) * K.flip * TAU, ph: rnd(TAU), vx: 0, vy: 0, life: any ? 1 : 0, dying: false, ttl: 0 });
    p.size = (K.size[0] + (K.size[1] - K.size[0]) * Math.pow(p.z, 1.6) * rnd(1.15, 0.8)) * (p.z > 0.93 ? 1.9 : 1); p.x = rnd(W + 60, -60); p.y = any ? rnd(H) : up ? H + 30 : -30; return p;
  };
  function fill(any) {
    const n = Math.round(78 * much() * KINDS[kind].n), alive = pieces.filter(p => !p.dying && !p.ttl).length;
    for (let i = alive; i < n; i++) { const p = birth({}, kind, true); if (!any) { p.life = -rnd(0.9); if (gust) p.x -= Math.sign(gust) * 90; } pieces.push(p); }
    const d = Math.round(110 * much()); while (dust.length < d) dust.push({ x: rnd(W), y: rnd(H), r: rnd(2.4, 0.8), ph: rnd(TAU), z: Math.random() }); dust.length = Math.min(dust.length, d);
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const first = !W, kx = w / (W || w), ky = h / (H || h); W = w; H = h;
    dpr = Math.min(devicePixelRatio || 1, quality.tier > 2 ? 1.5 : quality.tier > 1 ? 1.25 : 1); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    for (const p of [...pieces, ...dust]) { p.x *= kx; p.y *= ky; } fill(first); draw(); wake();
  }
  function step(dt) {
    t += dt; gust *= Math.exp(-dt * 1.9); lift *= Math.exp(-dt * 6);
    const hot = performance.now() - mouse.at < 120, mv = Math.min(1400, Math.hypot(mouse.vx, mouse.vy));
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i], K = KINDS[p.k], near = 0.45 + 0.75 * p.z;
      p.life = p.dying ? p.life - dt * 1.9 : Math.min(1, p.life + dt * 1.5); if (p.ttl && (p.ttl -= dt) <= 0) { p.ttl = 0; p.dying = true; }
      if (p.dying && p.life <= 0) { pieces.splice(i, 1); continue; }
      const wx = (K.v[0] + Math.sin(t * 0.55 + p.ph) * K.sway) * near + gust * near, wy = (K.v[1] + Math.cos(t * 0.43 + p.ph * 2) * K.sway * 0.5) * near;
      const e = 1 - Math.exp(-dt * 1.7); p.vx += (wx - p.vx) * e; p.vy += (wy - p.vy) * e;
      if (hot && mv > 10) { const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy) + 1; if (d < 150) { const q = (1 - d / 150) * dt * near; p.vx += (mouse.vx * 1.5 + dx / d * mv * 1.6) * q; p.vy += (mouse.vy * 1.5 + dy / d * mv * 1.6) * q; p.va += (Math.random() - 0.5) * q * 14; } }
      p.va += (Math.sign(p.va || 1) * K.spin * 3 - p.va) * dt * 0.8;
      p.x += p.vx * dt; p.y += p.vy * dt + lift * near * dt * 60; p.a += p.va * dt; p.f += p.vf * dt * (1 + Math.abs(p.vx) / 160);
      if (p.ttl) continue; const m = 40; if (p.x > W + m) p.x = -m; else if (p.x < -m) p.x = W + m; if (p.y > H + m) p.y = -m; else if (p.y < -m) p.y = H + m;
    }
    for (const d of dust) { d.x += (Math.sin(t * 0.3 + d.ph) * 7 + gust * 0.35 + 3) * dt; d.y += (Math.cos(t * 0.24 + d.ph * 3) * 5 - 2) * dt + lift * 0.4 * (0.4 + d.z) * dt * 60; if (hot) { const dx = d.x - mouse.x, dy = d.y - mouse.y, q = 1 - Math.hypot(dx, dy) / 120; if (q > 0) { d.x += mouse.vx * q * 0.16 * dt * 6; d.y += mouse.vy * q * 0.16 * dt * 6; } } if (d.x > W) d.x -= W; else if (d.x < 0) d.x += W; if (d.y > H) d.y -= H; else if (d.y < 0) d.y += H; }
    fill(false);
  }
  function draw() {
    if (!W) return; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
    if (still() || t - read > 0.4 || t < read || Math.abs(lift) > 0.05) findWords();
    const s = dustSprite(), lx = lamp[0] * W, ly = lamp[1] * H, R = Math.hypot(W, H) * 0.62;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const d of dust) { const k = 1 - Math.hypot(d.x - lx, d.y - ly) / R; if (k <= 0.05) continue; g.globalAlpha = k * (0.42 + 0.3 * Math.sin(t * 0.8 + d.ph)); const r = d.r * 4; g.drawImage(s, d.x - r, d.y - r, r * 2, r * 2); }
    const net = KINDS[kind].net; if (net) { g.lineWidth = 1; g.strokeStyle = '#8fb0c0'; for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) { const a = pieces[i], b = pieces[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > net || !KINDS[a.k].net || !KINDS[b.k].net) continue; g.globalAlpha = 0.34 * (1 - d / net) * Math.max(0, Math.min(a.life, b.life)); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } }
    for (const p of pieces) {
      if (p.life <= 0) continue; const K = KINDS[p.k], far = K.flip ? Math.cos(p.f) : 1, soft = p.z > 0.93 || p.z < 0.1 ? 1 : 0, l = p.life * p.life * (3 - 2 * p.life), q = p.size * l / S * (S + 32) * dpr, c = sprite(p.k, p.i, soft)[far < 0 ? 1 : 0][q > 72 ? 0 : q > 36 ? 1 : 2];
      const free = clear(p.x, p.y, p.size); p.c = p.c === undefined || still() ? free : p.c + (free - p.c) * 0.14;
      const ca = Math.cos(p.a), sa = Math.sin(p.a), f = Math.max(0.12, Math.abs(far));
      g.setTransform(ca, sa, -sa * f, ca * f, p.x * dpr, p.y * dpr); g.globalAlpha = l * p.c * (p.z < 0.3 ? 0.5 : p.z > 0.93 ? 0.55 : 0.92); g.drawImage(c, -q / 2, -q / 2, q, q);
    }
    g.globalAlpha = 1;
  }
  const can = () => !dead && active && seen && !document.hidden && W && !still();
  function wake() { if (!raf && can()) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0; if (!can()) return; const gap = last ? now - last : 16; last = now; acc += gap; raf = requestAnimationFrame(tick);
    if (acc < 1000 / (quality.fps || 30) - 4) return; const dt = Math.min(0.05, acc / 1000); acc = 0; step(dt); draw();
  }
  const again = [700, 2500].map(ms => setTimeout(() => { if (!dead && still()) draw(); }, ms)); // the page may have moved since the still was drawn
  const move = e => { if (!can()) return; const r = canvas.getBoundingClientRect(), n = performance.now(), dt = Math.max(8, n - mouse.at) / 1000, x = e.clientX - r.left, y = e.clientY - r.top; if (dt < 0.1) { mouse.vx = (x - mouse.x) / dt; mouse.vy = (y - mouse.y) / dt; } else mouse.vx = mouse.vy = 0; mouse.x = x; mouse.y = y; mouse.at = n; };
  const tops = new WeakMap(), scroll = e => { const el = e.target === document ? document.scrollingElement : e.target; if (!el?.contains?.(canvas)) return; const y = el.scrollTop, was = tops.get(el) ?? y; tops.set(el, y); lift = clamp(lift - (y - was) * 0.055, -14, 14); };
  addEventListener('pointermove', move, { passive: true }); addEventListener('scroll', scroll, { capture: true, passive: true }); document.addEventListener('visibilitychange', wake);
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }); ro.observe(canvas); io.observe(canvas); const off = onQuality(size);

  return {
    /** Another project: a gust takes the old pieces out and brings the new ones in. */
    kind(k) { if (!KINDS[k]) k = 'chips'; if (k === kind) return; kind = k; if (still()) { pieces.length = 0; fill(true); draw(); return; } gust = 300; pieces.forEach(p => { p.dying = true; p.life = Math.min(1, Math.max(0, p.life)); }); fill(false); wake(); },
    /** A puff of pieces from a point (parts of the canvas). */
    burst(x, y, n = 26, k = kind) { if (still() || !can()) return; const K = KINDS[k]; for (let i = 0; i < n * Math.max(0.5, quality.particles); i++) { const p = birth({}, k, true), a = rnd(TAU), v = rnd(520, 120); p.x = x * W; p.y = y * H; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v * 0.8 - 90; p.life = 0.5; p.ttl = rnd(1.7, 0.7); p.va = rnd(1, -1) * 7; p.vf = K.flip ? rnd(9, 4) : 0; pieces.push(p); } wake(); },
    setActive(on) { active = on; wake(); },
    dispose() { dead = true; again.forEach(clearTimeout); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); off(); removeEventListener('pointermove', move); removeEventListener('scroll', scroll, { capture: true }); document.removeEventListener('visibilitychange', wake); }
  };
}

/** <Motes kind="zod" /> fills its positioned parent. api: a ref that gets { burst }. */
export function Motes({ kind = 'chips', amount, lamp, className = '', api, on = true }) {
  const el = useRef(null), m = useRef(null), { active } = useRouteCtx(), run = active !== false && on;
  useEffect(() => { m.current = mountMotes(el.current, { kind, amount, lamp, active: run }); if (api) api.current = m.current; return () => { m.current?.dispose(); m.current = null; if (api) api.current = null; }; }, []);
  useEffect(() => { m.current?.kind(kind); }, [kind]);
  useEffect(() => { m.current?.setActive(run); }, [run]);
  return html`<canvas ref=${el} className=${'motes ' + className} aria-hidden="true"></canvas>`;
}
