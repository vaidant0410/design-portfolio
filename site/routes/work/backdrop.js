// The background of a case page body. It sits behind everything below the header, stays in view while
// the page scrolls, and fades in from the header so there is no edge. Nothing here runs at rest.
//   <Backdrop kind="css" style={{ background }} />        any CSS; children are drawn inside too
//   <Backdrop kind="image" src="i/x.webp" />              a cover image
//   <Backdrop kind="canvas" draw={(ctx, w, h) => {}} />   2D, redrawn only when the size changes
//   <Backdrop kind="gl" draw={canvas => cleanup} />       you own the canvas and its loop (start once it is visible)
// fade = height of the blend from the header, in px (0 = none). sticky={false} lets it scroll with the page.
import { html, useEffect, useRef } from '../../core.js';

export function Backdrop({ kind = 'css', draw, src, style, className = '', fade = 240, sticky = true, children }) {
  const cv = useRef(null), fn = useRef(draw); fn.current = draw;
  useEffect(() => {
    const c = cv.current; if (!c) return;
    if (kind === 'gl') return fn.current?.(c) || undefined;
    const ctx = c.getContext('2d'); let t = 0;
    const paint = () => {
      const r = c.getBoundingClientRect(); if (!r.width) return;
      const d = Math.min(devicePixelRatio || 1, 1.5);
      c.width = Math.round(r.width * d); c.height = Math.round(r.height * d);
      ctx.setTransform(d, 0, 0, d, 0, 0); fn.current?.(ctx, r.width, r.height);
    };
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(paint, c.width === 300 ? 0 : 120); });
    ro.observe(c);
    return () => { ro.disconnect(); clearTimeout(t); };
  }, [kind]);
  return html`<div className=${'wk-bd ' + className} style=${{ '--fade': fade + 'px' }} aria-hidden="true">
    <div className=${'wk-bd-s' + (sticky ? '' : ' is-full')} style=${style}>
      ${kind === 'image' && html`<img src=${src} alt="" loading="lazy" decoding="async" />`}
      ${(kind === 'canvas' || kind === 'gl') && html`<canvas ref=${cv}></canvas>`}
      ${children}
    </div>
  </div>`;
}
