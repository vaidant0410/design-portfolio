// Code2Create. The header's night carries on below it: hills along the bottom of the window, the landing
// page large, the teaser and the post standing level with the words, then open sky to let lanterns go.
import { html, useEffect, useRef, ensureCss, RM, haptic } from '../../../core.js';
import { quality, onQuality } from '../../../lib/quality.js';
import { Piece, PieceNav, Specs, Copy } from '../parts.js';
import { Backdrop } from '../backdrop.js';
import { clamp, rng, visibility } from '../util.js';

ensureCss('pages/c2c.css');

const KEYS = ['c2c-landing', 'c2c-teaser', 'c2c-post'];

/* ------------------------------------------------ the lantern sky */
function lanternSprite(r) {
  const c = document.createElement('canvas'), W = r * 5, H = r * 6; c.width = W; c.height = H;
  const g = c.getContext('2d'), x = W / 2, y = H * 0.44;
  const glow = g.createRadialGradient(x, y, r * 0.5, x, y, r * 2.5);
  glow.addColorStop(0, 'oklch(0.75 0.15 55 / .34)'); glow.addColorStop(1, 'oklch(0.75 0.15 55 / 0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  // a paper sky lantern: domed top, narrower open mouth, lit from the flame below
  g.beginPath(); g.moveTo(x - r * 0.62, y + r * 1.15);
  g.bezierCurveTo(x - r * 0.95, y + r * 0.3, x - r * 1.15, y - r * 1.25, x, y - r * 1.25);
  g.bezierCurveTo(x + r * 1.15, y - r * 1.25, x + r * 0.95, y + r * 0.3, x + r * 0.62, y + r * 1.15); g.closePath();
  const paper = g.createRadialGradient(x, y + r * 0.95, r * 0.1, x, y + r * 0.4, r * 2);
  paper.addColorStop(0, 'oklch(0.95 0.09 85)'); paper.addColorStop(0.4, 'oklch(0.78 0.15 52)'); paper.addColorStop(1, 'oklch(0.48 0.15 25)');
  g.fillStyle = paper; g.fill();
  g.strokeStyle = 'oklch(0.3 0.08 25 / .45)'; g.lineWidth = Math.max(1, r * 0.04);
  for (const k of [-0.45, 0.45]) { g.beginPath(); g.moveTo(x + k * r * 0.8, y + r * 1.15); g.quadraticCurveTo(x + k * r * 1.5, y - r * 0.2, x + k * r * 0.5, y - r * 1.16); g.stroke(); }
  g.fillStyle = 'oklch(0.2 0.04 25)'; g.fillRect(x - r * 0.64, y + r * 1.12, r * 1.28, r * 0.12);
  return { c, ox: x, oy: y };
}

function LanternSky() {
  const cv = useRef(null), api = useRef(null);
  useEffect(() => {
    const canvas = cv.current, g = canvas.getContext('2d'), R = rng(21);
    const big = lanternSprite(64), lanterns = [], petals = [];
    let w = 0, h = 0, d = 1, raf = 0, on = false, last = 0;
    const still = () => RM || quality.tier === 0;
    const add = (x, y, s, v = 14 + s * 34) => { lanterns.push({ x, y, s, v, ph: R() * 6, push: 0 }); if (lanterns.length > 26) lanterns.shift(); lanterns.sort((a, b) => a.s - b.s); };
    function seed() {
      lanterns.length = 0; petals.length = 0;
      const n = w < 600 ? 6 : 11;
      for (let i = 0; i < n; i++) add(((i + 0.2 + R() * 0.6) / n) * w, h * (0.12 + R() * 0.68), 0.22 + R() * R() * 0.7);
      const m = Math.round([14, 22, 40, 56][quality.tier] * Math.min(1, w / 1000 + 0.3));
      for (let i = 0; i < m; i++) petals.push({ x: R() * w, y: R() * h, s: 3 + R() * 5, v: 18 + R() * 30, ph: R() * 6, c: i % 3 });
    }
    function draw(t) {
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
      for (const l of lanterns) {
        const k = l.s * 0.9, x = l.x + Math.sin(t / 1600 + l.ph) * 10 * l.s;
        g.save(); g.translate(x, l.y); g.rotate(Math.sin(t / 1100 + l.ph) * 0.07 + l.push * 0.002); g.scale(k, k);
        g.globalAlpha = 0.55 + 0.45 * Math.min(1, l.s); g.drawImage(big.c, -big.ox, -big.oy); g.restore();
      }
      for (const p of petals) {
        g.save(); g.translate(p.x, p.y); g.rotate(p.ph + p.y / 60); g.scale(1, 0.35 + 0.3 * Math.abs(Math.sin(p.y / 40 + p.ph)));
        g.fillStyle = ['oklch(0.78 0.11 356)', 'oklch(0.62 0.14 356)', 'oklch(0.86 0.07 355)'][p.c];
        g.beginPath(); g.moveTo(-p.s, 0); g.quadraticCurveTo(-p.s * 0.2, -p.s, p.s, -p.s * 0.25); g.lineTo(p.s * 0.65, 0); g.lineTo(p.s, p.s * 0.25); g.quadraticCurveTo(-p.s * 0.2, p.s, -p.s, 0); g.fill(); g.restore();
      }
    }
    function step(t) {
      raf = 0;
      if (last && t - last < 1000 / (quality.fps || 30) - 2) { kick(); return; }
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
      for (const l of lanterns) {
        l.y -= l.v * dt; l.x += l.push * dt; l.push *= 1 - dt * 1.6;
        if (l.y < -100) { l.y = h + 100; l.x = R() * w; l.v = 14 + l.s * 34; }
      }
      for (const p of petals) { p.y += p.v * dt; p.x += (16 + Math.sin(t / 700 + p.ph) * 22) * dt; if (p.y > h + 8) { p.y = -8; p.x = R() * w; } if (p.x > w + 8) p.x = -8; }
      draw(t); kick();
    }
    function kick() { if (!raf && on && !still()) raf = requestAnimationFrame(step); }
    function size() {
      const r = canvas.getBoundingClientRect(); if (!r.width) return;
      d = quality.tier === 0 ? 1 : Math.min(quality.dpr, 1.5);
      const fresh = Math.abs(r.width - w) > 1;
      w = r.width; h = r.height; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
      if (fresh) seed();
      draw(last);
    }
    const release = (x = w * (0.2 + R() * 0.6), y = h * 0.82) => {
      haptic('tap'); add(x, still() ? h * (0.2 + R() * 0.5) : y, 0.85 + R() * 0.25, 70);
      draw(last); kick();
    };
    api.current = release;
    const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const down = e => { const [x, y] = at(e); release(x, y); };
    const move = e => {
      if (e.pointerType !== 'mouse') return;
      const [x, y] = at(e);
      for (const l of lanterns) { const dx = l.x - x, k = 1 - Math.hypot(dx, l.y - y) / (130 * l.s + 30); if (k > 0) l.push = clamp(l.push + Math.sign(dx || 1) * k * 26, -110, 110); }
    };
    canvas.addEventListener('click', down); canvas.addEventListener('pointermove', move, { passive: true });
    const ro = new ResizeObserver(size); ro.observe(canvas);
    const unvis = visibility(canvas, v => { on = v; last = 0; if (v) kick(); });
    const off = onQuality(() => { w = 0; size(); });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); unvis(); off(); canvas.removeEventListener('click', down); canvas.removeEventListener('pointermove', move); };
  }, []);
  return html`<section className="c2c-sky pg-bleed" aria-label="Lantern sky">
    <canvas ref=${cv} aria-hidden="true"></canvas>
    <p><button type="button" className="lnk" onClick=${() => api.current?.()}>Let a lantern go</button></p>
  </section>`;
}

