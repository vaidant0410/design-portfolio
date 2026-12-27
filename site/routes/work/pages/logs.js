// LOGS: an e-reader you can hold. It turns toward the pointer, pages turn with the buttons, the arrow
// keys, a swipe or a tap, and the screen refreshes like e-ink. Every word on it is from the published
// posts or from data.js.
import { html, useState, useEffect, useRef, RM, haptic, img } from '../../../core.js';
import { clamp } from '../util.js';
import { Piece, Words } from '../parts.js';

const BLOG = 'blog.acmvit.in/';
const POSTS = [
  { t: 'Chasing the Ghost of Human Intelligence', q: 'Is AI actually intelligent, or just really good at guessing?', by: 'Shraddha Sidhan', at: 'chasing-the-ghost-of-human-intelligence' },
  { t: 'Kolmogorov Complexity:', q: 'Is compression the same as understanding?', by: 'Jiya Patel', at: 'kolmogorov-complexity' },
  { t: 'Brain-Computer Interfaces: Can Your Brain Be Hacked?', q: 'The breakthrough that barely made the headlines.', by: 'Devi Kiran', at: 'brainhacking' },
];
const START = 1; // the cover post

export default function Page({ s, openAt }) {
  const pages = POSTS;
  const [n, setN] = useState(START);
  const [ghost, setGhost] = useState(null);
  const [flash, setFlash] = useState(false);
  const wrap = useRef(null), timer = useRef(0), shown = useRef(START), want = useRef(START);

  const turn = to => {
    const next = (to + pages.length) % pages.length; if (next === want.current) return;
    want.current = next; haptic('snap');
    clearTimeout(timer.current);
    const set = () => { setGhost(shown.current); shown.current = next; setN(next); setFlash(false); };
    if (RM) { set(); return; }
    setFlash(true);
    timer.current = setTimeout(set, 110);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const step = d => turn(want.current + d);

  // the body follows the pointer; dragging it (off the screen) turns it further
  useEffect(() => {
    const el = wrap.current; if (!el || RM) return;
    let drag = null, rx = 0, ry = 0;
    const set = (y, x) => { rx = x; ry = y; el.style.setProperty('--ry', y + 'deg'); el.style.setProperty('--rx', x + 'deg'); };
    const move = e => {
      if (drag) { if (e.pointerId === drag.id) set(clamp(drag.y + (e.clientX - drag.sx) * 0.25, -38, 38), clamp(drag.x - (e.clientY - drag.sy) * 0.18, -22, 22)); return; }
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      set(((e.clientX - r.left) / r.width - 0.5) * 18, (0.5 - (e.clientY - r.top) / r.height) * 12);
    };
    const down = e => {
      if (e.button > 0 || e.target.closest('.lg-screen,button,a')) return;
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: rx, y: ry };
      el.setPointerCapture(e.pointerId); el.classList.add('is-drag');
    };
    const up = () => { drag = null; el.classList.remove('is-drag'); };
    const leave = () => { if (!drag) set(0, 0); };
    const on = { pointermove: move, pointerdown: down, pointerup: up, pointercancel: up, pointerleave: leave };
    for (const k in on) el.addEventListener(k, on[k]);
    return () => { for (const k in on) el.removeEventListener(k, on[k]); };
  }, []);

  const swipe = useRef(null);
  const sDown = e => { swipe.current = e.target.closest('a') ? null : [e.clientX, e.clientY]; };
  const sUp = e => {
    const a = swipe.current; swipe.current = null; if (!a) return;
    const dx = e.clientX - a[0], dy = e.clientY - a[1];
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
    else if (Math.hypot(dx, dy) < 8) { const r = e.currentTarget.getBoundingClientRect(); step(e.clientX - r.left < r.width / 3 ? -1 : 1); }
  };
  const key = e => {
    const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (d) { e.preventDefault(); step(d); }
  };

  return html`<div className="wk-sec"><${Words} s=${s} wide />
    <div className="lg-row">
      <nav className="lg-toc" aria-label="Pages on the e-reader">
        <h2>On the reader</h2>
        <ol>${pages.map((p, i) => html`<li key=${i}><button type="button" aria-current=${n === i ? 'page' : undefined} onClick=${() => turn(i)}>
          <span>${p.t.replace(/:$/, '')}</span><small>${p.by}</small></button></li>`)}</ol>
      </nav>

      <div className="lg-hold">
        <div className="lg-wrap" ref=${wrap} onKeyDown=${key}>
          <div className="lg-dev">
            ${[1, 2, 3, 4, 5].map(i => html`<i key=${i} className="lg-slab" style=${{ '--z': i }} aria-hidden="true"></i>`)}
            <i className="lg-cord" aria-hidden="true"></i>
            <div className="lg-face">
              <div className=${'lg-screen' + (flash ? ' is-flash' : '')} tabIndex="0" role="group" aria-label="E-reader screen. Left and right arrow keys turn the page."
                onPointerDown=${sDown} onPointerUp=${sUp}>
                ${ghost !== null && html`<div key=${'g' + ghost + '-' + n} className="lg-ghost" aria-hidden="true" inert=""><${Leaf} p=${pages[ghost]} /></div>`}
                <div className="lg-leaf" aria-live="polite"><${Leaf} p=${pages[n]} /></div>
                <span className="lg-num" aria-hidden="true">${n + 1} / ${pages.length}</span>
              </div>
              <p className="lg-mark" aria-hidden="true">acmvit</p>
              <button type="button" className="lg-grip is-l" aria-label="Previous page" onClick=${() => step(-1)}></button>
              <button type="button" className="lg-grip is-r" aria-label="Next page" onClick=${() => step(1)}></button>
            </div>
          </div>
        </div>
        <div className="lg-ctl">
          <button type="button" className="lnk" onClick=${() => step(-1)}>Previous page</button>
          <button type="button" className="btn-ink" onClick=${() => step(1)}>Next page</button>
        </div>
      </div>

      <${Piece} k=${s.key} openAt=${openAt} />
    </div>
  </div>`;
}

function Leaf({ p }) {
  return html`<div className="lg-post">
    <h3>${p.t}</h3><p className="q">${p.q}</p><p className="by"><b>Publisher:</b> ${p.by}</p>
    <span className="lg-logo" role="img" aria-label="LOGS" style=${{ backgroundImage: `url("${img('logs-jiya')}")` }}></span>
    <a href=${'https://' + BLOG + p.at} target="_blank" rel="noopener">${BLOG}<wbr />${p.at}</a>
  </div>`;
}
