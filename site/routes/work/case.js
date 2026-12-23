// One case study (#work-<id>): the project's header with its own world and the title set in with SplitText,
// then the project's page (routes/work/pages/<id>.js, or the plain layout below), then the neighbouring projects.
//
// A page module default-exports Page({ s, heroRef, openAt, scroller, lenis }). heroRef goes on the element
// that shows the cover s.key, with data-flip-id="wk-<id>" (the picture that grows out of the index card).
// openAt(key, el, keys?) opens the lightbox.
import { html, useState, useEffect, useLayoutEffect, useRef, useMemo, go, APP, ensureCss } from '../../core.js';
import { byId, neighbours, Field, paletteStyle, useRouteScroll, jumpTo } from './util.js';
import { bus, capture, flipInto, splitIn } from './anim.js';
import { C2CWorld, ZodWorld, AcmWorld, OcsWorld, DspWorld, Tangram } from './worlds.js';
import { Piece, PieceNav, Specs, Copy } from './parts.js';
import { Backdrop } from './backdrop.js';

ensureCss('work-case.css');

const HINT = {
  c2c: 'Point at the night sky, or tap it, for a gust of petals.',
  zod: 'Tap the water to scatter the fish.',
  ocs: 'Point at a corner of the board to tilt it, or tap the board to roll the die.',
  ocsd: 'Point at the pieces, or tap them, and they fit together into one square.',
  acm: 'Move across the print, or drag on it, to move the light.',
  dsp: 'Move across the mesh, or drag on it, to raise the ground.',
};
const WORLD = { c2c: C2CWorld, zod: ZodWorld, acm: AcmWorld, ocs: OcsWorld, dsp: DspWorld };

/* ---------------------------------------------------------------- the project's page */
const pages = new Map();
function usePage(id) {
  const [Page, setPage] = useState(() => pages.get(id) || null);
  useEffect(() => {
    if (pages.has(id)) return;
    let dead = false;
    import(`./pages/${id}.js`).then(m => m.default, e => { console.warn(`pages/${id}.js`, e); return Generic; })
      .then(P => { pages.set(id, P); if (!dead) setPage(() => P); });
    return () => { dead = true; };
  }, [id]);
  return Page;
}

/** The plain layout: text and facts beside the cover, the other pieces under it. */
function Generic({ s, heroRef, openAt, scroller }) {
  const rest = s.all.filter(k => k !== s.key), nav = s.all.length > 2;
  return html`<div className="pg-wrap">
    <${Backdrop} kind="canvas" draw=${(g, w, h) => bands(g, w, h, s)} />
    <div className="pg">
      <div className="pg-row">
        <div className="c-4 wk-lead"><${Copy} s=${s} /><${Specs} s=${s} /></div>
        <${Piece} k=${s.key} openAt=${openAt} refEl=${heroRef} className="c-8 wk-cover" />
      </div>
      ${rest.length > 0 && html`<div className="pg-row">
        ${nav && html`<div className="c-2 wk-navcol"><${PieceNav} keys=${s.all} scroller=${scroller} /></div>`}
        <div className=${(nav ? 'c-10' : 'c-12') + ' wk-pieces'}>${rest.map(k => html`<${Piece} key=${k} k=${k} openAt=${openAt} />`)}</div>
      </div>`}
    </div>
  </div>`;
}
// wide soft swells in the project's two inks, drawn once
function bands(g, w, h, s) {
  for (let i = 0; i < 5; i++) {
    const y = h * (0.18 + i * 0.19);
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w + 24; x += 24) g.lineTo(x, y + Math.sin(x / w * 5 + i * 1.9) * h * 0.07 + Math.sin(x / w * 11 - i) * h * 0.02);
    g.lineTo(w, h); g.closePath();
    g.globalAlpha = 0.05; g.fillStyle = s.pal[2 + i % 2]; g.fill();
  }
  g.globalAlpha = 1;
}

/* ---------------------------------------------------------------- the case */
export function WorkCase({ id }) {
  const s = byId(id);
  const root = useRef(null), head = useRef(null), title = useRef(null), hero = useRef(null);
  const order = useMemo(() => [...s.order, ...s.all.filter(k => !s.order.includes(k))], [id]);
  const { scroller, lenis } = useRouteScroll(root);
  const { prev, next } = neighbours(id);
  const World = WORLD[id];
  const Page = usePage(id);

  useLayoutEffect(() => {
    jumpTo(root.current, 0, lenis);
    bus.lastCase = id;
    const undo = splitIn(title.current); // focus is the shell's job (it moves to the h1 if it got lost)
    return () => { undo(); };
  }, [id]);
  useLayoutEffect(() => { if (Page) flipInto(hero.current, id); }, [Page]);

  const openAt = (k, el, keys = order) => APP.lightbox(keys, Math.max(0, keys.indexOf(k)), el);
  const toIndex = e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault();
    if (hero.current && hero.current.getBoundingClientRect().bottom > 0) capture(hero.current, id, true);
    go('work');
  };
  const toCase = (e, nid) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go('work-' + nid); };

  return html`<article className="r-work wk-case tone-dark" data-id=${id} ref=${root} style=${paletteStyle(s)}>
    <header className=${'wk-head wk-head-' + id} ref=${head}>
      <div className="wk-hbg"><${Field} preset=${id} interactive=${false} /></div>
      ${World && html`<div className="wk-fx"><${World} s=${s} hostRef=${head} /></div>`}
      <div className="wk-in wk-head-in">
        <a className="wk-all" href="#work" onClick=${toIndex}>All work</a>
        <h1 className=${'wk-title' + (/[gjpqy,]/.test(s.title) ? ' has-desc' : '')} ref=${title} tabIndex="-1">${s.title}</h1>
        <p className="wk-credit">${s.credit}</p>
        ${HINT[id] && html`<p className="wk-hint">${HINT[id]}</p>`}
      </div>
      ${id === 'ocsd' && html`<div className="wk-tgwrap"><${Tangram} /></div>`}
    </header>
    <div className="wk-body">${Page && html`<${Page} s=${s} heroRef=${hero} openAt=${openAt} scroller=${scroller} lenis=${lenis} />`}</div>
    <nav className="wk-in wk-pn" aria-label="More projects">
      ${[['Previous project', prev, 'wk-pv'], ['Next project', next, 'wk-nx']].map(([l, p, c]) => html`<a key=${c} className=${'wk-pn-a ' + c} href=${'#work-' + p.id} onClick=${e => toCase(e, p.id)} style=${paletteStyle(p)}>
        <${Field} preset=${p.id} className="wk-pn-f" />
        <span className="l">${l}</span><span className="n">${p.title}</span>
      </a>`)}
    </nav>
  </article>`;
}
