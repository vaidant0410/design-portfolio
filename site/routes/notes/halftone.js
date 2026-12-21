// p5.js halftone portrait: my portrait (i/x-face-a.webp) printed as two screens of riso ink on sand paper.
// Sliders set the dot size, the screen angle and how far the second ink slips out of register.
// p5 loads only when this part comes near the screen; the sketch redraws only when something changes.
import { html, useState, useEffect, useRef } from '../../core.js';
import { Slide } from './ui.js';
import { loadP5 } from './p5load.js';
import { useNear } from './common.js';
import { oklchToCssRgb } from './color.js';

const SRC = 'i/x-face-a.webp', IW = 511, IH = 747;
const PAPER = oklchToCssRgb('oklch(0.88 0.04 72)');
const PINK = oklchToCssRgb('oklch(0.7 0.21 358)');
const BLUE = oklchToCssRgb('oklch(0.45 0.17 261)');
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Summed-area table of luminance, so each dot can average exactly the patch of picture under it. */
function integral(data, w, h) {
  const S = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      row += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
      S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row;
    }
  }
  return S;
}
function boxMean(S, w, h, x0, y0, x1, y1) {
  x0 = clamp(x0 | 0, 0, w); x1 = clamp(x1 | 0, 0, w); y0 = clamp(y0 | 0, 0, h); y1 = clamp(y1 | 0, 0, h);
  const n = (x1 - x0) * (y1 - y0); if (n <= 0) return 0;
  const W = w + 1;
  return (S[y1 * W + x1] - S[y0 * W + x1] - S[y1 * W + x0] + S[y0 * W + x0]) / n;
}

/** Draw both screens into a 2D context. Sizes in device pixels. */
function paint(ctx, S, o) {
  const { W, H, cell } = o;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'multiply';
  const sx = IW / W, sy = IH / H, half = cell * 0.5;
  const inks = [
    { deg: o.angle, col: PINK, amt: v => clamp((v - 0.035) / 0.7, 0, 1) ** 0.85, dx: 0, dy: 0 },
    { deg: o.angle + 60, col: BLUE, amt: v => clamp((v - 0.3) / 0.55, 0, 1) ** 1.15, dx: o.mis, dy: o.mis * 0.6 },
  ];
  const n = Math.ceil(Math.hypot(W, H) / cell / 2) + 1, cx = W / 2, cy = H / 2, two = 2 * o.sigma * o.sigma;
  for (const ink of inks) {
    const a = ink.deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    ctx.fillStyle = ink.col; ctx.beginPath();
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const x = cx + (i * c - j * s) * cell, y = cy + (i * s + j * c) * cell;
      if (x < -cell || y < -cell || x > W + cell || y > H + cell) continue;
      const v = boxMean(S, IW, IH, (x - half) * sx, (y - half) * sy, (x + half) * sx, (y + half) * sy);
      const amt = ink.amt(v); if (amt < 0.02) continue;
      let k = 1;
      if (o.px != null) { const dx = x - o.px, dy = y - o.py; k += o.gain * Math.exp(-(dx * dx + dy * dy) / two); }
      const r = Math.min(cell * 0.95, 0.56 * cell * Math.sqrt(amt) * k);
      if (r < 0.4) continue;
      ctx.moveTo(x + ink.dx + r, y + ink.dy); ctx.arc(x + ink.dx, y + ink.dy, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

const loadImage = src => new Promise((ok, no) => { const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = no; im.src = src; });

export function Halftone() {
  const [dot, setDot] = useState(7), [angle, setAngle] = useState(15), [mis, setMis] = useState(2.5);
  const [ready, setReady] = useState(false);
  const wrap = useRef(null), host = useRef(null), sk = useRef(null);
  const st = useRef({ dot, angle, mis, px: null, py: null });
  const near = useNear(wrap);

  useEffect(() => {
    if (!near) return;
    let dead = false, inst = null, ro = null;
    (async () => {
      const [P5, im] = await Promise.all([loadP5(), loadImage(SRC)]);
      if (dead) return;
      const off = document.createElement('canvas'); off.width = IW; off.height = IH;
      const o = off.getContext('2d', { willReadFrequently: true }); o.drawImage(im, 0, 0, IW, IH);
      const S = integral(o.getImageData(0, 0, IW, IH).data, IW, IH);
      const dprOf = () => Math.min(devicePixelRatio || 1, (matchMedia('(pointer: coarse)').matches || innerWidth <= 900) ? 1.5 : 2);
      const box = () => { const w = Math.max(160, host.current.clientWidth); return [w, Math.round(w * IH / IW)]; };
      inst = new P5(p => {
        let dpr = 1;
        p.setup = () => {
          const [w, h] = box(); dpr = dprOf();
          p.pixelDensity(dpr);
          const c = p.createCanvas(w, h);
          c.elt.setAttribute('role', 'img');
          c.elt.setAttribute('aria-label', 'My portrait printed as pink and blue halftone dots on sand paper');
          p.noLoop();
        };
        p.draw = () => {
          const s = st.current, ctx = p.drawingContext;
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
          paint(ctx, S, { W: p.width * dpr, H: p.height * dpr, cell: s.dot * dpr, angle: s.angle, mis: s.mis * dpr,
            px: s.px == null ? null : s.px * dpr, py: s.py == null ? null : s.py * dpr, sigma: 56 * dpr, gain: 0.9 });
          ctx.restore();
        };
        p.resizeTo = () => { const [w, h] = box(); if (w !== p.width || h !== p.height) { p.resizeCanvas(w, h); p.redraw(); } };
      }, host.current);
      sk.current = inst;
      if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(() => inst.resizeTo?.()); ro.observe(host.current); }
      setReady(true);
    })().catch(() => {});
    return () => { dead = true; ro?.disconnect(); inst?.remove(); sk.current = null; };
  }, [near]);

  // Slider changes redraw on the next frame.
  const raf = useRef(0);
  const redraw = () => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => sk.current?.redraw()); };
  useEffect(() => { Object.assign(st.current, { dot, angle, mis }); redraw(); }, [dot, angle, mis]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const at = e => { const r = host.current.getBoundingClientRect(); st.current.px = e.clientX - r.left; st.current.py = e.clientY - r.top; redraw(); };
  const leave = () => { st.current.px = st.current.py = null; redraw(); };

  return html`<div ref=${wrap} className="nt-ht">
    <div className="nt-ht-paper">
      <div ref=${host} className=${'nt-ht-c' + (ready ? ' is-ready' : '')} onPointerMove=${at} onPointerDown=${at} onPointerLeave=${leave} onPointerCancel=${leave}>
        ${ready ? null : html`<img className="nt-ht-ph" src=${SRC} alt="" width=${IW} height=${IH} />`}
      </div>
    </div>
    <div className="nt-ht-ctl">
      <${Slide} label="Dot size" value=${dot} min=${3.5} max=${16} step=${0.5} onValueChange=${setDot} format=${v => v + 'px'} />
      <${Slide} label="Screen angle" value=${angle} min=${0} max=${90} step=${1} onValueChange=${setAngle} format=${v => v + '°'} />
      <${Slide} label="Misregistration" value=${mis} min=${0} max=${10} step=${0.5} onValueChange=${setMis} format=${v => v + 'px'} />
      <p className="nt-mono nt-dim">pink at ${angle}°, blue at ${(angle + 60) % 180}°, blue slipped ${mis}px right and ${+(mis * 0.6).toFixed(1)}px down</p>
    </div>
  </div>`;
}
