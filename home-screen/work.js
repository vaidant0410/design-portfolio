// Work tab (Builder B): '/work' is a snapping rail (plus a fanned stack on desktop),
// '/work/<id>' is one case study per project, each in its own palette.
// Only real assets (i/*.webp through img(k)) and procedural graphics.
import { DATA, REELS, img } from './data.js';

const WORKS = DATA.works, SCENES = DATA.scenes;
const HAS_DOM = typeof document !== 'undefined';
const APPX = () => (HAS_DOM && window.APP) || {};
const RM = () => !!(APPX().RM && APPX().RM.matches);
const coarse = () => HAS_DOM && matchMedia('(pointer: coarse), (max-width: 900px)').matches;
const DPR = () => Math.min(window.devicePixelRatio || 1, coarse() ? 1.5 : 2);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = ms => new Promise(r => setTimeout(r, RM() ? 0 : ms));
const EASE = 'cubic-bezier(.2,.7,.1,1)', EASE_IO = 'cubic-bezier(.65,0,.35,1)';

/* ---------------------------------------------------------------- pure helpers */

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const byId = id => SCENES.find(s => s.id === id);
export function neighbours(id) {
  const i = SCENES.findIndex(s => s.id === id), n = SCENES.length;
  return { prev: SCENES[(i - 1 + n) % n], next: SCENES[(i + 1) % n] };
}
/** First sentence of a credit (keeps "Dr. Mehdi" intact). */
export function firstSentence(t) { const m = String(t).match(/^.*?(?<!\bDr)[.!?](?=\s|$)/); return m ? m[0] : t; }

/** sRGB hex to an oklch() string (his palettes stay in OKLCH). */
export function hexToOklch(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  const C = Math.hypot(A, B); let H = Math.atan2(B, A) * 180 / Math.PI; if (H < 0) H += 360;
  return `oklch(${L.toFixed(3)} ${C.toFixed(3)} ${C < 0.002 ? 0 : H.toFixed(1)})`;
}
export const paletteVars = s => {
  const [top, bot, ink, ink2] = s.pal.map(hexToOklch);
  return `--top:${top};--bot:${bot};--ink:${ink};--ink2:${ink2}`;
};

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/* ---------------------------------------------------------------- markup */

const ICON = {
  frame: '<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 2v12M10.5 2v12M2 5.5h12M2 10.5h12"/></svg>',
  cursor: '<svg class="ic-cur" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.8v11.6l3.1-3 2.2 4.6 2-.9-2.2-4.5h4.3z"/></svg>',
  grip: '<svg class="ic ic-grip" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5h0M10 3.5h0M6 8h0M10 8h0M6 12.5h0M10 12.5h0"/></svg>',
};
const risoHTML = t => `<span class="vh">${esc(t)}</span><span class="riso" aria-hidden="true"><span class="rb">${esc(t)}</span><span class="ra">${esc(t)}</span></span>`;
const selHTML = name => `<span class="wk-sel" aria-hidden="true"><span class="wk-tag">${esc(name)}</span><b></b><b></b><b></b><b></b></span>`;

const HINT = {
  screen: 'Drag the line to compare the two reels. Double-tap a frame to like it.',
  c2c: 'Point at the night sky, or tap it, for a gust of petals.',
  zod: 'Tap the water to scatter the fish. Drag a post, or its handle, to reorder the grid.',
  ocs: 'Point at a corner of the board to tilt it toward that corner, or roll the die.',
  ocsd: 'Point at the pieces, or tap them, and they fit together into one square.',
  acm: 'Move across the engraving, or drag on it, to move the light.',
  dsp: 'Move across the mesh, or drag on it, to raise the ground.',
  logs: 'Turn the page to read what the series is about.',
};
// where each project's "Watch the cursor" button lives (next to the thing it acts on)
const ACT_IN_HEAD = new Set(['c2c', 'zod', 'ocsd', 'acm', 'dsp']);
const actHTML = s => `<div class="wk-act"><button type="button" class="wk-btn wk-watch">${ICON.cursor}<span>Watch the cursor</span></button><p class="wk-hint">${esc(HINT[s.id])}</p></div>`;

const imgTag = (k, eager, extra = '') => {
  const w = WORKS[k];
  return `<img src="${img(k)}" width="${w.w}" height="${w.h2}" alt="${esc(w.a)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"${extra}>`;
};

// Tangram: the classic seven-piece square (0..100), his OCS Design file colours, and a scattered pose.
export const TANGRAM = [
  { p: '0,0 100,0 50,50', c: '#FF793E', s: [-24, -34, -28] },        // large
  { p: '0,0 50,50 0,100', c: '#F0A3C2', s: [-62, 8, 26] },           // large
  { p: '100,50 100,100 50,100', c: '#F0A3C2', s: [58, 34, -42] },    // medium
  { p: '50,50 75,75 25,75', c: '#FFD82E', s: [-6, 46, 64] },         // small
  { p: '50,50 75,25 100,50 75,75', c: '#5AA635', s: [64, -22, 45] }, // square
  { p: '75,25 100,0 100,50', c: '#FFD82E', s: [44, -40, -70] },      // small
  { p: '0,100 25,75 75,75 50,100', c: '#FF793E', s: [-52, 52, -22] },// parallelogram
];
const tangramHTML = () => `<button type="button" class="wk-tg" aria-pressed="false" aria-label="Fit the seven tangram pieces into a square"><svg viewBox="-70 -45 240 190" aria-hidden="true">${
  TANGRAM.map((t, i) => `<polygon points="${t.p}" style="--i:${i};--dx:${t.s[0]}px;--dy:${t.s[1]}px;--r:${t.s[2]}deg;fill:${hexToOklch(t.c)}"/>`).join('')}</svg></button>`;

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const dieHTML = () => `<span class="wk-cube" aria-hidden="true">${[1, 6, 2, 5, 3, 4].map(n =>
  `<span class="wk-face f${n}">${PIPS[n].map(c => `<i style="grid-area:${Math.ceil(c / 3)}/${(c - 1) % 3 + 1}"></i>`).join('')}</span>`).join('')}</span>`;

function fxHTML(s) {
  const R = rng(hash(s.id));
  if (s.id === 'c2c') {
    const stars = Array.from({ length: 70 }, (_, i) => {
      const x = (R() * 1000).toFixed(1), y = (R() * 330).toFixed(1), r = (0.6 + R() * R() * 2.2).toFixed(2);
      return `<circle cx="${x}" cy="${y}" r="${r}" class="${i % 5 ? '' : 'pk'}" style="--d:${(1.8 + R() * 3.2).toFixed(2)}s;--dl:-${(R() * 4).toFixed(2)}s"/>`;
    }).join('');
    return `<svg class="wk-stars" viewBox="0 0 1000 400" preserveAspectRatio="xMidYMid slice">${stars}</svg><div class="wk-petals"></div>`;
  }
  if (s.id === 'zod') {
    const cols = ['#87C9E7', '#2395C7', '#D6D1C6'];
    const fish = Array.from({ length: 11 }, (_, i) => {
      const f = R() < 0.5 ? -1 : 1;
      return `<span class="wk-fish" style="left:${(6 + R() * 86).toFixed(1)}%;top:${(18 + R() * 70).toFixed(1)}%;--s:${(0.55 + R() * 0.8).toFixed(2)};--f:${f};--dl:-${(R() * 4).toFixed(2)}s;--c:${hexToOklch(cols[i % 3])}"><svg viewBox="0 0 40 20"><path d="M36 10C30 2 14 2 8 10c6 8 22 8 28 0zM8 10 0 3l2 7-2 7z"/><circle cx="30.5" cy="8.6" r="1.3"/></svg></span>`;
    }).join('');
    return `${fish}<div class="wk-bubs"></div>`;
  }
  if (s.id === 'acm') return '<canvas class="wk-engrave"></canvas>';
  if (s.id === 'dsp') return '<canvas class="wk-terrain"></canvas>';
  return '';
}

