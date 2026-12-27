// OCS Design: the welcome page and the words, then the frames with the seven tangram pieces beside them, folded from
// paper, which form another figure as you scroll (work/case-figure.js). The applicant flow runs the full width at the end.
import { html } from '../../../core.js';
import { Piece, Words } from '../parts.js';
import { TangramFigure } from '../case-figure.js';

export default function Page({ s, openAt, scroller }) {
  return html`<div className="wk-sec">
    <div className="wk-two" style=${{ '--cols': 'minmax(0,7fr) minmax(0,5fr)' }}><${Piece} k="ocs-design-welcome" openAt=${openAt} eager /><${Words} s=${s} /></div>
    <div className="wk-two ocsd-mid"><div className="ocsd-frames"><${Piece} k="ocs-design-landing" openAt=${openAt} /><${Piece} k="ocs-design-aoi" openAt=${openAt} /></div><${TangramFigure} scroller=${scroller} /></div>
    <${Piece} k="ocs-design-flow" openAt=${openAt} />
  </div>`;
}
