// z0d1ak. The page is one descent: it starts in the header's sunlit water, the pieces and the words sit
// in it as it darkens, and it ends on the sea bed, where the sponsor posts and story lie on the sand.
import { html, ensureCss } from '../../../core.js';
import { Piece, PieceNav, Specs } from '../parts.js';
import { Backdrop } from '../backdrop.js';
import { SeaFloor } from '../sea.js';

ensureCss('pages/zod.css');

const ABOVE = ['z-post7', 'z-aftermovie'];
const BED = ['z-post-prize', 'z-post-sponsors1', 'z-post-sponsors2', 'z-story'];
const KEYS = [...ABOVE, ...BED];

export default function Page({ s, heroRef, openAt, scroller }) {
  // the lightbox steps through the page in its current order, the sand's included
  const open = (k, el, bed = BED) => openAt(k, el, [...ABOVE, ...bed]);
  return html`<div className="pg-wrap">
    <${Backdrop} kind="css" className="zod-sea" sticky=${false} fade=${0} />
    <div className="pg pg-zod"><div className="pg-row">
      <div className="c-2 wk-navcol"><${PieceNav} keys=${KEYS} scroller=${scroller} /></div>
      <div className="c-10 zod-body">
        <div className="zod-top">
          <${Piece} k="z-post7" openAt=${open} refEl=${heroRef} />
          <div className="zod-words"><p className="zod-lead">${s.text[0]}</p><p>${s.text[1]}</p><${Specs} s=${s} />
            <${Piece} k="z-aftermovie" openAt=${open} /></div>
        </div>
      </div>
    </div></div>
    <section className="zod-floor" aria-label="The sponsor posts and story, on the sea bed">
      <p className="zod-hint">Drag one across the sand to move it. On a phone, press and hold it first.</p>
      <${SeaFloor} keys=${BED} openAt=${open} />
    </section>
  </div>`;
}
