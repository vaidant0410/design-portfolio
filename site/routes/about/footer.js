// footer.js: the finale both About and Contact end on (peak-end). Rebuilt from the earlier footer:
// a print of each project stands on a paper plinth (CSS 3D), in front of a full-bleed gradient backdrop;
// under it the link columns and his name embossed in the paper, its highlight turning with the pointer.
import { html, useRef, useEffect, useMemo, DATA, CONTACT, img, go, RM } from '../../core.js';
import { Field } from './kit.js';

const SHELF = [                       // which print stands for each project, and where it stands (x %, row)
  ['screen', 'reel1-a', 11, 'b'], ['zod', 'z-post7', 23, 'f'], ['c2c', 'c2c-landing', 36, 'b'], ['acm', 'acm-splash', 44, 'f'],
  ['ocs', 'ocs-l-design', 62, 'b'], ['dsp', 'dsp-story', 59, 'f'], ['ocsd', 'ocs-design-welcome', 88, 'b'], ['logs', 'logs-jiya', 78, 'f']
];
const PAGES = [['work', 'Work'], ['film', 'Film'], ['about', 'About'], ['notes', 'How it’s made'], ['refs', 'References'], ['contact', 'Contact']];
const nav = h => e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return; e.preventDefault(); go(h, e.currentTarget); };

/** grad: { preset, colors, kind, params, fallback } for the backdrop behind the shelf. */
export function Footer({ grad }) {
  const ref = useRef(null);
  const S = useMemo(() => Object.fromEntries(DATA.scenes.map(s => [s.id, s])), []);
  const prints = useMemo(() => {
    let seed = 5; const q = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    return SHELF.filter(([id, k]) => S[id] && DATA.works[k]).map(([id, k, x, row], i) => ({ id, k, x, row, i, w: DATA.works[k], ry: ((q() - 0.5) * 34).toFixed(1) }));
  }, []);
  // the light follows the pointer (fine pointers only)
  useEffect(() => {
    const f = ref.current; if (!f || RM || !matchMedia('(hover: hover)').matches) return;
    let pend = null, raf = 0;
    const mv = e => { const r = f.getBoundingClientRect(); pend = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!pend) return; const [x, y] = pend; pend = null;
      f.style.setProperty('--lx', (x * 100).toFixed(1) + '%'); f.style.setProperty('--ly', (y * 100).toFixed(1) + '%');
      f.style.setProperty('--ex', ((0.5 - x) * 2).toFixed(3)); f.style.setProperty('--ey', ((0.3 - y) * 2).toFixed(3)); }); };
    const lv = () => { for (const k of ['--lx', '--ly', '--ex', '--ey']) f.style.removeProperty(k); };
    f.addEventListener('pointermove', mv, { passive: true }); f.addEventListener('pointerleave', lv);
    return () => { cancelAnimationFrame(raf); f.removeEventListener('pointermove', mv); f.removeEventListener('pointerleave', lv); };
  }, []);
  return html`<footer className="ab-foot" ref=${ref}>
    <div className="ab-foot-scene">
      ${grad && html`<div className="ab-foot-back"><${Field} ...${grad} /></div>`}
      <div className="ab-foot-top">
        ${prints.map(p => html`<a key=${p.id} className=${'ab-print ab-print-' + p.row} href=${'#work-' + p.id} onClick=${nav('work-' + p.id)}
            style=${{ '--x': p.x, '--ar': (p.w.w / p.w.h2).toFixed(3), '--ry': p.ry + 'deg' }} aria-label=${S[p.id].title}>
          <img src=${img(p.k)} alt="" width=${p.w.w} height=${p.w.h2} loading="lazy" decoding="async" draggable="false" />
        </a>`)}
      </div>
    </div>
    <div className="ab-foot-slab">
      <nav className="ab-foot-cols" aria-label="Footer">
        <div><h2 className="ab-foot-h">Pages</h2><ul>${PAGES.map(([h, t]) => html`<li key=${h}>${h === 'film'
          ? html`<a href="film/">${t}</a>` : html`<a href=${'#' + h} onClick=${nav(h)}>${t}</a>`}</li>`)}</ul></div>
        <div><h2 className="ab-foot-h">Projects</h2><ul>${DATA.scenes.map(s => html`<li key=${s.id}><a href=${'#work-' + s.id} onClick=${nav('work-' + s.id)}>${s.nav}</a></li>`)}</ul></div>
        <div><h2 className="ab-foot-h">Contact</h2><ul>
          <li><a href=${'mailto:' + CONTACT.email}>Email</a></li>
          <li><a href=${CONTACT.linkedin} target="_blank" rel="noopener">LinkedIn</a></li>
          <li><a href=${'tel:' + CONTACT.tel}>Phone</a></li></ul></div>
      </nav>
      <p className="ab-foot-name" aria-hidden="true"><span>Vaidant</span> <span>Tyagi</span></p>
      <p className="ab-foot-credit">Designed and built by Vaidant Tyagi in Vellore, 2026.</p>
    </div>
  </footer>`;
}