/* ------------------------------------------------ the still night behind the page */
function Night() {
  return html`<svg className="c2c-hills" viewBox="0 0 1440 320" preserveAspectRatio="none" aria-hidden="true">
    <path fill="oklch(0.27 0.075 348)" d="M0 150C130 96 250 78 380 122S610 196 790 128 1090 46 1230 104 1390 150 1440 120V320H0Z"/>
    <path fill="oklch(0.2 0.055 345)" d="M0 214C170 236 260 150 430 170S690 268 900 220 1190 130 1440 208V320H0Z"/>
    <path fill="oklch(0.13 0.028 345)" d="M0 278C220 222 420 256 610 280S1000 222 1180 246 1380 262 1440 250V320H0Z"/>
  </svg>`;
}

export default function Page({ s, heroRef, openAt, scroller }) {
  return html`<div className="pg-wrap">
    <${Backdrop} kind="css" className="c2c-night"><${Night} /></${Backdrop}>
    <div className="pg c2c"><div className="pg-row">
    <div className="c-2 wk-navcol"><${PieceNav} keys=${KEYS} scroller=${scroller} /></div>
    <div className="c-10 c2c-body">
      <div className="c2c-site"><${Piece} k="c2c-landing" openAt=${openAt} refEl=${heroRef} /></div>
      <div className="c2c-row">
        <div className="c2c-words"><${Copy} s=${s} /><${Specs} s=${s} /></div>
        <${Piece} k="c2c-teaser" openAt=${openAt} />
        <${Piece} k="c2c-post" openAt=${openAt} />
      </div>
      <${LanternSky} />
    </div>
    </div></div>
  </div>`;
}
