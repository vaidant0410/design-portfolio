// The scroll bar every scrolling page shows, on phones too: always there while the page is longer than the
// window, so nobody misses that it scrolls. The system's own bar is hidden (shell.css), since most of them fade out.
// With a mouse the thumb drags and a press on the track goes there. The keyboard and touch scroll the page itself,
// so it is decoration to a screen reader.
import { html, useEffect, useRef } from '../core.js';

/** scroller, content: refs. lenis: the page's smooth scroller, or null. on: false while the page is leaving. */
export function ScrollBar({ scroller, content, lenis, on = true, z }) {
  const track = useRef(null), thumb = useRef(null), smooth = useRef(null);
  smooth.current = lenis;
  useEffect(() => {
    const el = scroller.current, tr = track.current, th = thumb.current; if (!el) return;
    let raf = 0, room = 0, max = 0, drag = null;
    const paint = () => {
      raf = 0;
      const H = tr.clientHeight, view = el.clientHeight; max = el.scrollHeight - view;
      const h = Math.max(48, H * view / Math.max(1, el.scrollHeight)); room = H - h;
      tr.toggleAttribute('data-off', max < 8);
      th.style.height = h.toFixed(1) + 'px';
      th.style.transform = `translateY(${(room * Math.min(1, Math.max(0, el.scrollTop / (max || 1)))).toFixed(1)}px)`;
    };
    const later = () => { raf ||= requestAnimationFrame(paint); };
    const to = y => { const l = smooth.current; if (l) l.scrollTo(y, { immediate: true, force: true }); else el.scrollTop = y; };
    const down = e => {
      if (e.button) return; e.preventDefault();
      if (e.target !== th) { const r = tr.getBoundingClientRect(); to((e.clientY - r.top - th.offsetHeight / 2) / (room || 1) * max); paint(); }
      drag = { y: e.clientY, s: el.scrollTop }; tr.setPointerCapture(e.pointerId); tr.dataset.drag = '';
    };
    const move = e => { if (drag) to(drag.s + (e.clientY - drag.y) / (room || 1) * max); };
    // the bar sits over the page, not in it, so the wheel is passed on
    const wheel = e => {
      const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? el.clientHeight : 1), l = smooth.current;
      if (l) l.scrollTo(Math.min(max, Math.max(0, l.targetScroll + dy)), { force: true }); else el.scrollTop += dy;
    };
    const up = () => { drag = null; delete tr.dataset.drag; };
    const ro = new ResizeObserver(later); ro.observe(el); if (content.current) ro.observe(content.current);
    el.addEventListener('scroll', later, { passive: true });
    tr.addEventListener('pointerdown', down); tr.addEventListener('pointermove', move);
    tr.addEventListener('pointerup', up); tr.addEventListener('pointercancel', up);
    tr.addEventListener('wheel', wheel, { passive: true });
    paint();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); el.removeEventListener('scroll', later);
      tr.removeEventListener('pointerdown', down); tr.removeEventListener('pointermove', move);
      tr.removeEventListener('pointerup', up); tr.removeEventListener('pointercancel', up);
      tr.removeEventListener('wheel', wheel);
    };
  }, []);
  return html`<div className="sbar" ref=${track} aria-hidden="true" data-out=${on ? undefined : ''} style=${{ zIndex: z }}><i ref=${thumb}></i></div>`;
}
