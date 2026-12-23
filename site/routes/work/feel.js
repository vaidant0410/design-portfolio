// Small Apple-style touches shared by Work, About, Contact and Home (his "made by Apple" reel):
// - squircle(el, r): continuous corners for big image frames where CSS corner-shape is missing (Safari, older Chrome).
//   A superellipse clip-path, cached per size, kept in step by one shared ResizeObserver. Nothing at all where
//   corner-shape: squircle is supported (tokens.css then draws it in CSS).
// - <RollNum value="12" /> and rollText(el, '640 × 480'): digits roll to their new value instead of snapping.
// - Sheet loader: the shared half sheet (ui/sheet.js) when it exists.
import { html, useEffect, ensureCss, RM } from '../../core.js';

ensureCss('work-feel.css');

/* ------------------------------------------------ continuous corners: the clip-path fallback */
const NATIVE = typeof CSS !== 'undefined' && CSS.supports?.('corner-shape', 'squircle');
const K = 1.6;              // same compensation as --sq-k in tokens.css: a squircle of r * 1.6 reads like a round r
const N = 4;                // corner-shape: squircle is superellipse(2), i.e. |x|^4 + |y|^4 = 1
const STEPS = 10;           // points per corner
const cache = new Map();    // "w x h x r" -> path()
const watched = new Map();  // element -> radius
let ro = null;

/** The clip path of a w x h box with continuous corners of visual radius r. */
export function squirclePath(w, h, r) {
  const key = `${Math.round(w)}x${Math.round(h)}x${r}`;
  let p = cache.get(key); if (p) return p;
  const R = Math.min(r * K, w / 2, h / 2), e = 2 / N, pts = [];
  // one quarter as offsets (a, b) from a corner, running from (R, 0) to (0, R); clockwise round the box
  const q = [];
  for (let i = 0; i <= STEPS; i++) { const t = (1 - i / STEPS) * Math.PI / 2; q.push([R * (1 - Math.cos(t) ** e), R * (1 - Math.sin(t) ** e)]); }
  const f = n => +n.toFixed(2);
  q.forEach(([a, b]) => pts.push([w - a, b]));         // top right: (w-R, 0) to (w, R)
  q.forEach(([a, b]) => pts.push([w - b, h - a]));     // bottom right: (w, h-R) to (w-R, h)
  q.forEach(([a, b]) => pts.push([a, h - b]));         // bottom left: (R, h) to (0, h-R)
  q.forEach(([a, b]) => pts.push([b, a]));             // top left: (0, R) to (R, 0)
  p = `path('M${pts.map(([x, y]) => f(x) + ' ' + f(y)).join('L')}Z')`;
  if (cache.size > 400) cache.clear();
  cache.set(key, p);
  return p;
}
function apply(el, w, h) {
  const r = watched.get(el); if (r == null || !w || !h) return;
  el.style.clipPath = squirclePath(w, h, r);
}
/** Continuous corners on one element (fallback only). Returns a cleanup. */
export function squircle(el, r) {
  if (NATIVE || !el || typeof ResizeObserver === 'undefined') return () => {};
  ro ||= new ResizeObserver(es => { for (const e of es) { const b = e.borderBoxSize?.[0]; apply(e.target, b ? b.inlineSize : e.target.offsetWidth, b ? b.blockSize : e.target.offsetHeight); } });
  watched.set(el, r); el.dataset.sqClip = '';
  ro.observe(el);
  return () => { ro?.unobserve(el); watched.delete(el); el.style.clipPath = ''; delete el.dataset.sqClip; };
}
/** Hook form: useSquircle(ref, 16). */
export function useSquircle(ref, r) {
  useEffect(() => squircle(ref.current, r), [r]);
}
export const SQ_NATIVE = NATIVE;

/* ------------------------------------------------ rolling numbers */
const DIG = '0123456789';
const col = d => html`<span className="rn-c" aria-hidden="true"><span className="rn-s" style=${{ '--n': d }}>${[...DIG].map(x => html`<span key=${x}>${x}</span>`)}</span></span>`;
/** Digits roll to the new value; anything else (spaces, ×, /, letters) sits still. Columns are keyed from the right,
 *  so units stay units when the number of digits changes. The real text is given to screen readers once. */
export function RollNum({ value, className = '' }) {
  const s = String(value ?? ''), n = s.length;
  return html`<span className=${'rn ' + className}><span className="rn-vh">${s}</span>${[...s].map((ch, i) => {
    const k = n - i;
    return DIG.includes(ch) ? html`<span key=${'d' + k} className="rn-w">${col(+ch)}</span>` : html`<span key=${'t' + k + ch} className="rn-t" aria-hidden="true">${ch}</span>`;
  })}</span>`;
}
/** The same for plain DOM (canvas overlays that are not React): rollText(el, '1080 × 1350'). */
export function rollText(el, text) {
  if (!el) return;
  const s = String(text);
  if (el._rn === s) return; el._rn = s;
  if (!el.classList.contains('rn')) { el.classList.add('rn'); el.textContent = ''; }
  const vh = el.querySelector(':scope > .rn-vh') || el.appendChild(Object.assign(document.createElement('span'), { className: 'rn-vh' }));
  vh.textContent = s;
  const old = new Map([...el.querySelectorAll(':scope > [data-k]')].map(x => [x.dataset.k, x]));
  const keep = new Set(), frag = [];
  [...s].forEach((ch, i) => {
    const digit = DIG.includes(ch), k = (digit ? 'd' : 't' + ch) + (s.length - i);
    let node = old.get(k);
    if (!node) {
      node = document.createElement('span'); node.dataset.k = k; node.setAttribute('aria-hidden', 'true');
      if (digit) { node.className = 'rn-w'; node.innerHTML = `<span class="rn-c"><span class="rn-s" style="--n:${RM ? ch : 0}">${[...DIG].map(x => `<span>${x}</span>`).join('')}</span></span>`; }
      else { node.className = 'rn-t'; node.textContent = ch; }
    }
    keep.add(k); frag.push([node, digit ? +ch : null]);
  });
  old.forEach((n, k) => { if (!keep.has(k)) n.remove(); });
  frag.forEach(([node]) => el.appendChild(node)); // order
  // set the digits on the next frame so new columns roll in from 0
  requestAnimationFrame(() => frag.forEach(([node, d]) => { if (d != null) node.querySelector('.rn-s').style.setProperty('--n', d); }));
}

/* ------------------------------------------------ the shared half sheet (ui/sheet.js, the shell's) */
let sheetP = null;
export const loadSheet = () => sheetP ||= import('../../ui/sheet.js').then(m => m.Sheet || m.default || null).catch(() => null);
