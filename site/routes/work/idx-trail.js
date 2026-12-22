// Effect 7, "3D object trail": moving the mouse over the open parts of the Work index (not over
// the text or the cards) drops small cards printed with his project covers; each one pops, tumbles
// in 3D and falls away. CSS 3D (two faces per card: the cover, and the project's ink on the back).
// Pooled (at most 22 live), one rAF loop that runs only while cards are falling.
// Loaded lazily, and only for fine pointers without reduced motion; nothing on touch.
import { img } from '../../core.js';
import { SCENES, WORKS, hexToOklch } from './util.js';

const MAX = 22, LIFE = 1.15, G = 1900;
// where the trail never starts: anything you read or press
const BUSY = 'a,button,input,label,h1,h2,p,li,img,[role="group"],[role="radio"],.wk-bar,.wk-ptr';

export function startTrail(root, layer) {
  const pool = [], live = [];
  for (let i = 0; i < MAX; i++) {
    const s = SCENES[i % SCENES.length], w = WORKS[s.key], ar = w.w / w.h2;
    const el = document.createElement('div'); el.className = 'wk-tc';
    const cw = ar >= 1 ? 84 : Math.round(84 * Math.max(0.62, ar)), ch = Math.round(cw / ar);
    el.style.width = cw + 'px'; el.style.height = Math.min(ch, 110) + 'px';
    el.style.setProperty('--tc-img', `url("${img(s.key)}")`);
    el.style.setProperty('--tc-ink', hexToOklch(s.pal[2]));
    el.innerHTML = '<i class="f"></i><i class="b"></i>';
    pool.push({ el, w: cw, h: Math.min(ch, 110), on: false });
  }
  let raf = 0, last = 0, lx = null, ly = 0, lt = 0, pvx = 0, pvy = 0, next = 0, dead = false;

  function spawn(x, y) {
    let p = null;
    for (let k = 0; k < MAX; k++) { const q = pool[(next + k) % MAX]; if (!q.on) { p = q; next = (next + k + 1) % MAX; break; } }
    if (!p) { p = live.shift(); if (!p) return; }  // all falling: recycle the oldest
    p.on = true; p.t = 0;
    p.x = x; p.y = y; p.z = 0;
    p.vx = pvx * 0.16 + (Math.random() - 0.5) * 90;
    p.vy = -(140 + Math.random() * 200) + pvy * 0.1;
    p.vz = (Math.random() - 0.3) * 260;
    p.rx = (Math.random() - 0.5) * 50; p.ry = (Math.random() - 0.5) * 50; p.rz = (Math.random() - 0.5) * 40;
    p.wx = (Math.random() < 0.5 ? -1 : 1) * (220 + Math.random() * 380);
    p.wy = (Math.random() < 0.5 ? -1 : 1) * (160 + Math.random() * 340);
    p.wz = (Math.random() - 0.5) * 240;
    if (!p.el.isConnected) layer.append(p.el);
    p.el.style.display = '';
    if (!live.includes(p)) live.push(p);
    if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
  }
  function tick(now) {
    raf = 0; if (dead) return;
    const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i];
      p.t += dt;
      if (p.t >= LIFE) { p.on = false; p.el.style.display = 'none'; live.splice(i, 1); continue; }
      p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt;
      const k = p.t / LIFE, pop = Math.min(1, p.t / 0.09);
      const sc = (0.35 + 0.65 * (1 - (1 - pop) ** 3)) * (1 - k * 0.25);
      p.el.style.opacity = k < 0.6 ? 1 : (1 - (k - 0.6) / 0.4).toFixed(3);
      p.el.style.transform = `translate3d(${(p.x - p.w / 2).toFixed(1)}px,${(p.y - p.h / 2).toFixed(1)}px,${p.z.toFixed(1)}px) perspective(640px) rotateX(${p.rx.toFixed(1)}deg) rotateY(${p.ry.toFixed(1)}deg) rotateZ(${p.rz.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
    }
    if (live.length) raf = requestAnimationFrame(tick);
  }
  const onMove = e => {
    if (e.pointerType !== 'mouse') return;
    const now = performance.now(), b = layer.getBoundingClientRect();
    const x = e.clientX - b.left, y = e.clientY - b.top;
    if (lx === null) { lx = x; ly = y; lt = now; return; }
    const dx = x - lx, dy = y - ly, dtm = Math.max(1, now - lt);
    pvx = pvx * 0.5 + (dx / dtm * 1000) * 0.5; pvy = pvy * 0.5 + (dy / dtm * 1000) * 0.5;
    if (Math.hypot(dx, dy) < 42 || now - lt < 26) return;
    lx = x; ly = y; lt = now;
    const t = e.target;
    if (!(t instanceof Element) || t.closest(BUSY)) return;
    spawn(x, y);
  };
  const onLeave = () => { lx = null; };
  root.addEventListener('pointermove', onMove, { passive: true });
  root.addEventListener('pointerleave', onLeave);
  return () => {
    dead = true; cancelAnimationFrame(raf);
    root.removeEventListener('pointermove', onMove); root.removeEventListener('pointerleave', onLeave);
    pool.forEach(p => p.el.remove()); live.length = 0;
  };
}
