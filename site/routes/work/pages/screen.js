// Instagram: the two reels, each on its own, and the published posts as prints you can pick up and throw.
import { html, useEffect, useRef, RM, img, ensureCss, haptic } from '../../../core.js';
import { WORKS, rng, clamp, hash } from '../util.js';
import { PieceNav, Specs, Copy } from '../parts.js';
import { Backdrop } from '../backdrop.js';
import { quality } from '../../../lib/quality.js';

ensureCss('type.css');
ensureCss('pages/screen.css');

export default function Page({ s, heroRef, openAt, scroller }) {
  return html`<div className="pg-wrap sc">
    <${Backdrop} kind="canvas" draw=${(g, w, h) => dots(g, w, h, s)} />
    <div className="pg"><div className="pg-row">
      <div className="c-2 wk-navcol"><${PieceNav} keys=${s.all} scroller=${scroller} /></div>
      <div className="c-10 sc-main">
        <div className="sc-intro"><${Copy} s=${s} /><${Specs} s=${s} /></div>
        <${Reel} k="reel1-a" name="The teaser" when="Before the event" openAt=${openAt} refEl=${heroRef} />
        <${Reel} k="reel2-a" name="The wrap-up" when="After the event" openAt=${openAt} flip />
        <${Table} openAt=${openAt} />
      </div>
    </div></div>
  </div>`;
}

/* A reel is a still here; it plays on Instagram. The frame leans toward the pointer. */
function Reel({ k, name, when, openAt, refEl, flip = false }) {
  const w = WORKS[k];
  const lean = e => {
    if (RM || e.pointerType !== 'mouse' || !quality.tier) return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    el.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 9 + 'deg');
    el.style.setProperty('--rx', (0.5 - (e.clientY - r.top) / r.height) * 9 + 'deg');
  };
  const rest = e => { e.currentTarget.style.setProperty('--rx', '0deg'); e.currentTarget.style.setProperty('--ry', '0deg'); };
  return html`<section className=${'sc-reel' + (flip ? ' is-flip' : '')} data-k=${k} aria-label=${w.t}>
    <div className="sc-stage">
      <button type="button" className="wk-open sc-still" ref=${refEl} data-flip-id=${refEl ? 'wk-screen' : undefined}
        onPointerMove=${lean} onPointerLeave=${rest} onClick=${e => openAt(k, e.currentTarget)} aria-label=${`Open the still from ${w.t} full size`}>
        <img src=${img(k)} width=${w.w} height=${w.h2} alt=${w.a} loading=${refEl ? 'eager' : 'lazy'} decoding="async" draggable="false" />
      </button>
    </div>
    <div className="sc-say">
      <h2>${name}</h2>
      <p>${when}. ${w.t}, a still from the reel.</p>
      <a className="btn-ink" href=${w.h} target="_blank" rel="noopener">Play on Instagram</a>
    </div>
  </section>`;
}

/* ---------------------------------------------------------------- the posts, as prints on a table */
const PRINTS = [
  ['pub-logs', 0, 'LOGS post: Chasing the Ghost of Human Intelligence'],
  ['pub-logs', 1, 'LOGS post: Kolmogorov Complexity'],
  ['pub-logs', 2, 'LOGS post: Brain-Computer Interfaces'],
  ['pub-dsp', 0, 'Speaker post: Understanding the Building Blocks of Modern AI'],
  ['pub-dsp', 1, 'Speaker post: ACM Distinguished Speaker, Dr. Mehdi Bahrami'],
  ['pub-dsp', 2, 'Speaker post: What does it really take to build an AI agent?'],
];
const ratio = k => WORKS[k].w / 3 / WORKS[k].h2; // each image holds three posts side by side