function pieceHTML(k, s, i) {
  const w = WORKS[k], ar = (w.w / w.h2).toFixed(4);
  const cls = ['wk-piece'];
  const tilt = s.id === 'ocs' && k === 'ocs-l-board', flip = s.id === 'logs' && i === 0;
  if (tilt) cls.push('wk-tilt');
  if (flip) cls.push('wk-flip');
  const open = `<button type="button" class="wk-open${flip ? ' wk-pg front' : ''}" aria-label="Open ${esc(w.t)} full size">${imgTag(k, i === 0)}${selHTML(w.t)}</button>`;
  let media = open;
  if (flip) {
    const [p1] = s.text;
    media = `<div class="wk-leaf"><div class="wk-pg back" aria-hidden="true"><p class="wk-eh">LOGS</p><p>${esc(s.credit)}</p><p>${esc(p1)}</p></div>${open}</div>`;
  }
  const grip = s.id === 'zod' ? `<button type="button" class="wk-grip" aria-label="Move ${esc(w.t)}. Use the arrow keys to move it earlier or later.">${ICON.grip}</button>` : '';
  let tool = '';
  if (tilt) tool = `<div class="wk-tool"><button type="button" class="wk-btn wk-die">${dieHTML()}<span>Roll the die</span></button><span class="wk-rolled" aria-live="polite"></span>${actHTML(s)}</div>`;
  if (flip) tool = `<div class="wk-tool"><button type="button" class="wk-btn wk-turn" aria-pressed="false"><span class="wk-swap"><span class="a">Turn the page</span><span class="b" aria-hidden="true">Turn back</span></span></button>${actHTML(s)}</div>`;
  return `<figure class="${cls.join(' ')}" data-k="${k}" id="wk-p-${k}" style="--ar:${ar}">${media}${grip}<figcaption><span class="wk-ft">${esc(w.t)}</span><span class="wk-fm">${esc(w.m)}</span></figcaption>${tool}</figure>`;
}

function scrubHTML() {
  const a = WORKS['reel1-a'], b = WORKS['reel2-a'];
  return `<div class="wk-scrub">
  <div class="wk-sframe" style="--x:50%;--ar:${(a.w / a.h2).toFixed(4)}">
    ${imgTag('reel2-a', true, ' class="b"')}${imgTag('reel1-a', true, ' class="a"')}
    <span class="wk-stag l" aria-hidden="true">Teaser</span><span class="wk-stag r" aria-hidden="true">Wrap-up</span>
    <div class="wk-handle" role="slider" tabindex="0" aria-label="Compare the teaser and the wrap-up" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" aria-valuetext="Half teaser, half wrap-up"><i></i></div>
  </div>
  <div class="wk-tool">
    <a class="wk-btn" href="${esc(REELS.teaser)}" target="_blank" rel="noopener">Watch the teaser</a>
    <a class="wk-btn" href="${esc(REELS.wrapup)}" target="_blank" rel="noopener">Watch the wrap-up</a>
  </div>
  ${actHTML({ id: 'screen' })}
</div>`;
}

/** Case study markup (inside the .wk-case host). */
export function renderCase(id) {
  const s = byId(id); if (!s) return '';
  const { prev, next } = neighbours(id);
  const colours = s.sw.length ? `<section class="wk-colours" aria-label="Colour styles"><h2>Colour styles</h2><ul>${s.sw.map(h =>
    `<li><button type="button" class="wk-sw" data-hex="${esc(h.toUpperCase())}" aria-label="Copy ${esc(h.toUpperCase())}"><i style="background:${hexToOklch(h)}"></i><span>${esc(h.toUpperCase())}</span></button></li>`).join('')}</ul></section>` : '';
  const layers = `<nav class="wk-layers" aria-label="Layers"><h2>Layers</h2><ol>${s.order.map(k =>
    `<li data-k="${k}"><button type="button" class="wk-ly" data-k="${k}">${ICON.frame}<span>${esc(WORKS[k].t)}</span></button></li>`).join('')}</ol></nav>`;
  return `<article class="wk-art" data-id="${id}">
  <header class="wk-head wk-head-${id}">
    <div class="wk-fx" aria-hidden="true">${fxHTML(s)}</div>
    <div class="wk-in wk-head-in">
      <a class="wk-all" href="#/work" data-go="/work">All work</a>
      <h1 class="wk-title">${risoHTML(s.title)}</h1>
      <p class="wk-credit">${esc(s.credit)}</p>
      ${ACT_IN_HEAD.has(id) ? actHTML(s) : ''}
      ${id === 'ocsd' ? tangramHTML() : ''}
    </div>
  </header>
  <div class="wk-in wk-grid">
    <div class="wk-side">
      <div class="wk-about">
        <div class="wk-text">${s.text.map(p => `<p>${esc(p)}</p>`).join('')}</div>
        <dl class="wk-specs">${s.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      </div>
      <div class="wk-panel">${colours}${layers}</div>
    </div>
    <div class="wk-main">
      ${id === 'screen' ? scrubHTML() : ''}
      <div class="wk-pieces${id === 'zod' ? ' wk-sortable' : ''}">${s.order.map((k, i) => pieceHTML(k, s, i)).join('')}${id === 'acm' ? '<svg class="wk-path" aria-hidden="true"></svg>' : ''}</div>
    </div>
  </div>
  <nav class="wk-in wk-pn" aria-label="More projects">
    <a class="wk-pv" href="#/work/${prev.id}" data-go="/work/${prev.id}"><span class="l">Previous project</span><span class="n">${esc(prev.title)}</span></a>
    <a class="wk-nx" href="#/work/${next.id}" data-go="/work/${next.id}"><span class="l">Next project</span><span class="n">${esc(next.title)}</span></a>
  </nav>
  <div class="wk-foot"></div>
  <div class="wk-cur" aria-hidden="true"><svg viewBox="0 0 20 22"><path d="M2.5 1.5v16.2l4.3-4.2 3 6.6 2.8-1.2-3-6.5h6z"/></svg><span>Vaidant</span></div>
  <p class="vh wk-live" aria-live="polite"></p>
</article>`;
}

const STACK_R = [-5, 3, -2, 6, -4, 2, -6, 4];
/** The '/work' index markup. */
export function renderIndex() {
  const n = SCENES.length;
  const items = SCENES.map((s, i) => {
    const w = WORKS[s.key];
    return `<li class="wk-it" data-i="${i}" style="--ar:${(w.w / w.h2).toFixed(4)}"><a class="wk-ia" href="#/work/${s.id}" data-id="${s.id}" draggable="false"><span class="wk-fig">${imgTag(s.key, i < 3, ' draggable="false"')}${selHTML(s.nav)}</span><span class="wk-cap"><span class="wk-nm">${esc(s.title)}</span><span class="wk-cr">${esc(firstSentence(s.credit))}</span></span></a></li>`;
  }).join('');
  const cards = SCENES.map((s, i) => {
    const w = WORKS[s.key];
    return `<li style="--i:${i};--o:${(i - (n - 1) / 2).toFixed(1)};--r:${STACK_R[i % 8]};z-index:${n - i}"><a class="wk-card" href="#/work/${s.id}" data-id="${s.id}"><span class="wk-cimg"><img src="${img(s.key)}" width="${w.w}" height="${w.h2}" alt="" loading="lazy" decoding="async"></span><span class="wk-cnm">${esc(s.title)}</span></a></li>`;
  }).join('');
  const digits = Array.from({ length: 10 }, (_, d) => `<span>${d}</span>`).join('');
  return `<div class="wk-index">
  <div class="wk-ihead">
    <h1 class="wk-h">${risoHTML('Work')}</h1>
    <p class="wk-sub">Sites, apps, posts and reels I designed for ACM‑VIT.</p>
    <div class="wk-mode" role="group" aria-label="Layout"><button type="button" class="wk-btn" data-mode="rail" aria-pressed="true">Rail</button><button type="button" class="wk-btn" data-mode="stack" aria-pressed="false">Stack</button></div>
  </div>
  <div class="wk-railwrap">
    <div class="wk-rail"><ul class="wk-track" aria-label="Projects">${items}</ul></div>
    <div class="wk-bar">
      <button type="button" class="wk-btn wk-prev">Previous</button>
      <p class="wk-count" aria-hidden="true"><span class="wk-roll"><span style="--n:1">${digits}</span></span><span class="wk-of">&#8202;/&#8202;${n}</span></p>
      <button type="button" class="wk-btn wk-next">Next</button>
    </div>
    <p class="vh wk-live" aria-live="polite"></p>
  </div>
  <div class="wk-stack" hidden><ul aria-label="Projects">${cards}</ul></div>
  <div class="wk-foot"></div>
</div>`;
}

