// Contact (#contact): the one page in gold on navy, so it stands out from the rest of the site (Von Restorff).
// A full-bleed gradient band, the headline, then three rows (email, phone, LinkedIn). Each row shows the address
// itself in big type (mailto and tel links fail for many people, so the text is always there to read and copy).
// Desktop: Copy and Write/Call/Open buttons on each row. Touch: swipe a row left to uncover them.
// Copy goes through APP.copy (which toasts); the tick draws in with Anime.js. The plinth footer is the finale.
import { html, useRef, useEffect, useState, useLayoutEffect, CONTACT, APP, RM, ensureCss, go, useRouteCtx, haptic } from '../core.js';
import './work/feel.js'; // shared touches: symbol replace and rolling-number styles
import { Button } from '../ui/button.js';
import { Field, useScroller } from './about/kit.js';
import { Footer } from './about/footer.js';
import { Elastic } from './about/elastic.js';

ensureCss('about.css');

// fallback colours if the "contact" preset isn't there: midnight navy into gold, as a silk (getgradients Silk)
const NAVY_GOLD = ['oklch(0.13 0.03 268)', 'oklch(0.24 0.07 268)', 'oklch(0.42 0.11 275)', 'oklch(0.72 0.14 70)', 'oklch(0.9 0.12 88)'];
const NAVY_GOLD_CSS = `linear-gradient(in oklch 115deg, ${NAVY_GOLD[0]}, ${NAVY_GOLD[1]} 35%, ${NAVY_GOLD[2]} 60%, ${NAVY_GOLD[3]} 85%, ${NAVY_GOLD[4]})`;
const GRAD = { preset: 'contact', colors: NAVY_GOLD, kind: 'silk', params: { folds: 1.3, foldAngle: 22, sheen: 0.35 }, fallback: NAVY_GOLD_CSS };

const ROWS = [
  { k: 'Email', v: CONTACT.email, copy: CONTACT.email, href: 'mailto:' + CONTACT.email, open: 'Write', toast: 'Email address copied', split: true },
  { k: 'Phone', v: CONTACT.phone, copy: CONTACT.phone, href: 'tel:' + CONTACT.tel, open: 'Call', toast: 'Phone number copied' },
  { k: 'LinkedIn', v: CONTACT.linkedinName, copy: CONTACT.linkedin, href: CONTACT.linkedin, open: 'Open', toast: 'LinkedIn address copied', ext: true }
];
let anime = null;
const loadAnime = () => anime ||= import('../vendor/anime.js');

function CopyBtn({ row }) {
  const [done, setDone] = useState(false);
  const path = useRef(null), t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  const onClick = async () => {
    const ok = await APP.copy(row.copy, row.toast);
    if (!ok) return;
    haptic('success');
    setDone(true); clearTimeout(t.current); t.current = setTimeout(() => setDone(false), 1800);
  };
  // the tick draws in (Anime.js, tool 20); reduced motion just shows it
  useLayoutEffect(() => {
    const p = path.current; if (!p || !done) return;
    if (RM) { p.style.strokeDashoffset = '0'; return; }
    let a;
    loadAnime().then(({ animate, createDrawable }) => { a = animate(createDrawable(p), { draw: ['0 0', '0 1'], duration: 280, delay: 30, ease: 'outCubic' }); }).catch(() => { p.style.strokeDashoffset = '0'; });
    return () => a?.revert?.();
  }, [done]);
  return html`<${Button} variant="outline" size="md" className=${'ct-b ct-copy' + (done ? ' is-done' : '')} onClick=${onClick} aria-label=${'Copy ' + row.k.toLowerCase() + (row.k === 'Phone' ? ' number' : ' address')}>
    <span className="ct-ic xsym is-ic" aria-hidden="true">
      <svg className="ct-copyic" viewBox="0 0 24 24" data-out=${done ? '' : undefined}><rect x="8.5" y="8.5" width="11" height="11" rx="2.6" /><path d="M15.5 8.5V6.6a2.1 2.1 0 00-2.1-2.1H6.6a2.1 2.1 0 00-2.1 2.1v6.8a2.1 2.1 0 002.1 2.1h1.9" /></svg>
      <svg className="ct-tick" viewBox="0 0 24 24" data-out=${done ? undefined : ''}><path ref=${path} d="M5 12.6l4.4 4.4L19 7.4" pathLength="1" /></svg>
    </span>
    <span className="ct-bl"><span className="ct-l0">Copy</span><span className="ct-l1" aria-hidden="true">Copied</span></span>
  <//>`;
}

