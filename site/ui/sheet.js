// Half sheet (Apple's UISheetPresentationController, on the web). A bottom sheet with detents: it opens at about
// half height, drags up to nearly full, and drags down (or flicks) away. Radix Dialog underneath gives the focus
// trap, Escape, focus return and aria; Motion moves it. The surface is the thick material with continuous top corners.
//
//   Sheet({
//     open, onOpenChange,          controlled, like a Radix Dialog
//     title,                       required for screen readers; shown in the header unless showTitle={false}
//     description,                 optional, read by screen readers only
//     detents = [0.5, 0.92],       fractions of the viewport height, low to high
//     initialDetent = 0,           index into detents to open at
//     expandOnFocus = false,       a field inside takes focus: go to the top detent (keyboard room)
//     onDetentChange(index),       after it settles on a detent
//     initialFocus,                ref to focus on open; default: the sheet itself (no keyboard pops up)
//     className, bodyClassName,    extra classes for the sheet and its scrolling body
//     children,
//   })
//
// Dragging: the header (grabber, title) drags with the pointer. On touch, the body drags the sheet too when it is
// scrolled to the top and you pull down, or when you push up below the top detent; otherwise the body scrolls.
// Release picks a detent from position plus velocity; past the lowest detent it closes. The grabber is a 44px button
// (Enter or Space steps to the next detent, arrow keys move between them). haptic('snap') on each detent.
import { html, useState, useEffect, useRef, useLayoutEffect, useCallback, Dialog, motion, AnimatePresence, useMotionValue, useTransform, motionAnimate, RM, haptic } from '../core.js';
import { Icon } from './icons.js';

const SPRING = { type: 'spring', stiffness: 420, damping: 40, mass: 0.9 };
const vh = () => (window.visualViewport?.height || innerHeight);

export function Sheet({ open, onOpenChange, title, description, detents = [0.5, 0.92], initialDetent = 0, expandOnFocus = false,
  onDetentChange, initialFocus, showTitle = true, className = '', bodyClassName = '', children }) {
  const ds = [...detents].sort((a, b) => a - b);
  return html`<${Dialog.Root} open=${open} onOpenChange=${onOpenChange}>
    <${AnimatePresence}>
      ${open && html`<${Dialog.Portal} forceMount key="sheet">
        <${SheetBody} ds=${ds} start=${Math.min(ds.length - 1, Math.max(0, initialDetent))} close=${() => onOpenChange?.(false)}
          title=${title} description=${description} showTitle=${showTitle} expandOnFocus=${expandOnFocus}
          onDetentChange=${onDetentChange} initialFocus=${initialFocus} className=${className} bodyClassName=${bodyClassName}>${children}<//>
      <//>`}
    <//>
  <//>`;
}