const GRAIN = '<svg class="wk-defs" width="0" height="0" aria-hidden="true" focusable="false"><filter id="wk-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="1" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 2.6" result="a"/><feComposite in="SourceGraphic" in2="a" operator="in"/></filter></svg>';

/* ================================================================= DOM below */

const ctx = { el: null, index: null, idx: null, host: null, clean: null, lastId: null, from: null, leaveT: 0, pendingDrop: null };

const mountFooter = c => { if (!c) return; import('./card.js').then(m => m.mountFooter?.(c)).catch(() => {}); };
const announce = (root, msg) => { const l = root.querySelector('.wk-live'); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 30); } };
const pulse = el => { el.classList.remove('is-pulse'); void el.offsetWidth; el.classList.add('is-pulse'); el.addEventListener('animationend', () => el.classList.remove('is-pulse'), { once: true }); };
const rubber = (x, d) => Math.sign(x) * (1 - 1 / (Math.abs(x) * 0.55 / d + 1)) * d;

function insetFrom(r) {
  const W = innerWidth, H = innerHeight;
  return `inset(${Math.max(0, r.top)}px ${Math.max(0, W - r.right)}px ${Math.max(0, H - r.bottom)}px ${Math.max(0, r.left)}px round 16px)`;
}
const grow = (host, r) => host.animate([{ clipPath: insetFrom(r) }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 380, easing: EASE }).finished.catch(() => {});
function crt(host) {
  const lines = document.createElement('div'); lines.className = 'wk-crt'; host.append(lines);
  lines.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' });
  return host.animate([
    { transform: 'scale(.03,.004)', filter: 'brightness(3.2)' },
    { transform: 'scale(1,.004)', filter: 'brightness(3)', offset: 0.35 },
    { transform: 'scale(1,1)', filter: 'brightness(1)' },
  ], { duration: 300, easing: EASE }).finished.catch(() => {}).then(() => lines.remove());
}

/* ---------------------------------------------------------------- index */

function wireIndex(root) {
  const el = ctx.el;
  const rail = root.querySelector('.wk-rail'), track = root.querySelector('.wk-track');
  const lis = [...track.children], links = lis.map(li => li.querySelector('a'));
  const roll = root.querySelector('.wk-roll > span');
  const railWrap = root.querySelector('.wk-railwrap'), stack = root.querySelector('.wk-stack');
  const desk = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 760px)');
  let offs = [], rw = 0, cur = -1, raf = 0, liveT = 0, drag = null, dragged = false;

  function measure() {
    if (railWrap.hidden) return;
    rw = rail.clientWidth;
    track.style.paddingLeft = Math.max(0, (rw - lis[0].offsetWidth) / 2) + 'px';
    track.style.paddingRight = Math.max(0, (rw - lis[lis.length - 1].offsetWidth) / 2) + 'px';
    offs = lis.map(li => [li.offsetLeft, li.offsetWidth]);
    paint();
  }
  function paint() {
    raf = 0; if (!offs.length) return;
    const mid = rail.scrollLeft + rw / 2; let best = 0, bd = Infinity;
    offs.forEach(([o, w], i) => {
      const c = o + w / 2 - mid;
      lis[i].style.setProperty('--d', Math.min(1, Math.abs(c) / (rw * 0.5)).toFixed(3));
      if (Math.abs(c) < bd) { bd = Math.abs(c); best = i; }
    });
    if (best !== cur) setCur(best);
  }
  function setCur(i) {
    cur = i; roll.style.setProperty('--n', i + 1);
    lis.forEach((li, j) => li.classList.toggle('is-c', j === i));
    el.style.backgroundColor = `color-mix(in oklch, var(--bg) 62%, ${hexToOklch(SCENES[i].pal[1])})`;
    clearTimeout(liveT); liveT = setTimeout(() => announce(root, `${SCENES[i].title}, ${i + 1} of ${SCENES.length}`), 450);
  }
  const target = i => offs[i][0] + offs[i][1] / 2 - rw / 2;
  function centerOn(i, smooth) {
    if (!offs.length) measure(); if (!offs.length) return;
    i = clamp(i, 0, lis.length - 1);
    rail.scrollTo({ left: target(i), behavior: smooth && !RM() ? 'smooth' : 'instant' });
    if (!smooth) paint();
  }
  function springBack() {
    const t = track.style.translate; if (!t) return;
    track.style.translate = '';
    track.animate([{ translate: t }, { translate: '0px 0px' }], { duration: RM() ? 1 : 320, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
  }
  function nudge(dir) { if (RM()) return; track.animate([{ translate: '0px 0px' }, { translate: `${-dir * 26}px 0px` }, { translate: '0px 0px' }], { duration: 300, easing: EASE_IO }); }
  function step(dir) { const n = cur + dir; if (n < 0 || n >= lis.length) nudge(dir); else centerOn(n, true); }
  const open = (id, from) => { ctx.from = from.getBoundingClientRect(); APPX().go?.('/work/' + id, from); };

  rail.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
  const ro = new ResizeObserver(() => measure()); ro.observe(rail);
  root.querySelector('.wk-prev').addEventListener('click', () => step(-1));
  root.querySelector('.wk-next').addEventListener('click', () => step(1));

  track.addEventListener('click', e => {
    const a = e.target.closest('a.wk-ia'); if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); if (dragged) return;
    const i = links.indexOf(a);
    if (i !== cur && e.detail > 0) { centerOn(i, true); return; } // first click on a side item brings it to the centre
    open(a.dataset.id, a.querySelector('.wk-fig'));
  });
  // keyboard focus brings the item to the centre (pointer focus is left to the click handler)
  track.addEventListener('focusin', e => { const i = links.indexOf(e.target); if (i >= 0 && i !== cur && e.target.matches(':focus-visible')) centerOn(i, true); });
  track.addEventListener('keydown', e => {
    const i = links.indexOf(e.target); if (i < 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault(); const n = i + (e.key === 'ArrowRight' ? 1 : -1);
      if (n < 0 || n >= links.length) nudge(n < 0 ? -1 : 1); else links[n].focus({ preventScroll: true });
    }
  });

  // mouse drag with rubber band at both ends (touch uses native scrolling and its own overscroll)
  rail.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, sl: rail.scrollLeft, id: e.pointerId, moved: false }; dragged = false;
  });
  rail.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved) { if (Math.abs(dx) < 6) return; drag.moved = true; rail.setPointerCapture(e.pointerId); rail.classList.add('is-drag'); }
    const max = rail.scrollWidth - rw; let t = drag.sl - dx, over = 0;
    if (t < 0) { over = -t; t = 0; } else if (t > max) { over = max - t; t = max; }
    rail.scrollLeft = t; track.style.translate = over ? `${rubber(over, rw).toFixed(1)}px 0px` : '';
  });
  const endDrag = () => {
    if (!drag) return; const moved = drag.moved; drag = null; if (!moved) return;
    dragged = true; setTimeout(() => { dragged = false; }, 0);
    rail.classList.remove('is-drag'); springBack(); centerOn(cur, true);
  };
  rail.addEventListener('pointerup', endDrag); rail.addEventListener('pointercancel', endDrag);
  let wOver = 0, wT = 0;
  rail.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const max = rail.scrollWidth - rw;
    const atEdge = (rail.scrollLeft <= 0 && e.deltaX < 0) || (rail.scrollLeft >= max - 1 && e.deltaX > 0);
    if (!atEdge) return;
    wOver -= e.deltaX; track.style.translate = `${rubber(wOver, rw).toFixed(1)}px 0px`;
    clearTimeout(wT); wT = setTimeout(() => { wOver = 0; springBack(); }, 120);
  }, { passive: true });

  // fanned stack (desktop)
  function setMode(m) {
    if (!desk.matches) m = 'rail';
    root.querySelectorAll('.wk-mode button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    railWrap.hidden = m !== 'rail'; stack.hidden = m !== 'stack';
    if (m === 'rail') { measure(); if (cur >= 0) centerOn(cur, false); }
  }
  root.querySelector('.wk-mode').addEventListener('click', e => { const b = e.target.closest('button[data-mode]'); if (b) setMode(b.dataset.mode); });
  desk.addEventListener?.('change', () => { if (!desk.matches) setMode('rail'); });
  stack.addEventListener('click', e => {
    const a = e.target.closest('a.wk-card'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); open(a.dataset.id, a);
  });

  measure(); if (cur < 0) setCur(0);
  return {
    center(id) { const i = SCENES.findIndex(s => s.id === id); if (i >= 0 && !railWrap.hidden) centerOn(i, false); },
    figFor(id) {
      if (!stack.hidden) return stack.querySelector(`a[data-id="${id}"]`);
      return track.querySelector(`a[data-id="${id}"] .wk-fig`);
    },
    tint() { if (cur >= 0) setCur(cur); },
  };
}

