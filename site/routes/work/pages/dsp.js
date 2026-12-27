// DSP: the event site across the full width, then the story beside the words, with the workshop's name set large.
import { html } from '../../../core.js';
import { Piece } from '../parts.js';

export default function Page({ s, openAt }) {
  // the workshop's name is quoted in the middle of the second paragraph: set it large, in place
  const [, lead, name, rest] = s.text[1].match(/^(.*?)“(.+?)”\.?\s*(.*)$/) || [null, s.text[1], '', ''];
  return html`<div className="wk-sec">
    <${Piece} k="dsp-landing" openAt=${openAt} eager />
    <div className="wk-two dsp-pair" style=${{ '--cols': 'minmax(0,4fr) minmax(0,7fr)', alignItems: 'center' }}>
      <${Piece} k="dsp-story" openAt=${openAt} />
      <div className="wk-words"><p className="lead">${s.text[0]}</p><p>${lead}</p>${name && html`<p className="dsp-name">${name}</p>`}${rest && html`<p>${rest}</p>`}</div>
    </div>
  </div>`;
}
