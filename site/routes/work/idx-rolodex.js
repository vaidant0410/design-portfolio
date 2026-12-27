// Effect 9, "rolodex carousel": the eight covers stand around a 3D wheel (CSS 3D), each at its own
// shape and the same height, spaced by their widths along the rim.
// Drag, the wheel/trackpad, the arrow keys or the arrows at its sides turn it; it springs to the nearest project.
// While it turns, the cards fan further apart and close up again as it settles. The card in front is
// sharp and resolved; the others stand angled, a little soft, printed in the riso inks (riso.js).
// Only a sideways scroll turns the wheel; up/down always scrolls the page, so nothing holds the scroll.
// (data-lenis-prevent keeps Lenis out of its way.)
import { html, useRef, useState, useLayoutEffect, useEffect, RM, motion, AnimatePresence, haptic } from '../../core.js';
import { useSquircle } from './feel.js';
import { SCENES, WORKS, Img, clamp, firstSentence, useAnnounce } from './util.js';
import { useRisoFrame, risoHandlers } from './idx-shared.js';
import { Icon } from '../../ui/icons.js';

const N = SCENES.length;
const GAP = 22; // px of rim between two covers at rest
const AR = SCENES.map(s => WORKS[s.key].w / WORKS[s.key].h2);

function Card({ s, i, registry }) {
  const face = useRef(null), im = useRef(null), w = WORKS[s.key];
  useRisoFrame(face, im, s.id, registry);
  useSquircle(face, 16);
  return html`<li className="wk-ro-it" data-i=${i} style=${{ '--ar': (w.w / w.h2).toFixed(4) }}>
    <a className="wk-ro-card" href=${'#work-' + s.id} data-id=${s.id} draggable="false" aria-label=${s.title}>
      <span className="wk-ro-face" ref=${face} data-flip-id=${'wk-' + s.id} ...${risoHandlers(registry)}>
        <${Img} k=${s.key} eager=${i < 4} alt="" draggable="false" imgRef=${im} />
      </span>
    </a>
  </li>`;
}

