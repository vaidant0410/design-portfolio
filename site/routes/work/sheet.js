// The sheet a project's page lies on: the same coloured paper as its page in the book, printed with the same drawing,
// with the paper's fibres. Drawn once per size on one canvas that scrolls with the page, so nothing repaints.
import { html, useEffect, useRef } from '../../core.js';
import { quality } from '../../lib/quality.js';
import { SPREADS } from '../home/intro-plan.js';
import { pattern } from '../home/intro-print.js';
import { fibreTile } from './style-kit.js';

let UNIT = 74; // css px to one unit of the book
const TEXT = ':is(h1, h2, .wk-credit, .wk-specs, .wk-words p, figcaption, .sc-say p, .sc-sets, .lg-toc button, .ocs-die)';
let fibre = null;
function draw(c, id) {
  const w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
  const most = [2.5e6, 4e6, 7e6, 9e6][quality.tier], d = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(most / (w * h))), g = c.getContext('2d'), s = SPREADS.find(p => p.id === id);
  c.width = Math.round(w * d); c.height = Math.round(h * d); g.setTransform(d, 0, 0, d, 0, 0);
  UNIT = id === 'ocs' && w < 700 ? 20 : 74; // on a phone the board's track runs along the edge, clear of the pictures
  const hw = w / UNIT / 2, sheet = (y, hh, flip) => { g.save(); g.translate(w / 2, y); g.scale(flip ? -UNIT : UNIT, UNIT); pattern(g, s, hw, hh, w < 700); g.restore(); };
  if (id === 'ocs') sheet(h / 2, h / UNIT / 2); // one board, as long as the page
  else if (id === 'screen') { g.strokeStyle = s.a; g.globalAlpha = 0.3; g.lineWidth = 1.6; const k = w < 1000 ? 0.5 : 1; for (let y = 20; y < h; y += 34 * k) for (const x of [12 * k, w - 28 * k]) g.strokeRect(x, y, 16 * k, 20 * k); g.globalAlpha = 1; } // perforations down both sides
  else { const n = Math.max(1, Math.round(h / 900)), hh = h / n; for (let i = 0; i < n; i++) sheet(hh * (i + 0.5), hh / UNIT / 2, i % 2); }
  // no drawing under the words: it is rubbed out softly round every line of text, then the paper colour goes in behind
  const at = c.getBoundingClientRect(), R = document.createRange(); g.save(); g.globalCompositeOperation = 'destination-out'; g.shadowColor = '#000'; g.shadowBlur = 26 * d; g.shadowOffsetX = 1e4 * d;
  for (const el of c.parentElement.querySelectorAll(TEXT)) { R.selectNodeContents(el); for (const r of R.getClientRects()) if (r.width) g.fillRect(r.left - at.left - 14 - 1e4, r.top - at.top - 8, r.width + 28, r.height + 16); }
  for (const el of c.parentElement.querySelectorAll('.lg-toc')) { const r = el.getBoundingClientRect(); g.fillRect(r.left - at.left - 8 - 1e4, r.top - at.top - 8, r.width + 16, r.height + 16); }
  g.restore(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = s.page; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  fibre ||= fibreTile(512, 4, { light: 0.07, dark: 0.05, fibres: 240 });
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.5; for (let y = 0; y < c.height; y += 512) for (let x = 0; x < c.width; x += 512) g.drawImage(fibre, x, y); g.globalAlpha = 1;
}
export function PaperSheet({ id }) {
  const cv = useRef(null);
  useEffect(() => {
    let t = 0; const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => draw(cv.current, id), 90); }); ro.observe(cv.current);
    return () => { ro.disconnect(); clearTimeout(t); };
  }, [id]);
  return html`<canvas className="wk-sheet" ref=${cv} aria-hidden="true"></canvas>`;
}
