// The Work index (#work): eight projects on a snapping rail (or a fanned stack on desktop),
// a bold gradient field that follows the project in the middle, riso cards that resolve on hover,
// the "Vaidant" pointer, and a finale that opens the film.
import { html, useState, useEffect, useLayoutEffect, useRef, useCallback, go, RM, ToggleGroup, motion, AnimatePresence } from '../../core.js';
import { SCENES, WORKS, Img, Field, firstSentence, clamp, paletteStyle, useAnnounce, useRouteScroll, jumpTo } from './util.js';
import { risoCard, risoDispose } from './riso.js';
import { FollowingPointer } from './pointer.js';
import { bus, capture, flipInto, splitIn } from './anim.js';

const N = SCENES.length;
const STACK_R = [-5, 3, -2, 6, -4, 2, -6, 4];

const touchish = () => matchMedia('(hover: none), (pointer: coarse)').matches;

/** One card frame with its riso overlay. */
function useRisoFrame(frameRef, imgRef, id, registry) {
  useEffect(() => {
    const r = risoCard(frameRef.current, imgRef.current, id);
    registry.current.set(frameRef.current, r);
    return () => { r.stop(); registry.current.delete(frameRef.current); };
  }, []);
}
const risoHandlers = registry => ({
  onPointerEnter: e => { if (e.pointerType === 'mouse') registry.current.get(e.currentTarget)?.enter(e.nativeEvent); },
  onPointerMove: e => { if (e.pointerType === 'mouse') registry.current.get(e.currentTarget)?.move(e.nativeEvent); },
  onPointerLeave: e => { if (e.pointerType === 'mouse') registry.current.get(e.currentTarget)?.leave(e.nativeEvent); },
});

function RailItem({ s, i, registry }) {
  const frame = useRef(null), im = useRef(null), w = WORKS[s.key];
  useRisoFrame(frame, im, s.id, registry);
  return html`<li className="wk-it" style=${{ '--ar': (w.w / w.h2).toFixed(4) }}>
    <a className="wk-ia" href=${'#work-' + s.id} data-id=${s.id} draggable="false">
      <span className="wk-fig" ref=${frame} data-flip-id=${'wk-' + s.id} ...${risoHandlers(registry)}>
        <${Img} k=${s.key} eager=${i < 3} draggable="false" imgRef=${im} />
      </span>
      <span className="wk-cap"><span className="wk-nm">${s.title}</span><span className="wk-cr">${firstSentence(s.credit)}</span></span>
    </a>
  </li>`;
}

function StackItem({ s, i, registry }) {
  const frame = useRef(null), im = useRef(null);
  useRisoFrame(frame, im, s.id, registry);
  return html`<li style=${{ '--i': i, '--o': (i - (N - 1) / 2).toFixed(1), '--r': STACK_R[i % 8], zIndex: N - i }}>
    <a className="wk-card" href=${'#work-' + s.id} data-id=${s.id} draggable="false">
      <span className="wk-cimg" ref=${frame} data-flip-id=${'wk-' + s.id} ...${risoHandlers(registry)}><${Img} k=${s.key} alt="" draggable="false" imgRef=${im} /></span>
      <span className="wk-cnm">${s.title}</span>
    </a>
  </li>`;
}

