// The Work index (#work): eight projects in one of three layouts (a snapping Rail, a 3D Rolodex
// wheel, or a big-type hover Index), a bold gradient field that follows the project in front,
// riso cards that resolve on hover, the "Vaidant" pointer, and a finale that opens the film.
// From the "10 website effects" reel: the title is a video text mask (idx-mask.js), the covers
// stack and fly out on the first visit (idx-intro.js), the Index and Rolodex layouts (idx-list.js,
// idx-rolodex.js), and a trail of tumbling 3D cards over the open parts of the page (idx-trail.js).
import { html, useState, useEffect, useLayoutEffect, useRef, useCallback, go, RM, ToggleGroup, motion, AnimatePresence, ensureCss, haptic } from '../../core.js';
import { useSquircle } from './feel.js';
import { SCENES, WORKS, Img, Field, firstSentence, clamp, paletteStyle, useAnnounce, useRouteScroll, jumpTo } from './util.js';
import { risoDispose } from './riso.js';
import { FollowingPointer } from './pointer.js';
import { bus, capture, flipInto } from './anim.js';
import { useRisoFrame, risoHandlers, touchish, finePointer } from './idx-shared.js';
import { TitleMask } from './idx-mask.js';
import { introWanted, playStackIntro } from './idx-intro.js';
import { HoverIndex } from './idx-list.js';
import { Rolodex } from './idx-rolodex.js';

ensureCss('work-index.css');

const N = SCENES.length;
const MODES = [['rail', 'Rail'], ['rolodex', 'Rolodex'], ['index', 'Index']];
const narrow = () => matchMedia('(max-width: 759px), (pointer: coarse)').matches;

