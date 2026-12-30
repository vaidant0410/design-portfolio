// The picture side of the postcard: a big-letter greeting on the cutting mat. The letters are thick paper, each one is
// filled with a project's picture and opens that project. An upright card has room for fewer letters in a row, so it
// says SAY HI there. Plain SVG, so the letters stay sharp and nothing draws while idle.
import { html, useRef, useState, useEffect, useLayoutEffect, DATA, img, go } from '../../core.js';
import { paintMat } from '../home/mat.js';

// project, picture, and the part of it to show: its middle across and down, how much of its height, and the most of its
// width a letter may take. A picture with no middle across starts at the letter's own left edge.
const HELLO = [['zod', 'z-story', 0.86, 0.69, 0.25], ['c2c', 'c2c-landing', 0.16, 0.405, 0.57], ['ocs', 'ocs-l-board', null, 0.5, 1], ['ocsd', 'ocs-design-landing', 0.45, 0.61, 0.63], ['screen', 'reel1-a', 0.29, 0.56, 0.86]];
const SAY_HI = [['zod', 'z-story', 0.865, 0.322, 0.25], HELLO[1], ['ocs', 'ocs-l-board', 0.5, 0.5, 1], ['ocsd', 'ocs-design-landing', 0.5, 0.61, 0.63, 0.45], ['screen', 'reel1-a', 0.645, 0.63, 0.74]];
/** The drawing takes the shape of the card: only its height differs from one screen to the next. */
const shape = (tall, ratio) => tall
  ? (h => ({ w: 480, h, rows: ['SAY', 'HI'], cap: Math.min(330, (h - 212) / 2), gap: 20, side: 28, name: 20, apart: 36 }))(Math.max(560, 480 * ratio))
  : (h => ({ w: 1008, h, rows: ['HELLO'], cap: Math.min(390, h - 176), gap: 26, side: 48, name: 22, apart: 0 }))(Math.max(400, 1008 * ratio));
const CAP = 0.686, INK = 0.04, DEEP = 13; // Archivo's cap height, the space before its L, and how thick the paper is

export function Hello({ tall }) {
  const [ratio, setRatio] = useState(0), S = shape(tall, ratio || (tall ? 1.6 : 0.54)), box = useRef(null), mat = useRef(null), probe = useRef(null), [at, setAt] = useState(null);
  const letters = S.rows.join('').split('');

  // the mat under it, for whatever size the card is
  useEffect(() => {
    const el = box.current; let t = 0, was = '';
    const paint = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || was === w + ',' + h) return; was = w + ',' + h; setRatio(+(h / w).toFixed(3)); mat.current.replaceChildren(paintMat(w, h, Math.min(devicePixelRatio || 1, 2))); };
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(paint, was ? 150 : 0); }); ro.observe(el); return () => { ro.disconnect(); clearTimeout(t); };
  }, []);

  // where each letter goes: its real outline is measured, then the row is stretched to the full width
  useLayoutEffect(() => {
    let dead = false; setAt(null); if (!ratio) return;
    const measure = () => {
      if (dead || !probe.current) return; const b = [...probe.current.children].map(t => ({ x: t.getBBox().x, w: t.getComputedTextLength() })); let n = 0;
      const rows = S.rows.length, rowH = S.cap + S.name + 28, top = (S.h - rows * rowH - (rows - 1) * S.apart) / 2;
      setAt(S.rows.flatMap((r, i) => {
        const own = b.slice(n, n += r.length), sum = own.reduce((a, c) => a + c.w, 0), room = S.w - 2 * S.side - DEEP - S.gap * (r.length - 1), k = Math.min(1.5, room / sum);
        let x = (S.w - DEEP - sum * k - S.gap * (r.length - 1)) / 2; return own.map(c => { const o = { x, k, w: c.w * k, y: top + i * (rowH + S.apart) + S.cap }; x += c.w * k + S.gap; return o; });
      }));
    };
    document.fonts.load('900 100px Archivo').then(measure, measure); return () => { dead = true; };
  }, [tall, ratio]);

  const fs = S.cap / CAP, glyph = (ch, p) => html`<text className="hl-t" fontSize=${fs} ...${p}>${ch}</text>`;
  return html`<div className="hl" ref=${box}>
    <div className="hl-mat" ref=${mat}></div>
    <svg viewBox=${`0 0 ${S.w} ${S.h}`} role="group" aria-label=${tall ? 'Say hi' : 'Hello'}>
      <g ref=${probe} visibility="hidden" aria-hidden="true">${letters.map((ch, i) => html`<text key=${i + ch} className="hl-t" fontSize=${fs}>${ch}</text>`)}</g>
      <defs><filter id="hl-soft" x="-20%" y="-20%" width="150%" height="150%"><feGaussianBlur stdDeviation="9" /></filter>
        ${at && letters.map((ch, i) => at[i] && html`<clipPath key=${i} id=${'hl-c' + i}>${glyph(ch, { transform: `scale(${at[i].k} 1)` })}</clipPath>`)}</defs>
      ${at && letters.map((ch, i) => { const p = at[i], [id, key, cx, cy, part, most = 1] = (tall ? SAY_HI : HELLO)[i], d = DATA.works[key], ih = Math.max((S.cap + (cx === null ? 2 : 12)) / part, p?.w / most * d.h2 / d.w), iw = ih * d.w / d.h2, s = DATA.scenes.find(q => q.id === id); if (!p) return null; const own = { transform: `scale(${p.k} 1)` };
        return html`<a key=${i} className="hl-a" href=${'#work-' + id} aria-label=${s.nav} onClick=${e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go('work-' + id, e.currentTarget); }}>
          <g transform=${`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
            <g transform=${`translate(${DEEP + 12} ${DEEP + 16})`}>${glyph(ch, { ...own, className: 'hl-t hl-shade', filter: 'url(#hl-soft)' })}</g>
            <g className="hl-up">
              ${Array.from({ length: DEEP }, (_, n) => DEEP - n).map(n => html`<g key=${n} transform=${`translate(${n} ${n})`}>${glyph(ch, { ...own, className: 'hl-t hl-edge', style: { '--n': n / DEEP } })}</g>`)}
              ${glyph(ch, { ...own, className: 'hl-t hl-rim' })}
              <g clipPath=${`url(#hl-c${i})`}><image href=${img(key)} x=${cx === null ? p.k * fs * INK - 1 : p.w / 2 - cx * iw} y=${-S.cap / 2 - cy * ih} width=${iw} height=${ih} preserveAspectRatio="none" /></g>
            </g>
            <rect className="hl-hit" x="-8" y=${-S.cap - 8} width=${p.w + 28} height=${S.cap + S.name + 50} />
            <text className="hl-n" x=${p.w / 2 + 4} y=${S.name + 32} fontSize=${S.name}>${s.nav}</text>
          </g>
        </a>`; })}
    </svg>
  </div>`;
}
