// The Index: the eight projects as huge condensed bars. One bar is always open, in the project's own
// ink, with its picture beside the name; pointing at another (or focusing it) opens that one and closes
// the last, so the list keeps its length and the bar under the pointer stays under it. The ink wipes in
// from the edge the pointer came through. Rows are plain links to #work-<id>.
// Touch has no hover, so there every bar stands open and one tap goes to the project.
import { html, useRef, useState, useLayoutEffect } from '../../core.js';
import { SCENES, WORKS, Img, hexToOklch } from './util.js';

function Row({ s, i, hot, onEnter, onFocusRow }) {
  const w = WORKS[s.key];
  const style = { '--pc': hexToOklch(s.pal[2]), '--pb': hexToOklch(s.pal[1]), '--ar': (w.w / w.h2).toFixed(4) };
  return html`<li>
    <a className=${'wk-ix-row' + (hot ? ' is-hot' : '')} href=${'#work-' + s.id} data-id=${s.id} data-i=${i} style=${style} draggable="false"
      onPointerEnter=${onEnter} onFocus=${onFocusRow}>
      <span className="wk-ix-n">${s.nav}</span>
      <span className="wk-ix-ph" aria-hidden="true"><span className="wk-ix-th"><${Img} k=${s.key} alt="" draggable="false" /></span></span>
      <span className="wk-ix-m">${s.specs[0][1]}</span>
    </a>
  </li>`;
}

export function HoverIndex({ open, apiRef, cur, setCur }) {
  const ref = useRef(null);
  const [hot, setHot] = useState(cur);

  useLayoutEffect(() => {
    const th = id => { const t = ref.current?.querySelector(`a[data-id="${id}"] .wk-ix-th`); return t && t.offsetHeight > 8 ? t : null; };
    apiRef.current = { figFor: th, centerOn() {}, step() {}, targets: () => SCENES.map(s => th(s.id)) };
    return () => { apiRef.current = null; };
  }, []);

  const light = i => { setHot(i); setCur(i); };
  const onEnter = e => {
    if (e.pointerType !== 'mouse') return;
    const a = e.currentTarget, r = a.getBoundingClientRect();
    a.dataset.from = e.clientY < r.top + r.height / 2 ? 'top' : 'bottom';
    light(+a.dataset.i);
  };
  const onFocusRow = e => { const a = e.currentTarget; if (a.matches(':focus-visible')) { a.dataset.from = 'top'; light(+a.dataset.i); } };
  const onClick = e => {
    const a = e.target.closest('a.wk-ix-row'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); open(a.dataset.id, a.querySelector('.wk-ix-th'));
  };
  return html`<div className="wk-ix" ref=${ref} onClick=${onClick}>
    <ul className="wk-ix-list" aria-label="Projects">
      ${SCENES.map((s, i) => html`<${Row} key=${s.id} s=${s} i=${i} hot=${hot === i} onEnter=${onEnter} onFocusRow=${onFocusRow} />`)}
    </ul>
  </div>`;
}
