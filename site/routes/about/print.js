// print.js: the ID card's print, drawn into canvases (ported from the earlier About tab's card.js and upgraded).
// Front: a silk gradient header (getgradients.com "Indigo Hero"), his portrait printed through a gradient plate,
// the fields, his name in letterpress, the gold chip and LinkedIn. Back: "If found, return to", on an "Aurora Silk" field.
// Every face is laid out in a 1000 x 1585 design space (an ID card's proportions). No registration or ID numbers anywhere.
import { CONTACT } from '../../core.js';
import { ok, paintField, grain, PAL, clamp } from './paint.js';

export const DS = { W: 1000, H: 1585 };
export const L = { m: 64, slot: { x: 405, y: 58, w: 190, h: 40 }, band: 352, photo: { x: 64, y: 404, h: 590 }, col: 500, nameB: 1186, rule: 1226, foot: 1262, qr: 220 };
// a QR code for his LinkedIn address (29 x 29 modules), carried over from the earlier card
const QR = { n: 29, hex: 'fe2c23fc17d6506eba64bb751b95dba567aec1240107faaaafe01d530082dff670e61bcda5bc5080eaf7328b7608b09868fd4f2d1ebd8b3a11f5bf5f5164afefddf6c9e6132a15570af856fb804fb463f9bf6b904a4311ba469fd5d1ecab6e9175fd042942dfec953e0' };
const FAM = '"Archivo", "Arial Narrow", Arial, sans-serif';
export const INK = {
  base: ok(0.22, 0.012, 285), plate: ok(0.13, 0.01, 285), lab: ok(0.72, 0.012, 285), val: ok(0.96, 0.006, 285), line: 'rgba(255,255,255,0.13)',
  ink: ok(0.2, 0.02, 60), gold: ok(0.86, 0.13, 86), goldD: ok(0.66, 0.11, 78), tile: ok(0.96, 0.004, 285),
  strap: ok(0.36, 0.15, 280), strapEdge: ok(0.84, 0.15, 86), strapT: ok(0.95, 0.02, 285), wm: ok(0.98, 0.01, 290)
};
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const stretch = (g, s) => { try { g.fontStretch = s; } catch (e) { /* older canvas */ } };
const spacing = (g, px) => { try { g.letterSpacing = px; } catch (e) { /* older canvas */ } };
function label(g, s, x, y, px, col, align) {
  g.font = `600 ${px}px ${FAM}`; stretch(g, 'expanded'); spacing(g, (px * 0.14).toFixed(1) + 'px');
  g.fillStyle = col; g.textAlign = align || 'left'; g.fillText(s.toUpperCase(), x, y);
  spacing(g, '0px'); stretch(g, 'normal');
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

// a gradient field painted small, drawn up to (x, y, w, h) in design units, with grain
function field(g, kind, stops, x, y, w, h, opt = {}) {
  const pw = Math.max(32, Math.round(w / 4)), ph = Math.max(32, Math.round(h / 4));
  const f = paintField(mk, pw, ph, kind, { stops, ...opt });
  g.imageSmoothingQuality = 'high'; g.drawImage(f, x, y, w, h);
  return f;
}

/** The front. Returns { color, height, photo }: colour, and a height map (white raised, black pressed in) for the emboss.
 *  face: { a, c } portrait images or null. wide: add the QR code. */
export function drawFront(TW, face, wide) {
  const sc = TW / DS.W, TH = Math.round(DS.H * sc);
  const cv = mk(TW, TH), g = cv.getContext('2d'), hv = mk(TW, TH), hg = hv.getContext('2d');
  for (const c of [g, hg]) { c.setTransform(sc, 0, 0, sc, 0, 0); c.textBaseline = 'alphabetic'; }
  const R = DS.W - L.m;
  g.fillStyle = INK.base; g.fillRect(0, 0, DS.W, DS.H);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, DS.W, DS.H);
  // header: Indigo Hero silk, full bleed across the top of the card
  field(g, 'silk', PAL.indigo, 0, 0, DS.W, L.band, { angle: 24, folds: 1.4, sheen: 0.35, seed: 2 });
  grain(g, 0, 0, DS.W, L.band, 0.07, 5);
  g.fillStyle = INK.line; g.fillRect(0, L.band, DS.W, 2);
  // the slot: a pressed ring round the hole
  const s = L.slot;
  g.fillStyle = 'rgba(0,0,0,0.35)'; rr(g, s.x - 16, s.y - 16, s.w + 32, s.h + 32, 30); g.fill();
  hg.fillStyle = '#5a5a5a'; rr(hg, s.x - 16, s.y - 16, s.w + 32, s.h + 32, 30); hg.fill();
  // the wordmark, raised; "Design team" under it; 
  const wm = fitFont(g, 'ACM-VIT', 850, 420, 132, 'condensed'), rowY = 236;
  for (const c of [g, hg]) { c.font = `850 ${wm}px ${FAM}`; stretch(c, 'condensed'); c.textAlign = 'left'; }
  g.fillStyle = INK.wm; g.fillText('ACM-VIT', L.m, rowY);
  hg.fillStyle = '#d0d0d0'; hg.fillText('ACM-VIT', L.m, rowY);
  stretch(g, 'normal'); stretch(hg, 'normal');
  label(g, 'Design team', L.m + 4, rowY + 60, 30, 'rgba(255,255,255,0.78)');
  g.font = `700 27px ${FAM}`; stretch(g, 'semi-condensed'); spacing(g, '3.2px');
  spacing(g, '0px'); stretch(g, 'normal');
  // the portrait: x-face-a's line print, inked through a gradient (his photo's own pink and blue), on a pressed plate
  const ar = face && face.a ? face.a.width / face.a.height : 511 / 747;
  const P = { x: L.photo.x, y: L.photo.y, w: L.photo.h * ar, h: L.photo.h };
  g.fillStyle = INK.plate; g.fillRect(P.x, P.y, P.w, P.h);
  hg.fillStyle = '#5c5c5c'; rr(hg, P.x - 6, P.y - 6, P.w + 12, P.h + 12, 6); hg.fill();
  if (face && face.a) {
    const pw = Math.round(P.w * sc), ph = Math.round(P.h * sc), t = mk(pw, ph), tg = t.getContext('2d');
    const f = paintField(mk, Math.round(pw / 4), Math.round(ph / 4), 'warp', { stops: PAL.portrait, scale: 1.6, seed: 4 });
    tg.drawImage(f, 0, 0, pw, ph);
    tg.globalCompositeOperation = 'multiply'; tg.drawImage(face.a, 0, 0, pw, ph);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter';
    g.drawImage(t, P.x * sc, P.y * sc); g.globalAlpha = 0.8; g.drawImage(t, P.x * sc, P.y * sc); g.restore();
  }
  { const pp = 14, cl = 34; g.strokeStyle = INK.lab; g.lineWidth = 2.5; g.beginPath();
    for (const [x, y, dx, dy] of [[P.x - pp, P.y - pp, 1, 1], [P.x + P.w + pp, P.y - pp, -1, 1], [P.x + P.w + pp, P.y + P.h + pp, -1, -1], [P.x - pp, P.y + P.h + pp, 1, -1]]) { g.moveTo(x, y + dy * cl); g.lineTo(x, y); g.lineTo(x + dx * cl, y); }
    g.stroke(); }
  // fields
  const cx = Math.max(L.col, P.x + P.w + 46), cw = R - cx;
  const rows = [['Role', 'Design and product'], ['Based', 'VIT Vellore'], ['Work', 'Code2Create, z0d1ak, OCS, ACM Connect, DSP, LOGS']];
  let yy = P.y + 30;
  for (const [k, v] of rows) { label(g, k, cx, yy, 24, INK.lab); const n = value(g, v, cx, yy + 50, 38, INK.val, 600, cw); yy += 50 + n * 38 * 1.2 + 50; }
  // the name: letterpress, printed and pressed into the stock
  const nf = fitFont(g, 'VAIDANT TYAGI', 850, R - L.m, 190, 'condensed');
  for (const c of [g, hg]) { c.font = `850 ${nf}px ${FAM}`; stretch(c, 'condensed'); c.textAlign = 'left'; }
  g.fillStyle = INK.val; g.fillText('VAIDANT TYAGI', L.m, L.nameB);
  hg.fillStyle = '#262626'; hg.fillText('VAIDANT TYAGI', L.m, L.nameB);
  stretch(g, 'normal'); stretch(hg, 'normal');
  // footer: rule, gold chip, LinkedIn, and on wide layouts the QR code to it
  g.fillStyle = INK.line; g.fillRect(L.m, L.rule, R - L.m, 2);
  const ch = { x: L.m, y: L.foot + 34, w: 160, h: 124 };
  { const gr = g.createLinearGradient(ch.x, ch.y, ch.x + ch.w, ch.y + ch.h); gr.addColorStop(0, INK.gold); gr.addColorStop(1, INK.goldD); g.fillStyle = gr; rr(g, ch.x, ch.y, ch.w, ch.h, 20); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 4; g.beginPath();
    const a = ch.x + ch.w / 3, b = ch.x + ch.w * 2 / 3;
    g.moveTo(a, ch.y); g.lineTo(a, ch.y + ch.h); g.moveTo(b, ch.y); g.lineTo(b, ch.y + ch.h);
    g.moveTo(ch.x, ch.y + ch.h / 2); g.lineTo(a, ch.y + ch.h / 2); g.moveTo(b, ch.y + ch.h / 2); g.lineTo(ch.x + ch.w, ch.y + ch.h / 2);
    g.moveTo(a, ch.y + ch.h * 0.3); g.lineTo(b, ch.y + ch.h * 0.3); g.moveTo(a, ch.y + ch.h * 0.7); g.lineTo(b, ch.y + ch.h * 0.7); g.stroke();
    hg.fillStyle = '#b8b8b8'; rr(hg, ch.x, ch.y, ch.w, ch.h, 20); hg.fill(); }
  const tx = ch.x + ch.w + 44;
  label(g, 'LinkedIn', tx, L.foot + 70, 24, INK.lab);
  value(g, 'vaidant-tyagi', tx, L.foot + 122, 40, INK.val, 600, 400);
  if (wide) {
    const q = L.qr, qx = R - q, qy = L.foot + 8;
    g.fillStyle = INK.tile; rr(g, qx, qy, q, q, 12); g.fill();
    const n = QR.n, mod = q / (n + 4), bits = qrBits(); g.fillStyle = INK.ink;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (bits[r * n + c] === '1') g.fillRect(qx + (c + 2) * mod, qy + (r + 2) * mod, mod + 0.4, mod + 0.4);
    label(g, 'Scan to open', tx, L.foot + 182, 20, INK.lab);
  }
  grain(g, 0, L.band, DS.W, DS.H - L.band, 0.035, 9);
  return { color: cv, height: hv, photo: P };
}