function Rail({ registry, cur, setCur, open, apiRef }) {
  const railRef = useRef(null), trackRef = useRef(null), holdRef = useRef(() => {});
  const [liveRef, say] = useAnnounce();
  useLayoutEffect(() => {
    const rail = railRef.current, track = trackRef.current;
    const lis = [...track.children], links = lis.map(li => li.querySelector('a'));
    let offs = [], rw = 0, c = -1, raf = 0, liveT = 0, drag = null, dragged = false;
    const touch = touchish();
    function measure() {
      rw = rail.clientWidth; if (!rw) return;
      track.style.paddingLeft = Math.max(0, (rw - lis[0].offsetWidth) / 2) + 'px';
      track.style.paddingRight = Math.max(0, (rw - lis[lis.length - 1].offsetWidth) / 2) + 'px';
      offs = lis.map(li => [li.offsetLeft, li.offsetWidth]);
      paint();
    }
    function paint() {
      raf = 0; if (!offs.length) return;
      const mid = rail.scrollLeft + rw / 2; let best = 0, bd = Infinity;
      offs.forEach(([o, w], i) => {
        const d = o + w / 2 - mid;
        lis[i].style.setProperty('--d', Math.min(1, Math.abs(d) / (rw * 0.5)).toFixed(3));
        if (Math.abs(d) < bd) { bd = Math.abs(d); best = i; }
      });
      if (best !== c) set(best);
    }
    function set(i) {
      const was = c; c = i; setCur(i);
      lis.forEach((li, j) => li.classList.toggle('is-c', j === i));
      holdRef.current(was);
      clearTimeout(liveT); liveT = setTimeout(() => say(`${SCENES[i].title}, ${i + 1} of ${N}`), 450);
    }
    // on touch the card in the middle resolves out of its print
    holdRef.current = was => {
      if (!touch) return; const f = j => registry.current.get(lis[j]?.querySelector('.wk-fig'));
      if (was >= 0 && was !== c) f(was)?.hold(false); if (c >= 0) f(c)?.hold(true);
    };
    const target = i => offs[i][0] + offs[i][1] / 2 - rw / 2;
    function centerOn(i, smooth) {
      if (!offs.length) measure(); if (!offs.length) return;
      i = clamp(i, 0, lis.length - 1);
      rail.scrollTo({ left: target(i), behavior: smooth && !RM ? 'smooth' : 'instant' });
      if (!smooth) paint();
    }
    const springBack = () => {
      const t = track.style.translate; if (!t) return; track.style.translate = '';
      track.animate([{ translate: t }, { translate: '0px 0px' }], { duration: RM ? 1 : 300, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
    };
    const nudge = dir => { if (!RM) track.animate([{ translate: '0px 0px' }, { translate: `${-dir * 26}px 0px` }, { translate: '0px 0px' }], { duration: 280, easing: 'cubic-bezier(.65,0,.35,1)' }); };
    const step = dir => { const n = c + dir; if (n < 0 || n >= lis.length) nudge(dir); else centerOn(n, true); };
    const rubber = (x, d) => Math.sign(x) * (1 - 1 / (Math.abs(x) * 0.55 / d + 1)) * d;

    const onScroll = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const onClick = e => {
      const a = e.target.closest('a.wk-ia'); if (!a) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); if (dragged) return;
      const i = links.indexOf(a);
      if (i !== c && e.detail > 0) { centerOn(i, true); return; } // a side card comes to the middle first
      open(a.dataset.id, a.querySelector('.wk-fig'));
    };
    const onFocus = e => { const i = links.indexOf(e.target); if (i >= 0 && i !== c && e.target.matches(':focus-visible')) centerOn(i, true); };
    const onKey = e => {
      const i = links.indexOf(e.target); if (i < 0) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); const n = i + (e.key === 'ArrowRight' ? 1 : -1);
        if (n < 0 || n >= links.length) nudge(n < 0 ? -1 : 1); else links[n].focus({ preventScroll: true });
      }
    };
    const down = e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; drag = { x: e.clientX, sl: rail.scrollLeft, id: e.pointerId, moved: false }; dragged = false; };
    const move = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved) { if (Math.abs(dx) < 6) return; drag.moved = true; rail.setPointerCapture(e.pointerId); rail.classList.add('is-drag'); }
      const max = rail.scrollWidth - rw; let t = drag.sl - dx, over = 0;
      if (t < 0) { over = -t; t = 0; } else if (t > max) { over = max - t; t = max; }
      rail.scrollLeft = t; track.style.translate = over ? `${rubber(over, rw).toFixed(1)}px 0px` : '';
    };
    const up = () => {
      if (!drag) return; const moved = drag.moved; drag = null; if (!moved) return;
      dragged = true; setTimeout(() => { dragged = false; }, 0);
      rail.classList.remove('is-drag'); springBack(); centerOn(c, true);
    };
    let wOver = 0, wT = 0;
    const wheel = e => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      const max = rail.scrollWidth - rw;
      if (!((rail.scrollLeft <= 0 && e.deltaX < 0) || (rail.scrollLeft >= max - 1 && e.deltaX > 0))) return;
      wOver -= e.deltaX; track.style.translate = `${rubber(wOver, rw).toFixed(1)}px 0px`;
      clearTimeout(wT); wT = setTimeout(() => { wOver = 0; springBack(); }, 120);
    };
    rail.addEventListener('scroll', onScroll, { passive: true });
    track.addEventListener('click', onClick); track.addEventListener('focusin', onFocus); track.addEventListener('keydown', onKey);
    rail.addEventListener('pointerdown', down); rail.addEventListener('pointermove', move);
    rail.addEventListener('pointerup', up); rail.addEventListener('pointercancel', up);
    rail.addEventListener('wheel', wheel, { passive: true });
    const ro = new ResizeObserver(() => measure()); ro.observe(rail);
    measure();
    const start = clamp(cur, 0, N - 1); centerOn(start, false); if (c < 0) set(start);
    apiRef.current = { step, centerOn, figFor: id => track.querySelector(`a[data-id="${id}"] .wk-fig`) };
    return () => {
      ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(liveT); clearTimeout(wT);
      rail.removeEventListener('scroll', onScroll); track.removeEventListener('click', onClick);
      track.removeEventListener('focusin', onFocus); track.removeEventListener('keydown', onKey);
      rail.removeEventListener('pointerdown', down); rail.removeEventListener('pointermove', move);
      rail.removeEventListener('pointerup', up); rail.removeEventListener('pointercancel', up); rail.removeEventListener('wheel', wheel);
      apiRef.current = null;
    };
  }, []);
  useEffect(() => { holdRef.current(-1); }, []); // after the cards have registered their prints
  const digits = Array.from({ length: 10 }, (_, d) => html`<span key=${d}>${d}</span>`);
  return html`<div className="wk-railwrap">
    <div className="wk-rail" ref=${railRef}>
      <ul className="wk-track" ref=${trackRef} aria-label="Projects">${SCENES.map((s, i) => html`<${RailItem} key=${s.id} s=${s} i=${i} registry=${registry} />`)}</ul>
    </div>
    <div className="wk-bar">
      <button type="button" className="wk-btn" onClick=${() => apiRef.current?.step(-1)}>Previous</button>
      <p className="wk-count" aria-hidden="true"><span className="wk-roll"><span style=${{ '--n': cur + 1 }}>${digits}</span></span><span className="wk-of"> / ${N}</span></p>
      <button type="button" className="wk-btn" onClick=${() => apiRef.current?.step(1)}>Next</button>
    </div>
    <p className="vh" aria-live="polite" ref=${liveRef}></p>
  </div>`;
}

