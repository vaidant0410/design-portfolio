// The sea bed at the foot of the z0d1ak page. The sand is painted once per size (ripples lit from the
// surface, the net of caustic light, pebbles and shells, weed at the sides); the posts lie on it. Pick one
// up and drag it: it lifts off the sand, leans with its speed and lets out bubbles, and dropping it among
// the others reorders them. A tap opens it. Keyboard: Enter opens, the arrow keys move it.
import { html, useEffect, useRef, useState, RM, haptic } from '../../core.js';
import { clamp, rng, hash, WORKS, Img, onVisible } from './util.js';
import { noise2 } from './style-kit.js';
import { quality } from '../../lib/quality.js';

/* ---------------------------------------------------------------- the sand */
function paintSand(c, w, h) {
  const scale = quality.tier > 1 ? Math.min(0.8, 720 / w) : Math.min(0.6, 420 / w);
  const W = Math.max(2, Math.round(w * scale)), H = Math.max(2, Math.round(h * scale));
  c.width = W; c.height = H;
  const g = c.getContext('2d'), n = noise2(17), id = g.createImageData(W, H), d = id.data;
  const ridge = v => 1 - Math.abs(v);
  // ripple height: long crests that wander and fork, closer together toward the far edge
  const height = (x, y) => {
    const far = 1 + 0.9 * Math.max(0, 1 - y / (h * 0.55));
    const ph = y * far * 0.085 + n(x / 210, y / 140) * 7 + n(x / 63, y / 71) * 1.6;
    return (Math.sin(ph) * 0.8 + 0.25 * Math.sin(2 * ph)) * (0.7 + 0.5 * n(x / 320 + 9, y / 260));
  };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = i / scale, y = j / scale;
    const h0 = height(x, y), slope = (height(x, y + 2.5) - h0) * 2.2 + (height(x + 2.5, y) - h0) * 0.7;
    const wx = x + n(x / 70, y / 70) * 34, wy = y * 1.5 + n(x / 70 + 5, y / 70 + 3) * 34;
    const caust = Math.max(0, ridge(n(wx / 46, wy / 46) * 1.9) * ridge(n(wx / 31 + 40, wy / 31) * 1.9)) ** 5;
    const grain = (((Math.imul(i * 374761393 + j * 668265263, 1274126177) >>> 24) / 255) - 0.5) * 30;
    const light = slope * 34 + h0 * 7 + grain + n(x / 150 + 3, y / 110) * 16;
    let r = 171 + light + caust * 95, gg = 174 + light + caust * 105, b = 154 + light * 0.9 + caust * 80;
    // water between the eye and the sand: thicker toward the far edge
    const k = clamp(1 - (y / h) * 1.5, 0, 1) * 0.72 + 0.14;
    r += (10 - r) * k; gg += (62 - gg) * k; b += (92 - b) * k;
    const o = (j * W + i) * 4;
    d[o] = r; d[o + 1] = gg; d[o + 2] = b;
    d[o + 3] = 255 * clamp((y - n(x / 130, 2) * 34 - 20) / Math.min(150, h * 0.3), 0, 1);
  }
  g.putImageData(id, 0, 0);
  g.setTransform(scale, 0, 0, scale, 0, 0);
  const R = rng(hash('bed'));
  // pebbles and shell bits, each with its shadow
  for (let i = 0, m = Math.round(w * h / 5200); i < m; i++) {
    const x = R() * w, y = h * (0.26 + 0.74 * Math.sqrt(R())), r = 1.2 + R() * R() * R() * 9, a = R() * 3;
    g.fillStyle = 'rgb(4 30 46 / .38)'; g.beginPath(); g.ellipse(x + r * 0.35, y + r * 0.45, r * 1.05, r * 0.6, a, 0, 7); g.fill();
    g.fillStyle = ['#8d917f', '#b9bba6', '#5d6a66', '#d6d1c6', '#7a6f5e'][Math.floor(R() * 5)]; g.beginPath(); g.ellipse(x, y, r, r * 0.66, a, 0, 7); g.fill();
    g.fillStyle = 'rgb(235 245 235 / .28)'; g.beginPath(); g.ellipse(x - r * 0.25, y - r * 0.25, r * 0.45, r * 0.22, a, 0, 7); g.fill();
  }
  for (let i = 0; i < 4; i++) {
    const x = R() * w, y = h * (0.82 + R() * 0.15), r = 8 + R() * 9, a0 = -Math.PI * 0.86 + R() * 0.6 - 0.3;
    g.fillStyle = 'rgb(4 30 46 / .35)'; g.beginPath(); g.ellipse(x + 4, y + 3, r, r * 0.5, 0, 0, 7); g.fill();
    g.fillStyle = '#d8d0ba'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a0, a0 + Math.PI * 0.72); g.fill();
    g.strokeStyle = 'rgb(110 96 80 / .6)'; g.lineWidth = 1;
    for (let k = 0; k <= 6; k++) { const a = a0 + Math.PI * 0.72 * k / 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
  }
  // weed at the two sides
  for (const [cx, dir] of [[w * 0.015, 1], [w * 0.985, -1]]) for (let i = 0; i < 13; i++) {
    const x = cx + dir * R() * Math.min(90, w * 0.07), y = h * (0.6 + R() * 0.4), len = 50 + R() * Math.min(190, h * 0.34), sway = (R() - 0.5) * 70;
    const tipX = x + sway, mx = x - sway * 0.5, my = y - len * 0.55, wd = 3 + R() * 6;
    g.fillStyle = ['#0c4a45', '#146055', '#0a3a42', '#2b6b4a'][Math.floor(R() * 4)];
    g.beginPath(); g.moveTo(x - wd, y); g.quadraticCurveTo(mx - wd, my, tipX, y - len); g.quadraticCurveTo(mx + wd, my, x + wd, y); g.fill();
  }
}

