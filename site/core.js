// Shared runtime for every route. The shell builder owns and extends this file; keep these exports stable.
export * from './vendor/react.js';
import { React, useSyncExternalStore } from './vendor/react.js';
export { DATA, CONTACT, REELS, img } from './data.js';

export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Routes are plain hash names: #home (or empty), #work, #work-<id>, #about, #contact. Old #notes links open About.
const parse = () => { const h = decodeURIComponent(location.hash.slice(1)) || 'home'; const [base, ...rest] = h.split('-'); return { base: base === 'notes' ? 'about' : base || 'home', param: rest.join('-') || null, hash: h }; };
let cur = parse(), origin = null; const subs = new Set();
addEventListener('hashchange', () => { cur = parse(); subs.forEach(f => f()); });
export const useRoute = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => cur);
export const lastOrigin = () => origin;
export function go(hash, fromEl) { origin = fromEl?.getBoundingClientRect?.() || null; const h = hash === 'home' ? '' : hash; if (('#' + h) === location.hash || (!h && !location.hash)) return; location.hash = h; }

// Load a classic script once (Babylon, used by About). Resolves when loaded.
const scripts = {}; export const loadScript = src => scripts[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });

// Filled in by the shell: lightbox(keys, i, fromEl), toast(text), copy(text)
export const APP = { lightbox() {}, toast() {}, async copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } } };

// Inject a route's stylesheet once: ensureCss('work.css')
const css = new Set(); export function ensureCss(href) { if (css.has(href)) return; css.add(href); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }

// Optional files (his own Spline scene and Rive mark) are listed in assets.json once he adds them,
// e.g. ["spline/scene.splinecode", "rive/mark.riv"]. Reading the list avoids a 404 in the console for files that aren't there.
let listed; export async function fileExists(path) { listed ||= fetch('assets.json').then(r => r.ok ? r.json() : []).catch(() => []); return (await listed).includes(path); }

// ---- Added by the shell builder (new exports only) ----
import { createContext as _cc, useContext as _uc } from './vendor/react.js';
// The origin rect set by the last go(), read once by the shell (then cleared), so a stale rect never animates a later move.
export function takeOrigin() { const o = origin; origin = null; return o; }
// Per-route context the shell provides: { base, param, active, scroller, lenis }.
// active is false while the route is covered (home under another route) or leaving: pause loops when it is false.
export const RouteCtx = _cc({ base: 'home', param: null, active: true, scroller: null, lenis: null });
export const useRouteCtx = () => _uc(RouteCtx);
export const useRouteActive = () => _uc(RouteCtx).active;
// Coarse pointer (phones, tablets): no hover magnification, native scroll, DPR cap 1.5.
export const COARSE = matchMedia('(pointer: coarse)').matches;

// Haptic feedback where the device supports it (Android browsers). iOS Safari has no web vibration, so this does nothing there.
// kinds: 'tap' (light, 8ms), 'snap' (a detent or a carousel landing, 12ms), 'success' (double tick), 'heavy' (a burst, 22ms)
const HAPTIC = { tap: 8, snap: 12, success: [10, 40, 14], heavy: 22 };
let lastHaptic = 0;
export function haptic(kind = 'tap') { try { const now = performance.now(); if (now - lastHaptic < 40 || RM || !navigator.vibrate) return; lastHaptic = now; navigator.vibrate(HAPTIC[kind] ?? 8); } catch {} }

// System appearance: 'light' | 'dark'. html[data-theme] (the claude.ai viewer) wins over prefers-color-scheme.
// tokens.css does the colours in CSS; this is for code that draws (canvas, WebGL) or picks assets.
const schemeMQ = matchMedia('(prefers-color-scheme: light)');
export function appearance() { const t = document.documentElement.dataset.theme; return t === 'light' || t === 'dark' ? t : (schemeMQ.matches ? 'light' : 'dark'); }
const appSubs = new Set(); let appNow = appearance();
const appCheck = () => { const a = appearance(); if (a !== appNow) { appNow = a; appSubs.forEach(f => f()); } };
schemeMQ.addEventListener?.('change', appCheck);
new MutationObserver(appCheck).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
export const useAppearance = () => useSyncExternalStore(f => (appSubs.add(f), () => appSubs.delete(f)), () => appNow);
