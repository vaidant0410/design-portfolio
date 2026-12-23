// DSP 2026. Two pieces only, so scale carries the page: the event site across the full width, then the
// story standing beside the words at its own height. The header's ground runs on behind both.
import { html, useEffect, useRef, ensureCss } from '../../../core.js';
import { Piece, Specs } from '../parts.js';
import { Backdrop } from '../backdrop.js';
import { mountMesh } from '../style-mesh.js';
import { quality } from '../../../lib/quality.js';

ensureCss('pages/dsp.css');

function Ground({ s }) {
  const cv = useRef(null);
  useEffect(() => mountMesh(cv.current, { target: window, pal: s.pal, horizon: 0.2, strength: 0.85, span: 4.2 }), []);
  return html`<canvas className="dsp-ground" ref=${cv}></canvas>`;
}

export default function Page({ s, heroRef, openAt }) {
  // the workshop's name is quoted in the middle of his second paragraph: set it large, in place
  const [, lead, name, rest] = s.text[1].match(/^(.*?)“(.+?)”\.?\s*(.*)$/) || [null, s.text[1], '', ''];
  return html`<div className="pg-wrap"><${Backdrop} kind="css"><${Ground} s=${s} /></${Backdrop}><div className="pg dsp">
    <div className="dsp-site"><${Piece} k="dsp-landing" openAt=${openAt} refEl=${heroRef} /></div>
    <div className="dsp-pair">
      <div className="dsp-story"><${Piece} k="dsp-story" openAt=${openAt} /></div>
      <div className="dsp-words">
        <p className="dsp-say">${s.text[0]}</p>
        <div>
          <p>${lead}</p>
          ${name && html`<p className="dsp-name">“${name}”.</p>`}
          ${rest && html`<p>${rest}</p>`}
        </div>
        <${Specs} s=${s} />
      </div>
    </div>
  </div></div>`;
}
