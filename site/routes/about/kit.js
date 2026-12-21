// kit.js: small shared pieces for About and Contact.
// Field: a full-bleed gradient surface from lib/gradient.js (raw WebGL2, built by the gradients builder). It is imported
// lazily and guarded: until it loads, or if it can't, the same colours show as a CSS gradient in oklch.
import { html, useState, useEffect, useRef, useLayoutEffect } from '../../core.js';

let mod = null, modP = null;
const loadGrad = () => modP ||= Promise.all([
  import('../../lib/gradient.js'),
  import('../../lib/gradients.js').catch(() => ({ PRESETS: {} }))
]).then(([g, p]) => (mod = { Gradient: g.Gradient, PRESETS: p.PRESETS || {} })).catch(() => (mod = { Gradient: null, PRESETS: {} }));

/** <Field preset colors kind params fallback /> fills its positioned parent. A preset is used only if it exists,
 *  otherwise colors + kind (so a missing preset never shows the engine's default). fallback: a CSS background. */
export function Field({ preset, colors, kind, params, fallback, grain = 0.07, speed, interactive, className }) {
  const [m, setM] = useState(mod);
  useEffect(() => { if (!m) loadGrad().then(setM); }, []);
  const base = { position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none', background: fallback };
  if (!m || !m.Gradient) return html`<div aria-hidden="true" className=${className} style=${base}></div>`;
  const has = preset && m.PRESETS[preset];
  return html`<${m.Gradient} preset=${has ? preset : undefined} colors=${has ? undefined : colors} kind=${has ? undefined : kind} params=${has ? undefined : params}
    grain=${grain} speed=${speed} interactive=${interactive} className=${className} style=${fallback ? { background: fallback } : undefined} />`;
}

/** The scroll container the shell gives this route; if there is none (the skeleton shell), the root scrolls itself. */
export function useScroller(ref) {
  const [el, setEl] = useState(null);
  useLayoutEffect(() => {
    const r = ref.current; if (!r) return;
    let s = r.parentElement;
    while (s && s !== document.body) { const o = getComputedStyle(s).overflowY; if ((o === 'auto' || o === 'scroll') && s.clientHeight > 0) break; s = s.parentElement; }
    if (!s || s === document.body) { r.classList.add('ab-solo'); s = r; }
    setEl(s);
  }, []);
  return el;
}

/** Riso heading: two inks, a hair out of register (the second ink is a pseudo-element, hidden from screen readers). */
export const Riso = ({ as = 'h1', className = '', children }) => html`<${as} className=${'ab-riso ' + className} data-text=${children}>${children}<//>`;
