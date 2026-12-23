// The blueprint toggle on Notes. G toggles it (not while typing), Escape hides it, and the new state
// spreads as a circle from the button that was pressed (view transition, 300ms). The drawing is blueprint.js.
import { html, ReactDOM, useState, useEffect, useCallback, useRef, RM } from '../../core.js';

export function useGrid() {
  const [on, setOn] = useState(false);
  const btn = useRef(null), live = useRef(false);
  live.current = on;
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
      // Escape closes the blueprint and stops there (the shell's Escape would walk back home)
      if (e.key === 'Escape') { if (live.current) { e.preventDefault(); setOn(false); } return; }
      if (e.key === 'g' || e.key === 'G') toggle(btn.current?.offsetParent ? btn.current : null);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [toggle]);
  return { on, toggle, btn };
}

export { Blueprint } from './blueprint.js';
