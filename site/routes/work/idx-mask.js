// Effect 1, "video text mask": the big "Work" title is a set of windows onto his project images,
// which pan slowly behind the letters like footage. Each letter (SplitText, GSAP) is clipped with
// background-clip:text; every letter shares one long strip of the eight cover images, offset by
// its own position so the strip reads as one continuous picture across the word.
// A second copy of the word sits behind in the project's ink, slightly out of register (the riso
// two-ink look the rest of Work uses). The real h1 text stays for screen readers.
// The pan pauses off screen, when the tab hides or the route is covered; static under reduced motion.
import { html, useRef, useLayoutEffect, useEffect, RM, img, useRouteActive } from '../../core.js';
import { gsap, SplitText } from '../../vendor/gsap.js';
import { SCENES, WORKS } from './util.js';

// The strip order: alternate bright and dark covers so every letter always holds some colour.
const ORDER = ['c2c', 'ocsd', 'zod', 'dsp', 'screen', 'ocs', 'acm', 'logs'];
const STRIP = ORDER.map(id => SCENES.find(s => s.id === id)).filter(Boolean).map(s => ({ url: img(s.key), ar: WORKS[s.key].w / WORKS[s.key].h2 }));

function mount(h1, inkEl, vidEl, delay) {
  let sInk = null, sVid = null, tws = [];
  try {
    sInk = SplitText.create(inkEl, { type: 'chars', charsClass: 'wk-hm-c', aria: 'none' });
    sVid = SplitText.create(vidEl, { type: 'chars', charsClass: 'wk-hm-c', aria: 'none' });
  } catch { sInk = sVid = null; }
  const vchars = sVid?.chars?.length ? sVid.chars : [vidEl];
  const ichars = sInk?.chars?.length ? sInk.chars : [inkEl];

  // every letter: the same image layers, shifted by the letter's own offset (--cx, --cy)
  vidEl.style.setProperty('--hm-img', STRIP.map(i => `url("${i.url}")`).join(', '));
  const pos = STRIP.map((_, j) => `calc(var(--x${j}) - var(--cx)) calc(var(--hy) - var(--cy))`).join(', ');
  vchars.forEach(c => { c.classList.add('wk-hm-v'); c.style.backgroundPosition = pos; });
  h1.classList.add('is-masked');

  let H = 0, L = 0, offs = [], wmax = 0, boxH = 0, boxW = 0, pan = 0, t0 = 0, raf = 0, last = 0;
  let inView = true, active = true, dead = false;

  function measure() {
    boxH = vidEl.offsetHeight; boxW = vidEl.offsetWidth; if (!boxH) return;
    H = Math.round(boxH * 2.4);
    const ws = STRIP.map(i => Math.round(H * i.ar));
    offs = []; let acc = 0; ws.forEach(w => { offs.push(acc); acc += w; });
    L = acc; wmax = Math.max(...ws);
    if (L - wmax < boxW) { H = Math.ceil(H * (boxW + wmax) / (L - wmax)); return measure(); } // never a gap in the window
    vidEl.style.setProperty('--hm-size', ws.map(w => `${w}px ${H}px`).join(', '));
    vchars.forEach(c => { c.style.setProperty('--cx', (c === vidEl ? 0 : c.offsetLeft) + 'px'); c.style.setProperty('--cy', (c === vidEl ? 0 : c.offsetTop) + 'px'); });
    paint(t0);
  }
  function paint(t) {
    if (!L) return;
    const mod = (a, n) => ((a % n) + n) % n;
    for (let j = 0; j < offs.length; j++) vidEl.style.setProperty('--x' + j, (mod(offs[j] - pan + wmax, L) - wmax).toFixed(1) + 'px');
    const slack = H - boxH;
    vidEl.style.setProperty('--hy', (-slack / 2 + Math.sin(t * 0.00021) * slack * 0.42).toFixed(1) + 'px');
  }
  // slow drift: about a tenth of the title's height per second
  const tick = now => {
    raf = 0; if (dead) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t0 += dt * 1000;
    pan += dt * Math.max(8, boxH * 0.11);
    paint(t0); raf = requestAnimationFrame(tick);
  };
  const run = () => {
    const on = !RM && inView && active && !document.hidden;
    if (on && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const ro = new ResizeObserver(() => measure()); ro.observe(vidEl);
  const io = new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; run(); });
  io.observe(h1);
  document.addEventListener('visibilitychange', run);
  document.fonts?.ready?.then(() => { if (!dead) measure(); });
  measure(); run();

  // the letters land the way the other Work titles do; the ink settles into register last
  if (!RM && sVid) {
    const n = vchars.length, each = Math.min(0.03, 0.18 / Math.max(1, n));
    const from = { yPercent: 62, rotate: i => (i % 2 ? 7 : -5), opacity: 0 }, to = { yPercent: 0, rotate: 0, opacity: 1, duration: 0.3, ease: 'power3.out', stagger: each, delay };
    tws.push(gsap.fromTo(vchars, from, to));
    tws.push(gsap.fromTo(ichars, { ...from, '--mx': '0.1em', '--my': '-0.07em' }, { ...to, '--mx': '0.035em', '--my': '0.025em', duration: 0.42 }));
  }
  return {
    setActive(on) { active = on; run(); },
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', run);
      tws.forEach(t => t.kill()); h1.classList.remove('is-masked');
      try { sVid?.revert(); sInk?.revert(); } catch { /* gone */ }
    },
  };
}

/** The Work h1. titleRef gets the h1 (the shell focuses it on arrival). */
export function TitleMask({ text = 'Work', delay = 0, titleRef }) {
  const h = useRef(null), ink = useRef(null), vid = useRef(null), ctl = useRef(null);
  const active = useRouteActive?.() ?? true;
  useLayoutEffect(() => {
    if (titleRef) titleRef.current = h.current;
    ctl.current = mount(h.current, ink.current, vid.current, delay);
    return () => { ctl.current?.dispose(); ctl.current = null; };
  }, []);
  useEffect(() => { ctl.current?.setActive(active !== false); }, [active]);
  return html`<h1 className="wk-h wk-hm" ref=${h} tabIndex="-1">
    <span className="vh">${text}</span>
    <span className="wk-hm-l wk-hm-ink" ref=${ink} aria-hidden="true">${text}</span>
    <span className="wk-hm-l wk-hm-vid" ref=${vid} aria-hidden="true">${text}</span>
  </h1>`;
}
