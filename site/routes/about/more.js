// more.js: the part of About after the hero. The portrait as a two-ink halftone (plain 2D canvas) beside Archivo's two axes
// on the name. Redraws only when something changes.
import { html, useState, useEffect, useRef } from '../../core.js';
import { quality, onQuality } from '../../lib/quality.js';

const SRC = 'i/x-face-a.webp', IW = 511, IH = 747;
const PAPER = 'oklch(0.88 0.04 72)', PINK = 'oklch(0.7 0.21 358)', BLUE = 'oklch(0.45 0.17 261)';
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


const Slide = ({ label, value, min, max, step = 1, set, unit = '' }) => html`<label className="ab-sl">
  <span><span>${label}</span><output>${value}${unit}</output></span>
  <input type="range" min=${min} max=${max} step=${step} value=${value} aria-valuetext=${value + unit} onInput=${e => set(+e.target.value)} />
</label>`;

function Halftone() {
  const [dot, setDot] = useState(7), [angle, setAngle] = useState(15), [mis, setMis] = useState(2.5);
  const cv = useRef(null), st = useRef({ S: null, px: null, py: null, raf: 0 });
  const draw = () => {
    const s = st.current; if (s.raf) return;
    s.raf = requestAnimationFrame(() => {
      s.raf = 0; const c = cv.current; if (!c || !s.S || !c.clientWidth) return;
      const d = quality.dpr || 1, W = Math.round(c.clientWidth * d), H = Math.round(W * IH / IW);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      paint(c.getContext('2d'), s.S, { W, H, cell: s.dot * d, angle: s.angle, mis: s.mis * d,
        px: s.px == null ? null : s.px * d, py: s.py == null ? null : s.py * d, sigma: 56 * d, gain: 0.9 });
      c.dataset.ready = '1';
    });
  };
  Object.assign(st.current, { dot, angle, mis });
  useEffect(draw, [dot, angle, mis]);
  useEffect(() => {
    let dead = false; const im = new Image();
    im.onload = () => {
      if (dead) return;
      const off = document.createElement('canvas'); off.width = IW; off.height = IH;
      const o = off.getContext('2d', { willReadFrequently: true }); o.drawImage(im, 0, 0, IW, IH);
      st.current.S = integral(o.getImageData(0, 0, IW, IH).data, IW, IH); draw();
    };
    im.src = SRC;
    const ro = new ResizeObserver(() => draw()); ro.observe(cv.current);
    const off = onQuality(() => draw());
    return () => { dead = true; ro.disconnect(); off(); cancelAnimationFrame(st.current.raf); st.current.raf = 0; };
  }, []);
  // the dots swell under the pointer (not on the low tiers, where each redraw is felt)
  const at = e => { if (quality.tier === 1) return; const r = cv.current.getBoundingClientRect(); st.current.px = e.clientX - r.left; st.current.py = e.clientY - r.top; draw(); };
  const leave = () => { st.current.px = st.current.py = null; draw(); };
  return html`<figure className="ab-ht-fig">
    <canvas ref=${cv} className="ab-ht-cv" width=${IW} height=${IH} role="img" aria-label="Vaidant's portrait printed as pink and blue halftone dots on sand paper"
      onPointerMove=${at} onPointerDown=${at} onPointerLeave=${leave} onPointerCancel=${leave}></canvas>
    <figcaption>
      <p>Vaidant’s portrait, printed in two inks. Set the screen yourself.</p>
      <${Slide} label="Dot size" value=${dot} min=${3.5} max=${16} step=${0.5} set=${setDot} unit="px" />
      <${Slide} label="Screen angle" value=${angle} min=${0} max=${90} set=${setAngle} unit="°" />
      <${Slide} label="Ink offset" value=${mis} min=${0} max=${10} step=${0.5} set=${setMis} unit="px" />
    </figcaption>
  </figure>`;
}

function Specimen() {
  const [wd, setWd] = useState(75), [wg, setWg] = useState(820);
  return html`<div className="ab-spec">
    <p className="ab-spec-name" translate="no" style=${{ '--w': wd, '--g': wg }} aria-hidden="true"><span>Vaidant</span><span>Tyagi</span></p>
    <p>This whole site is set in one family, Archivo by Omnibus-Type, on two axes: condensed for headings, wide for small labels.</p>
    <div className="ab-spec-ctl">
      <${Slide} label="Width" value=${wd} min=${62} max=${125} set=${setWd} />
      <${Slide} label="Weight" value=${wg} min=${100} max=${900} step=${10} set=${setWg} />
    </div>
  </div>`;
}

export function More() {
  return html`<section className="ab-own" aria-label="Vaidant's portrait and the site's typeface">
    <${Halftone} />
    <${Specimen} />
  </section>`;
}
