// The intro's pop-up book, lying open on the desk of the Work pages. It fits itself into the part of the window that is
// free (beside the list on the contents page, above the sheet on a project's page) and turns its pages when the project
// changes. Pictures standing on the page open full size. Until it has loaded, and where 3D isn't
// available, a still of the same page is there (i/pop, rendered from this very scene).
import { html, useEffect, useRef, useState, useRouteCtx, APP, go } from '../../core.js';
import { quality, onQuality } from '../../lib/quality.js';
import { SPREADS } from '../home/intro-plan.js';
import { Motes } from '../../lib/motes.js';
import { byId } from './util.js';

const at = id => SPREADS.findIndex(s => s.id === id), wide = matchMedia('(min-width: 56rem)');
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const bar = () => Math.max(48, 3 * rem());
/** How much of the window a project's header takes. */
export const headHeight = () => Math.max(420, Math.min(innerHeight * 0.78, innerWidth * 1.7));

export const Still = ({ id, className = '', sizes, lazy = false }) => html`<picture className=${className}>
  <source media="(max-aspect-ratio: 19/20)" srcSet=${`i/pop/${id}-tall.webp`} /><img src=${`i/pop/${id}.webp`} alt="" decoding="async" loading=${lazy ? 'lazy' : undefined} draggable="false" />
</picture>`;

export function Book({ id, hot }) {
  const host = useRef(null), api = useRef(null), now = useRef({}), { active } = useRouteCtx();
  const [flat, setFlat] = useState(!quality.gl), [live, setLive] = useState(false);
  now.current = { id, hot };

  useEffect(() => {
    if (flat) return;
    let dead = false, a = null;
    const region = (W, H) => {
      const b = bar();
      if (now.current.id || !wide.matches) return { x: 0, y: b, w: W, h: headHeight() - b };
      const left = 28.5 * rem(); return { x: left, y: b + 8, w: W - left - 16, h: H - b - 24 };
    };
    import('../home/intro-scene.js').then(m => dead ? null : m.mountIntro(host.current, { onTierOut: () => setFlat(true), desk: { at: Math.max(1, at(now.current.hot)), region, up: () => true } })).then(x => {
      if (dead) { x?.dispose(); return; } if (!x) { setFlat(true); return; }
      a = api.current = x; setLive(true); x.open(at(now.current.hot));
    }).catch(e => { console.warn('book:', e?.message || e); if (!dead) setFlat(true); });
    const off = onQuality(q => { if (q.tier === 0) setFlat(true); });
    // if the graphics driver resets, the still stands in until the scene is back
    const el = host.current, gone = () => setLive(false), back = () => { if (api.current) setLive(true); };
    el.addEventListener('webglcontextlost', gone, true); el.addEventListener('webglcontextrestored', back, true);
    return () => { dead = true; off(); el.removeEventListener('webglcontextlost', gone, true); el.removeEventListener('webglcontextrestored', back, true); a?.dispose(); api.current = null; setLive(false); };
  }, [flat]);

  // pointing at another project turns the page, but not for every one the pointer runs across
  useEffect(() => { const t = setTimeout(() => api.current?.open(at(hot)), id ? 0 : 110); return () => clearTimeout(t); }, [hot, id, live]);
  useEffect(() => { api.current?.place(); }, [id]);
  useEffect(() => { api.current?.setActive(active); }, [active, live]);

  // a picture that stands on the page can be opened; on the contents page the whole book leads to its project
  const over = useRef(0);
  const move = e => {
    if (e.pointerType !== 'mouse') return; const x = api.current, el = e.currentTarget; x?.point(e); if (over.current) return;
    const ev = { clientX: e.clientX, clientY: e.clientY }; over.current = requestAnimationFrame(() => { over.current = 0; el.style.cursor = now.current.id ? (x?.pick(ev) ? 'zoom-in' : '') : 'pointer'; });
  };
  const click = e => {
    if (!id) { go('work-' + hot, null); return; }
    const k = api.current?.pick(e), s = byId(id); if (k) { const keys = [...s.order, ...s.all.filter(x => !s.order.includes(x))]; APP.lightbox(keys, keys.indexOf(k), null); }
  };
  return html`<div className=${'wk-book' + (live ? ' is-live' : '')} ref=${host} aria-hidden="true" onPointerMove=${move} onPointerLeave=${() => api.current?.point(null)} onClick=${click}>
    <${Still} id=${hot} key=${hot} className="wk-still" />
    <${Motes} kind=${hot} amount=${id ? 0.6 : 0.9} lamp=${[0.6, 0.35]} />
  </div>`;
}
