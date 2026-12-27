// print.js: the ID card's print, drawn into canvases.
// Front: a deep green header, his two-ink portrait (about/inks.js), the fields, his name in letterpress, a brass chip and LinkedIn.
// Back: a big QR code for LinkedIn. Cream card, deep green, brass and dark ink, the desk's own colours.
// Every face is laid out in a 1000 x 1585 design space (an ID card's proportions). No registration or ID numbers anywhere.
import { ok, grain } from './paint.js';
import { IW, IH } from './inks.js';

export const DS = { W: 1000, H: 1585 };
export const L = { m: 64, slot: { x: 405, y: 58, w: 190, h: 40 }, band: 352, photo: { x: 64, y: 404, h: 590 }, col: 500, nameB: 1180, rule: 1238, foot: 1262, qr: 220 };
// a QR code for his LinkedIn address (29 x 29 modules), carried over from the earlier card
const QR = { n: 29, hex: 'fe2c23fc17d6506eba64bb751b95dba567aec1240107faaaafe01d530082dff670e61bcda5bc5080eaf7328b7608b09868fd4f2d1ebd8b3a11f5bf5f5164afefddf6c9e6132a15570af856fb804fb463f9bf6b904a4311ba469fd5d1ecab6e9175fd042942dfec953e0' };
const FAM = '"Archivo", "Arial Narrow", Arial, sans-serif';
export const INK = {
  stock: ok(0.89, 0.022 , 84), lab: ok(0.45, 0.02, 70), val: ok(0.24, 0.012, 70), line: 'rgba(40,30,20,0.22)',
  green: ok(0.34, 0.052, 162), cream: ok(0.93, 0.022, 85), brass: ok(0.74, 0.1, 82), tile: ok(0.96, 0.012, 85), qr: ok(0.2, 0.012, 70),
  strap: ok(0.4, 0.062, 162)
};
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const stretch = (g, s) => { try { g.fontStretch = s; } catch (e) { /* older canvas */ } };
const spacing = (g, px) => { try { g.letterSpacing = px; } catch (e) { /* older canvas */ } };
function label(g, s, x, y, px, col, align) {
  g.font = `600 ${px}px ${FAM}`;   g.fillStyle = col; g.textAlign = align || 'left'; g.fillText(s, x, y);
}
// a value that wraps at its commas; returns the number of lines drawn
function value(g, s, x, y, px, col, wt, maxW, lh = 1.2) {
  g.font = `${wt} ${px}px ${FAM}`; stretch(g, 'semi-condensed'); g.fillStyle = col; g.textAlign = 'left';
  const parts = s.split(', '), lines = []; let cur = '';
  for (const p of parts) { const t = cur ? cur + ', ' + p : p; if (cur && g.measureText(t + ',').width > maxW) { lines.push(cur + ','); cur = p; } else cur = t; }
  lines.push(cur); lines.forEach((t, i) => g.fillText(t, x, y + i * px * lh));
  stretch(g, 'normal'); return lines.length;
}
function fitFont(g, s, wt, maxW, maxPx, st) { g.font = `${wt} 100px ${FAM}`; stretch(g, st); const w = g.measureText(s).width || 1; stretch(g, 'normal'); return Math.min(maxPx, 100 * maxW / w); }
const qrBits = () => QR.hex.split('').map(h => parseInt(h, 16).toString(2).padStart(4, '0')).join('');

/** The front. Returns { color, height, photo }: colour, and a height map (white raised, black pressed in) for the emboss.
 *  face: the two-ink portrait canvas or null. wide: add the QR code. */