/* ---------------------------------------------------------------- the posts */
function layout(order, W) {
  const per = W >= 640 ? order.length : 2, gap = W >= 640 ? clamp(W * 0.045, 18, 60) : 14;
  const ar = k => WORKS[k].w / WORKS[k].h2;
  const rects = {}; let y = W >= 640 ? 110 : 80;
  for (let i = 0; i < order.length; i += per) {
    const row = order.slice(i, i + per), sum = row.reduce((a, k) => a + ar(k), 0);
    const h = Math.min(440, (W - 2 * gap - gap * (row.length - 1)) / sum, W < 640 ? W * 0.56 : 440);
    let x = (W - (sum * h + gap * (row.length - 1))) / 2;
    row.forEach(k => {
      const w = ar(k) * h, at = order.indexOf(k);
      rects[k] = { x, y: y + (W >= 640 ? [18, -6, 26, 4][at % 4] : 0), w, h, lie: [-2.4, 1.6, -1, 2.2][at % 4] };
      x += w + gap;
    });
    y += h + (W >= 640 ? 46 : 36);
  }
  return { rects, H: y + (W >= 640 ? 90 : 60) };
}

export function SeaFloor({ keys, openAt }) {
  const host = useRef(null), sand = useRef(null), els = useRef({}), api = useRef(null), say = useRef(null);
  const [order, setOrder] = useState(keys);
  const [H, setH] = useState(560);

  useEffect(() => {
    const el = host.current, items = {}; let ord = keys.slice(), LAY = null, W = 0, raf = 0, last = 0, drag = null, press = null, longT = 0, moved = false;
    keys.forEach(k => { items[k] = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, lift: 0 }; });
    const bubble = (x, y, n) => {
      if (RM || quality.tier === 0) return;
      for (let i = 0; i < n; i++) {
        const b = document.createElement('i'), z = 5 + Math.random() * 11, bx = x + (Math.random() - 0.5) * 60, by = y + (Math.random() - 0.5) * 16;
        b.className = 'zod-bub'; b.style.width = b.style.height = z + 'px'; el.append(b);
        b.animate([{ transform: `translate(${bx}px,${by}px) scale(.5)`, opacity: 0.9 }, { transform: `translate(${bx + (Math.random() - 0.5) * 40}px,${by - 90 - Math.random() * 140}px) scale(1.4)`, opacity: 0 }],
          { duration: 800 + Math.random() * 600, delay: Math.random() * 120, easing: 'ease-out', fill: 'both' }).finished.then(() => b.remove(), () => b.remove());
      }
    };
    const apply = k => {
      const it = items[k], r = LAY.rects[k], node = els.current[k]; if (!node) return;
      node.style.transform = `translate(${it.x}px,${it.y}px) rotate(${r.lie + it.rot}deg) scale(${1 + it.lift * 0.05})`;
      node.style.setProperty('--lift', it.lift.toFixed(3));
    };
    const step = t => {
      raf = 0; const dt = Math.min(0.033, last ? (t - last) / 1000 : 0.016); last = t; let busy = false;
      for (const k of keys) {
        const it = items[k], r = LAY.rects[k], held = drag?.k === k;
        if (!held) {
          if (RM) { it.x = r.x; it.y = r.y; it.vx = it.vy = 0; }
          else { it.vx += (170 * (r.x - it.x) - 19 * it.vx) * dt; it.vy += (170 * (r.y - it.y) - 19 * it.vy) * dt; it.x += it.vx * dt; it.y += it.vy * dt; }
        }
        const wr = RM ? 0 : clamp(it.vx * 0.012, -9, 9), wl = held ? 1 : 0;
        it.rot += (wr - it.rot) * Math.min(1, dt * 11); it.lift += (wl - it.lift) * Math.min(1, dt * 12);
        if (held) it.vx *= 1 - Math.min(1, dt * 6);
        apply(k);
        if (!held && Math.abs(r.x - it.x) + Math.abs(r.y - it.y) + Math.abs(it.vx) + Math.abs(it.vy) > 0.6) busy = true;
        if (Math.abs(it.lift - wl) + Math.abs(it.rot - wr) > 0.01) busy = true;
      }
      if (busy) kick(); else last = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
    function relayout(snap) {
      LAY = layout(ord, W);
      for (const k of keys) {
        const r = LAY.rects[k], node = els.current[k], it = items[k]; if (!node) continue;
        node.style.width = r.w + 'px'; node.style.height = r.h + 'px';
        if (snap) { it.x = r.x; it.y = r.y; it.vx = it.vy = 0; apply(k); node.style.visibility = 'visible'; }
      }
      setH(LAY.H); kick();
    }
    const announce = k => { if (say.current) say.current.textContent = `Moved ${WORKS[k].t} to place ${ord.indexOf(k) + 1} of ${ord.length}`; setOrder(ord.slice()); };
    const slotAt = (x, y) => keys.reduce((best, k) => { const r = LAY.rects[k], d = Math.hypot(x - r.x - r.w / 2, y - r.y - r.h / 2); return d < best[1] ? [k, d] : best; }, [null, 1e9])[0];
    const moveTo = (k, at) => { ord = ord.filter(x => x !== k); ord.splice(at, 0, k); relayout(false); };

    const local = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const pickUp = () => {
      const { k, x, y } = press; drag = { k, ox: x - items[k].x, oy: y - items[k].y, lx: x, lt: performance.now() };
      els.current[k].classList.add('is-held'); el.classList.add('is-drag'); moved = true;
      bubble(x, items[k].y + LAY.rects[k].h, 8); kick();
    };
    const down = e => {
      const k = e.target.closest('[data-k]')?.dataset.k; moved = false; if (!k || e.button > 0) return;
      const [x, y] = local(e); press = { k, x, y, id: e.pointerId, type: e.pointerType };
      if (e.pointerType !== 'mouse') longT = setTimeout(() => { if (press) { pickUp(); haptic('tap'); } }, 220);
    };
    const move = e => {
      if (!press || e.pointerId !== press.id) return;
      const [x, y] = local(e);
      if (!drag) {
        const d = Math.hypot(x - press.x, y - press.y);
        if (press.type === 'mouse' && d > 5) { pickUp(); el.setPointerCapture?.(e.pointerId); }
        else if (press.type !== 'mouse' && d > 9) { clearTimeout(longT); press = null; } // that was a scroll
        if (!drag) return;
      }
      const it = items[drag.k], now = performance.now(), dt = Math.max(8, now - drag.lt) / 1000;
      it.vx = (x - drag.lx) / dt * 0.5 + it.vx * 0.5; drag.lx = x; drag.lt = now;
      it.x = x - drag.ox; it.y = y - drag.oy;
      if (Math.abs(it.vx) > 320 && Math.random() < 0.3) bubble(x, y + 30, 1);
      const r = LAY.rects[drag.k], over = slotAt(it.x + r.w / 2, it.y + r.h / 2);
      if (over && over !== drag.k) moveTo(drag.k, ord.indexOf(over));
      kick();
    };
    const up = () => {
      clearTimeout(longT); press = null;
      if (!drag) return;
      const { k } = drag; drag = null; els.current[k]?.classList.remove('is-held'); el.classList.remove('is-drag');
      announce(k); haptic('snap'); kick();
    };
    const click = e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } };
    const touch = e => { if (drag) e.preventDefault(); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    el.addEventListener('pointercancel', up); addEventListener('pointerup', up);
    el.addEventListener('click', click, true); el.addEventListener('touchmove', touch, { passive: false });
    api.current = {
      move(k, d) { const j = ord.indexOf(k) + d; if (j < 0 || j >= ord.length) return; moveTo(k, j); bubble(LAY.rects[k].x + LAY.rects[k].w / 2, LAY.rects[k].y + LAY.rects[k].h, 8); announce(k); },
      order: () => ord.slice(),
    };

    // the sand is worked out pixel by pixel, so not until the bed is nearly on screen
    let sizedW = 0, sizedH = 0, sandT = 0, near = false;
    const sandAt = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!near || (Math.abs(w - sizedW) < 2 && Math.abs(h - sizedH) < 2)) return;
      clearTimeout(sandT); sandT = setTimeout(() => { sizedW = w; sizedH = h; paintSand(sand.current, w, h); }, sizedW ? 160 : 0);
    };
    const unsee = onVisible(el, () => { near = true; sandAt(); }, '500px');
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      if (Math.abs(w - W) > 1) { W = w; relayout(true); }
      sandAt();
    });
    ro.observe(el);
    return () => {
      unsee(); ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(longT); clearTimeout(sandT); removeEventListener('pointerup', up); api.current = null;
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true); el.removeEventListener('touchmove', touch);
    };
  }, []);

  const key = (k, e) => {
    const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (d) { e.preventDefault(); api.current?.move(k, d); }
  };
  // the DOM order stays put (moving a focused node would drop focus); only the positions change
  return html`<div className="zod-bed" ref=${host} style=${{ height: H + 'px' }}>
    <canvas ref=${sand} aria-hidden="true"></canvas>
    ${keys.map(k => html`<button type="button" key=${k} data-k=${k} className="zod-post" ref=${b => { els.current[k] = b; }}
      aria-label=${`${WORKS[k].t}, place ${order.indexOf(k) + 1} of ${order.length}. Open full size. Use the arrow keys to move it.`}
      onClick=${e => openAt(k, e.currentTarget, api.current?.order())} onKeyDown=${e => key(k, e)}>
      <${Img} k=${k} alt="" draggable=${false} />
      <span className="zod-cap">${WORKS[k].t}</span>
    </button>`)}
    <p className="vh" aria-live="polite" ref=${say}></p>
  </div>`;
}
