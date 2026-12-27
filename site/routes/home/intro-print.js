// What is printed on each project's paper, a different drawing for every world. The book's pages are printed with it
// (home/intro-scene.js), and so is the sheet a project's page lies on (work/sheet.js).
import { setFont } from './intro-type.js';
import { rng } from './util.js';

/** Draws the print of spread s on a sheet that runs from -hw to hw and from -hd to hd (world units) around the origin. */
export function pattern(g, s, hw, hd, tall = false) {
  const r = rng(9 + s.i); g.save(); g.strokeStyle = g.fillStyle = s.a; g.lineWidth = 0.025; g.globalAlpha = 0.2;
  const ln = pts => { g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); };
  if (s.id === 'title') { // a cutting mat
    const X = hw - 0.5, Z = hd - 0.5, nx = Math.floor(X), nz = Math.floor(Z); setFont(g, 0.2, 0, 500, 'normal'); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let x = -nx * 2; x <= nx * 2; x++) { g.globalAlpha = x % 2 ? 0.1 : 0.24; ln([[x / 2, -nz], [x / 2, nz]]); if (!(x % 2)) { g.globalAlpha = 0.5; g.fillText(x / 2 + nx, x / 2, nz + 0.2); } } for (let z = -nz * 2; z <= nz * 2; z++) { g.globalAlpha = z % 2 ? 0.1 : 0.24; ln([[-nx, z / 2], [nx, z / 2]]); if (!(z % 2)) { g.globalAlpha = 0.5; g.fillText(nz - z / 2, -nx - 0.22, z / 2); } }
    for (let x = -nx * 10; x <= nx * 10; x++) { g.globalAlpha = 0.3; ln([[x / 10, nz], [x / 10, nz - (x % 5 ? 0.07 : 0.13)]]); } g.globalAlpha = 0.2; ln([[-nx, nz], [-nx + nz * 2, -nz]]); ln([[nx, nz], [nx - nz * 2, -nz]]);
  }
  if (s.id === 'zod') { g.globalAlpha = 0.16; for (let z = -hd; z < hd; z += 0.62) ln(Array.from({ length: 90 }, (_, i) => { const x = -hw + i / 89 * hw * 2; return [x, z + Math.sin(x * 1.6 + z * 2) * 0.14]; })); }
  if (s.id === 'c2c') for (let i = 0; i < 70; i++) { g.save(); const a = r() * 6.3, q = Math.sqrt(r()) * 4.4; g.translate((tall ? 1.9 : 5.75) + Math.cos(a) * q, (tall ? 5 : 1) + Math.sin(a) * q * 0.9); g.rotate(r() * 6); g.globalAlpha = 0.18 + r() * 0.34; g.beginPath(); g.ellipse(0, 0, 0.11, 0.065, 0, 0, 7); g.fill(); g.restore(); } // fallen petals, under the tree
  if (s.id === 'ocs') { // the board, printed: a run of squares round the edge with the site's own colours
    const m = tall ? 1.15 : 1.25, X = hw - 0.3, Z = hd - 0.25, nx = Math.round(X * 2 / 1.5), w = X * 2 / nx, cs = ['#cf4b45', '#8f79c0', '#3fae86', '#c93a72', '#3b8fc4', '#d97a3a']; g.lineWidth = 0.035; g.globalAlpha = 0.42; g.strokeRect(-X, -Z, X * 2, Z * 2); g.strokeRect(-X + m, -Z + m, X * 2 - m * 2, Z * 2 - m * 2);
    for (let i = 0; i < nx; i++) for (const b of [-1, 1]) { const x = -X + i * w; g.globalAlpha = 0.42; if (i) ln([[x, b * Z], [x, b * (Z - m)]]); if (i && i < nx - 1) { g.globalAlpha = 0.62; g.fillStyle = cs[(i + (b > 0 ? 3 : 0)) % 6]; g.fillRect(x + 0.05, b > 0 ? Z - m + 0.05 : -Z + m - 0.33, w - 0.1, 0.28); } }
  }
  if (s.id === 'ocsd') for (const [c, y, f, ph] of [['#d9b43c', -0.7, 0.55, 0], ['#5a9c3c', 0.5, 0.42, 2], ['#3b93c4', 0.9, 0.6, 4], ['#cf7a9c', -0.25, 0.5, 5]]) { g.strokeStyle = c; g.globalAlpha = 0.5; g.lineWidth = 0.032; for (const k of [0, 0.12, 0.25]) ln(Array.from({ length: 120 }, (_, i) => { const x = -hw + i / 119 * hw * 2; return [x, y * hd + Math.sin(x * f + ph + k) * 1.1 + Math.sin(x * f * 2.3 + ph) * 0.4 + k]; })); } // the site's loose triple lines
  if (s.id === 'screen') { g.globalAlpha = 0.3; for (let i = 0; i < 40; i++) { const u = i / 40 * 2 - 1 + 0.025; for (const z of [-hd + 0.3, hd - 0.3]) g.strokeRect(u * hw - 0.1, z - 0.12, 0.2, 0.24); } }
  if (s.id === 'acm') { g.globalAlpha = 0.34; g.setLineDash([0.16, 0.14]); for (const [a, b, c] of [[-0.8, 1.3, 0.5], [0.75, -1.1, 0.42]]) ln(Array.from({ length: 90 }, (_, i) => { const x = -hw + i / 89 * hw * 2; return [x, a * hd * 0.8 + Math.sin(x * c) * b]; })); g.setLineDash([]); } // the app's dotted route
  if (s.id === 'dsp') { g.lineWidth = 0.014; g.globalAlpha = 0.34; for (let k = 0; k < 26; k++) ln(Array.from({ length: 181 }, (_, i) => { const a = i / 180 * Math.PI * 2, q = (tall ? 4 : 5) * (0.72 + 0.2 * Math.sin(a * 9 + k * 0.24) * (0.6 + 0.4 * Math.sin(a * 2 + k * 0.1))) * (0.55 + k * 0.018); return [Math.cos(a) * q * (tall ? 1 : 1.35), Math.sin(a) * q]; })); } // the talk's wire form
  if (s.id === 'logs') { g.globalAlpha = 0.1; for (const c of [-hw / 2, hw / 2]) for (let z = -hd + 0.7; z < hd - 0.5; z += 0.42) { const w = hw * 0.8 * (r() < 0.2 ? 0.4 + r() * 0.4 : 1); g.fillRect(c - hw * 0.4, z, w, 0.06); } } // set like a page of text
  g.restore();
}
