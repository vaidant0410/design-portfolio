// Effect 6, "hover index": the eight projects as huge condensed rows. The row you point at (or
// focus) inverts into the project's own ink, wiping in from the edge the pointer came through, and
// a print of the project's key image follows the pointer with a little lag and tilt (Motion springs,
// tilt from the spring's velocity). Rows are plain links to #work-<id>.
// Touch: no hover, so each row carries a small thumbnail at its end and a tap opens the case.
import { html, useRef, useState, useLayoutEffect, useEffect, motion, useMotionValue, useSpring, useTransform, useVelocity, RM } from '../../core.js';
import { SCENES, WORKS, Img, hexToOklch } from './util.js';

const AREA = 330 * 240; // every preview covers about the same area, whatever its shape

function Row({ s, i, hot, onEnter, onLeave, onFocusRow }) {
  const style = { '--pc': hexToOklch(s.pal[2]), '--pb': hexToOklch(s.pal[1]) };
  return html`<li>
    <a className=${'wk-ix-row' + (hot ? ' is-hot' : '')} href=${'#work-' + s.id} data-id=${s.id} data-i=${i} style=${style} draggable="false"
      onPointerEnter=${onEnter} onPointerLeave=${onLeave} onFocus=${onFocusRow}>
      <span className="wk-ix-n">${s.nav}</span>
      <span className="wk-ix-m">${s.specs[0][1]}</span>
      <span className="wk-ix-th" aria-hidden="true"><${Img} k=${s.key} alt="" draggable="false" /></span>
    </a>
  </li>`;
}

export function HoverIndex({ open, apiRef, setCur, fine }) {
  const ref = useRef(null), pvRef = useRef(null);
  const [hot, setHot] = useState(-1);
  const [shown, setShown] = useState(false);
  const x = useMotionValue(0), y = useMotionValue(0);
  const spring = RM ? { stiffness: 2000, damping: 100 } : { stiffness: 230, damping: 24, mass: 0.7 };
  const sx = useSpring(x, spring), sy = useSpring(y, spring);
  const vx = useVelocity(sx), vy = useVelocity(sy);
  const rotate = useTransform(vx, [-1800, 0, 1800], RM ? [0, 0, 0] : [-11, 0, 11], { clamp: true });
  const rotateX = useTransform(vy, [-1800, 0, 1800], RM ? [0, 0, 0] : [16, 0, -16], { clamp: true });

  useLayoutEffect(() => {
    apiRef.current = {
      figFor: id => { const t = ref.current?.querySelector(`a[data-id="${id}"] .wk-ix-th`); return t && t.offsetWidth && getComputedStyle(t).opacity !== '0' ? t : null; },
      centerOn() {}, step() {},
      targets: () => SCENES.map(s => ref.current?.querySelector(`a[data-id="${s.id}"] .wk-ix-th`) || null),
    };
    return () => { apiRef.current = null; };
  }, []);

  const local = e => { const r = ref.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const light = i => { setHot(i); if (i >= 0) setCur(i); };
  const onEnter = e => {
    const a = e.currentTarget, r = a.getBoundingClientRect();
    a.dataset.from = e.clientY < r.top + r.height / 2 ? 'top' : 'bottom';
    if (e.pointerType === 'mouse') light(+a.dataset.i);
  };
  const onLeave = e => {
    const a = e.currentTarget, r = a.getBoundingClientRect();
    a.dataset.from = e.clientY < r.top + r.height / 2 ? 'top' : 'bottom';
    if (e.pointerType === 'mouse') setHot(h => (h === +a.dataset.i ? -1 : h));
  };
  // keyboard: the lit row and its preview sit at the row's end
  const onFocusRow = e => {
    const a = e.currentTarget; if (!a.matches(':focus-visible')) return;
    a.dataset.from = 'top'; light(+a.dataset.i);
    if (!fine) return;
    const r = a.getBoundingClientRect(), o = ref.current.getBoundingClientRect();
    const m = a.querySelector('.wk-ix-m')?.getBoundingClientRect();
    const px = (m && m.width ? m.left : r.right) - o.left - 210, py = r.top - o.top + r.height / 2; // just left of the row's note
    if (!shown) { sx.jump(px); sy.jump(py); } x.set(px); y.set(py); setShown(true);
  };
  const handlers = fine ? {
    onPointerEnter: e => { if (e.pointerType !== 'mouse') return; const [px, py] = local(e); x.set(px); y.set(py); sx.jump(px); sy.jump(py); setShown(true); },
    onPointerMove: e => { if (e.pointerType !== 'mouse') return; const [px, py] = local(e); x.set(px); y.set(py); if (!shown) setShown(true); },
    onPointerLeave: e => { if (e.pointerType !== 'mouse') return; setShown(false); setHot(-1); },
  } : {};
  const onBlur = e => { if (!ref.current.contains(e.relatedTarget)) { setHot(-1); setShown(false); } };
  const onClick = e => {
    const a = e.target.closest('a.wk-ix-row'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const i = +a.dataset.i;
    const pv = fine && shown && hot === i ? pvRef.current?.querySelector(`[data-k="${i}"]`) : null;
    open(a.dataset.id, pv || a.querySelector('.wk-ix-th'));
  };

  return html`<div className=${'wk-ix' + (fine ? ' is-fine' : '')} ref=${ref} ...${handlers} onClick=${onClick} onBlur=${onBlur}>
    <ul className="wk-ix-list" aria-label="Projects">
      ${SCENES.map((s, i) => html`<${Row} key=${s.id} s=${s} i=${i} hot=${hot === i} onEnter=${onEnter} onLeave=${onLeave} onFocusRow=${onFocusRow} />`)}
    </ul>
    ${fine && html`<${motion.div} className=${'wk-ix-pv' + (shown && hot >= 0 ? ' is-on' : '')} ref=${pvRef} aria-hidden="true"
      style=${{ x: sx, y: sy, rotate, rotateX, transformPerspective: 900 }}>
      ${SCENES.map((s, i) => {
        const w = WORKS[s.key], ar = w.w / w.h2, pw = Math.round(Math.sqrt(AREA * ar)), ph = Math.round(pw / ar);
        return html`<span key=${s.id} className="wk-ix-pi" data-k=${i} data-on=${hot === i ? '1' : '0'}
          style=${{ width: pw + 'px', height: ph + 'px', marginLeft: -pw / 2 + 'px', marginTop: -ph / 2 + 'px' }}>
          <${Img} k=${s.key} alt="" draggable="false" />
        </span>`;
      })}
    <//>`}
  </div>`;
}
