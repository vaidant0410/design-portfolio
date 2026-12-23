// Shared pieces for the case pages (routes/work/pages/<id>.js): the picture with its caption,
// the piece navigator, the facts and the text.
import { html, useState, useEffect, useRef, RM, ensureCss } from '../../core.js';
import { WORKS, SCENES, Img } from './util.js';

ensureCss('work.css');

const Sel = ({ name }) => html`<span className="wk-sel" aria-hidden="true"><span className="wk-tag">${name}</span><b></b><b></b><b></b><b></b></span>`;

/** A figure with its caption; opens full size. refEl goes on the element that shows the picture (and,
 *  for a project's cover, marks it for the shared-element transition). */
export function Piece({ k, openAt, refEl, eager = false, className = '', style, caption = true }) {
  const w = WORKS[k], cover = refEl && SCENES.find(s => s.key === k);
  return html`<figure className=${'wk-piece ' + className} data-k=${k} style=${{ '--ar': (w.w / w.h2).toFixed(4), ...style }}>
    <button type="button" className="wk-open" ref=${refEl} data-flip-id=${cover ? 'wk-' + cover.id : undefined}
      aria-label=${`Open ${w.t} full size`} onClick=${e => openAt(k, e.currentTarget)}>
      <${Img} k=${k} eager=${eager || !!refEl} sq=${12} /><${Sel} name=${w.t} />
    </button>
    ${caption && html`<figcaption><span className="wk-ft">${w.t}</span><span className="wk-fm">${w.m}</span></figcaption>`}
  </figure>`;
}

export const Copy = ({ s }) => html`<div className="wk-copy">${s.text.map((p, i) => html`<p key=${i}>${p}</p>`)}</div>`;
export const Specs = ({ s }) => html`<dl className="wk-specs">${s.specs.map(([a, b]) => html`<div key=${a}><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>`;

/** The rail of this project's pieces: marks the one you are looking at, scrolls to it, previews it.
 *  Pieces are found by [data-k]. Vertical and sticky in a narrow column, a sticky strip on small screens.
 *  Nothing for fewer than three pieces. */
export function PieceNav({ keys, scroller, className = '' }) {
  const nav = useRef(null), hold = useRef(false);
  const [on, setOn] = useState(keys[0]);
  const [peek, setPeek] = useState(null);
  const few = keys.length < 3;
  const find = k => nav.current?.closest('.wk-case')?.querySelector(`[data-k="${k}"]`);

  useEffect(() => {
    if (few || !scroller) return;
    let raf = 0;
    const mark = () => {
      raf = 0; if (hold.current) return;
      const line = innerHeight * 0.45; let best = null, bd = 1e9;
      for (const k of keys) {
        const r = find(k)?.getBoundingClientRect(); if (!r || !r.height) continue;
        const d = r.top > line ? r.top - line : r.bottom < line ? line - r.bottom : 0;
        if (d < bd) { bd = d; best = k; }
      }
      if (best) setOn(best);
    };
    const later = () => { raf ||= requestAnimationFrame(mark); };
    const free = () => { hold.current = false; };
    scroller.addEventListener('scroll', later, { passive: true });
    for (const e of ['wheel', 'touchstart', 'keydown']) scroller.addEventListener(e, free, { passive: true });
    later();
    return () => {
      cancelAnimationFrame(raf); scroller.removeEventListener('scroll', later);
      for (const e of ['wheel', 'touchstart', 'keydown']) scroller.removeEventListener(e, free);
    };
  }, [scroller, keys.join()]);

  // keep the marked thumbnail in view inside the rail (never moves the page)
  useEffect(() => {
    const list = nav.current?.querySelector('ol'), b = list?.querySelector('[aria-current]'); if (!b) return;
    const l = list.getBoundingClientRect(), r = b.getBoundingClientRect();
    if (r.left < l.left || r.right > l.right) list.scrollLeft += r.left - l.left - 8;
    if (r.top < l.top || r.bottom > l.bottom) list.scrollTop += r.top - l.top - 8;
  }, [on]);

  if (few) return null;
  const goTo = (e, k) => {
    const el = find(k); if (!el) return;
    hold.current = true; setOn(k);
    el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
    if (e.detail === 0) el.querySelector('button')?.focus({ preventScroll: true }); // keyboard: move there too
  };
  const show = (e, k) => {
    if (e.type === 'pointerenter' && e.pointerType !== 'mouse') return;
    const n = nav.current.getBoundingClientRect(), r = e.currentTarget.getBoundingClientRect();
    setPeek({ k, y: r.top - n.top, side: n.left + n.width / 2 < innerWidth / 2 ? 'right' : 'left' });
  };
  return html`<nav className=${'wk-nav ' + className} aria-label="Pieces in this project" ref=${nav} onPointerLeave=${() => setPeek(null)}>
    <ol>${keys.map(k => html`<li key=${k}><button type="button" aria-current=${on === k ? 'true' : undefined}
      onClick=${e => goTo(e, k)} onPointerEnter=${e => show(e, k)} onFocus=${e => e.currentTarget.matches(':focus-visible') && show(e, k)} onBlur=${() => setPeek(null)}>
      <span className="wk-nav-th"><${Img} k=${k} alt="" /></span><span className="wk-nav-nm">${WORKS[k].t}</span>
    </button></li>`)}</ol>
    ${peek && html`<div className=${'wk-nav-peek is-' + peek.side} style=${{ top: peek.y + 'px' }} aria-hidden="true"><${Img} k=${peek.k} alt="" /></div>`}
  </nav>`;
}