export function drawFront(TW, face, wide) {
  const sc = TW / DS.W, TH = Math.round(DS.H * sc);
  const cv = mk(TW, TH), g = cv.getContext('2d'), hv = mk(TW, TH), hg = hv.getContext('2d');
  for (const c of [g, hg]) { c.setTransform(sc, 0, 0, sc, 0, 0); c.textBaseline = 'alphabetic'; }
  const R = DS.W - L.m;
  g.fillStyle = INK.stock; g.fillRect(0, 0, DS.W, DS.H);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, DS.W, DS.H);
  g.fillStyle = INK.green; g.fillRect(0, 0, DS.W, L.band);
  g.fillStyle = INK.brass; g.fillRect(0, L.band - 6, DS.W, 8);
  // the slot: a pressed ring round the hole
  const s = L.slot;
  g.fillStyle = 'rgba(0,0,0,0.3)'; rr(g, s.x - 16, s.y - 16, s.w + 32, s.h + 32, 30); g.fill();
  hg.fillStyle = '#5a5a5a'; rr(hg, s.x - 16, s.y - 16, s.w + 32, s.h + 32, 30); hg.fill();
  // the wordmark, raised, and "Design team" under it
  const wm = fitFont(g, 'ACM-VIT', 600, 420, 132, 'condensed'), rowY = 236;
  for (const c of [g, hg]) { c.font = `600 ${wm}px ${FAM}`; stretch(c, 'condensed'); c.textAlign = 'left'; }
  g.fillStyle = INK.cream; g.fillText('ACM-VIT', L.m, rowY);
  hg.fillStyle = '#d0d0d0'; hg.fillText('ACM-VIT', L.m, rowY);
  stretch(g, 'normal'); stretch(hg, 'normal');
  label(g, 'Design team', L.m + 4, rowY + 64, 42, INK.cream);
  // the portrait, on a pressed plate
  const P = { x: L.photo.x, y: L.photo.y, w: L.photo.h * IW / IH, h: L.photo.h };
  hg.fillStyle = '#6a6a6a'; rr(hg, P.x - 6, P.y - 6, P.w + 12, P.h + 12, 6); hg.fill();
  if (face) { g.imageSmoothingQuality = 'high'; g.drawImage(face, P.x, P.y, P.w, P.h); }
  g.strokeStyle = INK.val; g.lineWidth = 2.5; g.strokeRect(P.x, P.y, P.w, P.h);
  g.setLineDash([12, 9]); g.strokeStyle = INK.lab; g.strokeRect(P.x - 14, P.y - 14, P.w + 28, P.h + 28); g.setLineDash([]);
  // fields
  const cx = Math.max(L.col, P.x + P.w + 46), cw = R - cx;
  const rows = [['Role', 'Design and product'], ['Based', 'VIT Vellore'], ['Work', 'Code2Create, z0d1ak, OCS, ACM Connect, DSP, LOGS']];
  let yy = P.y + 30;
  for (const [k, v] of rows) { label(g, k, cx, yy, 32, INK.lab); const n = value(g, v, cx, yy + 48, 38, INK.val, 600, cw); yy += 50 + n * 38 * 1.2 + 50; }
  // the name: letterpress, printed and pressed into the stock
  const nf = fitFont(g, 'Vaidant Tyagi', 600, R - L.m, 190, 'condensed');
  for (const c of [g, hg]) { c.font = `600 ${nf}px ${FAM}`; stretch(c, 'condensed'); c.textAlign = 'left'; }
  g.fillStyle = INK.green; g.fillText('Vaidant Tyagi', L.m, L.nameB);
  hg.fillStyle = '#262626'; hg.fillText('Vaidant Tyagi', L.m, L.nameB);
  stretch(g, 'normal'); stretch(hg, 'normal');
  // footer: rule, brass chip, LinkedIn, and on wide layouts the QR code to it
  g.fillStyle = INK.line; g.fillRect(L.m, L.rule, R - L.m, 3);
  const ch = { x: L.m, y: L.foot + 34, w: 160, h: 124 };
  { g.fillStyle = INK.brass; rr(g, ch.x, ch.y, ch.w, ch.h, 20); g.fill();
    g.strokeStyle = 'rgba(40,26,8,0.45)'; g.lineWidth = 4; g.beginPath();
    const a = ch.x + ch.w / 3, b = ch.x + ch.w * 2 / 3;
    g.moveTo(a, ch.y); g.lineTo(a, ch.y + ch.h); g.moveTo(b, ch.y); g.lineTo(b, ch.y + ch.h);
    g.moveTo(ch.x, ch.y + ch.h / 2); g.lineTo(a, ch.y + ch.h / 2); g.moveTo(b, ch.y + ch.h / 2); g.lineTo(ch.x + ch.w, ch.y + ch.h / 2);
    g.moveTo(a, ch.y + ch.h * 0.3); g.lineTo(b, ch.y + ch.h * 0.3); g.moveTo(a, ch.y + ch.h * 0.7); g.lineTo(b, ch.y + ch.h * 0.7); g.stroke();
    hg.fillStyle = '#b8b8b8'; rr(hg, ch.x, ch.y, ch.w, ch.h, 20); hg.fill(); }
  const tx = ch.x + ch.w + 44;
  label(g, 'LinkedIn', tx, L.foot + 72, 32, INK.lab);
  value(g, 'vaidant-tyagi', tx, L.foot + 122, 40, INK.val, 600, 400);
  if (wide) qrTile(g, R - L.qr, L.foot + 8, L.qr, 2, 12);
  grain(g, 0, 0, DS.W, DS.H, 0.04, 9);
  return { color: cv, height: hv, photo: P };
}

