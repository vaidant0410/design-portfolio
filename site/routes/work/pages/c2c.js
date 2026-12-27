// Code2Create: the RSVP site large, then the words with the teaser and the post at one height.
import { html } from '../../../core.js';
import { Piece, Words } from '../parts.js';

export default function Page({ s, openAt }) {
  return html`<div className="wk-sec">
    <${Piece} k="c2c-landing" openAt=${openAt} eager />
    <div className="wk-two c2c-row"><${Words} s=${s} /><${Piece} k="c2c-teaser" openAt=${openAt} /><${Piece} k="c2c-post" openAt=${openAt} /></div>
  </div>`;
}