function Table({ openAt }) {
  const box = useRef(null), els = useRef([]), api = useRef(null);
  useEffect(() => {
    const table = box.current; let W = 0, H = 0, pw = 0, raf = 0, last = 0, top = 10, mode = 'laid';
    const P = PRINTS.map(([k], i) => ({ el: els.current[i], k, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, to: null, w: 0, h: 0, held: false }));
    const paint = p => { p.el.style.transform = `translate3d(${p.x - p.w / 2}px,${p.y - p.h / 2}px,0) rotate(${p.r}deg)`; };
    const bounds = p => {
      const mx = Math.min(p.w / 2, W / 2), my = Math.min(p.h / 2, H / 2);
      if (p.x < mx) { p.x = mx; p.vx = Math.abs(p.vx) * 0.5; } else if (p.x > W - mx) { p.x = W - mx; p.vx = -Math.abs(p.vx) * 0.5; }
      if (p.y < my) { p.y = my; p.vy = Math.abs(p.vy) * 0.5; } else if (p.y > H - my) { p.y = H - my; p.vy = -Math.abs(p.vy) * 0.5; }
    };
    const tick = t => {
      const dt = Math.min(0.033, (t - last) / 1000 || 0.016); last = t; let moving = false;
      for (const p of P) {
        if (p.held) continue;
        if (p.to) {
          const a = 1 - Math.exp(-dt * 14);
          p.x += (p.to.x - p.x) * a; p.y += (p.to.y - p.y) * a; p.r += (p.to.r - p.r) * a;
          if (Math.abs(p.to.x - p.x) + Math.abs(p.to.y - p.y) + Math.abs(p.to.r - p.r) < 0.4) { Object.assign(p, p.to); p.to = null; }
          paint(p); moving = true;
        } else if (p.vx || p.vy || p.vr) {
          p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
          const f = Math.exp(-dt * 3.6); p.vx *= f; p.vy *= f; p.vr *= f; bounds(p);
          if (Math.abs(p.vx) + Math.abs(p.vy) < 8 && Math.abs(p.vr) < 4) p.vx = p.vy = p.vr = 0;
          paint(p); moving = true;
        }
      }
      raf = moving ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const lift = p => { p.el.style.zIndex = ++top; };

    // where each print goes: 'laid' out in rows, one 'pile', or 'scatter'
    const R = rng(hash('prints'));
    const plan = m => {
      const cols = W < 620 ? 2 : 3, rows = 6 / cols;
      return P.map((p, i) => {
        if (m === 'pile') return { x: W / 2 + (R() - 0.5) * 30, y: Math.min(H / 2, p.h / 2 + 44) + (R() - 0.5) * 24, r: (R() - 0.5) * 22 };
        if (m === 'scatter') return { x: p.w / 2 + R() * (W - p.w), y: p.h / 2 + R() * (H - p.h), r: (R() - 0.5) * 36 };
        const c = i % cols, row = Math.floor(i / cols);
        return { x: W * (c + 0.5) / cols + (R() - 0.5) * 18, y: H * (row + 0.5) / rows + (R() - 0.5) * 14, r: (R() - 0.5) * 7 };
      });
    };
    const arrange = (m, instant) => {
      mode = m; const to = plan(m);
      P.forEach((p, i) => {
        p.vx = p.vy = p.vr = 0;
        if (m === 'pile') p.el.style.zIndex = 6 - i;
        if (instant || RM) { p.to = null; Object.assign(p, to[i]); paint(p); } else p.to = to[i];
      });
      wake();
    };
    const size = () => {
      const w = table.clientWidth; if (!w || w === W) return;
      W = w;
      const cols = W < 620 ? 2 : 3, rows = 6 / cols;
      pw = Math.min((W / cols) * (cols === 2 ? 0.84 : 0.8), 340);
      H = Math.round(rows * (pw / 0.715) * 1.07 + 24); table.style.height = H + 'px';
      for (const p of P) { p.w = pw; p.h = pw / ratio(p.k); p.el.style.width = p.w + 'px'; p.el.style.height = p.h + 'px'; }
      arrange(mode, true);
    };
    const ro = new ResizeObserver(size); ro.observe(table); size();

    const off = P.map((p, i) => {
      let g = null;
      const down = e => {
        if (e.button > 0) return;
        const b = table.getBoundingClientRect();
        g = { id: e.pointerId, dx: e.clientX - b.left - p.x, dy: e.clientY - b.top - p.y, sx: e.clientX, sy: e.clientY, moved: false, trail: [[e.timeStamp, e.clientX, e.clientY]] };
        p.held = true; p.to = null; p.vx = p.vy = p.vr = 0; lift(p); p.el.classList.add('is-held');
        p.el.setPointerCapture(e.pointerId); haptic('tap');
      };
      const move = e => {
        if (!g || e.pointerId !== g.id) return;
        const b = table.getBoundingClientRect(), ox = p.x, oy = p.y;
        p.x = e.clientX - b.left - g.dx; p.y = e.clientY - b.top - g.dy;
        if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 6) g.moved = true;
        // a print held off centre swings as it is pulled, like paper under one finger
        p.r = clamp(p.r + ((p.x - ox) * -g.dy + (p.y - oy) * g.dx) / (p.w * p.w) * 26, -55, 55);
        bounds(p); paint(p);
        g.trail.push([e.timeStamp, e.clientX, e.clientY]); while (g.trail.length > 2 && e.timeStamp - g.trail[0][0] > 80) g.trail.shift();
      };
      const up = e => {
        if (!g || e.pointerId !== g.id) return;
        p.held = false; p.el.classList.remove('is-held');
        const [t0, x0, y0] = g.trail[0], dt = (e.timeStamp - t0) / 1000;
        if (e.type === 'pointerup' && !g.moved) openAt(p.k, p.el);
        else if (!RM && dt > 0.005 && e.timeStamp - g.trail[g.trail.length - 1][0] < 90) {
          p.vx = clamp((e.clientX - x0) / dt, -2600, 2600); p.vy = clamp((e.clientY - y0) / dt, -2600, 2600);
          p.vr = (p.vx * -g.dy + p.vy * g.dx) / (p.w * p.w) * 14; wake();
        }
        g = null;
      };
      const key = e => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
        e.preventDefault(); lift(p); const step = e.shiftKey ? 90 : 30;
        p.to = null; p.x += d[0] * step; p.y += d[1] * step; bounds(p); paint(p);
      };
      const click = e => { if (e.detail === 0) openAt(p.k, p.el); };
      const on = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, keydown: key, click };
      for (const n in on) p.el.addEventListener(n, on[n]);
      return () => { for (const n in on) p.el.removeEventListener(n, on[n]); };
    });
    api.current = arrange;
    return () => { ro.disconnect(); cancelAnimationFrame(raf); off.forEach(f => f()); };
  }, []);

  return html`<section className="sc-feed" aria-labelledby="sc-feed-h">
    <div className="sc-feed-head">
      <h2 id="sc-feed-h">On the feed, as published</h2>
      <div className="sc-acts">
        ${[['laid', 'Lay out'], ['pile', 'Stack'], ['scatter', 'Scatter']].map(([m, l]) => html`<button key=${m} type="button" className="lnk" onClick=${() => { haptic('snap'); api.current?.(m); }}>${l}</button>`)}
      </div>
      <p>Pick up a post and throw it. Tap one to open its set. With a keyboard, the arrow keys move it.</p>
    </div>
    <div className="sc-table" ref=${box}>
      ${PRINTS.map(([k, n, label], i) => html`<button key=${label} type="button" className="sc-print" data-k=${k} ref=${el => { if (el) els.current[i] = el; }}
        aria-label=${label} style=${{ backgroundImage: `url("${img(k)}")`, backgroundPosition: `${n * 50}% 0` }}></button>`)}
    </div>
    <p className="sc-sets">${['pub-logs', 'pub-dsp'].map(k => html`<button key=${k} type="button" className="lnk" onClick=${e => openAt(k, e.currentTarget)}>${WORKS[k].t}, full size</button>`)}</p>
  </section>`;
}