function SheetBody({ ds, start, close, title, description, showTitle, expandOnFocus, onDetentChange, initialFocus, className, bodyClassName, children }) {
  const [H, setH] = useState(() => vh());
  const top = ds[ds.length - 1];
  const hmax = Math.round(H * top);
  const off = i => Math.round(hmax - H * ds[i]);            // translateY for detent i
  const closed = hmax + 40;
  const y = useMotionValue(closed);
  const cur = useRef(start);
  const sheet = useRef(null), body = useRef(null);
  const scrim = useTransform(y, [off(0), closed], [1, 0], { clamp: true });

  const settle = useCallback((i, velocity = 0, quiet = false) => {
    const changed = i !== cur.current;
    cur.current = i;
    if (body.current) body.current.style.paddingBottom = `calc(${off(i)}px + env(safe-area-inset-bottom) + 12px)`;
    motionAnimate(y, off(i), RM ? { duration: 0.12 } : { ...SPRING, velocity });
    if (changed && !quiet) { haptic('snap'); onDetentChange?.(i); }
  }, [H, ds.join()]);

  // open at the starting detent; follow the viewport (rotation, keyboard)
  useLayoutEffect(() => { settle(start, 0, true); }, []);
  useEffect(() => {
    const f = () => setH(vh());
    addEventListener('resize', f); window.visualViewport?.addEventListener('resize', f);
    return () => { removeEventListener('resize', f); window.visualViewport?.removeEventListener('resize', f); };
  }, []);
  useEffect(() => { settle(cur.current, 0, true); }, [H]);

  // release: position plus a little momentum picks the detent; far enough below the lowest one closes
  const release = vy => {
    const proj = y.get() + vy * 0.16;
    if (proj > off(0) + Math.min(140, (closed - off(0)) * 0.4) || vy > 900) { haptic('tap'); close(); return; }
    let best = 0, bd = Infinity;
    ds.forEach((_, i) => { const d = Math.abs(off(i) - proj); if (d < bd) { bd = d; best = i; } });
    settle(best, vy);
  };

  // pointer drag on the header
  const drag = useRef(null);
  const onDown = e => {
    if (e.button || e.target.closest('[data-sheet-nodrag]')) return;
    drag.current = { id: e.pointerId, y0: e.clientY, s0: y.get(), t: performance.now(), last: e.clientY, v: 0, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = e => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y0; if (Math.abs(dy) > 3) d.moved = true;
    let n = d.s0 + dy; if (n < 0) n = n * 0.3;                  // rubber band above the top detent
    y.set(n);
    const now = performance.now(), dt = Math.max(1, now - d.t); d.v = d.v * 0.4 + ((e.clientY - d.last) / dt * 1000) * 0.6; d.t = now; d.last = e.clientY;
  };
  const onUp = e => { const d = drag.current; if (!d || d.id !== e.pointerId) return; drag.current = null; if (d.moved) release(d.v); };

  // touch on the body: take over from scrolling only when it makes sense
  useEffect(() => {
    const el = body.current; if (!el) return;
    let t = null;
    const ts = e => { if (e.touches.length !== 1) return; t = { y0: e.touches[0].clientY, s0: y.get(), last: e.touches[0].clientY, tm: performance.now(), v: 0, on: false, off: false }; };
    const tm = e => {
      if (!t || t.off) return;
      const cy = e.touches[0].clientY, dy = cy - t.y0;
      if (!t.on) {
        if (Math.abs(dy) < 6) return;
        const atTop = el.scrollTop <= 0, below = cur.current < ds.length - 1;
        if ((dy > 0 && atTop) || (dy < 0 && below)) { t.on = true; t.y0 = cy; t.s0 = y.get(); } else { t.off = true; return; }
      }
      e.preventDefault();
      let n = t.s0 + (cy - t.y0); if (n < 0) n = n * 0.3;
      y.set(n);
      const now = performance.now(), dt = Math.max(1, now - t.tm); t.v = t.v * 0.4 + ((cy - t.last) / dt * 1000) * 0.6; t.tm = now; t.last = cy;
    };
    const te = () => { if (t?.on) release(t.v); t = null; };
    el.addEventListener('touchstart', ts, { passive: true });
    el.addEventListener('touchmove', tm, { passive: false });
    el.addEventListener('touchend', te); el.addEventListener('touchcancel', te);
    return () => { el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm); el.removeEventListener('touchend', te); el.removeEventListener('touchcancel', te); };
  }, [H, ds.join()]);

  const stepTo = i => settle(Math.max(0, Math.min(ds.length - 1, i)));
  const onGrabKey = e => {
    if (e.key === 'ArrowUp') { e.preventDefault(); stepTo(cur.current + 1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); stepTo(cur.current - 1); }
  };
  const onFocusIn = e => { if (expandOnFocus && e.target.matches?.('input,textarea,[contenteditable="true"]') && cur.current < ds.length - 1) settle(ds.length - 1); };

  return html`
    <${Dialog.Overlay} forceMount asChild>
      <${motion.div} className="sheet-scrim" style=${{ opacity: scrim }} />
    <//>
    <${Dialog.Content} forceMount asChild ...${description ? {} : { 'aria-describedby': undefined }}
        onOpenAutoFocus=${e => { e.preventDefault(); (initialFocus?.current || sheet.current)?.focus({ preventScroll: true }); }}>
      <${motion.div} ref=${sheet} tabIndex=${-1} className=${'sheet mat mat-thick sq ' + className}
          style=${{ y, height: hmax }} onFocus=${onFocusIn}
          exit=${RM ? { opacity: 0, transition: { duration: 0.12 } } : { y: closed, transition: { duration: 0.24, ease: [0.4, 0, 0.2, 1] } }}>
        <div className="sheet-head" onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp} onPointerCancel=${onUp}>
          <button type="button" className="sheet-grab" aria-label="Resize the sheet" onKeyDown=${onGrabKey}
            onClick=${e => { if (drag.current?.moved) return; stepTo(cur.current < ds.length - 1 ? cur.current + 1 : 0); }}><span></span></button>
          <div className="sheet-bar">
            <${Dialog.Title} className=${showTitle ? 'sheet-t' : 'sr-only'}>${title}<//>
            ${description && html`<${Dialog.Description} className="sr-only">${description}<//>`}
            <${Dialog.Close} className="sheet-x sq" data-sheet-nodrag="" aria-label="Close"><${Icon} name="close" size=${18} sw=${1.8} /><//>
          </div>
        </div>
        <div ref=${body} className=${'sheet-body ' + bodyClassName}>${children}</div>
      <//>
    <//>`;
}