function Row({ row, fit }) {
  const li = useRef(null), main = useRef(null), acts = useRef(null);
  const [open, setOpen] = useState(false);
  // touch: swipe the row left to uncover the actions underneath (rubber-banded past both edges)
  useEffect(() => {
    const el = li.current, m = main.current; let s = null, moved = false;
    const down = e => { if (e.pointerType !== 'touch') return; s = { x: e.clientX, y: e.clientY, aw: acts.current.offsetWidth, o: el.classList.contains('is-open') }; moved = false; };
    const move = e => {
      if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!moved) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; } if (Math.abs(dx) < 8) return; moved = true; el.classList.add('is-drag'); try { m.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } }
      let x = (s.o ? -s.aw : 0) + dx;
      if (x > 0) x = 18 * (1 - Math.exp(-x / 60));
      if (x < -s.aw) x = -s.aw - 30 * (1 - Math.exp((x + s.aw) / 80));
      el.style.setProperty('--sx', x + 'px'); el.style.setProperty('--sp', Math.min(1, Math.max(0, -x / s.aw)));
    };
    const up = () => {
      if (!s) return; const was = s; s = null; el.classList.remove('is-drag');
      if (!moved) return;
      const x = parseFloat(el.style.getPropertyValue('--sx')) || 0;
      setOpen(x < -was.aw * (was.o ? 0.65 : 0.35)); el.style.removeProperty('--sx'); el.style.removeProperty('--sp');
    };
    const click = e => { if (moved) { e.preventDefault(); moved = false; } else if (el.classList.contains('is-open')) { e.preventDefault(); setOpen(false); } };
    const outside = e => { if (!el.contains(e.target)) setOpen(false); };
    m.addEventListener('pointerdown', down); m.addEventListener('pointermove', move); m.addEventListener('pointerup', up); m.addEventListener('pointercancel', up); m.addEventListener('click', click);
    document.addEventListener('pointerdown', outside, { passive: true });
    return () => { m.removeEventListener('pointerdown', down); m.removeEventListener('pointermove', move); m.removeEventListener('pointerup', up); m.removeEventListener('pointercancel', up); m.removeEventListener('click', click); document.removeEventListener('pointerdown', outside); };
  }, []);
  const ext = row.ext ? { target: '_blank', rel: 'noopener' } : {};
  const value = row.split ? row.v.split('@').map((x, i) => html`<span key=${i}>${i ? '@' : ''}${x}</span>`) : row.v;
  return html`<li className=${'ct-row' + (open ? ' is-open' : '')} ref=${li}>
    <a className="ct-main" ref=${main} href=${row.href} ...${ext} aria-label=${row.k + ': ' + row.v}>
      <span className="ct-k">${row.k}</span>
      <span className="ct-v" translate="no" data-fit=${fit}>${value}</span>
    </a>
    <div className="ct-acts" ref=${acts}>
      <${CopyBtn} row=${row} />
      <${Button} asChild variant="gold" size="md" className="ct-b ct-open"><a href=${row.href} ...${ext} aria-label=${row.open + ': ' + row.v}>${row.open}</a><//>
    </div>
  </li>`;
}

