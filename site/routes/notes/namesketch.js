// p5.js type sketch: my name set in Archivo, then rebuilt from particles that sit on its letterforms.
// Sliders set the weight and width of the type underneath, the spacing of the particles and how much they flow;
// your pointer pushes them aside and they spring back. Runs only while on screen; still under reduced motion.
import { html, useState, useEffect, useRef, RM, useRouteActive } from '../../core.js';
import { Slide, ToggleGroupRoot, ToggleItem } from './ui.js';
import { loadP5 } from './p5load.js';
import { useNear, useOnScreen } from './common.js';
import { oklchToCssRgb } from './color.js';

const STRETCH = { 62.5: 'extra-condensed', 75: 'condensed', 87.5: 'semi-condensed', 100: 'normal', 112.5: 'semi-expanded', 125: 'expanded' };
const BG = oklchToCssRgb('oklch(0.22 0.085 264)');
const INK_A = oklchToCssRgb('oklch(0.9 0.045 74)');
const INK_B = oklchToCssRgb('oklch(0.66 0.2 34)');

/** Points that sit inside the letters of the name, on a square lattice `gap` px apart (CSS px). */
async function sample(W, H, weight, width, gap) {
  const stretch = STRETCH[width] || 'normal';
  try { await document.fonts.load(`${stretch} ${weight} 100px Archivo`, 'Vaidant Tyagi'); } catch {}
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  const set = px => { x.font = `${weight} ${px}px Archivo, system-ui, sans-serif`; try { x.fontStretch = stretch; } catch {} };
  const lines = W < 640 ? ['Vaidant', 'Tyagi'] : ['Vaidant Tyagi'];
  set(100);
  const widest = Math.max(...lines.map(l => x.measureText(l).width));
  const size = Math.min((W * 0.9) / widest * 100, (H * 0.86) / lines.length / 0.82);
  set(size);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const lh = size * 0.86, top = (H - lh * lines.length) / 2 + size * 0.74;
  lines.forEach((l, i) => x.fillText(l, W / 2, top + i * lh));
  const d = x.getImageData(0, 0, W, H).data, pts = [];
  for (let y = gap / 2; y < H; y += gap) for (let X = gap / 2; X < W; X += gap) {
    const i = ((y | 0) * W + (X | 0)) * 4 + 3; if (d[i] > 120) pts.push(X, y);
  }
  return pts;
}

