// The shell: router, route layers and transitions, status bar, dock, command menu, lightbox, toasts.
//
// Layers: home is mounted once visited and stays mounted underneath; while another route covers it, it is hidden
// (visibility: hidden, inert) and its RouteCtx.active is false so its R3F loop can pause instead of re-initialising.
// Every other route renders in its own full-screen scroll container (.route) stacked above. A new route grows out of
// whatever opened it (clip-path from that element's rect, 420ms), or fades if nothing did. Going home shrinks the route
// back into the element that opened it. Moves are interruptible: a layer that is leaving can be called back mid-way and
// animates from where it is. Leaving layers take no input.
import {
  html, React, createRoot, useRoute, useState, useEffect, useRef, useLayoutEffect, useMemo, lazy, Suspense, motion, MotionConfig,
  RouteCtx, takeOrigin, RM, DATA, go,
} from './core.js';
import { ScrollBar } from './ui/scrollbar.js';
import { Intro, wantsIntro } from './ui/intro.js';
import { StatusBar } from './ui/statusbar.js';
import { Dock } from './ui/dock.js';
import { CommandMenu } from './ui/command-menu.js';
import { Lightbox } from './ui/lightbox.js';
import { Toaster } from './ui/toast.js';
import { TooltipProvider } from './ui/tooltip.js';
import { buttonVariants } from './ui/button.js';
import { toggleVariants } from './ui/toggle-group.js';
import { useLenis } from './lib/lenis.js';
import { BlueprintHost, useBlueprintOn } from './ui/page-tools.js';
import * as uiDialog from './ui/dialog.js';
import * as uiCommand from './ui/command.js';
import * as uiTooltip from './ui/tooltip.js';
import * as uiTabs from './ui/tabs.js';
import * as uiSlider from './ui/slider.js';
import * as uiToggle from './ui/toggle-group.js';
import * as uiLightbox from './ui/lightbox.js';
import * as uiCopy from './ui/copy-button.js';

const LOAD = {
  home: () => import('./routes/home.js'),
  work: () => import('./routes/work.js'),
  about: () => import('./routes/about.js'),
  contact: () => import('./routes/contact.js'),
};
const LAZY = Object.fromEntries(Object.entries(LOAD).map(([k, f]) => [k, lazy(f)]));
const prefetched = new Set();
const prefetch = base => { if (!LOAD[base] || prefetched.has(base)) return; prefetched.add(base); LOAD[base]().catch(() => prefetched.delete(base)); };

const norm = r => (LOAD[r.base] ? r : { base: 'home', param: null, hash: '' });
const LABEL = { home: '', work: 'Work', about: 'About', contact: 'Contact' };
// Pages that are dark worlds in either appearance (tokens.css pins their layers); the status bar takes their tone,
// the way an iOS status bar takes the style of the content under it. The dock and menus follow the appearance.
const DARK_WORLD = new Set(['home', 'work', 'contact']);
function placeOf(r) {
  if (r.base === 'work' && r.param) { const s = DATA.scenes.find(s => s.id === r.param); if (s) return 'Work / ' + s.nav; }
  return LABEL[r.base] ?? '';
}

// ---- what opened the move: the clicked or key-pressed element, if it happened just now ----
let act = { el: null, t: -1e9 };
const actEl = t => t?.closest?.('a,button,[role="button"],[role="link"],[tabindex],[data-origin]') || t;
addEventListener('click', e => { act = { el: actEl(e.target), t: performance.now() }; }, true);
addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') act = { el: document.activeElement, t: performance.now() }; }, true);

function rectOf(el) {
  if (!el?.isConnected || !el.getBoundingClientRect) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null;
  if (r.width * r.height > innerWidth * innerHeight * 0.7) return null;   // nearly full screen: a fade reads better
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}
function readIntent() {
  const fresh = performance.now() - act.t < 1500;
  const o = takeOrigin();
  const origin = fresh ? (o ? { left: o.left, top: o.top, right: o.right, bottom: o.bottom } : rectOf(act.el)) : null;
  const ae = document.activeElement;
  const opener = fresh && act.el?.isConnected ? act.el : (ae && ae !== document.body ? ae : null);
  return { origin, opener };
}