/** The foil mask (white = foil): the line under the header and a seal on the photo's corner. */
export function drawFoil(MW, photo) {
  const sc = MW / DS.W, MH = Math.round(DS.H * sc), cv = mk(MW, MH), g = cv.getContext('2d');
  g.setTransform(sc, 0, 0, sc, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, DS.W, DS.H); g.fillStyle = '#fff';
  g.fillRect(0, L.band - 6, DS.W, 8);
  const r = 62, x = photo.x + photo.w, y = photo.y + photo.h;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3a3a3a'; g.font = `600 ${r * 0.78}px ${FAM}`; stretch(g, 'condensed'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VT', x, y + 2); stretch(g, 'normal');
  g.strokeStyle = '#3a3a3a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * 0.8, 0, Math.PI * 2); g.stroke();
  return cv;
}

// the LinkedIn QR in a white tile of side q, with a clear margin of `quiet` modules
function qrTile(g, x, y, q, quiet, r) {
  g.fillStyle = INK.tile; rr(g, x, y, q, q, r); g.fill();
  const n = QR.n, mod = q / (n + quiet * 2), bits = qrBits(); g.fillStyle = INK.qr;
  for (let i = 0; i < n; i++) for (let c = 0; c < n; c++) if (bits[i * n + c] === '1') g.fillRect(x + (c + quiet) * mod, y + (i + quiet) * mod, mod + 0.4, mod + 0.4);
}

/** The back: a QR code for LinkedIn as big as the card allows, on deep green. */
export function drawBack(BW) {
  const sc = BW / DS.W, BH = Math.round(DS.H * sc), cv = mk(BW, BH), g = cv.getContext('2d'), x = L.m, w = DS.W - 2 * L.m;
  g.setTransform(sc, 0, 0, sc, 0, 0); g.textBaseline = 'alphabetic';
  g.fillStyle = INK.green; g.fillRect(0, 0, DS.W, DS.H);
  grain(g, 0, 0, DS.W, DS.H, 0.05, 11);
  // the slot ring
  const s = L.slot; g.fillStyle = 'rgba(0,0,0,0.3)'; rr(g, s.x - 16, s.y - 16, s.w + 32, s.h + 32, 30); g.fill();
  const line = (t, y, wt, max, st, col) => { g.font = `${wt} ${fitFont(g, t, wt, w, max, st)}px ${FAM}`; stretch(g, st); g.fillStyle = col; g.textAlign = 'left'; g.fillText(t, x, y); stretch(g, 'normal'); };
  line('LinkedIn', 272, 600, 128, 'condensed', INK.cream);
  qrTile(g, x, 326, w, 3, 40);
  line('Vaidant Tyagi', 1330, 600, 112, 'condensed', INK.cream);
  line('linkedin.com/in/vaidant-tyagi', 1400, 500, 46, 'semi-condensed', INK.cream);
  g.fillStyle = INK.brass; g.fillRect(x, 1448, w, 8);
  label(g, 'ACM-VIT design team', x, 1516, 36, INK.cream);
  return cv;
}

