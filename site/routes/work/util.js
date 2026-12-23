// Shared helpers for the Work route (index + cases). Plain data helpers, the
// guarded Gradient/Lenis bridges, the image tag and a few hooks.
import { html, DATA, img, RM, useEffect, useRef, useState, useRouteCtx } from '../../core.js';
import { squircle } from './feel.js';

export const SCENES = DATA.scenes, WORKS = DATA.works;
export const byId = id => SCENES.find(s => s.id === id);
export function neighbours(id) {
  const i = SCENES.findIndex(s => s.id === id), n = SCENES.length;
  return { prev: SCENES[(i - 1 + n) % n], next: SCENES[(i + 1) % n] };
}
/** First sentence of a credit (keeps "Dr. Mehdi" intact). */
export function firstSentence(t) { const m = String(t).match(/^.*?(?<!\bDr)[.!?](?=\s|$)/); return m ? m[0] : t; }
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const coarse = () => matchMedia('(pointer: coarse), (max-width: 900px)').matches;
export const DPR = () => Math.min(window.devicePixelRatio || 1, coarse() ? 1.5 : 2);
export const sleep = ms => new Promise(r => setTimeout(r, RM ? 0 : ms));

/** sRGB hex to linear-free OKLab and an oklch() string (his palettes stay in OKLCH). */
export function hexToOklab(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
export function hexToOklch(hex, alpha) {
  const [L, A, B] = hexToOklab(hex);
  const C = Math.hypot(A, B); let H = Math.atan2(B, A) * 180 / Math.PI; if (H < 0) H += 360;
  return `oklch(${L.toFixed(3)} ${C.toFixed(3)} ${C < 0.002 ? 0 : H.toFixed(1)}${alpha != null ? ' / ' + alpha : ''})`;
}
/** hex to [r,g,b] 0..1 (for shaders) */
export const hexRgb = hex => { const n = hex.replace('#', ''); return [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16) / 255); };
/** CSS custom properties for a project's palette: --top --bot --ink --ink2 */
export const paletteStyle = s => { const [top, bot, ink, ink2] = s.pal.map(h => hexToOklch(h)); return { '--top': top, '--bot': bot, '--ink': ink, '--ink2': ink2 }; };

// Seeded random, used for stable scatter poses.
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/* ------------------------------------------------ guarded bridges to other builders */
// lib/gradient.js (gradients builder). If it fails to load, a CSS gradient "in oklch" stands in.
let GradientLib = null;
try { GradientLib = await import('../../lib/gradient.js'); } catch { GradientLib = null; }

/** A CSS stand-in built from a project's palette, mixed in OKLCH. */
export function cssField(s) {
  const [top, bot, ink, ink2] = s.pal.map(h => hexToOklch(h));
  return `radial-gradient(120% 90% at 82% 8%, ${ink2.replace(')', ' / .55)')}, transparent 60%), radial-gradient(90% 70% at 10% 100%, ${ink.replace(')', ' / .35)')}, transparent 65%), linear-gradient(in oklch 165deg, ${top}, ${bot})`;
}
const colorsCss = cs => `linear-gradient(in oklch 160deg, ${cs.join(', ')})`;

/**
 * A full-bleed gradient field (fills its positioned parent). Uses the shared WebGL2 engine
 * from lib/gradient.js when it is there, with a CSS gradient underneath as the fallback/first paint.
 */
export function Field({ preset, colors, kind, speed, grain, className = '', interactive = false }) {
  const s = preset && byId(preset);
  let bg = colors ? colorsCss(colors) : s ? cssField(s) : 'var(--s1)';
  try { if (preset && GradientLib?.gradientCss) bg = GradientLib.gradientCss(preset) || bg; } catch { /* keep fallback */ }
  const G = GradientLib?.Gradient;
  return html`<div className=${'wk-field ' + className} style=${{ background: bg }} aria-hidden="true">
    ${G && html`<${G} preset=${colors ? undefined : preset} colors=${colors} kind=${kind} speed=${speed} grain=${grain} interactive=${interactive} />`}
  </div>`;
}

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
export function Img({ k, eager = false, className, draggable, imgRef, alt, sq }) {
  const w = WORKS[k], own = useRef(null);
  useEffect(() => (sq ? squircle(own.current, sq) : undefined), [sq]);
  const ref = el => { own.current = el; if (imgRef) imgRef.current = el; };
  return html`<img ref=${ref} className=${className} src=${img(k)} width=${w.w} height=${w.h2} alt=${alt ?? w.a}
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

/** Swap two labels: the outgoing one blurs out (rule 7). */
export function Swap({ on, a, b }) {
  return html`<span className="wk-swap xsym" data-on=${on ? '1' : '0'}><span className="a" aria-hidden=${on} data-out=${on ? '' : undefined}>${a}</span><span className="b" aria-hidden=${!on} data-out=${on ? undefined : ''}>${b}</span></span>`;
}

/** Live region text for screen readers. */
export function useAnnounce() {
  const ref = useRef(null);
  const say = msg => { const l = ref.current; if (!l) return; l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 30); };
  return [ref, say];
}
