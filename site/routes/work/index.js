// The contents page: the eight projects in the order the book has them. Pointing at one, or moving to it with the
// keyboard, turns the book to its page (work/book.js). Small screens get each page as a still above its name.
import { html, go, useRef } from '../../core.js';
import { SCENES } from './util.js';
import { Poster } from './parts.js';

export function WorkIndex({ hot, setHot }) {
  const list = useRef(null);
  const open = (e, id) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go('work-' + id); };
  const key = e => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; const as = [...list.current.querySelectorAll('a')], i = as.indexOf(document.activeElement);
    if (i < 0) return; e.preventDefault(); as[Math.max(0, Math.min(as.length - 1, i + d))].focus();
  };
  return html`<section className="wk-toc">
    <h1 tabIndex="-1">Work</h1>
    <p className="wk-toc-sub">Eight projects for ACM‑VIT</p>
    <ul ref=${list} onKeyDown=${key}>
      ${SCENES.map(s => html`<li key=${s.id}><a href=${'#work-' + s.id} data-on=${hot === s.id ? '' : undefined} onClick=${e => open(e, s.id)}
        onPointerEnter=${e => { if (e.pointerType === 'mouse') setHot(s.id); }} onFocus=${() => setHot(s.id)}>
        <${Poster} id=${s.id} className="wk-toc-pic" />
        <span className="wk-toc-n">${s.nav}</span><span className="wk-toc-r">${s.specs[0][1]}</span>
      </a></li>`)}
    </ul>
  </section>`;
}
