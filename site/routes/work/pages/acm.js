// ACM Connect: three screens first, then the words with the app's engravings, printed in cream, then each screen in the
// order you meet it, joined by the app's dashed line.
import { html, useEffect, useRef } from '../../../core.js';
import { Piece, Words } from '../parts.js';
import { DashedPath } from '../path.js';
import { figure } from '../engraving.js';

const FLOW = ['acm-splash', 'acm-login', 'acm-signup', 'acm-events', 'acm-calendar', 'acm-error'];

/** One engraving lifted off his screen: its ink only, in cream, so it is printed on the page's own paper. */
function Engraving({ name }) {
  const cv = useRef(null);
  useEffect(() => {
    let dead = false;
    figure(name).then(({ c }) => {
      const out = cv.current; if (dead || !out) return;
      out.width = c.width; out.height = c.height;
      const g = out.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) { p[i + 3] = p[i]; p[i] = 216; p[i + 1] = 206; p[i + 2] = 182; }
      g.putImageData(d, 0, 0); out.classList.add('is-in');
    }).catch(() => {});
    return () => { dead = true; };
  }, [name]);
  return html`<canvas className=${'acm-eng is-' + name} ref=${cv} width="1" height="1" aria-hidden="true"></canvas>`;
}

export default function Page({ s, openAt, scroller }) {
  const flow = useRef(null);
  return html`<div className="wk-sec">
    <${Piece} k="acm-app" openAt=${openAt} eager />
    <div className="wk-two" style=${{ alignItems: 'center' }}><${Words} s=${s} />
      <div className="acm-still">${['hourglass', 'key', 'watch', 'ticket', 'globe'].map(n => html`<${Engraving} key=${n} name=${n} />`)}</div>
    </div>
    <div className="acm-flow" ref=${flow}>
      <${DashedPath} boxRef=${flow} scroller=${scroller} selector=".acm-step" />
      ${FLOW.map(k => html`<div key=${k} className="acm-step"><${Piece} k=${k} openAt=${openAt} /></div>`)}
    </div>
    <${Piece} k="acm-final-system-overview" openAt=${openAt} />
    <${Piece} k="acm-engraving-library" openAt=${openAt} />
  </div>`;
}