/* ---------------------------------------------------------------- cursor */

function cursorOf(art) {
  const el = art.querySelector('.wk-cur'); let x = 0, y = 0;
  const pos = (t, fx = 0.5, fy = 0.5) => { const a = art.getBoundingClientRect(), r = t.getBoundingClientRect(); return [r.left - a.left + r.width * fx, r.top - a.top + r.height * fy]; };
  const place = (px, py) => { x = px; y = py; el.style.transform = `translate(${x}px,${y}px)`; };
  return {
    pos, place,
    show(t) { const [px, py] = pos(t, 1, 0.5); place(px + 10, py - 4); el.classList.add('on'); },
    hide() { el.classList.remove('on'); },
    async to(t, fx, fy, ms) {
      const [tx, ty] = Array.isArray(t) ? t : pos(t, fx, fy);
      const d = Math.hypot(tx - x, ty - y);
      const dur = RM() ? 1 : (ms || clamp(d * 0.8, 260, 680));
      const cx = (x + tx) / 2 + (ty - y) * 0.18, cy = (y + ty) / 2 - Math.abs(tx - x) * 0.16; // a slight arc
      const kf = Array.from({ length: 9 }, (_, i) => {
        const t2 = i / 8, u = 1 - t2;
        return { transform: `translate(${u * u * x + 2 * u * t2 * cx + t2 * t2 * tx}px,${u * u * y + 2 * u * t2 * cy + t2 * t2 * ty}px)` };
      });
      const a = el.animate(kf, { duration: dur, easing: 'cubic-bezier(.45,0,.2,1)' });
      place(tx, ty); await a.finished.catch(() => {});
    },
    async press() { await el.querySelector('svg').animate([{ scale: '1' }, { scale: '.78' }, { scale: '1' }], { duration: RM() ? 1 : 150 }).finished.catch(() => {}); },
    // a drag path: list of [x,y] points (art coordinates), calling onStep with each point
    async along(pts, ms, onStep) {
      if (RM()) { const p = pts[pts.length - 1]; place(p[0], p[1]); onStep?.(p, 1); return; }
      const t0 = performance.now();
      await new Promise(res => {
        const f = now => {
          if (!art.isConnected) return res();
          const t = clamp((now - t0) / ms, 0, 1), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
          const fi = e * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(fi)), k = fi - i;
          const p = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
          place(p[0], p[1]); onStep?.(p, t);
          if (t < 1) requestAnimationFrame(f); else res();
        };
        requestAnimationFrame(f);
      });
    },
  };
}

/* ---------------------------------------------------------------- project pieces */

function setupScreen(art) {
  const frame = art.querySelector('.wk-sframe'), handle = frame.querySelector('.wk-handle');
  let v = 50;
  const set = n => {
    v = clamp(n, 0, 100); frame.style.setProperty('--x', v + '%');
    handle.setAttribute('aria-valuenow', String(Math.round(v)));
    handle.setAttribute('aria-valuetext', v > 55 ? 'Mostly the teaser' : v < 45 ? 'Mostly the wrap-up' : 'Half teaser, half wrap-up');
  };
  function heart(px, py) {
    const h = document.createElement('span'); h.className = 'wk-heart';
    h.innerHTML = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21 10.6 19.7C5.4 15 2 11.9 2 8.1 2 5 4.4 2.6 7.5 2.6c1.7 0 3.4.8 4.5 2.1 1.1-1.3 2.8-2.1 4.5-2.1C19.6 2.6 22 5 22 8.1c0 3.8-3.4 6.9-8.6 11.6z"/></svg>';
    h.style.left = px + 'px'; h.style.top = py + 'px'; frame.append(h);
    announce(art, 'Liked');
    if (RM()) { setTimeout(() => h.remove(), 600); return; }
    h.animate([
      { transform: 'translate(-50%,-50%) scale(0)', opacity: 1 },
      { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1, offset: 0.2 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.34 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.7 },
      { transform: 'translate(-50%,-90%) scale(.9)', opacity: 0 },
    ], { duration: 760, easing: 'ease-out' }).finished.then(() => h.remove());
  }
  let p = null, lastTap = 0;
  const fromX = e => { const r = frame.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
  frame.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    p = { x: e.clientX, y: e.clientY, id: e.pointerId, scrub: e.target.closest('.wk-handle') != null };
    if (p.scrub) { frame.setPointerCapture(e.pointerId); set(fromX(e)); }
  });
  frame.addEventListener('pointermove', e => {
    if (!p || e.pointerId !== p.id) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.scrub && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) { p.scrub = true; frame.setPointerCapture(e.pointerId); }
    if (p.scrub) set(fromX(e));
  });
  frame.addEventListener('pointerup', e => {
    if (!p) return; const was = p; p = null;
    if (was.scrub) return;
    const now = performance.now();
    if (now - lastTap < 320) { const r = frame.getBoundingClientRect(); heart(e.clientX - r.left, e.clientY - r.top); lastTap = 0; } else lastTap = now;
  });
  frame.addEventListener('pointercancel', () => { p = null; });
  handle.addEventListener('keydown', e => {
    const k = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20 }[e.key];
    if (k) { e.preventDefault(); set(v + k); } else if (e.key === 'Home') { e.preventDefault(); set(0); } else if (e.key === 'End') { e.preventDefault(); set(100); }
  });
  return {
    async act(C) {
      await C.to(frame, 0.28, 0.42); await C.press(); await sleep(70); await C.press();
      const [fx, fy] = C.pos(frame, 0.28, 0.42), [ax, ay] = C.pos(frame, 0, 0); heart(fx - ax, fy - ay);
      await sleep(650);
    },
  };
}

