// The opening: a scroller above the home page. Scrolling turns the pages of a pop-up book, and the last page opens onto
// the home page itself (routes/home/intro-scene.js). Without 3D the same pages slide over each other as plain ones.
// It plays when the site is opened on the home page; any page link or the Escape key leaves it, scrolling up from the
// home page brings it back, and it is left out where reduced motion is asked for.
import { html, useRef, useState, useEffect, useLayoutEffect, RM, COARSE, DATA, img, haptic, ensureCss } from '../core.js';
import { Motes } from '../lib/motes.js';
import { useLenis } from '../lib/lenis.js';
import { ScrollBar } from './scrollbar.js';
import { quality, onQuality } from '../lib/quality.js';
import { layoutHome } from '../routes/home/layout.js';
import { SPREADS, SEG, FADE, INTRO_TEXT } from '../routes/home/intro-plan.js';

/** Whether this visit opens with the intro (index.html decides before the first paint). */
export const wantsIntro = () => document.documentElement.dataset.intro === 'on' && !RM;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TRAVEL = 9; // how many screens of scrolling it takes

/* ---------- the plain version: no 3D, each page slides over the one before and its pictures turn up ---------- */
function Flat() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current.closest('.intro-scroll');
    const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('up', e.isIntersecting || e.boundingClientRect.top < 0)), { root, rootMargin: '0px 0px -12% 0px' });
    ref.current.querySelectorAll('.if-p').forEach(n => io.observe(n));
    return () => io.disconnect();
  }, []);
  return html`<div className="intro-flat" ref=${ref} aria-hidden="true">
    ${SPREADS.map((s, i) => html`<section key=${i} className="if-page" style=${{ '--pg': s.page, '--a': s.a, '--n': s.cards.filter(([k]) => DATA.works[k]).length }}>
      <div className="if-pics">${s.cards.filter(([k]) => DATA.works[k]).slice(0, 4).map(([k]) => { const w = DATA.works[k]; return html`<img key=${k} className="if-p" style=${{ '--ar': (w.w / w.h2).toFixed(3) }} src=${img(k)} alt="" decoding="async" loading=${i > 1 ? 'lazy' : undefined} draggable="false" />`; })}</div>
      <p className="if-w" data-w=${s.word} style=${{ '--len': s.word.length }}><span className="if-p">${s.word}</span></p>
    </section>`)}
  </div>`;
}

/**
 * open: it covers the home page. home(): the home layer's element, which gets --home-in (0 hidden, 1 there).
 * onPhase(0 paper | 1 home awake underneath | 2 home showing), onReady(): the 3D is up (or will not come), onDone().
 */
