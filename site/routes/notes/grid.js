// The 12-column grid overlay on Notes. G toggles it (not while typing), Escape hides it,
// and the new state spreads as a circle from the button that was pressed (view transition, 300ms).
import { html, ReactDOM, useState, useEffect, useCallback, useRef, RM } from '../../core.js';

export function useGrid() {
  const [on, setOn] = useState(false);
  const btn = useRef(null);
  const toggle = useCallback((from, force) => {
    const next = s => (force == null ? !s : force);
    if (RM || typeof document.startViewTransition !== 'function') { setOn(next); return; }
    let x = innerWidth / 2, y = innerHeight / 2;
    const r = from?.getBoundingClientRect?.(); if (r?.width) { x = r.left + r.width / 2; y = r.top + r.height / 2; }
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    let vt;
    try { vt = document.startViewTransition(() => ReactDOM.flushSync(() => setOn(next))); } catch { setOn(next); return; }
    vt.ready.then(() => document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] },
      { duration: 300, easing: 'cubic-bezier(.2,.7,.1,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  }, []);
  useEffect(() => {
    const key = e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '') || t.getAttribute?.('role') === 'slider')) return;
      if (document.querySelector('[role="dialog"][data-state="open"], dialog[open]')) return;
      if (e.key === 'Escape') { setOn(false); return; }
      if (e.key === 'g' || e.key === 'G') toggle(btn.current?.offsetParent ? btn.current : null);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [toggle]);
  return { on, toggle, btn };
}

export function GridOverlay({ on }) {
  if (!on) return null;
  return ReactDOM.createPortal(html`<div className="nt-grid" aria-hidden="true">
    ${Array.from({ length: 12 }, (_, i) => html`<i key=${i}></i>`)}
    <b>12 columns with gutters to match. Press G or Escape to hide them.</b>
  </div>`, document.body);
}
