// OCS 2027-28. The header's table carries on below it: dark felt on the kraft, with a stitched line round
// it, and the screens laid out on it as cards on a board. The die stands beside the board's own screen and
// the cardboard die in the header lands on the same face.
import { html, useState, useRef, useEffect, ensureCss, RM, haptic } from '../../../core.js';
import { Piece, PieceNav, Specs } from '../parts.js';
import { Backdrop } from '../backdrop.js';

ensureCss('pages/ocs.css');

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const FACE = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };
const QUAD = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/** His board screen: it tilts toward the corner you point at, like the board it shows. */
function Board({ openAt, refEl }) {
  const [t, setT] = useState([0, 0]), [rot, setRot] = useState([-22, 28]), [n, setN] = useState(null), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const tilt = (qx, qy) => setT([qy ? (qy < 0 ? 6 : -6) : 0, qx ? (qx < 0 ? -6 : 6) : 0]);
  const roll = () => {
    haptic('tap');
    const v = 1 + Math.floor(Math.random() * 6), [fx, fy] = FACE[v];
    dispatchEvent(new CustomEvent('wk-ocs-roll', { detail: v }));
    setRot(([rx, ry]) => [Math.ceil(rx / 360) * 360 + 720 + fx, Math.ceil(ry / 360) * 360 + 360 + fy]);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { tilt(...QUAD[(v - 1) % 4]); setN(v); }, RM ? 0 : 280);
  };
  return html`<div className="ocs-board" style=${{ '--rx': t[0] + 'deg', '--ry': t[1] + 'deg' }}
    onPointerMove=${e => { if (e.pointerType !== 'mouse' || RM) return; const r = e.currentTarget.getBoundingClientRect(); tilt(e.clientX < r.left + r.width / 2 ? -1 : 1, e.clientY < r.top + r.height / 2 ? -1 : 1); }}
    onPointerLeave=${e => { if (e.pointerType === 'mouse') tilt(0, 0); }}>
    <${Piece} k="ocs-l-board" openAt=${openAt} refEl=${refEl} />
    <div className="ocs-die">
      <button type="button" className="lnk ocs-roll" onClick=${roll}>
        <span className="ocs-cube" aria-hidden="true" style=${{ '--x': rot[0] + 'deg', '--y': rot[1] + 'deg' }}>
          ${[1, 6, 2, 5, 3, 4].map(f => html`<span key=${f} className=${'ocs-face f' + f}>${PIPS[f].map(c => html`<i key=${c} style=${{ gridArea: `${Math.ceil(c / 3)}/${(c - 1) % 3 + 1}` }}></i>`)}</span>`)}
        </span>
        <span>Roll the die</span>
      </button>
      <span className="ocs-rolled" aria-live="polite">${n ? `You rolled a ${n}.` : ''}</span>
    </div>
  </div>`;
}

export default function Page({ s, heroRef, openAt, scroller }) {
  return html`<div className="pg-wrap">
    <${Backdrop} kind="css" className="ocs-felt" />
    <div className="pg pg-ocs"><div className="pg-row">
      <div className="c-2 wk-navcol"><${PieceNav} keys=${s.all} scroller=${scroller} /></div>
      <div className="c-10 ocs-body">
        <${Board} openAt=${openAt} refEl=${heroRef} />
        <div className="ocs-top">
          <${Piece} k="ocs-l-events1" openAt=${openAt} />
          <div className="ocs-words"><p className="ocs-lead">${s.text[0]}</p><p>${s.text[1]}</p><${Specs} s=${s} /></div>
        </div>
        <div className="ocs-pair">
          <${Piece} k="ocs-l-design" openAt=${openAt} />
          <${Piece} k="ocs-l-faq2" openAt=${openAt} />
        </div>
      </div>
    </div></div>
  </div>`;
}