function setupC2C(art, s) {
  const head = art.querySelector('.wk-head'), layer = head.querySelector('.wk-petals');
  const cols = ['#E38AAB', '#B44E75', '#6A4359', '#E38AAB'].map(hexToOklch);
  let last = 0;
  function gust() {
    if (RM() || layer.childElementCount > 60) return;
    const W = head.clientWidth, H = head.clientHeight, R = Math.random;
    for (let i = 0; i < 24; i++) {
      const p = document.createElement('i'); p.className = 'wk-petal';
      const w = 8 + R() * 9; p.style.cssText = `--w:${w}px;--h:${w * (0.6 + R() * 0.25)}px;--c:${cols[i % cols.length]}`;
      layer.append(p);
      const x0 = -40 + R() * W * 0.45, y0 = -20 + R() * H * 0.55, x1 = x0 + W * (0.45 + R() * 0.55), y1 = y0 + 90 + R() * 200;
      p.animate([
        { transform: `translate(${x0}px,${y0}px) rotate(${R() * 180}deg) rotateX(0deg)`, opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { opacity: 1, offset: 0.8 },
        { transform: `translate(${x1}px,${y1}px) rotate(${360 + R() * 360}deg) rotateX(${300 + R() * 300}deg)`, opacity: 0 },
      ], { duration: 1100 + R() * 700, delay: i * 26, easing: 'cubic-bezier(.25,.6,.35,1)', fill: 'both' }).finished.then(() => p.remove());
    }
  }
  function star() {
    if (RM()) return;
    const W = head.clientWidth, H = head.clientHeight, R = Math.random;
    const st = document.createElement('i'); st.className = 'wk-shoot'; layer.append(st);
    const x0 = W * (0.3 + R() * 0.45), y0 = H * (0.05 + R() * 0.2), ang = 18 + R() * 10, len = Math.min(420, W * 0.4);
    const dx = Math.cos(ang * Math.PI / 180) * len, dy = Math.sin(ang * Math.PI / 180) * len;
    st.animate([
      { transform: `translate(${x0}px,${y0}px) rotate(${ang}deg) scaleX(.2)`, opacity: 0 },
      { opacity: 1, offset: 0.25 },
      { transform: `translate(${x0 + dx}px,${y0 + dy}px) rotate(${ang}deg) scaleX(1)`, opacity: 0 },
    ], { duration: 700, easing: 'cubic-bezier(.3,.6,.4,1)' }).finished.then(() => st.remove());
  }
  head.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && performance.now() - last > 2600) { last = performance.now(); gust(); } });
  head.addEventListener('click', e => { if (e.target.closest('a,button')) return; last = performance.now(); gust(); star(); });
  return { async act(C) { await C.to(head, 0.68, 0.3); await C.press(); gust(); star(); await sleep(900); } };
}

function setupZod(art) {
  const head = art.querySelector('.wk-head'), bubs = head.querySelector('.wk-bubs');
  const fish = [...head.querySelectorAll('.wk-fish')];
  function burst(px, py) {
    if (RM()) return;
    const R = Math.random;
    for (let i = 0; i < 14; i++) {
      const b = document.createElement('i'); b.className = 'wk-bub';
      const z = 4 + R() * 12; b.style.setProperty('--z', z + 'px'); bubs.append(b);
      const x0 = px + (R() - 0.5) * 30, y0 = py + (R() - 0.5) * 14, rise = 60 + R() * 120, drift = (R() - 0.5) * 50;
      b.animate([
        { transform: `translate(${x0}px,${y0}px) scale(.4)`, opacity: 0.9 },
        { transform: `translate(${x0 + drift * 0.5}px,${y0 - rise * 0.6}px) scale(1)`, opacity: 1, offset: 0.7 },
        { transform: `translate(${x0 + drift}px,${y0 - rise}px) scale(1.6)`, opacity: 0 },
      ], { duration: 560 + R() * 380, delay: R() * 90, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' }).finished.then(() => b.remove());
    }
    const hr = head.getBoundingClientRect();
    fish.forEach(f => {
      const r = f.getBoundingClientRect(), cx = r.left - hr.left + r.width / 2, cy = r.top - hr.top + r.height / 2;
      const vx = cx - px, vy = cy - py, d = Math.hypot(vx, vy); if (d > 300) return;
      const k = (300 - d) * 0.55 + 60, dx = vx / (d || 1) * k, dy = vy / (d || 1) * k * 0.6;
      const base = Number(f.style.getPropertyValue('--f')) || 1, face = Math.sign(dx || 1) === base ? 1 : -1;
      f.getAnimations().forEach(a => a.cancel());
      f.animate([
        { transform: 'translate(0px,0px) scaleX(1)' },
        { transform: `translate(${dx}px,${dy}px) scaleX(${face})`, offset: 0.18, easing: 'ease-in-out' },
        { transform: `translate(${dx}px,${dy}px) scaleX(${-face})`, offset: 0.3, easing: 'ease-in-out' },
        { transform: 'translate(0px,0px) scaleX(1)' },
      ], { duration: 2200, easing: 'linear' });
    });
  }
  head.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button')) return;
    const r = head.getBoundingClientRect(); burst(e.clientX - r.left, e.clientY - r.top);
  });
  return {
    async act(C) {
      await C.to(head, 0.72, 0.55); await C.press();
      const [x, y] = C.pos(head, 0.72, 0.55), [hx, hy] = C.pos(head, 0, 0); burst(x - hx, y - hy);
      await sleep(800);
    },
  };
}

function sortable(art, host, onChange) {
  const box = art.querySelector('.wk-pieces'); let st = null, pend = null, suppress = false;
  const pieces = () => [...box.querySelectorAll(':scope > .wk-piece')];
  function flip(mutate, skip) {
    const els = pieces(), before = new Map(els.map(e => [e, e.getBoundingClientRect()]));
    mutate(); if (RM()) return;
    els.forEach(e => {
      if (e === skip) return;
      const a = before.get(e), b = e.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (dx || dy) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 240, easing: EASE });
    });
  }
  function start(fig, e) {
    const r = fig.getBoundingClientRect();
    const g = fig.cloneNode(true); g.classList.add('wk-ghost'); g.removeAttribute('id'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
    g.style.left = (r.left - 8) + 'px'; g.style.top = (r.top - 8) + 'px'; g.style.width = (r.width + 16) + 'px';
    art.append(g); fig.classList.add('wk-slot'); box.classList.add('is-sorting');
    if (!RM()) g.animate([{ scale: '1' }, { scale: '1.04' }], { duration: 160, easing: EASE, fill: 'forwards' });
    st = { fig, g, x0: e.clientX, y0: e.clientY };
  }
  function move(e) {
    st.g.style.translate = `${e.clientX - st.x0}px ${e.clientY - st.y0}px`;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('.wk-piece');
    if (over && over !== st.fig && over.parentNode === box) {
      const list = pieces(), r = over.getBoundingClientRect();
      const after = e.clientX > r.left + r.width / 2;
      const from = list.indexOf(st.fig); let to = list.indexOf(over) + (after ? 1 : 0); if (from < to) to--;
      if (to !== from) flip(() => { const rest = pieces().filter(x => x !== st.fig); box.insertBefore(st.fig, rest[to] || box.querySelector(':scope > svg') || null); }, st.fig);
    }
    if (e.clientY < 90) host.scrollBy(0, -14); else if (e.clientY > innerHeight - 130) host.scrollBy(0, 14);
  }
  function end() {
    const { fig, g } = st; st = null;
    const r = fig.getBoundingClientRect(), gl = parseFloat(g.style.left), gt = parseFloat(g.style.top);
    const a = g.animate([{ translate: g.style.translate || '0px 0px', scale: '1.04' }, { translate: `${r.left - 8 - gl}px ${r.top - 8 - gt}px`, scale: '1' }], { duration: RM() ? 1 : 200, easing: EASE, fill: 'forwards' });
    a.finished.catch(() => {}).then(() => { g.remove(); fig.classList.remove('wk-slot'); box.classList.remove('is-sorting'); pulse(fig); onChange(fig); });
  }
  box.addEventListener('pointerdown', e => {
    const fig = e.target.closest('.wk-piece'); if (!fig || st || e.button > 0) return;
    if (e.target.closest('.wk-grip')) { e.preventDefault(); e.target.closest('.wk-grip').setPointerCapture(e.pointerId); start(fig, e); return; }
    if (e.pointerType === 'mouse' && e.target.closest('.wk-open')) pend = { fig, x: e.clientX, y: e.clientY, id: e.pointerId, src: e.target.closest('.wk-open') };
  });
  box.addEventListener('pointermove', e => {
    if (pend && !st && e.pointerId === pend.id && Math.hypot(e.clientX - pend.x, e.clientY - pend.y) > 6) {
      pend.src.setPointerCapture(e.pointerId); start(pend.fig, { clientX: pend.x, clientY: pend.y }); pend = null; suppress = true;
    }
    if (st) move(e);
  });
  const up = () => { pend = null; if (st) end(); if (suppress) setTimeout(() => { suppress = false; }, 0); };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('dragstart', e => e.preventDefault());
  box.addEventListener('keydown', e => {
    const grip = e.target.closest('.wk-grip'); if (!grip) return;
    const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!d) return;
    e.preventDefault();
    const fig = grip.closest('.wk-piece'), list = pieces(), i = list.indexOf(fig), j = i + d;
    if (j < 0 || j >= list.length) return;
    flip(() => box.insertBefore(fig, d < 0 ? list[j] : list[j].nextElementSibling));
    grip.focus({ preventScroll: true }); pulse(fig);
    announce(art, `Moved ${WORKS[fig.dataset.k].t} to place ${j + 1} of ${list.length}`); onChange(fig, true);
  });
  return { suppressed: () => suppress };
}

