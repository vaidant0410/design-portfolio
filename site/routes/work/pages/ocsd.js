// OCS, the Design domain. The header's maroon carries on under the page as cut paper: big flat pieces of
// the same seven shapes, laid at the edges. The folded figure stands beside the frames and re-forms as
// they pass; the applicant flow runs the full width at the end.
import { html, ensureCss } from '../../../core.js';
import { Piece, PieceNav, Specs } from '../parts.js';
import { Backdrop } from '../backdrop.js';
import { TangramFigure } from '../case-figure.js';

ensureCss('pages/ocsd.css');

// flat sheets of paper in tangram shapes: [points in a 1440 x 900 sheet, lightness step]
const SHEETS = [
  ['0,0 330,0 0,330', 1], ['0,330 0,610 140,470', 2], ['1440,120 1440,560 1220,340', 1],
  ['1440,900 1040,900 1240,700', 2], ['0,900 0,720 180,720 360,900', 1], ['1230,0 1440,0 1440,120 1350,120', 3],
];
const Paper = () => html`<svg className="ocsd-paper" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  ${SHEETS.map(([p, l]) => html`<polygon key=${p} className=${'l' + l} points=${p} />`)}
</svg>`;

export default function Page({ s, heroRef, openAt, scroller }) {
  return html`<div className="pg-wrap">
    <${Backdrop} kind="css" className="ocsd-bd"><${Paper} /></${Backdrop}>
    <div className="pg pg-ocsd"><div className="pg-row">
      <div className="c-2 wk-navcol"><${PieceNav} keys=${s.all} scroller=${scroller} /></div>
      <div className="c-10 ocsd-body">
        <div className="ocsd-top">
          <${Piece} k="ocs-design-welcome" openAt=${openAt} refEl=${heroRef} />
          <div className="ocsd-words">
            <p className="ocsd-lead">${s.text[0]}</p>
            <p>${s.text[1]}</p>
            <${Specs} s=${s} />
          </div>
        </div>
        <div className="ocsd-mid">
          <div className="ocsd-frames">
            <${Piece} k="ocs-design-landing" openAt=${openAt} />
            <${Piece} k="ocs-design-aoi" openAt=${openAt} />
          </div>
          <${TangramFigure} scroller=${scroller} />
        </div>
        <${Piece} k="ocs-design-flow" openAt=${openAt} className="ocsd-flow" />
      </div>
    </div></div>
  </div>`;
}