export function Intro({ open, home, onPhase, onReady, onDone }) {
  const host = useRef(null), sc = useRef(null), inner = useRef(null), cue = useRef(null), root = useRef(null), scene = useRef(null), st = useRef({ p: 0, phase: 0, ups: 0, done: false, raf: 0 });
  const [flat, setFlat] = useState(!quality.gl), [live, setLive] = useState(false), [page, setPage] = useState('title');
  const lenis = useLenis(sc, { content: inner, active: open });
  const cb = useRef({}); cb.current = { onPhase, onReady, onDone, open, lenis, flat };
  ensureCss('intro.css');

  const progress = p => {
    const s = st.current, plain = cb.current.flat; s.p = p;
    const ph = p >= (plain ? 0.985 : 0.94) ? 2 : p >= (plain ? 0.8 : 0.69) ? 1 : 0; if (ph !== s.phase) { s.phase = ph; cb.current.onPhase(ph); }
    root.current?.style.setProperty('--gone', (plain ? 1 : ss(...FADE, p)).toFixed(3));
    home()?.style.setProperty('--home-in', (plain ? +(p >= 0.8) : ss(FADE[0] - 0.02, FADE[0], p)).toFixed(3));
    if (!plain) setPage(SPREADS[Math.min(SPREADS.length - 1, Math.floor(p / SEG))]?.id || 'title');
    cue.current?.toggleAttribute('data-gone', p > 0.015);
    if (p > 0.997 && cb.current.open && !s.done) { s.done = true; cb.current.onDone(); }
    else if (p < 0.985) s.done = false;
  };
  const ratio = () => { const el = sc.current; return el ? el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight) : 0; };
  const scrollTo = y => { const l = cb.current.lenis; if (l) l.scrollTo(y, { immediate: true, force: true }); else sc.current.scrollTop = y; };

  useEffect(() => {
    const el = sc.current, on = () => {
      if (!cb.current.open) return; const p = ratio();
      if (cb.current.flat) { const t = el.scrollHeight - el.clientHeight - el.clientHeight; progress(p > 0.997 ? 1 : el.scrollTop < t ? Math.min(0.79, p) : 0.8 + 0.2 * (el.scrollTop - t) / el.clientHeight); }
      else scene.current?.set(p);
    };
    el.addEventListener('scroll', on, { passive: true });
    if (document.activeElement === document.body) el.focus({ preventScroll: true });
    return () => el.removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    if (flat) { progress(0); setLive(true); onReady(); return; }
    let dead = false, api;
    const layout = () => layoutHome(innerWidth, host.current?.clientHeight || innerHeight, parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
    import('../routes/home/intro-scene.js').then(m => m.mountIntro(host.current, { layout, plate: (x, y) => import('../routes/home/gl.js').then(g => g.field.plate?.(x, y)), onTierOut: () => setFlat(true), onCompile: () => cb.current.onReady(), settled: () => new Promise(r => { const t = setInterval(() => { if (dead || home()?.querySelector('.r-home.is-live')) { clearInterval(t); setTimeout(r, 60); } }, 40); }) })).then(a => {
      if (dead) { a?.dispose(); return; } if (!a) { setFlat(true); return; }
      api = scene.current = a; a.onProgress = (p, ups) => { if (ups > st.current.ups && COARSE && ups % 5 === 0) haptic('tap'); st.current.ups = ups; progress(p); };
      a.set(ratio()); setLive(true);
    }).catch(e => { console.warn('intro:', e?.message || e); if (!dead) setFlat(true); });
    const move = e => { if (e.pointerType === 'mouse' && cb.current.open) scene.current?.point(e); }, out = () => scene.current?.point(null);
    addEventListener('pointermove', move, { passive: true }); document.documentElement.addEventListener('pointerleave', out);
    return () => { dead = true; removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', out); api?.dispose(); scene.current = null; };
  }, [flat]);
  useEffect(() => onQuality(q => { if (q.tier === 0) setFlat(true); }), []);

  // coming back up from the home page: open again a little before the end
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    if (open) { const el = sc.current, end = el.scrollHeight - el.clientHeight; st.current.done = true; /* until it has moved away from the end */ scene.current?.setActive(true); scrollTo(end - 2); requestAnimationFrame(() => glide(end * (flat ? 1 : 0.76), 900)); el.focus({ preventScroll: true }); }
    else { cancelAnimationFrame(st.current.raf); setTimeout(() => { if (!cb.current.open) scene.current?.setActive(false); }, 50); }
  }, [open]);

  /** Scrolls there by itself; any wheel, touch or key of the visitor's stops it. */
  function glide(to, ms) {
    const s = st.current, el = sc.current; cancelAnimationFrame(s.raf); const from = el.scrollTop, t0 = performance.now(); let stop = false;
    const halt = () => { stop = true; }; for (const k of ['wheel', 'touchstart', 'keydown']) el.addEventListener(k, halt, { once: true, passive: true });
    const f = now => { if (stop) return; const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; scrollTo(from + (to - from) * e); if (k < 1) s.raf = requestAnimationFrame(f); }; s.raf = requestAnimationFrame(f);
  }
  const leave = () => { const el = sc.current, end = el.scrollHeight - el.clientHeight; glide(end, 700 + 900 * (1 - el.scrollTop / end)); };
  useEffect(() => {
    if (!open) return;
    const k = e => { if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[role="dialog"][data-state="open"]')) return; e.preventDefault(); leave(); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [open]);

  return html`<div ref=${root} className=${'intro' + (flat ? ' is-flat' : '') + (live ? ' is-live' : '')} data-open=${open || undefined} inert=${open ? undefined : ''} aria-hidden=${open ? undefined : 'true'}>
      ${!flat && html`<div className="intro-stage" ref=${host} aria-hidden="true"></div><${Motes} className="intro-air" kind=${page} amount=${0.8} on=${open} /><p className="intro-name" aria-hidden="true">Vaidant Tyagi</p>`}
      <section className="intro-scroll" ref=${sc} tabIndex=${-1} aria-label="Intro">
        <div ref=${inner} className="intro-in" style=${flat ? undefined : { height: `calc(${TRAVEL + 1} * 100dvh)` }}>
          <p className="sr-only">${INTRO_TEXT}</p>
          ${flat && html`<${Flat} />`}
        </div>
      </section>
      <p className="intro-cue" ref=${cue} aria-hidden="true">Scroll to turn the page</p>
    </div>
    <${ScrollBar} scroller=${sc} content=${inner} lenis=${lenis} on=${open} z=${6} />`;
}