function setupOcs(art) {
  const fig = art.querySelector('.wk-tilt'), btn = fig.querySelector('.wk-open');
  const die = fig.querySelector('.wk-die'), cube = die.querySelector('.wk-cube'), out = fig.querySelector('.wk-rolled');
  const tilt = (qx, qy) => { btn.style.setProperty('--rx', (qy ? (qy < 0 ? 7 : -7) : 0) + 'deg'); btn.style.setProperty('--ry', (qx ? (qx < 0 ? -7 : 7) : 0) + 'deg'); };
  btn.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = btn.getBoundingClientRect(); tilt(e.clientX < r.left + r.width / 2 ? -1 : 1, e.clientY < r.top + r.height / 2 ? -1 : 1);
  });
  btn.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') tilt(0, 0); });
  const FACE = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };
  const QUAD = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  let rx = 0, ry = 0;
  async function roll() {
    const n = 1 + Math.floor(Math.random() * 6), [fx, fy] = FACE[n];
    rx = Math.ceil(rx / 360) * 360 + 720 + fx; ry = Math.ceil(ry / 360) * 360 + 360 + fy;
    cube.style.setProperty('--x', rx + 'deg'); cube.style.setProperty('--y', ry + 'deg');
    await sleep(540);
    tilt(...QUAD[(n - 1) % 4]); out.textContent = `You rolled a ${n}.`; pulse(die);
  }
  die.addEventListener('click', roll);
  return { async act(C) { await C.to(die, 0.22, 0.5); await C.press(); await roll(); await sleep(500); } };
}

function setupOcsd(art) {
  const tg = art.querySelector('.wk-tg'); let sticky = false, hover = false;
  const set = on => { tg.classList.toggle('is-on', on); tg.setAttribute('aria-pressed', String(on)); };
  tg.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; set(true); } });
  tg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = false; set(sticky); } });
  tg.addEventListener('click', () => { sticky = !sticky; set(sticky || hover); });
  return { async act(C) { await C.to(tg, 0.5, 0.5); sticky = true; set(true); await sleep(700); } };
}

function canvasFit(canvas, draw) {
  const ctx2 = canvas.getContext('2d'); const S = { w: 0, h: 0 };
  const size = () => {
    const r = canvas.getBoundingClientRect(), d = DPR(); if (!r.width) return;
    S.w = r.width; S.h = r.height; canvas.width = Math.round(r.width * d); canvas.height = Math.round(r.height * d);
    ctx2.setTransform(d, 0, 0, d, 0, 0); draw();
  };
  const ro = new ResizeObserver(size); ro.observe(canvas);
  return { ctx: ctx2, S, stop: () => ro.disconnect() };
}

function setupAcm(art, s) {
  const head = art.querySelector('.wk-head'), canvas = head.querySelector('.wk-engrave');
  const ink = s.pal[2], L = { x: -0.55, y: -0.6 };
  let raf = 0;
  const C2 = canvasFit(canvas, draw), g = C2.ctx, S = C2.S;
  const sphere = () => { const R = Math.min(S.h * 0.4, S.w * (S.w < 760 ? 0.3 : 0.22)); return { R, cx: S.w - R * 1.3, cy: S.h * 0.5 }; };
  function draw() {
    raf = 0; const { w, h } = S; if (!w) return;
    g.clearRect(0, 0, w, h);
    const { R, cx, cy } = sphere();
    const ll = Math.hypot(L.x, L.y), lz = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, ll) ** 2));
    const lx = L.x, ly = L.y;
    const NB = 7, ball = Array.from({ length: NB }, () => new Path2D()), ground = Array.from({ length: NB }, () => new Path2D()), cross = new Path2D();
    const sx = cx - lx * R * 0.9, sy = cy + R * 0.98, srx = R * 1.15, sry = R * 0.22; // cast shadow
    const step = 5, seg = 4;
    for (let y = 2; y < h; y += step) {
      for (let x = 0; x < w; x += seg) {
        const dx = (x - cx) / R, dy = (y - cy) / R, d2 = dx * dx + dy * dy;
        let th, into, yy = y, yy2 = y;
        if (d2 < 1) {
          const nz = Math.sqrt(1 - d2);
          const shade = 1 - Math.min(1, Math.max(0, (dx * lx + dy * ly) * 0.9 + nz * lz * 0.9 + 0.08));
          // lines bow with the surface, like a burin following the form
          yy = y + dy * nz * 6; const dx2 = (x + seg - cx) / R, nz2 = Math.sqrt(Math.max(0, 1 - dx2 * dx2 - dy * dy)); yy2 = y + dy * nz2 * 6;
          th = 0.25 + 2.1 * shade; into = ball;
          if (shade > 0.62 && (Math.floor(x / seg) + Math.floor(y / step)) % 2 === 0) { cross.moveTo(x, y - 2); cross.lineTo(x + 3, y + 2); }
        } else {
          const ex = (x - sx) / srx, ey = (y - sy) / sry, inShadow = ex * ex + ey * ey < 1;
          const band = 0.5 + 0.5 * Math.sin(x * 0.012 + y * 0.03);
          th = inShadow ? 1.2 : 0.18 + 0.35 * band * (y / h); into = ground;
        }
        const b = Math.min(NB - 1, Math.floor(th / 0.35));
        into[b].moveTo(x, yy); into[b].lineTo(x + seg, yy2);
      }
    }
    g.strokeStyle = ink; g.lineCap = 'butt';
    for (let b = 0; b < NB; b++) {
      const lw = 0.2 + b * 0.35;
      g.lineWidth = lw; g.globalAlpha = 0.62; g.stroke(ball[b]);
      g.globalAlpha = 0.26; g.stroke(ground[b]);
    }
    g.globalAlpha = 0.5; g.lineWidth = 0.6; g.stroke(cross);
    g.beginPath(); g.globalAlpha = 0.7; g.lineWidth = 0.8; g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
  }
  const lightAt = (px, py) => {
    const { R, cx, cy } = sphere(); let x = (px - cx) / (R * 2.2), y = (py - cy) / (R * 2.2);
    const m = Math.hypot(x, y); if (m > 0.92) { x *= 0.92 / m; y *= 0.92 / m; }
    L.x = x; L.y = y; if (!raf) raf = requestAnimationFrame(draw);
  };
  const onMove = e => {
    if (e.pointerType !== 'mouse' && !(e.buttons & 1) && e.type === 'pointermove') return;
    const r = head.getBoundingClientRect(); lightAt(e.clientX - r.left, e.clientY - r.top);
  };
  head.addEventListener('pointermove', onMove); head.addEventListener('pointerdown', e => { if (!e.target.closest('a,button')) onMove(e); });
  return {
    async act(C) {
      const [hx, hy] = C.pos(head, 0, 0), { R, cx, cy } = sphere();
      const pts = Array.from({ length: 24 }, (_, i) => { const a = Math.PI * (1.15 + i / 23 * 0.9); return [hx + cx + Math.cos(a) * R * 1.35, hy + cy + Math.sin(a) * R * 1.1]; });
      await C.to(pts[0]); await C.press();
      await C.along(pts, 1500, ([x, y]) => lightAt(x - hx, y - hy));
    },
    stop() { C2.stop(); cancelAnimationFrame(raf); },
  };
}