// ---- Tailwind warm-up: the classes the ui/ parts use, so a dialog's first open is never unstyled ----
function twClasses() {
  const s = new Set();
  const grab = f => String(f?.render || f).replace(/(["'])((?:(?!\1)[^\\\n]){3,400})\1/g, (_, q, str) => { if (/[-:\[]/.test(str) && !/\$\{|<[a-zA-Z\/]/.test(str)) s.add(str); });
  for (const m of [uiDialog, uiCommand, uiTooltip, uiTabs, uiSlider, uiToggle, uiLightbox, uiCopy]) for (const v of Object.values(m)) if (typeof v === 'function' || v?.render) grab(v);
  for (const variant of ['default', 'ghost', 'outline', 'gold']) for (const size of ['sm', 'md', 'lg', 'icon']) s.add(buttonVariants({ variant, size }));
  for (const variant of ['default', 'outline']) for (const size of ['sm', 'md', 'lg']) s.add(toggleVariants({ variant, size }));
  return [...s].join(' ');
}

// ---- error boundary: one broken route never takes the shell down ----
class Boundary extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err) { console.error(`[route ${this.props.name}]`, err); }
  render() {
    if (!this.state.err) return this.props.children;
    return html`<main className="route-fallback">
      <h1>This page didn’t load</h1>
      <p>Something on it broke. Everything else on the site still works.</p>
      <a href="#" onClick=${e => { e.preventDefault(); go('home', e.currentTarget); }}>Back to the home screen</a>
    </main>`;
  }
}

const EASE = [0.2, 0.8, 0.2, 1], EASE_IN = [0.4, 0, 0.2, 1];
const FULL = 'inset(0px 0px 0px 0px round 0px)';
const clipTo = r => `inset(${r.top}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${r.left}px round 22px)`;

function focusH1(root) {
  const h = root?.querySelector('h1');
  if (!h) return false;
  if (!h.hasAttribute('tabindex')) h.tabIndex = -1;
  h.focus({ preventScroll: true });
  return true;
}

function Layer({ l, top, onEntered, onGone }) {
  const ref = useRef(null), inner = useRef(null);
  const phase = useRef(l.phase); phase.current = l.phase;
  const active = l.phase === 'in';
  const lenis = useLenis(ref, { content: inner, active: active && top });
  const C = LAZY[l.base];

  // focus the new route's h1 once its module has rendered
  useEffect(() => {
    if (l.phase !== 'in' || l.first) return;
    let raf; const t0 = performance.now(), start = document.activeElement;
    // keep looking for the h1 while the module loads, unless the person has moved focus somewhere themselves
    const tryIt = () => {
      const a = document.activeElement;
      if (a !== start && a !== document.body && !ref.current?.contains(a)) return;
      if (!focusH1(ref.current) && performance.now() - t0 < 8000) raf = requestAnimationFrame(tryIt);
    };
    raf = requestAnimationFrame(tryIt);
    return () => cancelAnimationFrame(raf);
  }, [l.phase, l.seq]);
  // mark the layer as fully in after its grow, even if Motion's completion callback was skipped by an interruption
  useEffect(() => {
    if (l.phase !== 'in') return;
    const t = setTimeout(() => onEntered(l.key), RM ? 160 : 470);
    return () => clearTimeout(t);
  }, [l.phase, l.seq]);
  // a param change inside the same route (work to a case): if focus got lost on the way, put it on the h1
  const firstParam = useRef(true);
  useEffect(() => {
    if (firstParam.current) { firstParam.current = false; return; }
    const t = setTimeout(() => { const a = document.activeElement; if (!a || a === document.body || !a.isConnected) focusH1(ref.current); }, 480);
    return () => clearTimeout(t);
  }, [l.param]);

  const ctx = useMemo(() => ({ base: l.base, param: l.param, active, scroller: ref, lenis }), [l.base, l.param, active, lenis]);

  let initial = false;
  if (!l.first && !l.revived) initial = RM ? { opacity: 0, clipPath: FULL } : l.origin ? { opacity: 1, clipPath: clipTo(l.origin) } : { opacity: 0, clipPath: FULL };
  let animate;
  if (l.phase === 'in') animate = { opacity: 1, clipPath: FULL, transition: RM ? { duration: 0.12 } : l.origin ? { duration: 0.42, ease: EASE } : { duration: 0.22, ease: EASE } };
  else if (l.to === 'route') animate = { opacity: 0, transition: { duration: 0.08, delay: RM ? 0.1 : 0.4 } };
  else if (l.back && !RM) animate = { clipPath: clipTo(l.back), opacity: 0, transition: { clipPath: { duration: 0.36, ease: EASE_IN }, opacity: { duration: 0.14, delay: 0.24 } } };
  else animate = { opacity: 0, transition: { duration: RM ? 0.12 : 0.22 } };

  return html`<${React.Fragment}><${motion.div} ref=${ref} className="route route-layer" data-route=${l.base} data-phase=${l.phase}
      style=${{ zIndex: 10 + l.seq }} tabIndex=${-1} inert=${active ? undefined : ''} aria-hidden=${active ? undefined : 'true'}
      initial=${initial} animate=${animate}
      onAnimationComplete=${() => { if (phase.current === 'in') onEntered(l.key); else onGone(l.key); }}>
    <div className="route-in" ref=${inner}>
      <${RouteCtx.Provider} value=${ctx}>
        <${Boundary} name=${l.base} key=${l.base}>
          <${Suspense} fallback=${null}><${C} param=${l.param} /><//>
        <//>
      <//>
    </div>
  <//>
  <${ScrollBar} scroller=${ref} content=${inner} lenis=${lenis} on=${active && (l.entered || l.first)} z=${10 + l.seq} /><//>`;
}

// intro: the intro is over it (no input, and only what the intro hands over shows). wait: hold the heavy field back.
function HomeLayer({ active, covered, intro, wait, elRef, onUp }) {
  const ref = elRef;
  const ctx = useMemo(() => ({ base: 'home', param: null, active, intro, wait, scroller: ref, lenis: null }), [active, intro, wait]);
  const C = LAZY.home;
  return html`<div ref=${ref} className="route route-home" data-route="home" data-intro=${intro ? '' : undefined} style=${covered ? { visibility: 'hidden' } : undefined} onWheel=${onUp}
      inert=${active && !intro ? undefined : ''} aria-hidden=${active && !intro ? undefined : 'true'}>
    <${RouteCtx.Provider} value=${ctx}>
      <${Boundary} name="home"><${Suspense} fallback=${null}><${C} param=${null} /><//><//>
    <//>
  </div>`;
}

function App() {
  const route = norm(useRoute());
  const seq = useRef(1);
  const [homeOn, setHomeOn] = useState(route.base === 'home');
  const [layers, setLayers] = useState(() => route.base === 'home' ? []
    : [{ key: route.base + ':1', base: route.base, param: route.param, seq: 1, phase: 'in', first: true, entered: true, origin: null, opener: null }]);
  // the intro: 'on' over the home page, 'parked' once it has played (scrolling up on the home page brings it back), 'off'
  const [intro, setIntro] = useState(() => (route.base === 'home' && wantsIntro() ? 'on' : 'off'));
  const [introAt, setIntroAt] = useState(0), [wait, setWait] = useState(intro === 'on');
  const homeEl = useRef(null), up = useRef(0), playing = intro === 'on' && route.base === 'home';
  useEffect(() => { if (route.base !== 'home' && intro !== 'off') { setIntro('off'); setWait(false); homeEl.current?.style.removeProperty('--home-in'); } }, [route.base]);
  useLayoutEffect(() => { const d = document.documentElement; if (playing && introAt < 2) d.dataset.intro = 'on'; else delete d.dataset.intro; }, [playing, introAt]);
  const onUp = e => {
    if (intro !== 'parked') return;
    up.current = e.deltaY < 0 ? up.current + e.deltaY : 0;
    if (up.current < -60) { up.current = 0; setIntro('on'); }
  };
  const [tw] = useState(twClasses);
  const blueprint = useBlueprintOn();   // the status bar takes its light ink over the blue
  const prev = useRef(route);

  useLayoutEffect(() => {
    const p = prev.current; prev.current = route;
    if (p.base === route.base && p.param === route.param) return;
    if (p.base === route.base) { setLayers(ls => ls.map(l => (l.base === route.base && l.phase === 'in' ? { ...l, param: route.param } : l))); return; }
    const { origin, opener } = readIntent();
    if (route.base === 'home') setHomeOn(true);
    setLayers(ls => {
      const toHome = route.base === 'home';
      let out = ls.map(l => {
        if (l.phase !== 'in') return l;
        if (!toHome) return { ...l, phase: 'out', to: 'route' };
        const o = l.opener && l.opener.isConnected && !l.opener.closest('.route-layer') ? l.opener : null;
        return { ...l, phase: 'out', to: 'home', back: rectOf(o) };
      });
      if (toHome) return out;
      const was = out.find(l => l.base === route.base);
      const s = ++seq.current;
      if (was) return out.map(l => (l === was ? { ...l, phase: 'in', param: route.param, revived: true, seq: s, to: null } : l));
      return [...out, { key: route.base + ':' + s, base: route.base, param: route.param, seq: s, phase: 'in', entered: false, origin, opener }];
    });
  }, [route.base, route.param]);

  // focus back to what opened the route when we return home
  const lastOpener = useRef(null);
  useEffect(() => { const top = layers.filter(l => l.phase === 'in').at(-1); if (top) lastOpener.current = top.opener; }, [layers]);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    if (route.base !== 'home') return;
    const a = document.activeElement, o = lastOpener.current;
    if (a && a !== document.body && a.isConnected && !a.closest('.route-layer')) return;
    const t = o && o.isConnected && !o.closest('.route-layer') ? o : document.querySelector('.dock .dk[data-id="home"]');
    t?.focus({ preventScroll: true });
  }, [route.base]);

  // title + place
  const place = placeOf(route);
  useEffect(() => { document.title = place ? `${place}, Vaidant Tyagi` : 'Vaidant Tyagi, design portfolio'; }, [place]);

  // Escape walks back toward home: a case goes to Work, anything else goes home. Dialogs and routes that
  // handle Escape themselves call preventDefault, and fields keep their Escape.
  useEffect(() => {
    const k = e => {
      if (e.key !== 'Escape' || (e.defaultPrevented && !e.__tooltip) || e.isComposing) return;
      if (document.querySelector('[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"]')) return;
      const t = e.target; if (t?.closest?.('input,textarea,select,[contenteditable="true"]')) return;
      const r = prev.current; if (r.base === 'home') return;
      go(r.base === 'work' && r.param ? 'work' : 'home');
    };
    // keyboard scrolling with nothing focused (after a click on plain text, or on first load): hand focus to the
    // open route's scroll container so PageDown, Space and arrows scroll it
    const SCROLL = new Set(['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End', ' ']);
    const s = e => {
      if (!SCROLL.has(e.key) || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const a = document.activeElement; if (a && a !== document.body) return;
      const top = [...document.querySelectorAll('.route-layer[data-phase="in"]')].sort((x, y) => (+y.style.zIndex || 0) - (+x.style.zIndex || 0))[0];
      if (top) top.focus({ preventScroll: true });
    };
    addEventListener('keydown', k);
    addEventListener('keydown', s, true);
    return () => { removeEventListener('keydown', k); removeEventListener('keydown', s, true); };
  }, []);

  const onEntered = key => setLayers(ls => ls.map(l => (l.key === key && l.phase === 'in' && !l.entered ? { ...l, entered: true } : l)));
  const onGone = key => setLayers(ls => ls.filter(l => !(l.key === key && l.phase === 'out')));
  const covered = layers.some(l => l.phase === 'in' && (l.entered || l.first));
  const topKey = layers.filter(l => l.phase === 'in').at(-1)?.key;

  return html`<${MotionConfig} reducedMotion="user">
    <${TooltipProvider}>
      <a className="skip sq" href="#work" onClick=${e => { e.preventDefault(); go('work', e.currentTarget); }}>Skip to the work</a>
      <${StatusBar} place=${place} base=${route.base} onIntent=${prefetch} over=${route.base !== 'home' || (playing && introAt < 2)} tone=${blueprint ? 'dark' : playing ? 'dark' : DARK_WORLD.has(route.base) ? 'dark' : undefined} />
      <div className="stage">
        ${homeOn && html`<${HomeLayer} active=${route.base === 'home' && (!playing || introAt > 0)} covered=${covered && route.base !== 'home'} intro=${playing} wait=${wait && introAt < 1} elRef=${homeEl} onUp=${onUp} />`}
        ${intro !== 'off' && html`<${Intro} open=${playing} home=${() => homeEl.current} onPhase=${setIntroAt} onReady=${() => setWait(false)} onDone=${() => { setIntro('parked'); setWait(false); }} />`}
        ${layers.map(l => html`<${Layer} key=${l.key} l=${l} top=${l.key === topKey} onEntered=${onEntered} onGone=${onGone} />`)}
      </div>
      <${Dock} base=${route.base} onIntent=${it => prefetch(it.hash)} />
      <${BlueprintHost} routeKey=${route.base + '-' + (route.param || '')} name=${place.split(' / ').at(-1)} />
      <${CommandMenu} />
      <${Lightbox} />
      <${Toaster} />
      <div hidden aria-hidden="true" className=${tw}></div>
    <//>
  <//>`;
}

createRoot(document.getElementById('root')).render(html`<${App} />`);
