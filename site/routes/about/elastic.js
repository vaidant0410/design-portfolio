// elastic.js: rubbery headline letters for About and Contact (the "elastic text" effect).
// Each letter is a real, selectable glyph in its own span. Sweeping the pointer across the headline (or dragging a
// finger across it) stretches the letters near it: Archivo's width axis opens up, the weight thins, and the letter
// leans and travels a little with the pointer. Motion springs (motionAnimate, type 'spring') carry every value, so
// when the pointer moves on they snap back past rest and settle. A press plucks the letters under it.
// The heading's accessible name is the plain sentence (aria-label); the riso second ink is drawn per letter so it
// stretches with its letter. Line breaks are measured at rest and held, so a wide letter never reflows the line.
// Reduced motion: a small width change only, no travel, lean or overshoot.
import { html, useRef, useState, useEffect, useLayoutEffect, motionAnimate, RM } from '../../core.js';

const STRETCH = { stiffness: 520, damping: 13, mass: 1 };   // follows the pointer
const RELEASE = { stiffness: 300, damping: 7.5, mass: 1 };  // snaps back past rest, then settles
const IDLE_MS = 90;                                         // no movement for this long and the rubber lets go

/** <Elastic as="h1" text="..." base={{ wdth, wght }} className /> */
export function Elastic({ as = 'h1', text, base, className = '', id }) {
  const T = as;
  const root = useRef(null);
  const [breaks, setBreaks] = useState(null); // word indexes that start a new line, measured at rest
  const words = text.split(' ');

  // measure where the lines break (with every letter at rest), then hold those breaks
  useLayoutEffect(() => {
    const el = root.current; if (!el || breaks) return;
    const ws = [...el.querySelectorAll('.el-w')];
    const b = []; let top = null;
    ws.forEach((w, i) => { const t = w.offsetTop; if (top !== null && t > top + 2) b.push(i); top = t; });
    setBreaks(b);
  }, [breaks]);
  useEffect(() => {
    const el = root.current; if (!el) return;
    let w0 = el.parentElement?.clientWidth || 0;
    const ro = new ResizeObserver(() => { const w = el.parentElement?.clientWidth || 0; if (Math.abs(w - w0) > 1) { w0 = w; setBreaks(null); } });
    if (el.parentElement) ro.observe(el.parentElement);
    let live = true; document.fonts?.ready.then(() => { if (live) setBreaks(null); });
    return () => { live = false; ro.disconnect(); };
  }, []);

  // the rubber
  useEffect(() => {
    const el = root.current; if (!el) return;
    let L = [];            // per letter: { el, s, x, y, anims, rest }
    let rects = null, fs = 40;
    const collect = () => {
      L.forEach(l => stopAll(l));
      L = [...el.querySelectorAll('.el-l')].map(n => ({ el: n, v: { s: 0, x: 0, y: 0 }, a: {}, t: { s: 0, x: 0, y: 0 } }));
      rects = null;
    };
    const measure = () => {
      fs = parseFloat(getComputedStyle(el).fontSize) || 40;
      // rest positions (transforms are relative, so read once and offset by the letter's own travel)
      rects = L.map(l => { const r = l.el.getBoundingClientRect(); return { cx: r.left + r.width / 2 - l.v.x * fs, cy: r.top + r.height / 2 - l.v.y * fs }; });
    };
    const write = l => {
      const { s, x, y } = l.v, n = l.el;
      if (Math.abs(s) < 0.002 && Math.abs(x) < 0.001 && Math.abs(y) < 0.001) {
        if (!l.rest) { n.style.fontVariationSettings = ''; n.style.transform = ''; l.rest = true; }
        return;
      }
      l.rest = false;
      if (RM) { n.style.fontVariationSettings = `"wdth" ${(base.wdth + s * 10).toFixed(1)}, "wght" ${base.wght}`; return; }
      const wd = Math.min(125, Math.max(62, base.wdth + s * 46)), wg = Math.min(900, Math.max(100, base.wght - s * 170));
      n.style.fontVariationSettings = `"wdth" ${wd.toFixed(1)}, "wght" ${wg.toFixed(0)}`;
      n.style.transform = `translate(${x.toFixed(3)}em, ${y.toFixed(3)}em) skewX(${(-x * 14).toFixed(2)}deg) scale(${(1 + s * 0.05).toFixed(3)}, ${(1 - s * 0.07).toFixed(3)})`;
    };
    function stopAll(l) { for (const k in l.a) l.a[k]?.stop?.(); l.a = {}; }
    const to = (l, k, target, spring) => {
      if (Math.abs(l.t[k] - target) < 0.004 && l.a[k]) return;
      l.t[k] = target;
      l.a[k]?.stop?.();
      if (RM) { // a short tween, no overshoot
        l.a[k] = motionAnimate(l.v[k], target, { duration: 0.16, ease: 'easeOut', onUpdate: v => { l.v[k] = v; write(l); } });
        return;
      }
      l.a[k] = motionAnimate(l.v[k], target, { type: 'spring', ...spring, velocity: l.vel?.[k] || 0,
        onUpdate: v => { const p = l.v[k], now = performance.now(); (l.vel ||= {})[k] = (v - p) / Math.max(0.008, (now - (l.lt?.[k] || now - 16)) / 1000); (l.lt ||= {})[k] = now; l.v[k] = v; write(l); } });
    };

    const P = { x: 0, y: 0, t: 0, vx: 0, vy: 0, on: false };
    let idle = 0, raf = 0, pend = null;
    const release = () => { L.forEach(l => { to(l, 's', 0, RELEASE); to(l, 'x', 0, RELEASE); to(l, 'y', 0, RELEASE); }); };
    const apply = (pluck = 0) => {
      if (!rects) measure();
      const R = fs * (RM ? 1.1 : 1.35), sp = Math.hypot(P.vx, P.vy);
      const energy = Math.min(1, 0.18 + sp / 1400) + pluck;
      const cx = Math.max(-0.3, Math.min(0.3, P.vx / 3200)), cy = Math.max(-0.2, Math.min(0.2, P.vy / 4200));
      L.forEach((l, i) => {
        const r = rects[i], d = Math.hypot(P.x - r.cx, (P.y - r.cy) * 1.25), f = Math.exp(-((d / R) ** 2));
        if (f < 0.02) { if (l.t.s || l.t.x || l.t.y) { to(l, 's', 0, RELEASE); to(l, 'x', 0, RELEASE); to(l, 'y', 0, RELEASE); } return; }
        to(l, 's', Math.min(1.15, f * energy), STRETCH);
        if (!RM) { to(l, 'x', cx * f, STRETCH); to(l, 'y', cy * f, STRETCH); }
      });
      clearTimeout(idle); idle = setTimeout(release, (window.__elIdle || IDLE_MS) + (pluck ? 160 : 0)); // __elIdle: test hook for slow headless runs
    };
    const move = e => {
      if (e.pointerType !== 'mouse' && !P.on) return; // touch and pen: only while the finger is down
      const now = performance.now(), dt = Math.max(0.008, (now - P.t) / 1000);
      if (P.t && dt < 0.2) { const k = Math.min(1, dt / 0.06); P.vx += ((e.clientX - P.x) / dt - P.vx) * k; P.vy += ((e.clientY - P.y) / dt - P.vy) * k; }
      else { P.vx = P.vy = 0; }
      P.x = e.clientX; P.y = e.clientY; P.t = now;
      pend = 1; if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (pend) { pend = null; apply(); } });
    };
    const down = e => {
      P.on = true; P.x = e.clientX; P.y = e.clientY; P.t = performance.now(); P.vx = P.vy = 0;
      apply(RM ? 0 : 0.55);
    };
    const up = () => { P.on = false; };
    const leave = e => { if (e.pointerType === 'mouse') { P.t = 0; clearTimeout(idle); release(); } };
    const reset = () => { rects = null; };

    collect();
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerdown', down, { passive: true });
    addEventListener('pointerup', up, { passive: true }); addEventListener('pointercancel', up, { passive: true });
    el.addEventListener('pointerleave', leave);
    addEventListener('scroll', reset, { passive: true, capture: true }); addEventListener('resize', reset);
    el._elasticCollect = collect;
    return () => {
      clearTimeout(idle); cancelAnimationFrame(raf); L.forEach(stopAll);
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerdown', down);
      removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      el.removeEventListener('pointerleave', leave);
      removeEventListener('scroll', reset, { capture: true }); removeEventListener('resize', reset);
      delete el._elasticCollect;
    };
  }, [text]);
  // new letter nodes after a re-measure: pick them up
  useLayoutEffect(() => { root.current?._elasticCollect?.(); }, [breaks]);

  let n = 0;
  return html`<${T} ref=${root} id=${id} aria-label=${text} className=${'ab-riso ab-el ' + className + (breaks ? ' is-held' : '')}>
    ${words.map((w, wi) => html`${wi ? (breaks?.includes(wi) ? html`<br key=${'b' + wi} />` : ' ') : ''}<span key=${wi} className="el-w" aria-hidden="true">${[...w].map(ch => {
      const i = n++;
      return html`<span key=${i} className="el-l" data-c=${ch}>${ch}</span>`;
    })}</span>`)}
  <//>`;
}