export function NameSketch() {
  const [weight, setWeight] = useState(760), [width, setWidth] = useState(87.5);
  const [gap, setGap] = useState(6), [flow, setFlow] = useState(35), [mode, setMode] = useState('dots');
  const wrap = useRef(null), host = useRef(null), sk = useRef(null);
  const near = useNear(wrap), active = useRouteActive(), on = useOnScreen(wrap, '0px') && active;
  const onRef = useRef(false); onRef.current = on;
  const st = useRef({ weight, width, gap, flow, mode, px: -1e4, py: -1e4, ver: 0 });

  useEffect(() => {
    if (!near) return;
    let dead = false, inst = null, ro = null;
    (async () => {
      const P5 = await loadP5();
      if (dead) return;
      inst = new P5(p => {
        let N = 0, X, Y, VX, VY, TX, TY, ANG, busy = 0, t = 0;
        const dprOf = () => Math.min(devicePixelRatio || 1, (matchMedia('(pointer: coarse)').matches || innerWidth <= 900) ? 1.5 : 2);
        const box = () => [Math.max(240, host.current.clientWidth), Math.max(200, host.current.clientHeight)];
        // New targets: particles keep where they are and travel to the new letterforms.
        async function retarget() {
          const s = st.current, my = ++busy;
          const coarse = matchMedia('(pointer: coarse)').matches;
          const pts = await sample(p.width, p.height, s.weight, s.width, Math.max(s.gap, coarse ? 5 : 3));
          if (my !== busy || dead) return;
          const n = Math.min(pts.length / 2, 9000), old = N;
          const nx = new Float32Array(n), ny = new Float32Array(n), nvx = new Float32Array(n), nvy = new Float32Array(n);
          TX = new Float32Array(n); TY = new Float32Array(n); ANG = new Float32Array(n);
          for (let i = 0; i < n; i++) {
            TX[i] = pts[i * 2]; TY[i] = pts[i * 2 + 1];
            if (old && !RM) { const j = (i * 7919) % old; nx[i] = X[j]; ny[i] = Y[j]; nvx[i] = VX[j]; nvy[i] = VY[j]; }
            else { nx[i] = TX[i]; ny[i] = TY[i]; }
          }
          X = nx; Y = ny; VX = nvx; VY = nvy; N = n;
          p.redraw();
        }
        p.retarget = retarget;
        p.setup = () => {
          const [w, h] = box();
          p.pixelDensity(dprOf());
          const c = p.createCanvas(w, h);
          c.elt.setAttribute('role', 'img');
          c.elt.setAttribute('aria-label', 'My name, Vaidant Tyagi, drawn in particles');
          p.noiseSeed(7);
          if (RM || !onRef.current) p.noLoop();
          retarget();
        };
        p.draw = () => {
          const s = st.current, ctx = p.drawingContext, W = p.width, H = p.height;
          ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
          if (!N) return;
          if (!RM) t += 0.006;
          const amp = s.flow / 100 * 14, R = 90, R2 = R * R;
          const ang = ANG;
          for (let i = 0; i < N; i++) {
            const a = p.noise(TX[i] * 0.006, TY[i] * 0.006, t) * Math.PI * 4;
            ang[i] = a;
            const gx = TX[i] + Math.cos(a) * amp, gy = TY[i] + Math.sin(a) * amp;
            if (RM) { X[i] = gx; Y[i] = gy; continue; }
            let ax = (gx - X[i]) * 0.06, ay = (gy - Y[i]) * 0.06;
            const dx = X[i] - s.px, dy = Y[i] - s.py, d2 = dx * dx + dy * dy;
            if (d2 < R2) { const d = Math.sqrt(d2) || 1, k = (1 - d / R) * 4.2; ax += dx / d * k; ay += dy / d * k; }
            VX[i] = (VX[i] + ax) * 0.82; VY[i] = (VY[i] + ay) * 0.82;
            X[i] += VX[i]; Y[i] += VY[i];
          }
          // Two passes of ink, the second slipped out of register: a riso print on dark cobalt.
          ctx.globalCompositeOperation = 'screen';
          const size = Math.max(1.4, s.gap * 0.62);
          const pass = (col, ox, oy) => {
            if (s.mode === 'dots') {
              ctx.fillStyle = col;
              for (let i = 0; i < N; i++) ctx.fillRect(X[i] + ox - size / 2, Y[i] + oy - size / 2, size, size);
            } else {
              ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, size * 0.45); ctx.lineCap = 'round'; ctx.beginPath();
              const L = s.gap * 0.9 + amp * 0.6;
              for (let i = 0; i < N; i++) {
                const a = ang[i] + Math.atan2(VY[i], VX[i]) * Math.min(1, Math.hypot(VX[i], VY[i]) / 3);
                const c = Math.cos(a) * L / 2, d = Math.sin(a) * L / 2;
                ctx.moveTo(X[i] + ox - c, Y[i] + oy - d); ctx.lineTo(X[i] + ox + c, Y[i] + oy + d);
              }
              ctx.stroke();
            }
          };
          pass(INK_B, 2.2, 1.4);
          pass(INK_A, 0, 0);
          ctx.globalCompositeOperation = 'source-over';
        };
        p.resizeTo = () => { const [w, h] = box(); if (Math.abs(w - p.width) > 1 || Math.abs(h - p.height) > 1) { p.resizeCanvas(w, h); retarget(); } };
      }, host.current);
      sk.current = inst;
      if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(() => inst.resizeTo?.()); ro.observe(host.current); }
    })().catch(() => {});
    return () => { dead = true; ro?.disconnect(); inst?.remove(); sk.current = null; };
  }, [near]);

  // Loop only while on screen; under reduced motion it draws once per change.
  useEffect(() => { const p = sk.current; if (!p || RM) return; if (on) p.loop(); else p.noLoop(); }, [on]);
  useEffect(() => { Object.assign(st.current, { flow, mode }); if (RM) sk.current?.redraw(); }, [flow, mode]);
  useEffect(() => {
    const changed = st.current.weight !== weight || st.current.width !== width || st.current.gap !== gap;
    Object.assign(st.current, { weight, width, gap });
    if (!changed) return;
    const t = setTimeout(() => sk.current?.retarget?.(), 40);
    return () => clearTimeout(t);
  }, [weight, width, gap]);

  const at = e => { if (RM) return; const r = host.current.getBoundingClientRect(); st.current.px = e.clientX - r.left; st.current.py = e.clientY - r.top; };
  const leave = () => { st.current.px = st.current.py = -1e4; };

  return html`<div ref=${wrap} className="nt-name">
    <div ref=${host} className="nt-name-c" onPointerMove=${at} onPointerDown=${at} onPointerLeave=${leave} onPointerCancel=${leave}></div>
    <div className="nt-name-ctl">
      <${ToggleGroupRoot} type="single" value=${mode} onValueChange=${v => v && setMode(v)} aria-label="Particle shape" className="nt-tgw">
        <${ToggleItem} value="dots">Dots<//>
        <${ToggleItem} value="strokes">Strokes<//>
      <//>
      <${Slide} label="Weight" value=${weight} min=${100} max=${900} step=${10} onValueChange=${setWeight} />
      <${Slide} label="Width" value=${width} min=${62.5} max=${125} step=${12.5} onValueChange=${setWidth} />
      <${Slide} label="Spacing" value=${gap} min=${3} max=${12} step=${0.5} onValueChange=${setGap} format=${v => v + 'px'} />
      <${Slide} label="Flow" value=${flow} min=${0} max=${100} step=${1} onValueChange=${setFlow} />
    </div>
  </div>`;
}