function linkPath(art) {
  const box = art.querySelector('.wk-pieces'), svg = box.querySelector('.wk-path'); let raf = 0;
  const draw = () => {
    raf = 0; const b = box.getBoundingClientRect(); if (!b.width) return;
    const R = [...box.querySelectorAll(':scope > .wk-piece')].map(f => {
      const i = f.querySelector('.wk-open').getBoundingClientRect(), r = f.getBoundingClientRect();
      return { l: i.left - b.left, r: i.right - b.left, t: i.top - b.top, mid: (i.top + i.bottom) / 2 - b.top, b: r.bottom - b.top };
    });
    let d = ''; const nodes = [];
    for (let i = 0; i < R.length - 1; i++) {
      const a = R[i], c = R[i + 1];
      if (Math.abs(a.t - c.t) < 4) { d += `M${a.r + 4} ${a.mid}H${c.l - 4}`; nodes.push([a.r + 4, a.mid], [c.l - 4, c.mid]); }
      else {
        const x1 = (a.l + a.r) / 2, y1 = a.b + 6, x2 = (c.l + c.r) / 2, y2 = c.t - 6, my = (y1 + y2) / 2;
        d += `M${x1} ${y1}C${x1} ${my} ${x2} ${my} ${x2} ${y2}`; nodes.push([x1, y1], [x2, y2]);
      }
    }
    svg.setAttribute('viewBox', `0 0 ${b.width.toFixed(1)} ${b.height.toFixed(1)}`);
    svg.innerHTML = `<path d="${d}"/>${nodes.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`).join('')}`;
  };
  const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(draw); }); ro.observe(box);
  return { stop() { ro.disconnect(); cancelAnimationFrame(raf); } };
}

function setupDsp(art, s) {
  const head = art.querySelector('.wk-head'), canvas = head.querySelector('.wk-terrain');
  const ink = s.pal[2], ink2 = s.pal[3];
  const bump = { x: 0, z: 4, a: 0 }, want = { x: 0, z: 4, a: 0 };
  let raf = 0;
  const C2 = canvasFit(canvas, draw), g = C2.ctx, S = C2.S;
  const NX = 46, NZ = 26, X = 3.4, Z0 = 1.25, Z1 = 9.5, CAM = 1.3;
  const geo = () => ({ f: Math.max(S.w, 520) * 0.42, hor: S.h * 0.3 });
  const H = (x, z) => 0.3 * Math.sin(x * 1.7 + z * 0.9) + 0.2 * Math.sin(x * 3.1 - z * 1.7 + 1.3) + 0.1 * Math.sin(x * 5.3 + z * 2.9)
    + bump.a * Math.exp(-((x - bump.x) ** 2 + (z - bump.z) ** 2) / 0.8);
  function draw() {
    const { w, h } = S; if (!w) return; const { f, hor } = geo();
    g.clearRect(0, 0, w, h);
    const P = (x, z) => [w / 2 + x * f / z, hor + (CAM - H(x, z)) * f / z];
    const zs = Array.from({ length: NZ }, (_, j) => Z0 + (Z1 - Z0) * (j / (NZ - 1)) ** 1.35);
    const xs = Array.from({ length: NX }, (_, i) => -X + 2 * X * i / (NX - 1));
    const pts = zs.map(z => xs.map(x => P(x, z)));
    g.lineWidth = 1;
    zs.forEach((z, j) => {
      g.strokeStyle = j < 6 ? ink : ink2; g.globalAlpha = 0.12 + 0.5 * (1 - j / (NZ - 1));
      g.beginPath(); pts[j].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    });
    g.strokeStyle = ink2; g.globalAlpha = 0.3;
    g.beginPath(); xs.forEach((_, i) => pts.forEach((row, j) => j ? g.lineTo(row[i][0], row[i][1]) : g.moveTo(row[i][0], row[i][1]))); g.stroke();
    g.globalAlpha = 1;
  }
  function loop() {
    raf = 0; const k = RM() ? 1 : 0.16;
    bump.x += (want.x - bump.x) * k; bump.z += (want.z - bump.z) * k; bump.a += (want.a - bump.a) * (RM() ? 1 : 0.12);
    draw();
    if (Math.abs(want.a - bump.a) > 0.004 || Math.abs(want.x - bump.x) > 0.004 || Math.abs(want.z - bump.z) > 0.004) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const aim = (px, py) => {
    const { f, hor } = geo(); if (py < hor + 8) return;
    const z = clamp(f * CAM / (py - hor), Z0 + 0.2, Z1 - 1), x = clamp((px - S.w / 2) * z / f, -X, X);
    want.x = x; want.z = z; want.a = 0.95; kick();
  };
  const fromEvt = e => { const r = canvas.getBoundingClientRect(); aim(e.clientX - r.left, e.clientY - r.top); };
  head.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || (e.buttons & 1)) fromEvt(e); });
  head.addEventListener('pointerdown', e => { if (!e.target.closest('a,button')) fromEvt(e); });
  const release = () => { want.a = 0; kick(); };
  head.addEventListener('pointerleave', release); head.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') release(); });
  head.addEventListener('pointercancel', release);
  return {
    async act(C) {
      const [hx, hy] = C.pos(head, 0, 0), W = head.clientWidth, Hh = head.clientHeight;
      const pts = Array.from({ length: 20 }, (_, i) => [hx + W * (0.2 + 0.62 * i / 19), hy + Hh * (0.62 + 0.14 * Math.sin(i / 19 * Math.PI * 1.5))]);
      await C.to(pts[0]); await C.press();
      await C.along(pts, 1600, ([x, y]) => aim(x - hx, y - hy));
      release();
    },
    stop() { C2.stop(); cancelAnimationFrame(raf); },
  };
}

function setupLogs(art) {
  const fig = art.querySelector('.wk-flip'), leaf = fig.querySelector('.wk-leaf'), btn = fig.querySelector('.wk-turn');
  const front = leaf.querySelector('.front'), back = leaf.querySelector('.back');
  const set = on => {
    leaf.classList.toggle('is-flip', on); btn.setAttribute('aria-pressed', String(on));
    front.inert = on; back.setAttribute('aria-hidden', String(!on));
    btn.querySelector('.a').setAttribute('aria-hidden', String(on)); btn.querySelector('.b').setAttribute('aria-hidden', String(!on));
  };
  btn.addEventListener('click', () => set(!leaf.classList.contains('is-flip')));
  return {
    async act(C) {
      await C.to(leaf, 0.92, 0.9); await C.press(); set(true);
      await C.to(leaf, 0.12, 0.55, 460); await sleep(300);
    },
  };
}

/* ---------------------------------------------------------------- case wiring */

function scrambleOnce(id) {
  try { const seen = JSON.parse(sessionStorage.getItem('wk-scr') || '[]'); if (seen.includes(id)) return false; seen.push(id); sessionStorage.setItem('wk-scr', JSON.stringify(seen)); return true; }
  catch { return true; }
}
function intro(h, key, text) {
  const ra = h.querySelector('.ra'), rb = h.querySelector('.rb'); if (!ra || RM()) return;
  rb.animate([{ translate: '7px -5px', rotate: '-0.8deg' }, { translate: '1.5px 1px', rotate: '0deg' }], { duration: 280, easing: 'cubic-bezier(.3,1.45,.5,1)' });
  if (!scrambleOnce(key)) return;
  const chars = [...text], G = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789', ms = 300, t0 = performance.now();
  const at = chars.map((_, i) => (i / chars.length) * ms * 0.7 + Math.random() * ms * 0.3);
  const frame = now => {
    const t = now - t0;
    const out = t >= ms ? text : chars.map((c, i) => {
      if (t >= at[i] || !/[\p{L}\p{N}]/u.test(c)) return c;
      const g = G[(Math.random() * G.length) | 0]; return c === c.toLowerCase() ? g.toLowerCase() : g;
    }).join('');
    ra.textContent = out; rb.textContent = out;
    if (t < ms) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function wireCase(host, s) {
  const art = host.querySelector('.wk-art'), stops = [];
  const C = cursorOf(art);
  const order = () => [...art.querySelectorAll('.wk-pieces > .wk-piece')].map(f => f.dataset.k);
  let sorter = null;

  // pieces open the shared lightbox (shared-element grow from the clicked piece)
  art.addEventListener('click', e => {
    const b = e.target.closest('.wk-open'); if (!b || (sorter && sorter.suppressed())) return;
    const k = b.closest('.wk-piece').dataset.k, o = order();
    APPX().lightbox?.(o, Math.max(0, o.indexOf(k)), b);
  });
  // colour styles: click copies the hex, with a pulse
  art.querySelectorAll('.wk-sw').forEach(b => b.addEventListener('click', () => {
    pulse(b); APPX().copy?.(b.dataset.hex, `Copied ${b.dataset.hex}`);
  }));
  // layers: jump to a piece; highlight the piece in view
  const rows = new Map([...art.querySelectorAll('.wk-layers li')].map(li => [li.dataset.k, li]));
  art.querySelector('.wk-layers').addEventListener('click', e => {
    const b = e.target.closest('.wk-ly'); if (!b) return;
    const fig = art.querySelector(`#wk-p-${CSS.escape(b.dataset.k)}`);
    const top = fig.getBoundingClientRect().top - host.getBoundingClientRect().top + host.scrollTop - 90;
    host.scrollTo({ top, behavior: RM() ? 'instant' : 'smooth' });
    fig.querySelector('.wk-open').focus({ preventScroll: true });
  });
  const vis = new Set();
  const mark = () => {
    const first = order().find(k => vis.has(k));
    rows.forEach((li, k) => { const on = k === first; li.querySelector('.wk-ly').setAttribute('aria-current', on ? 'true' : 'false'); });
    art.querySelectorAll('.wk-pieces > .wk-piece').forEach(f => f.classList.toggle('is-view', f.dataset.k === first));
  };
  const io = new IntersectionObserver(es => { es.forEach(en => en.isIntersecting ? vis.add(en.target.dataset.k) : vis.delete(en.target.dataset.k)); mark(); },
    { root: host, rootMargin: '-30% 0px -50% 0px' });
  art.querySelectorAll('.wk-pieces > .wk-piece').forEach(f => io.observe(f));
  stops.push(() => io.disconnect());

  // per project
  const fx = {
    screen: () => setupScreen(art), c2c: () => setupC2C(art, s), zod: () => setupZod(art),
    ocs: () => setupOcs(art), ocsd: () => setupOcsd(art), acm: () => setupAcm(art, s),
    dsp: () => setupDsp(art, s), logs: () => setupLogs(art),
  }[s.id]?.() || {};
  if (fx.stop) stops.push(fx.stop);
  if (s.id === 'acm') stops.push(linkPath(art).stop);
  if (s.id === 'zod') sorter = sortable(art, host, (fig, quiet) => {
    const ol = art.querySelector('.wk-layers ol'); order().forEach(k => ol.append(rows.get(k)));
    if (!quiet) announce(art, `Moved ${WORKS[fig.dataset.k].t} to place ${order().indexOf(fig.dataset.k) + 1} of ${order().length}`);
    mark();
  });

  // the "Vaidant" cursor: one act per project, only when asked
  let busy = false;
  art.querySelectorAll('.wk-watch').forEach(w => w.addEventListener('click', async () => {
    if (busy || !fx.act) return; busy = true; w.classList.add('is-on');
    C.show(w); await sleep(120);
    try { await fx.act(C); } catch { /* interrupted */ }
    await sleep(200); C.hide(); w.classList.remove('is-on'); busy = false;
  }));

  intro(art.querySelector('.wk-title'), s.id, s.title);
  return () => stops.forEach(f => { try { f(); } catch { } });
}

