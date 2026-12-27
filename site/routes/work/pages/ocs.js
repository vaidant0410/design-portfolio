// OCS: the board tilts toward the corner you point at, like the board it shows, and a card die picks a corner.
import { html, useState, useRef, useEffect, RM, haptic } from '../../../core.js';
import { Piece, Words } from '../parts.js';

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const FACE = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };
const QUAD = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/** His board screen: it tilts toward the corner you point at, like the board it shows. */
function Board({ openAt }) {
  const [t, setT] = useState([0, 0]), [rot, setRot] = useState([-22, 28]), [n, setN] = useState(null), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const tilt = (qx, qy) => setT([qy ? (qy < 0 ? 6 : -6) : 0, qx ? (qx < 0 ? -6 : 6) : 0]);
  const roll = () => {
    haptic('tap');
    const v = 1 + Math.floor(Math.random() * 6), [fx, fy] = FACE[v];
    setRot(([rx, ry]) => [Math.ceil(rx / 360) * 360 + 720 + fx, Math.ceil(ry / 360) * 360 + 360 + fy]);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { tilt(...QUAD[(v - 1) % 4]); setN(v); }, RM ? 0 : 420);
  };
  return html`<div className="ocs-board" style=${{ '--rx': t[0] + 'deg', '--ry': t[1] + 'deg' }}
    onPointerMove=${e => { if (e.pointerType !== 'mouse' || RM) return; const r = e.currentTarget.getBoundingClientRect(); tilt(e.clientX < r.left + r.width / 2 ? -1 : 1, e.clientY < r.top + r.height / 2 ? -1 : 1); }}
    onPointerLeave=${e => { if (e.pointerType === 'mouse') tilt(0, 0); }}>
    <${Piece} k="ocs-l-board" openAt=${openAt} eager />
    <div className="ocs-die">
      <button type="button" className="lnk ocs-roll" onClick=${roll}>
        <span className="ocs-cube" aria-hidden="true" style=${{ '--x': rot[0] + 'deg', '--y': rot[1] + 'deg' }}>
          ${[1, 6, 2, 5, 3, 4].map(f => html`<span key=${f} className=${'ocs-face f' + f}>${PIPS[f].map(c => html`<i key=${c} style=${{ gridArea: `${Math.ceil(c / 3)}/${(c - 1) % 3 + 1}` }}></i>`)}</span>`)}
        </span>
        <span>Roll the die</span>
      </button>
      <span className="ocs-rolled" aria-live="polite">${n ? `You rolled a ${n}` : ''}</span>
    </div>
  </div>`;
}

export default function Page({ s, openAt }) {
  return html`<div className="wk-sec">
    <${Board} openAt=${openAt} />
    <div className="wk-two" style=${{ '--cols': 'minmax(0,7fr) minmax(0,5fr)' }}><${Piece} k="ocs-l-events1" openAt=${openAt} /><${Words} s=${s} /></div>
    <div className="wk-two"><${Piece} k="ocs-l-design" openAt=${openAt} /><${Piece} k="ocs-l-faq2" openAt=${openAt} /></div>
  </div>`;
}
