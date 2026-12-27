// The cutting mat, painted on a 2D canvas: the intro's own title drawing on its green, under the lamp, with the
// paper's fibres. The WebGL field uses it as a texture and the still version shows the canvas itself.
import { SPREADS } from './intro-plan.js';
import { pattern } from './intro-print.js';
import { fibreTile } from '../work/style-kit.js';

const TITLE = { ...SPREADS[0], i: 0 };
let fibre = null;
export function paintMat(w, h, dpr) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), R = 10;
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); g.scale(dpr, dpr);
  g.beginPath(); g.roundRect(0, 0, w, h, R); g.clip();
  g.fillStyle = '#17302b'; g.fillRect(0, 0, w, h);
  // one unit of the drawing: its whole squares, plus a margin of three quarters of one at the sides
  const want = Math.min(72, Math.max(40, Math.min(w, h) / 10)), U = w / 2 / (Math.max(2, Math.floor(w / 2 / want - 0.75)) + 0.75);
  g.save(); g.translate(w / 2, h / 2); g.scale(U, U); pattern(g, TITLE, w / 2 / U, h / 2 / U, h > w); g.restore();
  // the lamp: up and to the left, falling off toward the edges
  const l = g.createRadialGradient(w * 0.36, h * 0.3, 0, w * 0.36, h * 0.3, Math.hypot(w, h) * 0.72);
  l.addColorStop(0, 'rgba(255,240,214,.09)'); l.addColorStop(0.45, 'rgba(255,240,214,.02)'); l.addColorStop(1, 'rgba(0,0,0,.34)');
  g.fillStyle = l; g.fillRect(0, 0, w, h);
  fibre ||= fibreTile(512, 4, { light: 0.07, dark: 0.05, fibres: 240 });
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.4; for (let y = 0; y < c.height; y += 512) for (let x = 0; x < c.width; x += 512) g.drawImage(fibre, x, y); g.globalAlpha = 1;
  g.scale(dpr, dpr); g.strokeStyle = 'rgba(236,228,210,.14)'; g.lineWidth = 1; g.beginPath(); g.roundRect(0.5, 0.5, w - 1, h - 1, R); g.stroke();
  return c;
}
