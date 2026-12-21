// Shared runtime for every route. The shell builder owns and extends this file; keep these exports stable.
export * from './vendor/react.js';
import { React, useSyncExternalStore } from './vendor/react.js';
export { DATA, CONTACT, REELS, img } from './data.js';

export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Routes are plain hash names: #home (or empty), #work, #work-<id>, #about, #notes, #refs, #contact. The film lives at film/.
const parse = () => { const h = decodeURIComponent(location.hash.slice(1)) || 'home'; const [base, ...rest] = h.split('-'); return { base: base || 'home', param: rest.join('-') || null, hash: h }; };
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
