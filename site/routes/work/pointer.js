// Aceternity UI "Following Pointer" (tool 14), ported to React + Motion (tool 5):
// over the Work cards the pointer becomes a Figma multiplayer cursor tagged "Vaidant",
// with the name of the project under it. Fine pointers only; touch keeps the plain UI.
import { html, motion, AnimatePresence, useMotionValue, useState, useRef, useEffect, RM } from '../../core.js';
import { byId, hexToOklch } from './util.js';

export function FollowingPointer({ children, className = '' }) {
  const x = useMotionValue(0), y = useMotionValue(0);
  const [on, setOn] = useState(false);
  const [id, setId] = useState(null);
  const [fine, setFine] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const mq = matchMedia('(hover: hover) and (pointer: fine)');
    // __wkFine: a test hook for headless browsers, which report no hover
    const f = () => setFine(mq.matches || globalThis.__wkFine === true); f(); mq.addEventListener?.('change', f);
    return () => mq.removeEventListener?.('change', f);
  }, []);
  const place = e => { const r = ref.current.getBoundingClientRect(); x.set(e.clientX - r.left); y.set(e.clientY - r.top); };
  const handlers = fine ? {
    onPointerEnter: e => { if (e.pointerType !== 'mouse') return; place(e); setOn(true); },
    onPointerMove: e => {
      if (e.pointerType !== 'mouse') return; place(e); if (!on) setOn(true);
      const c = e.target.closest?.('[data-id]'); const nid = c && ref.current.contains(c) ? c.dataset.id : null;
      if (nid !== id) setId(nid);
    },
    onPointerLeave: () => { setOn(false); setId(null); },
  } : {};
  const s = id && byId(id);
  return html`<div ref=${ref} className=${'wk-follow ' + (fine ? 'is-fine ' : '') + className} ...${handlers}>
    ${children}
    <${AnimatePresence}>
      ${fine && on && html`<${motion.div} key="ptr" className="wk-ptr" aria-hidden="true" style=${{ x, y }}
        initial=${{ scale: RM ? 1 : 0.6, opacity: 0 }} animate=${{ scale: 1, opacity: 1 }} exit=${{ scale: RM ? 1 : 0.6, opacity: 0 }}
        transition=${{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}>
        <svg viewBox="0 0 20 22" className="wk-ptr-ar"><path d="M2.5 1.5v16.2l4.3-4.2 3 6.6 2.8-1.2-3-6.5h6z"/></svg>
        <span className="wk-ptr-tag">
          <b>Vaidant</b>
          ${s && html`<span className="wk-ptr-p" style=${{ '--pc': hexToOklch(s.pal[2]) }}>${s.nav}</span>`}
        </span>
      <//>`}
    <//>
  </div>`;
}