export function Rolodex({ registry, cur, setCur, open, apiRef }) {
  const rootRef = useRef(null), stageRef = useRef(null), ringRef = useRef(null);
  const [c, setC] = useState(clamp(cur, 0, N - 1));
  const [liveRef, say] = useAnnounce();

  useLayoutEffect(() => {
    const root = rootRef.current, stage = stageRef.current, ring = ringRef.current;
    const lis = [...ring.children], links = lis.map(li => li.querySelector('a')), faces = lis.map(li => li.querySelector('.wk-ro-face'));
    let r = clamp(cur, 0, N - 1), v = 0, tgt = r, raf = 0, last = 0, R = 600, cw = 400, centre = -1, liveT = 0, A = [];
    let drag = null, dragged = false, wheelT = 0, landed = r;
    // a small tick when the wheel comes to rest on another project
    const land = () => { const n = clamp(Math.round(r), 0, N - 1); if (n !== landed) { landed = n; haptic('snap'); } };

    function measure() {
      const W = stage.clientWidth; if (!W) return;
      const phone = W < 700;
      const ch = phone ? Math.min(W * 0.44, 230) : Math.min(clamp(W * 0.25, 250, 370), Math.max(190, innerHeight * 0.3));
      const maxW = Math.min(W * (phone ? 0.66 : 0.6), ch * 2.05);
      const ws = AR.map(a => Math.min(ch * a, maxW));
      cw = ws.reduce((a, b) => a + b, 0) / N;
      R = phone ? Math.max(W * 0.95, 360) : Math.max(W * 0.6, 780);
      // each cover's centre angle on the rim (degrees), spaced by half widths plus the gap
      A = []; let acc = 0;
      ws.forEach((w, i) => { if (i) acc += (ws[i - 1] / 2 + GAP + w / 2) / R * 180 / Math.PI; A.push(acc); });
      lis.forEach((li, i) => { li.style.width = ws[i].toFixed(1) + 'px'; li.style.marginLeft = (-ws[i] / 2).toFixed(1) + 'px'; });
      root.style.setProperty('--ch', ch.toFixed(1) + 'px');
      ring.style.transform = `translateZ(${(-R).toFixed(1)}px)`;
      paint();
    }
    // the rim angle at a fractional position (extends past both ends for the rubber band)
    const angAt = x => {
      if (x <= 0) return A[0] + x * (A[1] - A[0]);
      if (x >= N - 1) return A[N - 1] + (x - N + 1) * (A[N - 1] - A[N - 2]);
      const i = Math.floor(x), f = x - i; return A[i] + (A[i + 1] - A[i]) * f;
    };
    function paint() {
      if (!A.length) return;
      const fan = 1 + Math.min(0.5, Math.abs(v) * 0.12);
      const here = angAt(r);
      for (let i = 0; i < N; i++) {
        const d = i - r, a = (A[i] - here) * fan, ad = Math.abs(d);
        const li = lis[i];
        li.style.transform = `rotateY(${a.toFixed(2)}deg) translateZ(${R.toFixed(1)}px)`;
        li.style.visibility = Math.abs(a) > 96 ? 'hidden' : '';
        li.style.setProperty('--d', Math.min(1, ad / 2.4).toFixed(3));
      }
      const n = clamp(Math.round(r), 0, N - 1);
      if (n !== centre) setCentre(n);
    }
    function setCentre(n) {
      const was = centre; centre = n; setC(n); setCur(n);
      lis.forEach((li, j) => li.classList.toggle('is-c', j === n));
      const f = j => registry.current.get(faces[j]);
      if (was >= 0) f(was)?.hold(false); f(n)?.hold(true);
      clearTimeout(liveT); liveT = setTimeout(() => say(`${SCENES[n].title}, ${n + 1} of ${N}`), 450);
    }
    // a critically damped spring toward tgt
    function tick(now) {
      raf = 0;
      const dt = Math.min(0.12, (now - (last || now)) / 1000); last = now;
      if (!drag) {
        const k = 140, cd = 2 * Math.sqrt(k), n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
        for (let j = 0; j < n; j++) { v += (k * (tgt - r) - cd * v) * h; r += v * h; } // small steps: stable on slow frames
        if (Math.abs(tgt - r) < 0.0008 && Math.abs(v) < 0.01) { r = tgt; v = 0; }
      } else v *= 0.9;
      paint();
      if (r !== tgt || drag || Math.abs(v) > 0.01) raf = requestAnimationFrame(tick); else { last = 0; v = 0; paint(); land(); }
    }
    const kick = () => { if (RM) { r = tgt; v = 0; paint(); land(); return; } if (!raf) raf = requestAnimationFrame(tick); };
    const goTo = (i, smooth = true) => { tgt = clamp(Math.round(i), 0, N - 1); if (!smooth) { r = tgt; v = 0; paint(); } else kick(); };
    const nudge = dir => { if (RM) return; v += dir * 1.6; kick(); };
    const step = dir => { const n = Math.round(tgt) + dir; if (n < 0 || n >= N) nudge(dir); else goTo(n); };

    // drag (mouse, pen, touch). Touch keeps vertical page scroll: touch-action pan-y.
    const down = e => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      drag = { x: e.clientX, y: e.clientY, r0: r, id: e.pointerId, moved: false, lx: e.clientX, lt: performance.now(), vel: 0, type: e.pointerType };
      dragged = false;
    };
    const move = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 7) return;
        if (drag.type !== 'mouse' && Math.abs(e.clientY - drag.y) > Math.abs(dx)) { drag = null; return; }
        drag.moved = true; try { stage.setPointerCapture(e.pointerId); } catch { /* gone */ } root.classList.add('is-drag');
      }
      const per = cw * 0.85, now = performance.now(), dtm = Math.max(1, now - drag.lt);
      drag.vel = drag.vel * 0.6 + (-(e.clientX - drag.lx) / per / (dtm / 1000)) * 0.4;
      drag.lx = e.clientX; drag.lt = now;
      let nr = drag.r0 - dx / per;
      if (nr < 0) nr = -(1 - 1 / (-nr * 0.9 + 1)) * 0.6; else if (nr > N - 1) nr = N - 1 + (1 - 1 / ((nr - N + 1) * 0.9 + 1)) * 0.6;
      r = nr; v = drag.vel; kick();
    };
    const up = e => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      const moved = drag.moved, vel = drag.vel; drag = null; root.classList.remove('is-drag');
      if (!moved) return;
      dragged = true; setTimeout(() => { dragged = false; }, 0);
      v = clamp(vel, -12, 12); goTo(clamp(Math.round(r + v * 0.22), 0, N - 1));
    };
    // wheel: only a sideways scroll turns it
    const wheel = e => {
      const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const dl = (horiz ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
      if (!dl) return;
      if (!horiz) return; // up/down always scrolls the page (no scroll-jacking); sideways turns the wheel
      e.preventDefault();
      tgt = clamp(tgt + dl / (horiz ? cw * 0.9 : 120), 0, N - 1); kick();
      clearTimeout(wheelT); wheelT = setTimeout(() => goTo(tgt), 130);
    };
    const onClick = e => {
      const a = e.target.closest('a.wk-ro-card'); if (!a) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); if (dragged) return;
      const i = links.indexOf(a);
      if (i !== centre && e.detail > 0) { goTo(i); return; } // a side card turns to the front first
      open(a.dataset.id, faces[i]);
    };
    const onFocus = e => { const i = links.indexOf(e.target); if (i >= 0 && e.target.matches(':focus-visible')) goTo(i); };
    const onKey = e => {
      const i = links.indexOf(e.target); if (i < 0) return;
      let n = null;
      if (e.key === 'ArrowRight') n = i + 1; else if (e.key === 'ArrowLeft') n = i - 1;
      else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = N - 1;
      if (n === null) return;
      e.preventDefault();
      if (n < 0 || n >= N) nudge(n < 0 ? -1 : 1); else links[n].focus({ preventScroll: true });
    };
    stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', wheel, { passive: false });
    ring.addEventListener('click', onClick); ring.addEventListener('focusin', onFocus); ring.addEventListener('keydown', onKey);
    const ro = new ResizeObserver(() => measure()); ro.observe(stage);
    measure(); setCentre(clamp(Math.round(r), 0, N - 1));
    apiRef.current = {
      step, centerOn: (i, smooth) => goTo(i, smooth),
      figFor: id => faces[SCENES.findIndex(s => s.id === id)] || null,
      targets: () => faces,
    };
    return () => {
      cancelAnimationFrame(raf); clearTimeout(liveT); clearTimeout(wheelT); ro.disconnect();
      stage.removeEventListener('pointerdown', down); stage.removeEventListener('pointermove', move);
      stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up);
      stage.removeEventListener('wheel', wheel);
      ring.removeEventListener('click', onClick); ring.removeEventListener('focusin', onFocus); ring.removeEventListener('keydown', onKey);
      apiRef.current = null;
    };
  }, []);
  // once the prints exist, resolve the one in front
  useEffect(() => { const f = rootRef.current.querySelector('.wk-ro-it.is-c .wk-ro-face'); registry.current.get(f)?.hold(true); }, []);

  const s = SCENES[c];
  const digits = Array.from({ length: 10 }, (_, d) => html`<span key=${d}>${d}</span>`);
  return html`<div className="wk-ro" ref=${rootRef}>
    <div className="wk-ro-stage" ref=${stageRef} data-lenis-prevent>
      <ul className="wk-ro-ring" ref=${ringRef} aria-label="Projects">${SCENES.map((x, i) => html`<${Card} key=${x.id} s=${x} i=${i} registry=${registry} />`)}</ul>
    </div>
    <button type="button" className="wk-ro-ar is-l" aria-label="Previous project" aria-disabled=${c === 0} onClick=${() => { haptic('tap'); apiRef.current?.step(-1); }}><${Icon} name="left" size=${26} /></button>
    <button type="button" className="wk-ro-ar is-r" aria-label="Next project" aria-disabled=${c === N - 1} onClick=${() => { haptic('tap'); apiRef.current?.step(1); }}><${Icon} name="right" size=${26} /></button>
    <div className="wk-ro-cap" aria-hidden="true">
      <${AnimatePresence} initial=${false} mode="popLayout">
        <${motion.div} key=${s.id} className="wk-ro-capin"
          initial=${{ opacity: 0, filter: 'blur(4px)', y: RM ? 0 : 6 }} animate=${{ opacity: 1, filter: 'blur(0px)', y: 0 }} exit=${{ opacity: 0, filter: 'blur(4px)', y: RM ? 0 : -6 }}
          transition=${{ duration: RM ? 0 : 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
          <span className="wk-nm">${s.title}</span><span className="wk-cr">${firstSentence(s.credit)}</span>
        <//>
      <//>
    </div>
    <div className="wk-bar">
      <p className="wk-count" aria-hidden="true"><span className="wk-roll"><span style=${{ '--n': c + 1 }}>${digits}</span></span><span className="wk-of"> / ${N}</span></p>
    </div>
    <p className="vh" aria-live="polite" ref=${liveRef}></p>
  </div>`;
}
