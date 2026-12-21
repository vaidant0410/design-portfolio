// Shared pieces for Notes and References: riso headings, links that know the router, the copy button
// with a blurred icon swap (rule 7), an on-screen hook and the Magic UI marquee.
import { html, useState, useEffect, useRef, useCallback, motion, AnimatePresence, go, APP, RM, useRoute, useRouteCtx } from '../../core.js';
import { PLACE } from './data.js';

/* ---------- Riso heading: two passes of ink, slightly out of register ---------- */
export function Riso({ as = 'h2', text, id, className = '' }) {
  const T = as;
  return html`<${T} id=${id} className=${'nt-riso ' + className}><span className="nt-k">${text}</span><span className="nt-p" aria-hidden="true">${text}</span><//>`;
}

/* ---------- Same-page anchors that survive a route change ---------- */
let pending = null, lenisNow = null;
export const scrollToAnchor = id => {
  const el = document.getElementById('nt-' + id);
  if (!el) return false;
  const off = -((parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar-h')) || 44) + 12);
  if (lenisNow?.scrollTo && !RM) lenisNow.scrollTo(el, { offset: off, duration: 0.9 });
  else el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
  return true;
};
/** Call once in a route: scrolls to an anchor that a link on the other page asked for. */
export function usePendingAnchor(route) {
  const { lenis } = useRouteCtx();
  useEffect(() => { lenisNow = lenis; return () => { if (lenisNow === lenis) lenisNow = null; }; }, [lenis]);
  useEffect(() => {
    if (!pending || pending.route !== route) return;
    const id = pending.id; pending = null;
    const t = setTimeout(() => scrollToAnchor(id), 60);
    return () => clearTimeout(t);
  }, []);
}

/** Open the shell's command menu: APP.command() if the shell gives one, else the keyboard shortcut it listens for. */
export function openCommand() {
  if (typeof APP.command === 'function') return APP.command();
  if (typeof APP.openCommand === 'function') return APP.openCommand();
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const ev = new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', metaKey: mac, ctrlKey: !mac, bubbles: true });
  document.dispatchEvent(ev);
}
/** Move focus to the dock so a keyboard user lands on it; the shell marks it with [data-dock] or .dock. */
export function focusDock() {
  const el = document.querySelector('[data-dock] a, [data-dock] button, .dock a, .dock button, nav[aria-label*="ock" i] a, nav[aria-label*="ock" i] button');
  if (el) el.focus(); else APP.toast?.('The dock sits at the bottom of every page');
}

/**
 * A link to a place on the site. target: 'home' | 'work-zod' | 'film/' | 'notes:halftone' (route plus anchor)
 * | '@dock' | '@command' | '@lib' (handled by onSpecial).
 */
export function Place({ target, label, className = 'nt-go', onSpecial }) {
  const route = useRoute();
  const text = label || PLACE[target] || target;
  if (target === 'film/' || target.startsWith('film/')) return html`<a className=${className} href=${target}>${text}</a>`;
  if (target[0] === '@') {
    const on = e => { if (target === '@dock') focusDock(); else if (target === '@command') openCommand(); else onSpecial?.(target, e); };
    return html`<button type="button" className=${className + ' nt-linkbtn'} onClick=${on}>${text}</button>`;
  }
  const [base, anchor] = target.split(':');
  const onClick = e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const here = (route.hash || 'home') === base || (route.base === base && !route.param);
    if (here) { if (anchor) scrollToAnchor(anchor); return; }
    pending = anchor ? { route: base, id: anchor } : null;
    go(base, e.currentTarget);
  };
  return html`<a className=${className} href=${'#' + (base === 'home' ? '' : base)} onClick=${onClick}>${text}</a>`;
}

/* ---------- Icons: stroke width follows the weight of the label (rule 5) ---------- */
export const ICONS = {
  copy: html`<path d="M9 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z"/><path d="M4 15V5a2 2 0 0 1 2-2h10"/>`,
  tick: html`<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
};
export const strokeFor = weight => +(0.9 + (weight - 100) / 800 * 1.9).toFixed(2);
export function Icon({ name, weight = 550, size = 18, className = '' }) {
  return html`<svg className=${'nt-ico ' + className} width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width=${strokeFor(weight)} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}

/** The outgoing icon blurs by 4px while it fades; the incoming one comes in sharp. Under 300ms. */
export function SwapIcon({ on, a = 'copy', b = 'tick', weight = 550, size = 18, slow = 1 }) {
  const t = { duration: 0.2 * slow, ease: [0.2, 0.8, 0.2, 1] };
  const v = { initial: { opacity: 0, filter: 'blur(4px)', scale: 0.6 }, animate: { opacity: 1, filter: 'blur(0px)', scale: 1 }, exit: { opacity: 0, filter: 'blur(4px)', scale: 0.6 } };
  return html`<span className="nt-swap" style=${{ width: size, height: size }}>
    <${AnimatePresence} initial=${false}>
      <${motion.span} key=${on ? b : a} className="nt-swap-i" ...${RM ? {} : v} transition=${t}>
        <${Icon} name=${on ? b : a} weight=${weight} size=${size} />
      <//>
    <//>
  </span>`;
}

/** Copies text and swaps its icon to a tick for a moment. */
export function useCopy(ms = 1600) {
  const [done, setDone] = useState(null), t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  const copy = useCallback(async (text, key = text, note) => {
    const ok = await APP.copy(text, note || 'Copied to the clipboard');
    setDone(ok ? key : null);
    clearTimeout(t.current); t.current = setTimeout(() => setDone(null), ms);
  }, [ms]);
  return [done, copy];
}

/** True while the element is on screen (with a margin), so loops can pause off-screen. */
export function useOnScreen(ref, margin = '120px') {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || typeof IntersectionObserver !== 'function') { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: margin });
    io.observe(el); return () => io.disconnect();
  }, []);
  return on;
}

/** True once the element has come near the screen; heavy code loads after that. */
export function useNear(ref, margin = '400px') {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (typeof IntersectionObserver !== 'function') { setNear(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(el); return () => io.disconnect();
  }, []);
  return near;
}

/**
 * Magic UI Marquee: the children run twice in a row, translated by half. Edges fade (rule 6).
 * Pauses on hover, on focus inside, off-screen, and stops for reduced motion (then it scrolls by hand).
 */
export function Marquee({ children, duration = 60, reverse = false, label }) {
  const ref = useRef(null), on = useOnScreen(ref, '0px');
  const cls = 'nt-mq' + (RM ? ' is-still' : '') + (on ? '' : ' is-off') + (reverse ? ' is-rev' : '');
  return html`<div ref=${ref} className=${cls} style=${{ '--mq-d': duration + 's' }} role="region" aria-label=${label}>
    <div className="nt-mq-track">
      <div className="nt-mq-set">${children}</div>
      ${RM ? null : html`<div className="nt-mq-set" aria-hidden="true" inert="">${children}</div>`}
    </div>
  </div>`;
}
