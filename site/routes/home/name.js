// React Bits "Variable Proximity", written for this site: every letter of his name sets its own
// Archivo weight and width from the pointer's distance to it (closer is heavier and wider).
// Same idea as React Bits: per-letter spans, a falloff over a radius, font-variation-settings each frame.
// Ours eases each letter toward its target and only runs while something is changing.
import { html, useEffect, useRef, forwardRef } from '../../core.js';

const AXES = ['wght', 'wdth'];
const settings = v => `'wght' ${v.wght.toFixed(1)}, 'wdth' ${v.wdth.toFixed(1)}`;
function falloffOf(kind, d, r) {
  const n = Math.min(Math.max(1 - d / r, 0), 1);
  if (kind === 'exponential') return n * n;
  if (kind === 'gaussian') return Math.exp(-((d / (r / 2)) ** 2) / 2);
  return n;
}

export const VariableProximity = forwardRef(function VariableProximity(
  { text, from, to, radius = 160, falloff = 'gaussian', className, style, id }, outer) {
  const box = useRef(null);
  const letters = useRef([]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const spans = letters.current.filter(Boolean);
    const cur = spans.map(() => ({ ...from }));
    const ptr = { x: -1e5, y: -1e5 };
    let raf = 0, last = 0;
    const step = now => {
      raf = 0;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
      const k = 1 - Math.exp(-dt * 16);
      let moving = false;
      // read every rect first, then write (no layout thrash)
      const rects = spans.map(s => s.getBoundingClientRect());
      spans.forEach((s, i) => {
        const r = rects[i];
        const d = Math.hypot(ptr.x - (r.left + r.width / 2), ptr.y - (r.top + r.height / 2));
        const f = falloffOf(falloff, d, radius);
        const c = cur[i];
        for (const a of AXES) {
          const t = from[a] + (to[a] - from[a]) * f;
          c[a] += (t - c[a]) * k;
          if (Math.abs(t - c[a]) > 0.25) moving = true; else c[a] = t;
        }
        const v = settings(c);
        if (s._v !== v) { s.style.fontVariationSettings = v; s._v = v; }
      });
      if (moving) raf = requestAnimationFrame(step); else last = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
    const onMove = e => { ptr.x = e.clientX; ptr.y = e.clientY; kick(); };
    const onOut = e => { if (!e.relatedTarget) { ptr.x = ptr.y = -1e5; kick(); } };
    const onUp = e => { if (e.pointerType !== 'mouse') { ptr.x = ptr.y = -1e5; kick(); } };
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerdown', onMove, { passive: true });
    addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('pointerout', onOut);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onMove); removeEventListener('pointerup', onUp);
      document.removeEventListener('pointerout', onOut);
    };
  }, [text, radius, falloff]);
  const words = text.split(' ');
  let n = 0;
  return html`<span ref=${node => { box.current = node; if (typeof outer === 'function') outer(node); else if (outer) outer.current = node; }}
      className=${className} style=${style} id=${id}>
    <span className="vh">${text}</span>
    <span aria-hidden="true" className="vp-words">
      ${words.map((w, wi) => html`<span key=${wi} className="vp-word">${[...w].map(ch => {
        const i = n++;
        return html`<span key=${i} className="vp-l" ref=${node => { letters.current[i] = node; }} style=${{ fontVariationSettings: settings(from) }}>${ch}</span>`;
      })}</span>${wi < words.length - 1 ? ' ' : ''}`)}
    </span>
  </span>`;
});
