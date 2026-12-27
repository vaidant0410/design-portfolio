// The Work index (#work): eight projects in one of two layouts (a 3D Rolodex wheel, or a big-type
// Index whose bars open on hover), a bold gradient field that follows the project in front,
// riso cards that resolve on hover and the "Vaidant" pointer.
// From the "10 website effects" reel: the covers stack and fly out on the first visit
// (idx-intro.js), the Index and Rolodex layouts (idx-list.js,
// idx-rolodex.js), and a trail of tumbling 3D cards over the open parts of the page (idx-trail.js).
import { html, useState, useEffect, useLayoutEffect, useRef, useCallback, go, RM, ToggleGroup, motion, AnimatePresence, ensureCss } from '../../core.js';
import { SCENES, Field, paletteStyle, useRouteScroll, jumpTo } from './util.js';
import { quality } from '../../lib/quality.js';
import { FollowingPointer } from './pointer.js';
import { bus, capture, flipInto, splitIn } from './anim.js';
import { finePointer } from './idx-shared.js';
import { introWanted, playStackIntro } from './idx-intro.js';
import { HoverIndex } from './idx-list.js';
import { Rolodex } from './idx-rolodex.js';

ensureCss('type.css');
ensureCss('work-index.css');

const MODES = [['rolodex', 'Rolodex'], ['index', 'Index']];

export function WorkIndex() {
  const root = useRef(null), title = useRef(null), apiRef = useRef(null), registry = useRef(new Map()), trailRef = useRef(null);
  const back = bus.pending?.back ? bus.pending.id : null;
  const [cur, setCur] = useState(() => Math.max(0, SCENES.findIndex(s => s.id === (back || bus.lastCase || SCENES[0].id))));
  const [field, setField] = useState(cur);
  // starts on the Rolodex; a layout someone picks stays for the session
  const [mode, setMode] = useState(() => bus.userMode || 'rolodex');
  const [fine, setFine] = useState(false);
  const { scroller, lenis } = useRouteScroll(root);

  useEffect(() => {
    const mq = matchMedia('(hover: hover) and (pointer: fine)');
    const f = () => setFine(finePointer()); f();
    mq.addEventListener?.('change', f); return () => mq.removeEventListener?.('change', f);
  }, []);
  const pick = v => { if (!v) return; bus.userMode = v; setMode(v); };
  // the field follows the project in front once the layout settles
  useEffect(() => { const t = setTimeout(() => setField(cur), RM ? 0 : 140); return () => clearTimeout(t); }, [cur]);
  useLayoutEffect(() => splitIn(title.current, back ? 0.05 : 0), []);
  // coming back from a case, the card grows back out of its header
  useLayoutEffect(() => {
    if (back) { jumpTo(root.current, bus.indexScroll || 0, lenis); apiRef.current?.centerOn(cur, false); flipInto(apiRef.current?.figFor(back), back, true); }
    else bus.pending = null;
  }, []);
  // first arrival this session: the covers pile up and fly out to their places
  useEffect(() => {
    if (back || !introWanted()) return;
    let cancel = () => {};
    const raf = requestAnimationFrame(() => { cancel = playStackIntro(root.current, () => apiRef.current?.targets?.() || []); });
    return () => { cancelAnimationFrame(raf); cancel(); };
  }, []);
  // the 3D card trail: fine pointers only, loaded on the first mouse move
  useEffect(() => {
    if (!fine || RM || quality.tier < 2) return;
    const el = root.current; let stop = null, dead = false;
    const first = e => {
      if (e.pointerType !== 'mouse') return;
      el.removeEventListener('pointermove', first);
      import('./idx-trail.js').then(m => { if (!dead) stop = m.startTrail(el, trailRef.current); }).catch(() => {});
    };
    el.addEventListener('pointermove', first);
    return () => { dead = true; el.removeEventListener('pointermove', first); stop?.(); };
  }, [fine]);

  const open = useCallback((id, frame) => {
    capture(frame, id);
    bus.indexScroll = (scroller || root.current.closest('.route'))?.scrollTop || 0;
    go('work-' + id);
  }, [scroller]);

  const s = SCENES[field];
  const props = { registry, cur, setCur, open, apiRef };
  return html`<div className=${'r-work wk-index tone-dark is-' + mode} ref=${root} style=${paletteStyle(SCENES[cur])}>
    <div className="wk-ifield">
      <${AnimatePresence} initial=${false}>
        <${motion.div} key=${s.id} className="wk-ifield-l" initial=${{ opacity: 0 }} animate=${{ opacity: 1 }} exit=${{ opacity: 0 }} transition=${{ duration: RM ? 0 : 0.26 }}>
          <${Field} preset=${s.id} />
        <//>
      <//>
    </div>
    <div className="wk-trail" ref=${trailRef} aria-hidden="true"></div>
    <header className="wk-ihead">
      <h1 className="wk-h" ref=${title} tabIndex="-1">Selected work</h1>
      <p className="wk-sub">Sites, apps, posts and reels designed for ACM‑VIT.</p>
      <${ToggleGroup.Root} type="single" className="wk-mode" aria-label="Layout" value=${mode} onValueChange=${pick}>
        ${MODES.map(([v, l]) => html`<${ToggleGroup.Item} key=${v} className="wk-seg" value=${v}>${l}<//>`)}
      <//>
    </header>
    <${FollowingPointer} className=${'wk-stage wk-stage-' + mode}>
      ${mode === 'index' ? html`<${HoverIndex} key="index" open=${open} apiRef=${apiRef} cur=${cur} setCur=${setCur} />`
        : html`<${Rolodex} key="rolodex" ...${props} />`}
    <//>
    <footer className="wk-end">
      <a className="lnk" href="#contact" onClick=${e => { e.preventDefault(); go('contact', e.currentTarget); }}>Contact me</a>
    </footer>
  </div>`;
}
