// One case study (#work-<id>): a bold gradient header with the project's own world, the title set in
// with SplitText, the cover that grew out of its index card (GSAP Flip), Figma-like Layers and
// Colour styles panels, the pieces, and the neighbouring projects on their own gradients.
import { html, useState, useEffect, useLayoutEffect, useRef, useMemo, go, APP, RM, ensureCss, haptic } from '../../core.js';
import { RollNum, loadSheet } from './feel.js';
import {
  WORKS, byId, neighbours, Img, Field, paletteStyle, hexToOklch, useAnnounce, useRouteScroll, jumpTo, Swap,
} from './util.js';
import { bus, capture, flipInto, splitIn } from './anim.js';
import { C2CWorld, ZodWorld, AcmWorld, OcsWorld, DspWorld, Tangram } from './worlds.js';
import { Compare } from './compare.js';
import { SeaFloor } from './sea.js';
import { DashedPath } from './path.js';
import { XrayLens } from './case-xray.js';
import { TangramFigure } from './case-figure.js';

ensureCss('work-case.css');

const HINT = {
  screen: 'Drag the line, or point at the frame, to compare the two reels.',
  c2c: 'Point at the night sky, or tap it, for a gust of petals. Brush past a lantern to swing it.',
  zod: 'Tap the water to scatter the fish. Drag a post across the sea floor to reorder them.',
  ocs: 'Point at a corner of the board to tilt it toward that corner, or tap the board to roll the die.',
  ocsd: 'Point at the pieces, or tap them, and they fit together into one square.',
  acm: 'Move across the print, or drag on it, to move the light.',
  dsp: 'Move across the mesh, or drag on it, to raise the ground.',
  logs: 'Turn the page to read what the series is about.',
};
const WORLD = { c2c: C2CWorld, zod: ZodWorld, acm: AcmWorld, ocs: OcsWorld, dsp: DspWorld };
const HERO_KEYS = { screen: ['reel1-a', 'reel2-a'] };

const FrameIcon = () => html`<svg className="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 2v12M10.5 2v12M2 5.5h12M2 10.5h12"/></svg>`;
const Sel = ({ name }) => html`<span className="wk-sel" aria-hidden="true"><span className="wk-tag">${name}</span><b></b><b></b><b></b><b></b></span>`;

/* ---------------------------------------------------------------- pieces */
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const FACE = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };
const QUAD = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

function OcsBoard({ k, openAt }) {
  const [t, setT] = useState([0, 0]); const [rot, setRot] = useState([0, 0]); const [n, setN] = useState(null);
  const tilt = (qx, qy) => setT([qy ? (qy < 0 ? 7 : -7) : 0, qx ? (qx < 0 ? -7 : 7) : 0]);
  const roll = () => {
    haptic('tap');
    const v = 1 + Math.floor(Math.random() * 6), [fx, fy] = FACE[v];
    dispatchEvent(new CustomEvent('wk-ocs-roll', { detail: v })); // the cardboard die in the header lands on the same face
    setRot(([rx, ry]) => [Math.ceil(rx / 360) * 360 + 720 + fx, Math.ceil(ry / 360) * 360 + 360 + fy]);
    setTimeout(() => { tilt(...QUAD[(v - 1) % 4]); setN(v); }, RM ? 0 : 520);
  };
  const w = WORKS[k];
  return html`<figure className="wk-piece wk-tilt" data-k=${k} style=${{ '--ar': (w.w / w.h2).toFixed(4) }}>
    <button type="button" className="wk-open" aria-label=${`Open ${w.t} full size`} style=${{ '--rx': t[0] + 'deg', '--ry': t[1] + 'deg' }}
      onPointerMove=${e => { if (e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); tilt(e.clientX < r.left + r.width / 2 ? -1 : 1, e.clientY < r.top + r.height / 2 ? -1 : 1); }}
      onPointerLeave=${e => { if (e.pointerType === 'mouse') tilt(0, 0); }}
      onClick=${e => openAt(k, e.currentTarget)}>
      <${Img} k=${k} sq=${12} /><${Sel} name=${w.t} />
    </button>
    <figcaption><span className="wk-ft">${w.t}</span><span className="wk-fm">${w.m}</span></figcaption>
    <div className="wk-tool">
      <button type="button" className="wk-btn wk-die" onClick=${roll}>
        <span className="wk-cube" aria-hidden="true" style=${{ '--x': rot[0] + 'deg', '--y': rot[1] + 'deg' }}>
          ${[1, 6, 2, 5, 3, 4].map(f => html`<span key=${f} className=${'wk-face f' + f}>${PIPS[f].map(c => html`<i key=${c} style=${{ gridArea: `${Math.ceil(c / 3)}/${(c - 1) % 3 + 1}` }}></i>`)}</span>`)}
        </span>
        <span>Roll the die</span>
      </button>
      <span className="wk-rolled" aria-live="polite">${n ? html`You rolled a <${RollNum} value=${n} />.` : ''}</span>
    </div>
  </figure>`;
}