/* ---------------------------------------------------------------- routing */

function injectDefs(el) {
  if (el.querySelector('.wk-defs')) return;
  el.insertAdjacentHTML('afterbegin', GRAIN);
  el.addEventListener('click', e => { const a = e.target.closest('[data-go^="/work/"]'); if (a) ctx.from = a.getBoundingClientRect(); }, true);
}
function ensureIndex(el) {
  if (ctx.index) return;
  const d = document.createElement('div'); d.innerHTML = renderIndex();
  ctx.index = d.firstElementChild; el.append(ctx.index);
  ctx.idx = wireIndex(ctx.index);
  mountFooter(ctx.index.querySelector('.wk-foot'));
  intro(ctx.index.querySelector('.wk-h'), 'index', 'Work');
}
function dropHost(host, clean) { try { clean?.(); } catch { } host?.remove(); }

function openCase(el, id, animate) {
  if (ctx.host && ctx.host.dataset.id === id) return;
  const s = byId(id), old = ctx.host, oldClean = ctx.clean;
  const host = document.createElement('div');
  host.className = 'wk-case'; host.dataset.id = id; host.style.cssText = paletteVars(s);
  host.innerHTML = renderCase(id);
  el.append(host); ctx.host = host; ctx.lastId = id;
  ctx.clean = wireCase(host, s);
  mountFooter(host.querySelector('.wk-foot'));
  const from = ctx.from; ctx.from = null;
  const done = () => { dropHost(old, oldClean); if (ctx.index && ctx.host === host) { ctx.index.inert = true; ctx.index.style.visibility = 'hidden'; } };
  let p = null;
  if (!RM()) { if (id === 'zod') p = crt(host); else if (animate && from) p = grow(host, from); }
  if (p) p.then(done); else done();
  setTimeout(() => { if (ctx.host === host) host.querySelector('.wk-title')?.focus({ preventScroll: true }); }, 60);
}
function showIndex(el, animate) {
  ensureIndex(el);
  ctx.index.inert = false; ctx.index.style.visibility = '';
  ctx.idx.tint();
  const host = ctx.host, clean = ctx.clean; ctx.host = null; ctx.clean = null;
  if (ctx.lastId) ctx.idx.center(ctx.lastId);
  if (host) {
    const target = ctx.lastId && ctx.idx.figFor(ctx.lastId);
    if (animate && target && !RM()) {
      host.style.pointerEvents = 'none';
      host.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: insetFrom(target.getBoundingClientRect()) }], { duration: 280, easing: EASE_IO, fill: 'forwards' })
        .finished.catch(() => {}).then(() => dropHost(host, clean));
    } else dropHost(host, clean);
    setTimeout(() => ctx.index?.querySelector('.wk-h')?.focus({ preventScroll: true }), 60);
  }
}

if (HAS_DOM && window.APP && window.APP.on) {
  const h1Focusable = el => el.querySelectorAll('.wk-h, .wk-title').forEach(h => { h.tabIndex = -1; });
  window.APP.on('/work', {
    enter(el, params = [], prev) {
      if (ctx.leaveT) { clearTimeout(ctx.leaveT); ctx.leaveT = 0; ctx.pendingDrop?.(); ctx.pendingDrop = null; }
      ctx.el = el; injectDefs(el);
      const id = params[0] && byId(params[0]) ? params[0] : null;
      const same = !!prev && prev.base === '/work';
      if (id) openCase(el, id, same); else showIndex(el, same);
      h1Focusable(el);
    },
    leave(el) {
      // let the shell's closing clip finish over the current view, then tidy up
      const host = ctx.host, clean = ctx.clean; ctx.host = null; ctx.clean = null;
      ctx.pendingDrop = () => { dropHost(host, clean); el.style.backgroundColor = ''; if (ctx.index) { ctx.index.inert = false; ctx.index.style.visibility = ''; } };
      ctx.leaveT = setTimeout(() => { ctx.leaveT = 0; ctx.pendingDrop?.(); ctx.pendingDrop = null; }, 300);
    },
  });
}