/** The strap: woven deep green, brass edges, the team's name along it (one repeat tile). */
export function drawStrap() {
  const cv = mk(1024, 128), g = cv.getContext('2d');
  g.fillStyle = INK.strap; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = INK.brass; g.fillRect(0, 6, 1024, 7); g.fillRect(0, 115, 1024, 7);
  for (let y = 16; y < 112; y += 4) { g.fillStyle = 'rgba(0,0,0,0.09)'; g.fillRect(0, y, 1024, 1); }
  g.font = `600 52px ${FAM}`; stretch(g, 'condensed'); spacing(g, '1px');
  g.fillStyle = INK.cream; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('ACM-VIT design', 512, 66);
  spacing(g, '0px'); stretch(g, 'normal');
  return cv;
}
/** The foil's ramp: brass catching the lamp, light and dark bands of one hue. */
export function drawBrass() {
  const cv = mk(256, 4), g = cv.getContext('2d');
  for (let x = 0; x < 256; x++) { g.fillStyle = ok(0.74 + 0.14 * Math.sin(x / 256 * Math.PI * 4), 0.1, 82); g.fillRect(x, 0, 1, 4); }
  return cv;
}
function boxBlur(a, w, h, r) {
  const t = new Float32Array(a.length), k = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) { const o = y * w; let s = a[o] * (r + 1); for (let i = 1; i <= r; i++) s += a[o + Math.min(w - 1, i)]; for (let x = 0; x < w; x++) { t[o + x] = s * k; s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = t[x] * (r + 1); for (let i = 1; i <= r; i++) s += t[Math.min(h - 1, i) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s * k; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
}
/** Height canvas to a tangent-space normal map, with a fine paper grain. flipY for the engine's convention. */
export function heightToNormal(hv, flipY = false) {
  const TW = hv.width, TH = hv.height, n = TW * TH, d = hv.getContext('2d').getImageData(0, 0, TW, TH).data, h = new Float32Array(n);
  for (let i = 0; i < n; i++) h[i] = d[i * 4] / 255;
  const r1 = Math.max(1, Math.round(TW * 0.0018)); boxBlur(h, TW, TH, r1); boxBlur(h, TW, TH, r1);
  let seed = 77; const q = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < n; i++) h[i] += 0.03 * q();
  const S = 2.8 * r1, nc = mk(TW, TH), ctx = nc.getContext('2d'), im = ctx.createImageData(TW, TH), o = im.data, fy = flipY ? -1 : 1;
  for (let y = 0; y < TH; y++) {
    const up = Math.max(0, y - 1) * TW, dn = Math.min(TH - 1, y + 1) * TW, row = y * TW;
    for (let x = 0; x < TW; x++) {
      const i = row + x, nx = -(h[row + Math.min(TW - 1, x + 1)] - h[row + Math.max(0, x - 1)]) * 0.5 * S, ny = -(h[up + x] - h[dn + x]) * 0.5 * S * fy, l = 1 / Math.hypot(nx, ny, 1);
      o[i * 4] = (nx * l * 0.5 + 0.5) * 255; o[i * 4 + 1] = (ny * l * 0.5 + 0.5) * 255; o[i * 4 + 2] = (l * 0.5 + 0.5) * 255; o[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  return nc;
}