// big type, as big as each row allows; a long address breaks at the @ instead of shrinking past readable
function fitRows(list) {
  list.querySelectorAll('.ct-row').forEach(row => {
    const v = row.querySelector('.ct-v'), main = row.querySelector('.ct-main');
    const cs = getComputedStyle(main), avail = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (avail <= 0) return;
    const measure = () => { v.style.fontSize = '100px'; v.classList.add('is-measure'); const parts = v.classList.contains('is-2') ? [...v.children] : [v]; const w = Math.max(...parts.map(x => x.scrollWidth)) || 1; v.classList.remove('is-measure'); return Math.min(104, Math.floor(100 * avail / w)); };
    v.classList.remove('is-2');
    let fs = measure();
    if (fs < 38 && v.children.length > 1) { v.classList.add('is-2'); fs = measure(); }
    v.style.fontSize = Math.max(22, fs) + 'px';
  });
}

// The finale: a sphere of pixels with my project pictures inside (routes/about/storm.js, three.js).
// Its code loads only once the section comes near the screen; the engine is disposed on unmount.
function Storm() {
  const sec = useRef(null), host = useRef(null), eng = useRef(null);
  const [on, setOn] = useState(false), [ready, setReady] = useState(false);
  const ctx = useRouteCtx?.() || {};
  useEffect(() => {
    const el = sec.current; if (!el) return;
    let dead = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || eng.current) return;
      io.disconnect();
      import('./about/storm.js').then(({ mountStorm }) => {
        if (dead || !host.current) return;
        const phone = matchMedia('(max-width: 700px)').matches;
        eng.current = mountStorm(host.current, { phone, onPress: setOn });
        setReady(true);
      }).catch(() => { });
    }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => { dead = true; io.disconnect(); eng.current?.dispose(); eng.current = null; };
  }, []);
  useEffect(() => { eng.current?.setActive?.(ctx.active !== false); }, [ctx.active, ready]);
  return html`<section className=${'ct-storm' + (on ? ' is-on' : '')} ref=${sec} aria-labelledby="ct-storm-h">
    <div className="ct-storm-t">
      <h2 id="ct-storm-h" className="ct-storm-h">Every pixel in this sphere comes from my work.</h2>
      <p className="ct-storm-p"><span className="ab-hf">Press and hold the sphere and it bursts into a storm of pixels. Let go and it pulls itself back together.</span><span className="ab-ht">Tap the sphere and it bursts into a storm of pixels, then pulls itself back together.</span></p>
    </div>
    <div className=${'ct-orb' + (ready ? ' is-ready' : '')} ref=${host} role="button" tabIndex="0" aria-pressed=${on}
      aria-label="A sphere of pixels with my project pictures inside. Press to scatter it."></div>
  </section>`;
}

export default function Contact() {
  const root = useRef(null), list = useRef(null);
  useScroller(root);
  useEffect(() => {
    const l = list.current; if (!l) return;
    const run = () => fitRows(l);
    run(); document.fonts?.ready.then(run);
    const ro = new ResizeObserver(run); ro.observe(l);
    l.querySelectorAll('.ct-main').forEach(m => ro.observe(m)); // the reader's text size changes the actions' width, not the list's
    return () => ro.disconnect();
  }, []);
  return html`<div className="r-contact tone-dark" ref=${root}>
    <div className="ct-band"><${Field} ...${GRAD} /></div>
    <section className="ct">
      <${Elastic} className="ct-h" text="Email me, call me, or find me on LinkedIn." base=${{ wdth: 70, wght: 860 }} />
      <p className="ct-sub">I’m looking for a design or product internship.
        <span className="ct-tip ab-hf"> Copy any of these with its button.</span><span className="ct-tip ab-ht"> Swipe a row left to copy it, or tap it to open it.</span></p>
      <ul className="ct-rows" ref=${list}>${ROWS.map(r => html`<${Row} key=${r.k} row=${r} />`)}</ul>
    </section>
    <${Storm} />
    <${Footer} grad=${GRAD} />
  </div>`;
}