function Piece({ k, openAt }) {
  const w = WORKS[k];
  return html`<figure className="wk-piece" data-k=${k} style=${{ '--ar': (w.w / w.h2).toFixed(4) }}>
    <button type="button" className="wk-open" aria-label=${`Open ${w.t} full size`} onClick=${e => openAt(k, e.currentTarget)}>
      <${Img} k=${k} sq=${12} /><${Sel} name=${w.t} />
    </button>
    <figcaption><span className="wk-ft">${w.t}</span><span className="wk-fm">${w.m}</span></figcaption>
  </figure>`;
}

/* ---------------------------------------------------------------- heroes (the shared element) */
function Hero({ s, heroRef, openAt }) {
  const k = s.key, w = WORKS[k];
  if (s.id === 'screen') return html`<div className="wk-hero wk-hero-screen"><${Compare} frameRef=${heroRef} /></div>`;
  if (s.id === 'logs') return html`<${LogsLeaf} s=${s} heroRef=${heroRef} openAt=${openAt} />`;
  return html`<figure className="wk-hero" style=${{ '--ar': (w.w / w.h2).toFixed(4) }}>
    <button type="button" className="wk-open wk-hero-f" ref=${heroRef} data-flip-id=${'wk-' + s.id} aria-label=${`Open ${w.t} full size`} onClick=${e => openAt(k, e.currentTarget)}>
      <${Img} k=${k} eager sq=${16} /><${Sel} name=${w.t} />
    </button>
    <figcaption><span className="wk-ft">${w.t}</span><span className="wk-fm">${w.m}</span></figcaption>
  </figure>`;
}

function LogsLeaf({ s, heroRef, openAt }) {
  const [on, setOn] = useState(false); const k = s.key, w = WORKS[k];
  return html`<figure className="wk-hero wk-flip" style=${{ '--ar': (w.w / w.h2).toFixed(4) }}>
    <div className=${'wk-leaf' + (on ? ' is-flip' : '')} ref=${heroRef} data-flip-id=${'wk-' + s.id}>
      <div className="wk-pg back" aria-hidden=${!on}><p className="wk-eh">LOGS</p><p>${s.credit}</p><p>${s.text[0]}</p></div>
      <button type="button" className="wk-open wk-pg front" inert=${on ? '' : undefined} aria-label=${`Open ${w.t} full size`} onClick=${e => openAt(k, e.currentTarget)}>
        <${Img} k=${k} eager sq=${12} /><${Sel} name=${w.t} />
      </button>
    </div>
    <figcaption><span className="wk-ft">${w.t}</span><span className="wk-fm">${w.m}</span></figcaption>
    <div className="wk-tool"><button type="button" className="wk-btn wk-turn" aria-pressed=${on} onClick=${() => setOn(v => !v)}><${Swap} on=${on} a="Turn the page" b="Turn back" /></button></div>
  </figure>`;
}

/* ---------------------------------------------------------------- panels */
function Swatch({ hex }) {
  const [done, setDone] = useState(false); const t = useRef(0);
  const H = hex.toUpperCase(), c = hexToOklch(hex), light = parseFloat(c.slice(6)) > 0.66;
  const click = async () => {
    const ok = await APP.copy(H);
    if (ok !== false) { haptic('success'); setDone(true); clearTimeout(t.current); t.current = setTimeout(() => setDone(false), 1400); }
  };
  useEffect(() => () => clearTimeout(t.current), []);
  // symbol replace: the chip's colour gives way to a tick (outgoing blurs and shrinks), the hex to "Copied"
  return html`<li><button type="button" className="wk-sw" onClick=${click} aria-label=${`Copy ${H}`}>
    <i style=${{ background: c, color: light ? 'oklch(0.2 0.01 285)' : 'oklch(0.99 0 0)' }}><span className="xsym is-ic"><b data-out=${done ? '' : undefined}></b><svg viewBox="0 0 16 16" aria-hidden="true" data-out=${done ? undefined : ''}><path d="M3.6 8.4l2.9 2.9 5.9-6.4" /></svg></span></i>
    <${Swap} on=${done} a=${H} b="Copied" />
  </button></li>`;
}