/* The teaser still, set very large as halftone dots behind the page. Drawn once per size. */
function dots(g, w, h, s) {
  const paint = () => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = s.pal[1]; g.fillRect(0, 0, w, h);
    const step = w < 700 ? 9 : 13, cols = Math.ceil(w / step), rows = Math.ceil(h / step);
    const c = document.createElement('canvas'); c.width = cols; c.height = rows;
    const t = c.getContext('2d', { willReadFrequently: true });
    // the letters fill the lower part of the still; crop to them
    const sx = 0, sy = pic.height * 0.3, sw = pic.width, sh = pic.height * 0.62, k = Math.max(cols / sw, rows / sh);
    t.drawImage(pic, sx, sy, sw, sh, (cols - sw * k) / 2, (rows - sh * k) / 2, sw * k, sh * k);
    const d = t.getImageData(0, 0, cols, rows).data;
    g.fillStyle = s.pal[3]; g.globalAlpha = 0.2;
    g.beginPath();
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4, l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
      const r = Math.max(0, l - 0.12) * step * 0.62; if (r < 0.5) continue;
      g.moveTo(x * step + r, y * step); g.arc(x * step, y * step, r, 0, 6.2832);
    }
    g.fill(); g.globalAlpha = 1;
  };
  const pic = new Image();
  pic.onload = paint; pic.src = img('reel1-a');
}
