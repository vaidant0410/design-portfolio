// ACM Connect. The page is the app's own stone paper: three screens first, then each screen in the order
// you meet it, joined by its dashed line, with its engravings standing about as objects under one lamp.
import { html, useEffect, useRef, ensureCss, RM } from '../../../core.js';
import { quality } from '../../../lib/quality.js';
import { Piece, PieceNav, Specs, Copy } from '../parts.js';
import { Backdrop } from '../backdrop.js';
import { DashedPath } from '../path.js';
import { figure } from '../style-woodcut.js';

ensureCss('pages/acm.css');

const FLOW = ['acm-splash', 'acm-login', 'acm-signup', 'acm-events', 'acm-calendar', 'acm-error'];
const KEYS = ['acm-app', ...FLOW, 'acm-final-system-overview', 'acm-engraving-library'];

/** One engraving lifted off his screen: its ink only, so it sits on the page's own paper. */
function Engraving({ name, className }) {
  const cv = useRef(null);
  useEffect(() => {
    let dead = false;
    figure(name).then(({ c }) => {
      const out = cv.current; if (dead || !out) return;
      out.width = c.width; out.height = c.height;
      const g = out.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) { p[i + 3] = p[i]; p[i] = 34; p[i + 1] = 32; p[i + 2] = 30; }
      g.putImageData(d, 0, 0); out.classList.add('is-in');
    }).catch(() => {});
    return () => { dead = true; };
  }, [name]);
  return html`<canvas className=${'acm-eng ' + className} ref=${cv} width="1" height="1" aria-hidden="true"></canvas>`;
}

/** The lamp: a pool of light on the paper follows the pointer, and each engraving's shadow falls away from it. */
function useLamp(root, lamp) {
  useEffect(() => {
    const el = root.current; if (!el || RM || quality.tier === 0 || !matchMedia('(pointer: fine)').matches) return;
    let raf = 0, x = 0, y = 0;
    const put = () => {
      raf = 0;
      if (lamp.current) lamp.current.style.transform = `translate(${x}px,${y}px)`;
      for (const e of el.querySelectorAll('.acm-eng')) {
        const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue;
        const dx = r.left + r.width / 2 - x, dy = r.top + r.height / 2 - y, d = Math.hypot(dx, dy) || 1, k = Math.min(16, d / 30);
        e.style.setProperty('--sx', (dx / d * k).toFixed(1) + 'px'); e.style.setProperty('--sy', (dy / d * k).toFixed(1) + 'px');
      }
    };
    const move = e => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(put); };
    addEventListener('pointermove', move, { passive: true });
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
}

export default function Page({ s, heroRef, openAt, scroller }) {
  const root = useRef(null), flow = useRef(null), lamp = useRef(null);
  useLamp(root, lamp);
  return html`<div className="pg-wrap" ref=${root}>
    <${Backdrop} kind="css" className="acm-paper" fade=${40}><div className="acm-lamp" ref=${lamp}></div></${Backdrop}>
    <div className="pg acm"><div className="pg-row">
    <div className="c-2 wk-navcol"><${PieceNav} keys=${KEYS} scroller=${scroller} /></div>
    <div className="c-10 acm-body">
      <div className="acm-final"><${Piece} k="acm-app" openAt=${openAt} refEl=${heroRef} /></div>

      <div className="acm-intro">
        <div className="acm-words"><${Copy} s=${s} /><${Specs} s=${s} /></div>
        <div className="acm-still">
          <${Engraving} name="hourglass" className="is-hourglass" />
          <${Engraving} name="key" className="is-key" />
          <${Engraving} name="watch" className="is-watch" />
          <${Engraving} name="ticket" className="is-ticket" />
          <${Engraving} name="globe" className="is-globe" />
        </div>
      </div>

      <div className="acm-flow" ref=${flow}>
        <${DashedPath} boxRef=${flow} scroller=${scroller} selector=".acm-step" />
        ${FLOW.map(k => html`<div key=${k} className="acm-step"><${Piece} k=${k} openAt=${openAt} /></div>`)}
      </div>

      <div className="acm-lib"><${Piece} k="acm-final-system-overview" openAt=${openAt} /></div>
      <div className="acm-lib"><${Piece} k="acm-engraving-library" openAt=${openAt} /></div>
    </div>
    </div></div>
  </div>`;
}
