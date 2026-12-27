// One project (#work-<id>): the book lies open at its page above (work/book.js); below it a sheet of the same paper with
// the project's name and facts, its pictures and words (routes/work/pages/<id>.js), and the pages before and after it.
//
// A page module default-exports Page({ s, openAt, scroller, lenis }). openAt(key, el, keys?) opens the lightbox.
import { html, useState, useEffect, useLayoutEffect, useRef, useMemo, go, APP } from '../../core.js';
import { byId, neighbours, useRouteScroll, jumpTo } from './util.js';
import { SPREADS } from '../home/intro-plan.js';
import { Piece, Poster, Specs, Words } from './parts.js';
import { headHeight } from './book.js';
import { Motes } from '../../lib/motes.js';
import { PaperSheet } from './sheet.js';

const pages = new Map();
function usePage(id) {
  const [Page, setPage] = useState(() => pages.get(id) || null);
  useEffect(() => {
    if (pages.has(id)) return;
    let dead = false;
    import(`./pages/${id}.js`).then(m => m.default, e => { console.warn(`pages/${id}.js`, e); return Plain; })
      .then(P => { pages.set(id, P); if (!dead) setPage(() => P); });
    return () => { dead = true; };
  }, [id]);
  return Page;
}
/** The plain layout: the words, then every picture. */
const Plain = ({ s, openAt }) => html`<div className="wk-sec"><${Words} s=${s} />${s.all.map(k => html`<${Piece} key=${k} k=${k} openAt=${openAt} />`)}</div>`;

export function WorkCase({ id }) {
  const s = byId(id), page = SPREADS.find(p => p.id === id);
  const root = useRef(null), order = useMemo(() => [...s.order, ...s.all.filter(k => !s.order.includes(k))], [id]);
  const { scroller, lenis } = useRouteScroll(root), { prev, next } = neighbours(id), Page = usePage(id);
  const [head, setHead] = useState(headHeight);
  useLayoutEffect(() => { jumpTo(root.current, 0, lenis); }, [id]);
  useEffect(() => { let w = innerWidth; const f = () => { if (innerWidth !== w || innerWidth > 900) { w = innerWidth; setHead(headHeight()); } }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);

  const openAt = (k, el, keys = order) => APP.lightbox(keys, Math.max(0, keys.indexOf(k)), el);
  const to = (e, h) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(h); };
  return html`<article className="wk-case" data-id=${id} ref=${root} style=${{ '--page': page.page, '--a': page.a, '--head': head + 'px' }}>
    <div className="wk-body">
      <${PaperSheet} id=${id} />
      <div className="air wk-air"><${Motes} kind=${id} amount=${1.1} lamp=${[0.5, 0]} /></div>
      <header className="wk-top">
        <div><h1 tabIndex="-1">${s.title}</h1><p className="wk-credit">${s.credit.replace(/\.$/, '')}</p></div>
        <${Specs} s=${s} />
      </header>
      ${Page && html`<${Page} s=${s} openAt=${openAt} scroller=${scroller} lenis=${lenis} />`}
    </div>
    <nav className="wk-pn" aria-label="More projects">
      ${[['Previous', prev], ['Next', next]].map(([l, p]) => html`<a key=${l} href=${'#work-' + p.id} onClick=${e => to(e, 'work-' + p.id)}>
        <${Poster} id=${p.id} className="wk-pn-pic" /><span className="l">${l}</span><span className="n">${p.nav}</span>
      </a>`)}
    </nav>
  </article>`;
}