/** The foil mask (white = foil): the line under the header and a seal on the photo's corner. */
export function drawFoil(MW, photo) {
  const sc = MW / DS.W, MH = Math.round(DS.H * sc), cv = mk(MW, MH), g = cv.getContext('2d');
  g.setTransform(sc, 0, 0, sc, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, DS.W, DS.H); g.fillStyle = '#fff';
  g.fillRect(0, L.band - 2, DS.W, 7);
  const r = 62, x = photo.x + photo.w, y = photo.y + photo.h;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3a3a3a'; g.font = `850 ${r * 0.78}px ${FAM}`; stretch(g, 'condensed'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VT', x, y + 2); stretch(g, 'normal');
  g.strokeStyle = '#3a3a3a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * 0.8, 0, Math.PI * 2); g.stroke();
  return cv;
}

/** The back: Aurora Silk (domain warping) full bleed, his two-ink portrait (x-face-c) printed on it, "If found, return to". */
export function drawBack(BW, face) {
  const sc = BW / DS.W, BH = Math.round(DS.H * sc), cv = mk(BW, BH), g = cv.getContext('2d');
  g.setTransform(sc, 0, 0, sc, 0, 0); g.textBaseline = 'alphabetic';
  field(g, 'warp', PAL.aurora, 0, 0, DS.W, DS.H, { scale: 1.5, seed: 7 });
  // darken toward the bottom so the type sits on a calm surface
  const sh = g.createLinearGradient(0, DS.H * 0.42, 0, DS.H); sh.addColorStop(0, 'rgba(6,8,20,0)'); sh.addColorStop(0.45, 'rgba(6,8,20,0.82)'); sh.addColorStop(1, 'rgba(6,8,20,0.94)');
  g.fillStyle = sh; g.fillRect(0, 0, DS.W, DS.H);
  g.fillStyle = 'rgba(6,8,20,0.38)'; g.fillRect(0, 0, DS.W, DS.H);
  if (face && face.c) {
    const h = 900, w = h * face.c.width / face.c.height, x = DS.W - w + 70, y = 150;
    g.save(); g.globalCompositeOperation = 'lighten'; g.globalAlpha = 0.92; g.drawImage(face.c, x, y, w, h); g.restore();
  }
  grain(g, 0, 0, DS.W, DS.H, 0.06, 11);
  // the slot ring
  const s = L.slot; g.fillStyle = 'rgba(0,0,0,0.3)'; rr(g, s.x - 16, s.y - 16, s.w + 32, s.h + 32, 30); g.fill();
  const x = L.m;
  label(g, 'If found, return to', x, 1080, 28, 'rgba(255,255,255,0.72)');
  g.fillStyle = INK.val; g.font = `800 96px ${FAM}`; stretch(g, 'semi-condensed'); g.textAlign = 'left'; g.fillText('Vaidant Tyagi', x, 1186); stretch(g, 'normal');
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = `500 40px ${FAM}`;
  g.fillText('ACM-VIT design team, VIT Vellore', x, 1258);
  g.fillText(CONTACT.email, x, 1312);
  g.fillStyle = INK.gold; g.fillRect(x, 1420, DS.W - 2 * x, 8);
  label(g, 'Design and product', x, 1500, 26, 'rgba(255,255,255,0.72)');
  return cv;
}

/** The strap: woven indigo, gold edges, the team's name along it (one repeat tile). */
export function drawStrap() {
  const cv = mk(1024, 128), g = cv.getContext('2d');
  g.fillStyle = INK.strap; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = INK.strapEdge; g.fillRect(0, 6, 1024, 7); g.fillRect(0, 115, 1024, 7);
  for (let y = 16; y < 112; y += 4) { g.fillStyle = 'rgba(0,0,0,0.09)'; g.fillRect(0, y, 1024, 1); }
  g.font = `850 52px ${FAM}`; stretch(g, 'condensed'); spacing(g, '5px');
  g.fillStyle = INK.strapT; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('ACM-VIT DESIGN', 512, 66);
  spacing(g, '0px'); stretch(g, 'normal');
  return cv;
}
/** A spectral ramp for the foil, mixed in OKLCH hue steps. */
export function drawRainbow() {
  const cv = mk(256, 4), g = cv.getContext('2d');
  for (let x = 0; x < 256; x++) { g.fillStyle = ok(0.86, 0.1, (x / 256) * 360 + 200); g.fillRect(x, 0, 1, 4); }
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
export { clamp };
