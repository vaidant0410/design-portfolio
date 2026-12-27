// z0d1ak: the announcement beside the words, then the paper is cut open onto the sea bed, where the sponsor posts and
// the story lie on the sand and can be dragged about (work/sea.js).
import { html } from '../../../core.js';
import { Piece, Words } from '../parts.js';
import { SeaFloor } from '../sea.js';

const ABOVE = ['z-post7', 'z-aftermovie'], BED = ['z-post-prize', 'z-post-sponsors1', 'z-post-sponsors2', 'z-story'];

export default function Page({ s, openAt }) {
  // the lightbox steps through the page in its current order, the sand's included
  const open = (k, el, bed = BED) => openAt(k, el, [...ABOVE, ...bed]);
  return html`<div className="wk-sec">
    <div className="wk-two" style=${{ '--cols': 'minmax(0,5fr) minmax(0,6fr)' }}><${Piece} k="z-post7" openAt=${open} eager /><${Words} s=${s}><${Piece} k="z-aftermovie" openAt=${open} style=${{ marginTop: '36px' }} /></${Words}></div>
    <section className="wk-well" aria-label="The sponsor posts and story, on the sea bed"><${SeaFloor} keys=${BED} openAt=${open} /></section>
  </div>`;
}