/** Phones (or any coarse pointer): the Layers and Colour styles panels open in the shared half sheet. */
const SHEET_Q = '(max-width: 759px), (pointer: coarse)';
function useSheetPanels() {
  const [phone, setPhone] = useState(() => matchMedia(SHEET_Q).matches);
  const [Sheet, setSheet] = useState(null);
  useEffect(() => { const m = matchMedia(SHEET_Q), f = () => setPhone(m.matches); m.addEventListener?.('change', f); return () => m.removeEventListener?.('change', f); }, []);
  useEffect(() => { if (phone && !Sheet) loadSheet().then(S => { if (S) setSheet(() => S); }); }, [phone]);
  return phone && Sheet ? Sheet : null;
}

/** OCS Design: the 3D tangram figure stands beside the pieces (above them on narrower screens). */
const wrapFigure = (id, scroller, pieces) => id !== 'ocsd' ? pieces
  : html`<div className="wk-f3row">${pieces}<${TangramFigure} scroller=${scroller} /></div>`;

/* ---------------------------------------------------------------- the case */
export function WorkCase({ id }) {
  const s = byId(id);
  const root = useRef(null), head = useRef(null), title = useRef(null), hero = useRef(null), pieces = useRef(null);
  const heroKeys = HERO_KEYS[id] || [s.key];
  const base = useMemo(() => [...s.order, ...s.all.filter(k => !s.order.includes(k))], [id]);
  const [order, setOrder] = useState(base);
  const [liveRef, say] = useAnnounce();
  const { scroller, lenis } = useRouteScroll(root);
  const { prev, next } = neighbours(id);
  const World = WORLD[id];
  const Sheet = useSheetPanels();
  const [sheet, setSheetOpen] = useState(null), lastSheet = useRef('layers');
  if (sheet) lastSheet.current = sheet;

  useLayoutEffect(() => {
    jumpTo(root.current, 0, lenis);
    flipInto(hero.current, id);
    bus.lastCase = id;
    const undo = splitIn(title.current); // focus is the shell's job (it moves to the h1 if it got lost)
    return () => { undo(); };
  }, [id]);

  const openAt = (k, el) => { const i = order.indexOf(k); APP.lightbox(order, Math.max(0, i), el); };
  const toIndex = e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault();
    if (hero.current && hero.current.getBoundingClientRect().bottom > 0) capture(hero.current, id, true);
    go('work');
  };
  const toCase = (e, nid) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go('work-' + nid); };
  // a layer picked in the sheet: the sheet goes down, then the picture opens from its place on the page
  const openFromSheet = k => {
    setSheetOpen(null);
    const el = k === s.key ? hero.current : root.current?.querySelector(`.wk-piece[data-k="${k}"] .wk-open`);
    setTimeout(() => openAt(k, el || null), RM ? 0 : 160);
  };
  const onOrder = (o, k, quiet) => { setOrder(o); say(`Moved ${WORKS[k].t} to place ${o.indexOf(k) + 1} of ${o.length}`); };

  const rest = order.filter(k => !heroKeys.includes(k));
  const colourList = html`<ul>${s.sw.map(h => html`<${Swatch} key=${h} hex=${h} />`)}</ul>`;
  const layerList = pick => html`<ol>${order.map(k => html`<li key=${k}><button type="button" className="wk-ly" onClick=${e => pick(k, e.currentTarget)}><${FrameIcon} /><span>${WORKS[k].t}</span></button></li>`)}</ol>`;
  const special = id === 'zod' ? html`<section className="wk-seawrap" aria-label="The posts on the sea floor">
      <p className="wk-hint">Pick up a post and drag it to another place (on a phone, press and hold it first). A tap opens it full size.</p>
      <${SeaFloor} keys=${order} onOrder=${onOrder} openAt=${openAt} />
    </section>` : null;

  return html`<article className="r-work wk-case tone-dark" data-id=${id} ref=${root} style=${paletteStyle(s)}>
    <header className=${'wk-head wk-head-' + id} ref=${head}>
      <div className="wk-hbg"><${Field} preset=${id} interactive=${false} /></div>
      ${World && html`<div className="wk-fx"><${World} s=${s} hostRef=${head} /></div>`}
      <div className="wk-in wk-head-in">
        <a className="wk-all" href="#work" onClick=${toIndex}>All work</a>
        <h1 className="wk-title" ref=${title} tabIndex="-1">${s.title}</h1>
        <p className="wk-credit">${s.credit}</p>
        <p className="wk-hint">${HINT[id]}</p>
      </div>
      ${id === 'ocsd' && html`<div className="wk-tgwrap"><${Tangram} /></div>`}
    </header>
    <div className="wk-in wk-herowrap"><${Hero} s=${s} heroRef=${hero} openAt=${openAt} /></div>
    <div className=${'wk-in wk-grid' + (rest.length === 0 && id !== 'zod' ? ' no-main' : '')}>
      <aside className="wk-side">
        <div className="wk-about">
          <div className="wk-text">${s.text.map((p, i) => html`<p key=${i}>${p}</p>`)}</div>
          <dl className="wk-specs">${s.specs.map(([a, b]) => html`<div key=${a}><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>
          <a className="wk-btn wk-film-case" href=${'film/#' + id}>Watch this project in the film</a>
        </div>
        ${Sheet ? html`<div className="wk-sheetbar">
            <button type="button" className="wk-btn" aria-haspopup="dialog" onClick=${() => setSheetOpen('layers')}>Layers <span className="wk-n"><${RollNum} value=${order.length} /></span></button>
            ${s.sw.length > 0 && html`<button type="button" className="wk-btn" aria-haspopup="dialog" onClick=${() => setSheetOpen('colours')}>Colour styles <span className="wk-n"><${RollNum} value=${s.sw.length} /></span></button>`}
          </div>`
        : html`<div className="wk-panel">
          ${s.sw.length > 0 && html`<section className="wk-colours" aria-label="Colour styles"><h2>Colour styles</h2>${colourList}</section>`}
          <nav className="wk-layers" aria-label="Layers"><h2>Layers</h2>${layerList(openAt)}</nav>
        </div>`}
      </aside>
      ${(rest.length > 0 || id === 'zod') && html`<div className="wk-main">
        ${special}
        ${rest.length > 0 && id !== 'zod' && wrapFigure(id, scroller, html`<div className=${'wk-pieces wk-pieces-' + id} ref=${pieces}>
          ${rest.map(k => id === 'ocs' && k === 'ocs-l-board' ? html`<${OcsBoard} key=${k} k=${k} openAt=${openAt} />` : html`<${Piece} key=${k} k=${k} openAt=${openAt} />`)}
          ${id === 'acm' && html`<${DashedPath} boxRef=${pieces} scroller=${scroller} />`}
        </div>`)}
      </div>`}
    </div>
    <nav className="wk-in wk-pn" aria-label="More projects">
      ${[['Previous project', prev, 'wk-pv'], ['Next project', next, 'wk-nx']].map(([l, p, c]) => html`<a key=${c} className=${'wk-pn-a ' + c} href=${'#work-' + p.id} onClick=${e => toCase(e, p.id)} style=${paletteStyle(p)}>
        <${Field} preset=${p.id} className="wk-pn-f" />
        <span className="l">${l}</span><span className="n">${p.title}</span>
      </a>`)}
    </nav>
    <p className="vh" aria-live="polite" ref=${liveRef}></p>
    <${XrayLens} rootRef=${root} />
    ${Sheet && html`<${Sheet} open=${!!sheet} onOpenChange=${v => { if (!v) setSheetOpen(null); }}
      title=${lastSheet.current === 'colours' ? 'Colour styles' : 'Layers'} className="wk-sheet" bodyClassName="wk-sheet-b">
      ${lastSheet.current === 'colours'
        ? html`<section className="wk-colours" aria-label="Colour styles">${colourList}</section>`
        : html`<nav className="wk-layers" aria-label="Layers">${layerList(k => openFromSheet(k))}</nav>`}
    <//>`}
  </article>`;
}