function RailItem({ s, i, registry }) {
  const frame = useRef(null), im = useRef(null), w = WORKS[s.key];
  useRisoFrame(frame, im, s.id, registry);
  useSquircle(frame, 14);
  return html`<li className="wk-it" style=${{ '--ar': (w.w / w.h2).toFixed(4) }}>
    <a className="wk-ia" href=${'#work-' + s.id} data-id=${s.id} draggable="false">
      <span className="wk-fig" ref=${frame} data-flip-id=${'wk-' + s.id} ...${risoHandlers(registry)}>
        <${Img} k=${s.key} eager=${i < 3} draggable="false" imgRef=${im} />
      </span>
      <span className="wk-cap"><span className="wk-nm">${s.title}</span><span className="wk-cr">${firstSentence(s.credit)}</span></span>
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

    // a small tick when the rail comes to rest on another project (no tick while it passes through)
    let landed = -1, endT = 0;
    const land = () => { if (drag || c < 0) return; if (landed >= 0 && c !== landed) haptic('snap'); landed = c; };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(paint); clearTimeout(endT); endT = setTimeout(land, 160); };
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
    const start = clamp(cur, 0, N - 1); centerOn(start, false); if (c < 0) set(start); landed = start;
    apiRef.current = { step, centerOn, figFor: id => track.querySelector(`a[data-id="${id}"] .wk-fig`), targets: () => links.map(a => a.querySelector('.wk-fig')) };
    return () => {
      ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(liveT); clearTimeout(wT); clearTimeout(endT);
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

export function WorkIndex() {
  const root = useRef(null), title = useRef(null), apiRef = useRef(null), registry = useRef(new Map()), trailRef = useRef(null);
  const back = bus.pending?.back ? bus.pending.id : null;
  const [cur, setCur] = useState(() => Math.max(0, SCENES.findIndex(s => s.id === (back || bus.lastCase || SCENES[0].id))));
  const [field, setField] = useState(cur);
  // phones start on the Rail, larger screens on the Rolodex; a layout he picks stays for the session
  const [mode, setMode] = useState(() => bus.userMode || (narrow() ? 'rail' : 'rolodex'));
  const [fine, setFine] = useState(false);
  const { scroller, lenis } = useRouteScroll(root);

  useEffect(() => {
    const mq = matchMedia('(hover: hover) and (pointer: fine)');
    const f = () => setFine(finePointer()); f();
    mq.addEventListener?.('change', f); return () => mq.removeEventListener?.('change', f);
  }, []);
  const pick = v => { if (!v) return; bus.userMode = v; setMode(v); };
  // the field follows the project in front once the layout settles
  useEffect(() => { const t = setTimeout(() => setField(cur), RM ? 0 : 140); return () => clearTimeout(t); }, [cur]);
  // coming back from a case, the card grows back out of its header
  useLayoutEffect(() => {
    if (back) { jumpTo(root.current, bus.indexScroll || 0, lenis); apiRef.current?.centerOn(cur, false); flipInto(apiRef.current?.figFor(back), back, true); }
    else bus.pending = null;
  }, []);
  // first arrival this session: the covers pile up and fly out to their places
  useEffect(() => {
    if (back || !introWanted()) return;
    let cancel = () => {};
    const raf = requestAnimationFrame(() => { cancel = playStackIntro(root.current, () => apiRef.current?.targets?.() || []); });
    return () => { cancelAnimationFrame(raf); cancel(); };
  }, []);
  // the 3D card trail: fine pointers only, loaded on the first mouse move
  useEffect(() => {
    if (!fine || RM) return;
    const el = root.current; let stop = null, dead = false;
    const first = e => {
      if (e.pointerType !== 'mouse') return;
      el.removeEventListener('pointermove', first);
      import('./idx-trail.js').then(m => { if (!dead) stop = m.startTrail(el, trailRef.current); }).catch(() => {});
    };
    el.addEventListener('pointermove', first);
    return () => { dead = true; el.removeEventListener('pointermove', first); stop?.(); };
  }, [fine]);
  useEffect(() => () => { setTimeout(risoDispose, 0); }, []);

  const open = useCallback((id, frame) => {
    capture(frame, id);
    bus.indexScroll = (scroller || root.current.closest('.route'))?.scrollTop || 0;
    go('work-' + id);
  }, [scroller]);

  const s = SCENES[field];
  const props = { registry, cur, setCur, open, apiRef };
  return html`<div className=${'r-work wk-index tone-dark is-' + mode} ref=${root} style=${paletteStyle(SCENES[cur])}>
    <div className="wk-ifield">
      <${AnimatePresence} initial=${false}>
        <${motion.div} key=${s.id} className="wk-ifield-l" initial=${{ opacity: 0 }} animate=${{ opacity: 1 }} exit=${{ opacity: 0 }} transition=${{ duration: RM ? 0 : 0.26 }}>
          <${Field} preset=${s.id} />
        <//>
      <//>
    </div>
    <div className="wk-trail" ref=${trailRef} aria-hidden="true"></div>
    <a className="wk-btn wk-film-top" href="film/">Watch them all as a film</a>
    <header className="wk-ihead">
      <${TitleMask} text="Work" delay=${back ? 0.05 : 0} titleRef=${title} />
      <p className="wk-sub">Sites, apps, posts and reels I designed for ACM‑VIT. You can also <a className="wk-film" href="film/">watch them all as a film</a>.</p>
      <${ToggleGroup.Root} type="single" className="wk-mode" aria-label="Layout" value=${mode} onValueChange=${pick}>
        ${MODES.map(([v, l]) => html`<${ToggleGroup.Item} key=${v} className="wk-seg" value=${v}>${l}<//>`)}
      <//>
    </header>
    <${FollowingPointer} className=${'wk-stage wk-stage-' + mode}>
      ${mode === 'rolodex' ? html`<${Rolodex} key="rolodex" ...${props} />`
        : mode === 'index' ? html`<${HoverIndex} key="index" open=${open} apiRef=${apiRef} setCur=${setCur} fine=${fine} />`
        : html`<${Rail} key="rail" ...${props} />`}
    <//>
    <a className="wk-finale" href="film/">
      <${Field} preset="moltenGlass" className="wk-finale-f" />
      <span className="wk-finale-t">Watch them all as a film</span>
      <span className="wk-finale-n">${SCENES.map(x => html`<span key=${x.id}>${x.nav}</span>`)}</span>
    <//>
  </div>`;
}
