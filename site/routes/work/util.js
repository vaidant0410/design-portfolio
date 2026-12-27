// Shared helpers for the Work route: the projects, the image tag and a few hooks.
import { html, DATA, img, RM, useEffect, useRef, useState, useRouteCtx } from '../../core.js';

export const SCENES = DATA.scenes, WORKS = DATA.works;
export const byId = id => SCENES.find(s => s.id === id);
export function neighbours(id) {
  const i = SCENES.findIndex(s => s.id === id), n = SCENES.length;
  return { prev: SCENES[(i - 1 + n) % n], next: SCENES[(i + 1) % n] };
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const coarse = () => matchMedia('(pointer: coarse), (max-width: 900px)').matches;
export const DPR = () => Math.min(window.devicePixelRatio || 1, coarse() ? 1.5 : 2);
export const sleep = ms => new Promise(r => setTimeout(r, RM ? 0 : ms));

// Seeded random, used for stable scatter poses.
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** The element that scrolls this route: the shell's .route, any scrolling ancestor, or the root itself. */
export function scrollerOf(el) {
  if (!el) return null;
  const r = el.closest('.route'); if (r) return r;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return null;
}
/**
 * Hook: the shell's route context ({ scroller, lenis, active }) plus the scroll element itself.
 * The shell runs Lenis on its .route layer (lib/lenis.js), so routes never start their own.
 * Without a shell (a bare test page) the route scrolls itself.
 */
export function useRouteScroll(ref) {
  const ctx = useRouteCtx?.() || {};
  const [sc, setSc] = useState(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let s = ctx.scroller?.current || el.closest('.route');
    if (!s) { el.classList.add('is-solo'); s = el; }
    setSc(s);
  }, []);
  return { scroller: sc, lenis: ctx.lenis || null, active: ctx.active !== false };
}
/** Jump the route to a scroll position at once (Lenis follows native scroll). */
export function jumpTo(el, y, lenis) {
  const sc = el?.closest('.route') || el; if (!sc) return;
  try { lenis?.scrollTo?.(y, { immediate: true, force: true }); } catch { /* ignore */ }
  sc.scrollTop = y;
}

/** <img> for a work key: real file, real alt text, lazy unless eager. */
export function Img({ k, eager = false, className, draggable, alt }) {
  const w = WORKS[k];
  return html`<img className=${className} src=${img(k)} width=${w.w} height=${w.h2} alt=${alt ?? w.a}
    loading=${eager ? 'eager' : 'lazy'} decoding="async" draggable=${draggable} />`;
}

/** Run fn when el is (near) on screen, once. */
export function onVisible(el, fn, margin = '200px') {
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: margin });
  io.observe(el); return () => io.disconnect();
}

/** Pause a loop when its element leaves the screen or the tab hides. */
export function visibility(el, onChange) {
  let inView = false;
  const emit = () => onChange(inView && !document.hidden);
  const io = new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; emit(); });
  io.observe(el); document.addEventListener('visibilitychange', emit);
  return () => { io.disconnect(); document.removeEventListener('visibilitychange', emit); };
}

/** Size a 2D canvas to its box at the capped DPR; calls draw after each resize. */
export function canvasFit(canvas, draw) {
  const ctx = canvas.getContext('2d'); const S = { w: 0, h: 0 };
  const size = () => {
    const r = canvas.getBoundingClientRect(), d = DPR(); if (!r.width) return;
    S.w = r.width; S.h = r.height; canvas.width = Math.round(r.width * d); canvas.height = Math.round(r.height * d);
    ctx.setTransform(d, 0, 0, d, 0, 0); draw();
  };
  const ro = new ResizeObserver(size); ro.observe(canvas);
  return { ctx, S, stop: () => ro.disconnect() };
}