function Stack({ registry, open, apiRef, setCur }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    apiRef.current = { figFor: id => ref.current?.querySelector(`a[data-id="${id}"] .wk-cimg`), centerOn() {}, step() {} };
    return () => { apiRef.current = null; };
  }, []);
  const onClick = e => {
    const a = e.target.closest('a.wk-card'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); open(a.dataset.id, a.querySelector('.wk-cimg'));
  };
  // the field behind follows the card you point at or focus
  const follow = e => { const a = e.target.closest?.('a.wk-card'); if (a) setCur(SCENES.findIndex(s => s.id === a.dataset.id)); };
  return html`<div className="wk-stack" ref=${ref} onClick=${onClick} onPointerOver=${follow} onFocus=${follow}>
    <ul aria-label="Projects">${SCENES.map((s, i) => html`<${StackItem} key=${s.id} s=${s} i=${i} registry=${registry} />`)}</ul>
  </div>`;
}

export function WorkIndex() {
  const root = useRef(null), title = useRef(null), apiRef = useRef(null), registry = useRef(new Map());
  const back = bus.pending?.back ? bus.pending.id : null;
  const [cur, setCur] = useState(() => Math.max(0, SCENES.findIndex(s => s.id === (back || bus.lastCase || SCENES[0].id))));
  const [field, setField] = useState(cur);
  const [mode, setMode] = useState(bus.mode);
  const [desk, setDesk] = useState(false);
  const { scroller, lenis } = useRouteScroll(root);

  useEffect(() => {
    const mq = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 760px)');
    const f = () => { const m = mq.matches || globalThis.__wkFine === true; setDesk(m); if (!m) setMode('rail'); }; f();
    mq.addEventListener?.('change', f); return () => mq.removeEventListener?.('change', f);
  }, []);
  useEffect(() => { bus.mode = mode; }, [mode]);
  // the field follows the project in the middle once the rail settles
  useEffect(() => { const t = setTimeout(() => setField(cur), RM ? 0 : 140); return () => clearTimeout(t); }, [cur]);
  // title on enter; coming back from a case, the card grows back out of its header
  useLayoutEffect(() => {
    if (back) { jumpTo(root.current, bus.indexScroll || 0, lenis); apiRef.current?.centerOn(cur, false); flipInto(apiRef.current?.figFor(back), back, true); }
    else bus.pending = null;
    const undo = splitIn(title.current, back ? 0.05 : 0);
    return () => { undo(); };
  }, []);
  useEffect(() => () => { setTimeout(risoDispose, 0); }, []);

  const open = useCallback((id, frame) => {
    capture(frame, id);
    bus.indexScroll = (scroller || root.current.closest('.route'))?.scrollTop || 0;
    go('work-' + id);
  }, [scroller]);

  const s = SCENES[field];
  return html`<div className="r-work wk-index" ref=${root} style=${paletteStyle(SCENES[cur])}>
    <div className="wk-ifield">
      <${AnimatePresence} initial=${false}>
        <${motion.div} key=${s.id} className="wk-ifield-l" initial=${{ opacity: 0 }} animate=${{ opacity: 1 }} exit=${{ opacity: 0 }} transition=${{ duration: RM ? 0 : 0.26 }}>
          <${Field} preset=${s.id} />
        <//>
      <//>
    </div>
    <a className="wk-btn wk-film-top" href="film/">Watch them all as a film</a>
    <header className="wk-ihead">
      <h1 className="wk-h" ref=${title} tabIndex="-1">Work</h1>
      <p className="wk-sub">Sites, apps, posts and reels I designed for ACM‑VIT. You can also <a className="wk-film" href="film/">watch them all as a film</a>.</p>
      ${desk && html`<${ToggleGroup.Root} type="single" className="wk-mode" aria-label="Layout" value=${mode} onValueChange=${v => v && setMode(v)}>
        <${ToggleGroup.Item} className="wk-seg" value="rail">Rail<//>
        <${ToggleGroup.Item} className="wk-seg" value="stack">Stack<//>
      <//>`}
    </header>
    <${FollowingPointer} className="wk-stage">
      ${mode === 'stack' && desk
        ? html`<${Stack} registry=${registry} open=${open} apiRef=${apiRef} setCur=${setCur} />`
        : html`<${Rail} registry=${registry} cur=${cur} setCur=${setCur} open=${open} apiRef=${apiRef} />`}
    <//>
    <a className="wk-finale" href="film/">
      <${Field} preset="moltenGlass" className="wk-finale-f" />
      <span className="wk-finale-t">Watch them all as a film</span>
      <span className="wk-finale-n">${SCENES.map(x => html`<span key=${x.id}>${x.nav}</span>`)}</span>
    <//>
  </div>`;
}
