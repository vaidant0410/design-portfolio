// Router, tab transitions, lightbox, toasts. Owned by the lead.
// Modules register with APP.on(route, {enter(el, params), leave(el)}). Routes: '/', '/work', '/work/<id>', '/about', '/contact', '/notes', '/refs'.
import { DATA, img } from './data.js';

const RM = matchMedia('(prefers-reduced-motion: reduce)');
const hooks = {};
let cur = null, origin = null, from_ = null;
const openers = {};   // tab base -> the element that opened it, so focus can go back there on the way home

export const APP = {
  RM, DATA, img,
  on(base, h) { hooks[base] = h; },
  /** Go to a route. from = element the move starts from (origin-aware open). */
  go(route, from) {
    if (from && from.getBoundingClientRect) { origin = from.getBoundingClientRect(); from_ = from; }
    if (location.hash !== '#' + route) location.hash = route; else route_();
  },
  toast(msg) {
    const ol = document.getElementById('toasts');
    const li = document.createElement('li');
    li.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7"/></svg><span></span>';
    li.querySelector('span').textContent = msg;
    ol.prepend(li); restack();
    setTimeout(() => { li.classList.add('out'); setTimeout(() => { li.remove(); restack(); }, 260); }, 2600);
    function restack() { [...ol.children].forEach((x, i) => { x.style.setProperty('--i', i); x.style.zIndex = 10 - i; }); [...ol.children].slice(4).forEach(x => x.remove()); }
  },
  async copy(text, label) {
    try { await navigator.clipboard.writeText(text); APP.toast(label || 'Copied'); return true; }
    catch { APP.toast('Copy didn\u2019t work here. Select the text instead.'); return false; }
  },
  /** Open the lightbox on list of work keys at index i, growing from element `from`. */
  lightbox(keys, i = 0, from) { LB.open(keys, i, from); },
  route() { return cur; },
};
window.APP = APP;

function parse() {
  const h = location.hash.replace(/^#/, '') || '/';
  const parts = h.split('/').filter(Boolean), base = '/' + (parts[0] || '');
  // anything that isn't a route (an old link, a stray #id) shows the home screen instead of leaving it inert
  if (!['/', '/work', '/about', '/contact', '/notes', '/refs'].includes(base)) return { path: '/', base: '/', params: [] };
  return { path: h, base, params: parts.slice(1) };
}

function setOrigin(el) {
  const r = origin; origin = null;
  if (!r || RM.matches) { el.style.removeProperty('--ox'); return; }
  const W = innerWidth, H = innerHeight;
  el.style.setProperty('--ox', r.left + 'px'); el.style.setProperty('--oy', r.top + 'px');
  el.style.setProperty('--or', (W - r.right) + 'px'); el.style.setProperty('--ob', (H - r.bottom) + 'px');
}

function route_() {
  const r = parse();
  const prev = cur; cur = r;
  const label = { '/': '', '/work': 'Work', '/about': 'About', '/contact': 'Contact', '/notes': 'How it\u2019s made', '/refs': 'References' }[r.base] ?? '';
  let here = label;
  if (r.base === '/work' && r.params[0]) { const s = DATA.scenes.find(s => s.id === r.params[0]); if (s) here = 'Work / ' + s.nav; }
  document.querySelector('#bar .here').textContent = here;
  document.title = here ? `${here} \u2014 Vaidant Tyagi` : 'Vaidant Tyagi, designer';
  document.querySelectorAll('#dock .dk').forEach(a => { if (a.dataset.go === r.base) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });

  // leave the old tab
  if (prev && prev.base !== r.base) {
    const old = document.querySelector(`.tab[data-tab="${prev.base}"]`);
    hooks[prev.base]?.leave?.(old || document.getElementById('home'));
    if (old) {
      if (RM.matches || r.base !== '/') old.hidden = true;
      else { old.classList.add('closing'); setTimeout(() => { old.hidden = true; old.classList.remove('closing'); }, 280); }
    }
  }
  const home = document.getElementById('home');
  home.inert = r.base !== '/';
  const opener = from_ || document.activeElement; from_ = null;
  // back home: focus was left inside the tab that just closed, so put it back on what opened that tab (or the dock's Home)
  if (r.base === '/' && prev && prev.base !== '/') {
    const a = document.activeElement, old = document.querySelector(`.tab[data-tab="${prev.base}"]`);
    if (!a || a === document.body || (old && old.contains(a))) {
      const t = openers[prev.base];
      (t && t.isConnected && !t.closest('.tab') ? t : document.querySelector('#dock .dk[data-go="/"]'))?.focus({ preventScroll: true });
    }
  }
  const el = document.querySelector(`.tab[data-tab="${r.base}"]`);
  if (el) {
    const fresh = el.hidden;
    if (fresh) { if (opener && opener !== document.body && !el.contains(opener)) openers[r.base] = opener; setOrigin(el); el.hidden = false; el.scrollTop = 0; if (!RM.matches) { el.classList.remove('opening'); void el.offsetWidth; el.classList.add('opening'); setTimeout(() => el.classList.remove('opening'), 460); } }
    hooks[r.base]?.enter?.(el, r.params, prev);
    if (fresh) setTimeout(() => { const h = el.querySelector('h1,h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }, 40);
  } else if (r.base === '/') {
    hooks['/']?.enter?.(home, r.params, prev);
  }
}

// clicks on [data-go] anywhere
document.addEventListener('click', e => {
  const a = e.target.closest('[data-go]'); if (!a) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); APP.go(a.dataset.go, a);
});
document.addEventListener('keydown', e => {
  // the grid overlay (refs.js) takes Escape first when it is showing
  if (e.key === 'Escape' && cur && cur.base !== '/' && !document.getElementById('lb').open && !document.documentElement.classList.contains('rf-grid-on')) {
    if (cur.base === '/work' && cur.params[0]) APP.go('/work'); else APP.go('/');
  }
});
addEventListener('hashchange', route_);

// Vellore clock with rolling digits handled by CSS-free swap (tabular nums)
function tick() {
  const t = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(new Date());
  const c = document.getElementById('clk'); if (c.textContent !== t) c.textContent = t;
}
tick(); setInterval(tick, 10000);

// ---------- Lightbox ----------
const LB = (() => {
  const d = document.getElementById('lb'), im = d.querySelector('img'), cap = d.querySelector('figcaption');
  let keys = [], i = 0, opener = null;
  function show() {
    const k = keys[i], w = DATA.works[k];
    im.src = img(k); im.width = w.w; im.height = w.h2; im.alt = w.a; cap.textContent = w.t + (w.m ? ' \u2014 ' + w.m : '');
    d.querySelector('.lb-p').hidden = d.querySelector('.lb-n').hidden = keys.length < 2;
  }
  d.querySelector('.lb-x').onclick = () => d.close();
  d.querySelector('.lb-p').onclick = () => { i = (i + keys.length - 1) % keys.length; show(); };
  d.querySelector('.lb-n').onclick = () => { i = (i + 1) % keys.length; show(); };
  d.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') d.querySelector('.lb-p').click(); if (e.key === 'ArrowRight') d.querySelector('.lb-n').click(); });
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => opener?.focus?.());
  return {
    open(k, j, from) {
      keys = k; i = j; opener = from || document.activeElement; show();
      if (from && !RM.matches) {
        const r = from.getBoundingClientRect();
        d.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
      }
      d.showModal();
    }
  };
})();

// Modules load after the shell is ready; each registers its own routes.
const mods = ['./home.js', './work.js', './card.js', './refs.js'];
await Promise.allSettled(mods.map(m => import(m).catch(err => console.error(m, err))));
route_();
