// card.js: the About tab (an ID card on a lanyard, in three.js), the Contact tab, and the footer every tab ends on.
// Builder C. Registers '/about' and '/contact' with window.APP; exports mountFooter(container) for the other tabs.
// three.js is loaded only when the About tab opens, so this module stays light for everyone who imports the footer.
import { DATA, CONTACT, img } from './data.js';

const APP = globalThis.APP;
const RM = (APP && APP.RM) || (globalThis.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false, addEventListener() {} });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
const isPhone = () => !!globalThis.matchMedia && (matchMedia('(pointer: coarse)').matches || innerWidth <= 900);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- colour: OKLCH to sRGB hex, for canvas drawing ----------
function ok2srgb(L, C, h) {
  const r = h * Math.PI / 180, a = C * Math.cos(r), b = C * Math.sin(r);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]
    .map(v => { v = clamp(v); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); });
}
export const okHex = (L, C, h) => '#' + ok2srgb(L, C, h).map(v => v.toString(16).padStart(2, '0')).join('');
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ===================================================================================
// THE CARD'S PRINT. Pure canvas drawing (testable in node). The face is laid out in a
// 1000 x 1585 design space (an ID card's proportions); the mesh maps it 1:1.
// ===================================================================================
// a QR code for his LinkedIn address (29 x 29 modules, made with segno)
export const QR = { n: 29, hex: 'fe2c23fc17d6506eba64bb751b95dba567aec1240107faaaafe01d530082dff670e61bcda5bc5080eaf7328b7608b09868fd4f2d1ebd8b3a11f5bf5f5164afefddf6c9e6132a15570af856fb804fb463f9bf6b904a4311ba469fd5d1ecab6e9175fd042942dfec953e0' };
export const DS = { W: 1000, H: 1585 };
export const L = {                              // layout, in design units
  m: 64,                                        // side margin
  slot: { x: 405, y: 58, w: 190, h: 40 },       // the hole the clip goes through
  band: 352,                                    // bottom of the lighter header band
  photo: { x: 64, y: 400, h: 600 },             // portrait (width follows the image)
  col: 500,                                     // left edge of the fields column
  name: { y: 1040, b: 1188 },                   // name band, baseline
  rule: 1226,
  foot: 1262,
  qr: 220
};
const FAM = '"Archivo", "Arial Narrow", Arial, sans-serif';
const INK = {
  base: okHex(0.25, 0.012, 285), band: okHex(0.31, 0.014, 285), plate: okHex(0.17, 0.01, 285),
  lab: okHex(0.7, 0.012, 285), val: okHex(0.95, 0.006, 285), line: 'rgba(255,255,255,0.12)',
  pink: okHex(0.72, 0.17, 2), ink: okHex(0.2, 0.02, 10), gold: okHex(0.8, 0.09, 85), goldD: okHex(0.6, 0.08, 80),
  tile: okHex(0.96, 0.004, 285), strap: okHex(0.45, 0.16, 262), strapT: okHex(0.94, 0.01, 262), back: okHex(0.16, 0.006, 285)
};
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function stretch(g, s) { try { g.fontStretch = s; } catch (e) { /* older canvas */ } }
function spacing(g, px) { try { g.letterSpacing = px; } catch (e) { /* older canvas */ } }
function label(g, s, x, y, px, col, align) {
  g.font = `600 ${px}px ${FAM}`; stretch(g, 'expanded'); spacing(g, (px * 0.14).toFixed(1) + 'px');
  g.fillStyle = col; g.textAlign = align || 'left'; g.fillText(s.toUpperCase(), x, y);
  spacing(g, '0px'); stretch(g, 'normal');
}
// a value that wraps at its commas; returns the number of lines drawn
function value(g, s, x, y, px, col, wt, maxW, lh = 1.2) {
  g.font = `${wt} ${px}px ${FAM}`; stretch(g, 'semi-condensed'); g.fillStyle = col; g.textAlign = 'left';
  const parts = s.split(', '), lines = []; let cur = '';
  for (let i = 0; i < parts.length; i++) {
    const t = cur ? cur + ', ' + parts[i] : parts[i];
    if (cur && g.measureText(t + ',').width > maxW) { lines.push(cur + ','); cur = parts[i]; } else cur = t;
  }
  lines.push(cur);
  lines.forEach((t, i) => g.fillText(t, x, y + i * px * lh));
  stretch(g, 'normal'); return lines.length;
}
function fitFont(g, s, wt, maxW, maxPx, st) {
  g.font = `${wt} 100px ${FAM}`; stretch(g, st); const w = g.measureText(s).width || 1; stretch(g, 'normal');
  return Math.min(maxPx, 100 * maxW / w);
}
export function qrBits() { return QR.hex.split('').map(h => parseInt(h, 16).toString(2).padStart(4, '0')).join(''); }

/** Draw the front: returns { color, height } canvases (height: white raised, black pressed in).
 *  mk(w,h) makes a canvas. face = { c, a } portrait images (two-ink colour, ink density) or null. wide = add the QR code. */
export function drawFace(mk, TW, face, wide) {
  const sc = TW / DS.W, TH = Math.round(DS.H * sc);
  const cv = mk(TW, TH), g = cv.getContext('2d'), hv = mk(TW, TH), hg = hv.getContext('2d');
  for (const c of [g, hg]) { c.setTransform(sc, 0, 0, sc, 0, 0); c.textBaseline = 'alphabetic'; }
  const R = DS.W - L.m;
  // card stock, and the lighter header band (dark-mode depth: a lighter surface)
  g.fillStyle = INK.base; g.fillRect(0, 0, DS.W, DS.H);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, DS.W, DS.H);
  g.fillStyle = INK.band; g.fillRect(0, 0, DS.W, L.band);
  hg.fillStyle = '#8c8c8c'; hg.fillRect(0, 0, DS.W, L.band);
  g.fillStyle = INK.line; g.fillRect(0, L.band, DS.W, 2);
  // the slot: a darker ring pressed round it
  const s = L.slot;
  g.fillStyle = INK.base; rr(g, s.x - 16, s.y - 16, s.w + 32, s.h + 32, 30); g.fill();
  hg.fillStyle = '#5a5a5a'; rr(hg, s.x - 16, s.y - 16, s.w + 32, s.h + 32, 30); hg.fill();
  hg.fillStyle = '#707070'; rr(hg, s.x - 6, s.y - 6, s.w + 12, s.h + 12, 24); hg.fill();
  // header: the chapter's wordmark (embossed), "Design team" under it, the pink access tag on the right
  const wm = fitFont(g, 'ACM-VIT', 850, 420, 132, 'condensed'), rowY = 226;
  for (const c of [g, hg]) { c.font = `850 ${wm}px ${FAM}`; stretch(c, 'condensed'); c.textAlign = 'left'; }
  g.fillStyle = INK.val; g.fillText('ACM-VIT', L.m, rowY);
  hg.fillStyle = '#c8c8c8'; hg.fillText('ACM-VIT', L.m, rowY);
  stretch(g, 'normal'); stretch(hg, 'normal');
  label(g, 'Design team', L.m + 4, rowY + 62, 30, INK.lab);
  g.font = `700 27px ${FAM}`; stretch(g, 'semi-condensed'); spacing(g, '3.2px');
  const tag = 'ACCESS: ALL AREAS', tw = g.measureText(tag).width, tp = 18, tH = 52, tX = R - tw - 2 * tp, tY = rowY - wm * 0.36 - tH / 2;
  g.fillStyle = INK.pink; rr(g, tX, tY, tw + 2 * tp, tH, 8); g.fill();
  hg.fillStyle = '#a8a8a8'; rr(hg, tX, tY, tw + 2 * tp, tH, 8); hg.fill();
  g.fillStyle = INK.ink; g.textBaseline = 'middle'; g.fillText(tag, tX + tp, tY + tH / 2 + 1); g.textBaseline = 'alphabetic';
  spacing(g, '0px'); stretch(g, 'normal');
  // the portrait: a two-ink print on a plate pressed into the card, with crop marks
  const ar = face && face.c ? face.c.width / face.c.height : 511 / 747;
  const P = { x: L.photo.x, y: L.photo.y, w: L.photo.h * ar, h: L.photo.h };
  g.fillStyle = INK.plate; g.fillRect(P.x, P.y, P.w, P.h);
  hg.fillStyle = '#5c5c5c'; rr(hg, P.x - 6, P.y - 6, P.w + 12, P.h + 12, 6); hg.fill();
  if (face && face.c) {
    g.save(); g.beginPath(); g.rect(P.x, P.y, P.w, P.h); g.clip();
    g.globalCompositeOperation = 'screen'; g.drawImage(face.c, P.x, P.y, P.w, P.h);
    if (face.a) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.45; g.drawImage(face.a, P.x, P.y, P.w, P.h); g.globalAlpha = 1; g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.18; g.drawImage(face.a, P.x, P.y, P.w, P.h); }
    g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  { const pp = 14, cl = 34; g.strokeStyle = INK.lab; g.lineWidth = 2.5; g.beginPath();
    for (const [x, y, dx, dy] of [[P.x - pp, P.y - pp, 1, 1], [P.x + P.w + pp, P.y - pp, -1, 1], [P.x + P.w + pp, P.y + P.h + pp, -1, -1], [P.x - pp, P.y + P.h + pp, 1, -1]]) { g.moveTo(x, y + dy * cl); g.lineTo(x, y); g.lineTo(x + dx * cl, y); }
    g.stroke(); }
  // fields
  const cx = Math.max(L.col, P.x + P.w + 46), cw = R - cx;
  const rows = [['Role', 'Designer, ACM-VIT'], ['Based', 'VIT Vellore'], ['Work', 'Code2Create, z0d1ak, OCS, ACM Connect, DSP, LOGS']];
  let yy = P.y + 30;
  for (const [k, v] of rows) { label(g, k, cx, yy, 24, INK.lab); const n = value(g, v, cx, yy + 50, 38, INK.val, 600, cw); yy += 50 + n * 38 * 1.2 + 52; }
  // the name: letterpress, printed and pressed into the stock
  const nf = fitFont(g, 'VAIDANT TYAGI', 850, R - L.m, 190, 'condensed');
  for (const c of [g, hg]) { c.font = `850 ${nf}px ${FAM}`; stretch(c, 'condensed'); c.textAlign = 'left'; }
  g.fillStyle = INK.val; g.fillText('VAIDANT TYAGI', L.m, L.name.b);
  hg.fillStyle = '#1e1e1e'; hg.fillText('VAIDANT TYAGI', L.m, L.name.b);
  stretch(g, 'normal'); stretch(hg, 'normal');
  // footer: rule, chip, LinkedIn, and on wide layouts the QR code to it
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
  return { color: cv, height: hv, photo: P };
}

/** The holographic foil: a mask (white = foil) in the same layout: the line under the header and a seal on the photo's corner. */
export function drawFoilMask(mk, MW, photo) {
  const sc = MW / DS.W, MH = Math.round(DS.H * sc), cv = mk(MW, MH), g = cv.getContext('2d');
  g.setTransform(sc, 0, 0, sc, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, DS.W, DS.H); g.fillStyle = '#fff';
  g.fillRect(0, L.band - 2, DS.W, 7);
  const r = 62, x = photo.x + photo.w, y = photo.y + photo.h;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.fillStyle = '#3a3a3a'; g.font = `850 ${r * 0.78}px ${FAM}`; stretch(g, 'condensed'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VT', x, y + 2); stretch(g, 'normal');
  g.strokeStyle = '#3a3a3a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * 0.8, 0, TAU); g.stroke();
  return cv;
}
/** The back, drawn mirrored: the mesh is seen from behind, so this reads the right way round. */
export function drawBack(mk, BW) {
  const sc = BW / DS.W, BH = Math.round(DS.H * sc), cv = mk(BW, BH), g = cv.getContext('2d');
  g.setTransform(-sc, 0, 0, sc, BW, 0);
  g.fillStyle = INK.base; g.fillRect(0, 0, DS.W, DS.H);
  g.fillStyle = INK.back; g.fillRect(0, 150, DS.W, 190);
  const x = L.m; g.textBaseline = 'alphabetic';
  label(g, 'If found, return to', x, 640, 30, INK.lab);
  g.fillStyle = INK.val; g.font = `750 84px ${FAM}`; stretch(g, 'semi-condensed'); g.textAlign = 'left'; g.fillText('Vaidant Tyagi', x, 742); stretch(g, 'normal');
  g.fillStyle = INK.lab; g.font = `500 40px ${FAM}`; g.fillText('ACM-VIT design team, VIT Vellore', x, 810);
  g.fillText(CONTACT.email, x, 864);
  g.fillStyle = INK.pink; g.fillRect(x, 1320, DS.W - 2 * x, 10);
  label(g, 'ACM-VIT', x, 1420, 28, INK.lab);
  return cv;
}
/** The strap: woven ACM-VIT blue, pink edges, the team's name along it (one repeat tile). */
export function drawStrap(mk) {
  const cv = mk(1024, 128), g = cv.getContext('2d');
  g.fillStyle = INK.strap; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = INK.pink; g.fillRect(0, 6, 1024, 8); g.fillRect(0, 114, 1024, 8);
  for (let y = 18; y < 110; y += 4) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, y, 1024, 1); }
  g.font = `850 52px ${FAM}`; stretch(g, 'condensed'); spacing(g, '5px');
  g.fillStyle = INK.strapT; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('ACM-VIT DESIGN', 512, 66);
  spacing(g, '0px'); stretch(g, 'normal');
  return cv;
}
export function drawRainbow(mk) {
  const cv = mk(256, 2), g = cv.getContext('2d');
  for (let x = 0; x < 256; x++) { g.fillStyle = okHex(0.86, 0.1, (x / 256) * 360 + 200); g.fillRect(x, 0, 1, 2); }
  return cv;
}
function boxBlur(a, w, h, r) {
  const t = new Float32Array(a.length), k = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) { const o = y * w; let s = a[o] * (r + 1); for (let i = 1; i <= r; i++) s += a[o + Math.min(w - 1, i)]; for (let x = 0; x < w; x++) { t[o + x] = s * k; s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = t[x] * (r + 1); for (let i = 1; i <= r; i++) s += t[Math.min(h - 1, i) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s * k; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
}
/** Height canvas to a tangent-space normal map (OpenGL convention), with a fine paper grain. */
export function heightToNormal(mk, hv) {
  const TW = hv.width, TH = hv.height, n = TW * TH, d = hv.getContext('2d').getImageData(0, 0, TW, TH).data, h = new Float32Array(n);
  for (let i = 0; i < n; i++) h[i] = d[i * 4] / 255;
  const r1 = Math.max(1, Math.round(TW * 0.0018)); boxBlur(h, TW, TH, r1); boxBlur(h, TW, TH, r1);
  const q = rng(77); for (let i = 0; i < n; i++) h[i] += 0.03 * q();
  const S = 2.8 * r1, nc = mk(TW, TH), ctx = nc.getContext('2d'), im = ctx.createImageData(TW, TH), o = im.data;
  for (let y = 0; y < TH; y++) {
    const up = Math.max(0, y - 1) * TW, dn = Math.min(TH - 1, y + 1) * TW, row = y * TW;
    for (let x = 0; x < TW; x++) {
      const i = row + x;
      const nx = -(h[row + Math.min(TW - 1, x + 1)] - h[row + Math.max(0, x - 1)]) * 0.5 * S;
      const ny = -(h[up + x] - h[dn + x]) * 0.5 * S;
      const l = 1 / Math.hypot(nx, ny, 1);
      o[i * 4] = (nx * l * 0.5 + 0.5) * 255; o[i * 4 + 1] = (ny * l * 0.5 + 0.5) * 255; o[i * 4 + 2] = (l * 0.5 + 0.5) * 255; o[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  return nc;
}

// ===================================================================================
// ABOUT: the badge in three.js
// ===================================================================================
const W3 = 5.4, H3 = W3 * DS.H / DS.W, S3 = W3 / DS.W;      // the card in world units (an ID card, in cm)
const LS = 11;                                              // strap length from the neck to the swivel
const SWING = 0.5;                                          // pendulum state to the swing angle shown
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const TEX = {};                                             // cached canvases, kept across visits (GL is thrown away on leave)
let facePromise = null;
function loadFace() {
  if (facePromise) return facePromise;
  const one = k => new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = `i/x-face-${k}.webp`; });
  return (facePromise = Promise.all([one('c'), one('a')]).then(([c, a]) => (c ? { c, a } : null)));
}
async function fontsReady() {
  if (!document.fonts) return;
  const wait = Promise.all(['850 100px Archivo', '700 100px Archivo', '600 100px Archivo', '500 100px Archivo'].map(f => document.fonts.load(f).catch(() => {})));
  await Promise.race([wait, new Promise(r => setTimeout(r, 1800))]);
}
async function textures(wide) {
  const key = wide ? 'wide' : 'narrow';
  if (TEX[key]) return TEX[key];
  const [face] = await Promise.all([loadFace(), fontsReady()]);
  const TW = isPhone() ? 768 : 1024;
  const f = drawFace(mkCanvas, TW, face, wide);
  await new Promise(r => (globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 300 }) : setTimeout(r, 0)));
  const t = { color: f.color, normal: heightToNormal(mkCanvas, f.height), foil: drawFoilMask(mkCanvas, 512, f.photo) };
  TEX.back = TEX.back || drawBack(mkCanvas, isPhone() ? 512 : 768);
  TEX.strap = TEX.strap || drawStrap(mkCanvas);
  TEX.rainbow = TEX.rainbow || drawRainbow(mkCanvas);
  return (TEX[key] = t);
}

function studio(THREE, renderer, scene) {
  // a small studio for reflections: dark room, three soft lamps (metal and the clear coat need something to mirror)
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(12, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.02, 0.02, 0.026), side: THREE.BackSide })));
  const lamp = (w, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 1.04), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  lamp(7, 2.2, -2.5, 5, 2.5, 4); lamp(2, 7, 5.5, 0.5, 1.5, 2); lamp(5, 1.2, 0, -5, 3, 0.8); lamp(3, 3, 0, 1, -5.5, 1.2);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.035).texture; pm.dispose();
  env.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
}
function makeBadge(THREE, RoundedBoxGeometry, renderer, T, lite) {
  const scene = new THREE.Scene();
  if (!renderer.isFake) studio(THREE, renderer, scene);
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x24242c, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(-4, 7, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe4ff, 0.9); rim.position.set(5, 2, -4); scene.add(rim);
  const an = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const ctex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; return t; };

  // hierarchy: BADGE hangs from the neck (pendulum), STRAPG is the two straps (it stretches), HANG turns on the swivel, CARDG holds the card and clip
  const BADGE = new THREE.Group(), STRAPG = new THREE.Group(), HANG = new THREE.Group(), CARDG = new THREE.Group();
  BADGE.add(STRAPG, HANG); HANG.add(CARDG); scene.add(BADGE);

  // the card: a rounded rectangle with the slot cut through, extruded, front and back faces separate
  const shp = new THREE.Shape(), x0 = -W3 / 2, y0 = -H3, cr = 0.3;
  shp.moveTo(x0 + cr, y0); shp.lineTo(x0 + W3 - cr, y0); shp.quadraticCurveTo(x0 + W3, y0, x0 + W3, y0 + cr); shp.lineTo(x0 + W3, -cr); shp.quadraticCurveTo(x0 + W3, 0, x0 + W3 - cr, 0);
  shp.lineTo(x0 + cr, 0); shp.quadraticCurveTo(x0, 0, x0, -cr); shp.lineTo(x0, y0 + cr); shp.quadraticCurveTo(x0, y0, x0 + cr, y0);
  const sw = L.slot.w * S3, sh = L.slot.h * S3, scy = -(L.slot.y + L.slot.h / 2) * S3, hr = sh * 0.45;
  { const h = new THREE.Path(), hx = -sw / 2, hy = scy - sh / 2;
    h.moveTo(hx + hr, hy); h.quadraticCurveTo(hx, hy, hx, hy + hr); h.lineTo(hx, hy + sh - hr); h.quadraticCurveTo(hx, hy + sh, hx + hr, hy + sh);
    h.lineTo(hx + sw - hr, hy + sh); h.quadraticCurveTo(hx + sw, hy + sh, hx + sw, hy + sh - hr); h.lineTo(hx + sw, hy + hr); h.quadraticCurveTo(hx + sw, hy, hx + sw - hr, hy); h.lineTo(hx + hr, hy);
    shp.holes.push(h); }
  const DEP = 0.06, BEV = 0.014;
  const geo = new THREE.ExtrudeGeometry(shp, { depth: DEP, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelSegments: 2, curveSegments: 8 });
  geo.translate(0, 0, -DEP / 2);
  const pa = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pa.count; i++) uv.setXY(i, (pa.getX(i) - x0) / W3, (pa.getY(i) - y0) / H3);
  { const g0 = geo.groups[0], half = g0.count / 2, backFirst = pa.getZ(geo.index ? geo.index.getX(g0.start) : g0.start) < pa.getZ(geo.index ? geo.index.getX(g0.start + half) : g0.start + half);
    geo.clearGroups(); geo.addGroup(g0.start, half, backFirst ? 2 : 0); geo.addGroup(g0.start + half, half, backFirst ? 0 : 2);
    geo.addGroup(g0.start + g0.count, pa.count - g0.start - g0.count, 1); }
  const front = lite
    ? new THREE.MeshStandardMaterial({ map: ctex(T.color, true), normalMap: ctex(T.normal), roughness: 0.6, metalness: 0 })
    : new THREE.MeshPhysicalMaterial({ map: ctex(T.color, true), normalMap: ctex(T.normal), roughness: 0.56, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  front.normalScale.set(1, 1);
  const edge = new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle(okHex(0.42, 0.01, 285), THREE.SRGBColorSpace), roughness: 0.45 });
  const back = new THREE.MeshStandardMaterial({ map: ctex(TEX.back, true), roughness: 0.62 });
  const card = new THREE.Mesh(geo, [front, edge, back]); CARDG.add(card);
  // the foil: a rainbow that slides as the card turns, cut to the seal and the header line
  const rbt = ctex(TEX.rainbow, true); rbt.wrapS = rbt.wrapT = THREE.RepeatWrapping; rbt.repeat.set(1.6, 1); rbt.center.set(0.5, 0.5); rbt.rotation = 0.7;
  const foil = new THREE.Mesh(new THREE.PlaneGeometry(W3, H3), new THREE.MeshBasicMaterial({ map: rbt, alphaMap: ctex(T.foil), transparent: true, opacity: 0.85, depthWrite: false }));
  foil.position.set(0, -H3 / 2, DEP / 2 + BEV + 0.003); CARDG.add(foil);
  // the clip: a split ring through the slot, a clasp with its lever, a swivel the straps are sewn round
  const metal = new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle(okHex(0.86, 0.004, 260), THREE.SRGBColorSpace), metalness: 0.92, roughness: 0.26 });
  const ringR = 0.3, tube = 0.042, ringY = scy - sh / 2 + tube + ringR;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, tube, 10, 36), metal); ring.rotation.y = Math.PI / 2; ring.position.y = ringY; CARDG.add(ring);
  const ringTop = ringY + ringR, cl = 0.46;
  const clasp = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, cl, 4, 14), metal); clasp.position.y = ringTop + cl / 2 + 0.05; CARDG.add(clasp);
  const lever = new THREE.Mesh(new RoundedBoxGeometry(0.07, cl * 0.62, 0.11, 2, 0.03), metal); lever.position.set(0.1, ringTop + cl / 2 + 0.02, 0); lever.rotation.z = -0.08; CARDG.add(lever);
  const swR = 0.14, swY = ringTop + cl + 0.05 + 0.085 + swR;
  const swivel = new THREE.Mesh(new THREE.TorusGeometry(swR, 0.038, 10, 28), metal); swivel.position.y = swY; CARDG.add(swivel);
  CARDG.position.y = -swY;           // the swivel is HANG's origin, so the card turns on it
  // the straps: two ribbons from the swivel up past the top of the frame, with a little belly and twist
  const stex = ctex(TEX.strap, true); stex.wrapS = THREE.RepeatWrapping;
  const smat = new THREE.MeshStandardMaterial({ map: stex, roughness: 0.85, side: THREE.DoubleSide });
  const ws = 0.6;
  for (const s of [-1, 1]) {
    const n = 32, pos = new Float32Array((n + 1) * 6), uvs = new Float32Array((n + 1) * 4), idx = [];
    const A = new THREE.Vector3(s * 0.1, -LS + swR * 0.7, s * 0.014), B = new THREE.Vector3(s * 1.75, 0.6, -0.7);
    const pt = new THREE.Vector3(), nx = new THREE.Vector3(), tg = new THREE.Vector3().subVectors(B, A).normalize(), z = new THREE.Vector3(0, 0, 1), len = A.distanceTo(B);
    for (let i = 0; i <= n; i++) {
      const t = i / n; pt.lerpVectors(A, B, t); pt.x += s * Math.sin(t * Math.PI) * ws * 0.5;
      nx.crossVectors(tg, z).normalize().applyAxisAngle(tg, Math.sin(t * Math.PI) * 0.3 * s);
      const w2 = ws / 2 * (t < 0.03 ? 0.72 + t * 9 : 1);
      pos.set([pt.x - nx.x * w2, pt.y - nx.y * w2, pt.z - nx.z * w2, pt.x + nx.x * w2, pt.y + nx.y * w2, pt.z + nx.z * w2], i * 6);
      const u = t * len / (ws * 8); uvs.set([u, 1, u, 0], i * 4);   // v runs so the name reads bottom to top, not mirrored
      if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, smat); m.frustumCulled = false; STRAPG.add(m);
  }
  const fold = new THREE.Mesh(new THREE.BoxGeometry(ws * 0.9, swR * 1.7, 0.03), smat); fold.position.set(0, -LS + swR * 1.4, 0); STRAPG.add(fold);
  return { scene, BADGE, STRAPG, HANG, CARDG, card, foil: rbt, swY };
}

const CARD = {
  el: null, stage: null, canvas: null, gl: null, raf: 0, on: false, building: null, wide: null,
  P: null, input: { x: 0, y: 0, on: false, vx: 0, t: 0, lx: null, lt: 0 }, scroll: { top: 0, v: 0, lt: 0 }, last: 0, quiet: 0
};
function newPhys() { return { th: 0, tv: 0, ph: 0, pv: 0, yaw: 0, yv: 0, dy: 0, dv: 0, fall: false, pull: 0, pullv: 0, pullT: -9, t0: -9, grab: null }; }

async function startGL() {
  const C = CARD; if (C.gl || C.building) return C.building;
  C.building = (async () => {
    const wide = !isPhone();
    let THREE, RBG;
    try { THREE = await import('three'); RBG = (await import('./vendor/RoundedBoxGeometry.js')).RoundedBoxGeometry; } catch (e) { flat(wide); return; }
    const T = await textures(wide);
    if (!C.on) return;                                  // left before it was ready
    const canvas = document.createElement('canvas'); canvas.className = 'cc-gl'; canvas.setAttribute('aria-hidden', 'true');
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { flat(wide); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isPhone() ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    const B = makeBadge(THREE, RBG, renderer, T, isPhone());
    const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 200);
    C.stage.querySelector('.cc-flat')?.remove();
    C.stage.prepend(canvas);
    C.canvas = canvas; C.wide = wide;
    C.gl = { THREE, renderer, camera, ...B, ray: new THREE.Raycaster(), v: new THREE.Vector3(), plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0) };
    C.P = newPhys();
    resize(true);
    if (!RM.matches) { const P = C.P; P.dy = C.gl.frameH * 1.05; P.dv = 0; P.fall = true; P.t0 = performance.now() / 1000; }
    renderer.compile?.(C.gl.scene, camera);
    C.stage.classList.add('is-on');
    wake();
  })().finally(() => { C.building = null; });
  return C.building;
}
// no WebGL: the card's print on its own, tilted in CSS
async function flat(wide) {
  const C = CARD, T = await textures(wide); if (!C.on || C.stage.querySelector('.cc-flat')) return;
  const f = document.createElement('div'); f.className = 'cc-flat'; f.setAttribute('aria-hidden', 'true');
  const c = T.color; c.className = 'cc-flatc'; f.append(c); C.stage.prepend(f); C.stage.classList.add('is-on', 'is-flat');
}
function stopGL() {
  const C = CARD; cancelAnimationFrame(C.raf); C.raf = 0;
  if (!C.gl) return;
  const { renderer, scene } = C.gl;
  scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => { for (const k of ['map', 'normalMap', 'alphaMap']) m[k]?.dispose(); m.dispose(); }); } });
  scene.environment?.dispose();
  renderer.dispose(); renderer.forceContextLoss?.();
  C.canvas?.remove(); C.canvas = null; C.gl = null;
  C.stage?.classList.remove('is-on');
}
function resize(quiet) {
  const C = CARD, G = C.gl; if (!G) return;
  const r = C.stage.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
  G.renderer.setSize(w, h, false);
  // frame the card, its clip and a little strap; leave room for the swing
  const top = H3 / 2 + G.swY + (w > 700 ? 1.6 : 1.1), bot = -H3 / 2 - 0.5, needW = W3 + 3.2;
  const Hn = Math.max(top - bot, needW / (w / h)), cy = (top + bot) / 2 + (Hn - (top - bot)) * 0.12;
  const D = Hn / 2 / Math.tan(G.camera.fov * Math.PI / 360);
  G.camera.aspect = w / h; G.camera.position.set(0, cy, D); G.camera.lookAt(0, cy, 0); G.camera.updateProjectionMatrix();
  G.frameH = Hn; G.cy = cy; G.rest = LS + G.swY + H3 / 2;
  if (isPhone() === C.wide && C.on && !C.building) { stopGL(); startGL(); return; }      // crossed the phone/desktop line: the QR comes or goes
  if (!C.raf && !quiet) frame(performance.now());
}
function wake() { const C = CARD; C.quiet = 0; if (!C.raf && C.gl && C.on && !document.hidden) { C.last = performance.now(); C.raf = requestAnimationFrame(frame); } }

function frame(now) {
  const C = CARD, G = C.gl; C.raf = 0; if (!G || !C.on) return;
  const dt = clamp((now - (C.last || now)) / 1000, 0, 1 / 20); C.last = now;
  const P = C.P, t = now / 1000, still = RM.matches, I = C.input, S = C.scroll;
  let busy = false;
  if (still) { Object.assign(P, newPhys()); }
  else {
    const h = dt / 3;
    // pointer speed and scroll speed push the swing
    const sp = t - S.lt < 0.12 ? S.v : 0, pv = t - I.t < 0.1 ? I.vx : 0;
    const drive = Math.tanh(pv * 0.6) * 0.5 - Math.tanh(sp * 0.9) * 0.08, driveX = Math.tanh(sp * 0.9) * 0.35;
    // the card turns toward the pointer; scrolling the tab turns it once on its clip
    let yawT = 0;
    if (I.on && !P.grab) { const c = G.v.set(0, 0, 0).project(G.camera); yawT = clamp((I.x - c.x) * 0.5, -0.34, 0.34); }
    yawT += C.spin || 0;
    for (let i = 0; i < 3; i++) {
      if (P.grab) {
        const g = P.grab; const k = 140, c = 22;
        P.tv += (k * (g.th - P.th) - c * P.tv) * h; P.th += P.tv * h;
        P.pullv += (160 * (g.pull - P.pull) - 24 * P.pullv) * h; P.pull += P.pullv * h;
      } else {
        P.tv += (-7 * Math.sin(P.th) - 1.1 * P.tv + drive) * h; P.th += P.tv * h;
        if (t - P.pullT > 0.12) { P.pullv += (-70 * P.pull - 9 * P.pullv) * h; P.pull += P.pullv * h; }
      }
      P.pv += (-9 * P.ph - 2.2 * P.pv + driveX) * h; P.ph += P.pv * h;
      // yaw: springs to the nearest face-front turn; a fast flick spins free first
      const near = yawT + TAU * Math.round((P.yaw - yawT) / TAU), fast = smooth(2.5, 7, Math.abs(P.yv));
      P.yv += ((near - P.yaw) * 26 * (1 - fast) - P.yv * (5 - 3.6 * fast) + P.tv * 1.2) * h; P.yaw += P.yv * h;
      // the drop: falls in, the strap catches it and gives a little
      if (P.fall) { P.dv -= 46 * h; P.dy += P.dv * h; if (P.dy <= 0) { P.fall = false; P.dv = Math.max(P.dv, -16); } }
      else { P.dv += (-95 * P.dy - 12 * P.dv) * h; P.dy += P.dv * h; }
    }
    if (Math.abs(P.th) > 0.24) { P.th = Math.sign(P.th) * 0.24; P.tv *= -0.3; }
    P.ph = clamp(P.ph, -0.2, 0.2);
    busy = !!P.grab || P.fall || t - P.t0 < 1.7 || Math.abs(P.tv) + Math.abs(P.th) * 4 + Math.abs(P.pv) + Math.abs(P.ph) * 4 + Math.abs(P.yv) + Math.abs(P.dy) + Math.abs(P.dv) + Math.abs(P.pull) + Math.abs(P.pullv) > 0.004 || t - I.t < 0.3 || t - S.lt < 0.3;
    if (!busy) { const near = yawT + TAU * Math.round((P.yaw - yawT) / TAU); busy = Math.abs(near - P.yaw) > 0.002; }
  }
  // the entrance turn: one full turn on the clip while it drops and settles
  const e = clamp((t - P.t0) / 1.6), spinE = still ? 0 : TAU * Math.pow(1 - e, 3);
  const ext = Math.max(0, P.pull) + Math.max(0, -P.dy), lift = Math.min(0, P.pull) * 0.4;
  G.BADGE.position.set(0, G.rest + Math.max(0, P.dy) - lift, 0);
  G.BADGE.rotation.set(P.ph * 0.25, 0, P.th * SWING);
  G.STRAPG.scale.y = (LS + ext) / LS;
  G.HANG.position.y = -(LS + ext);
  G.HANG.rotation.set(clamp(-P.pv * 0.03 + P.ph * 0.5, -0.25, 0.25), P.yaw + spinE, -P.th * 0.12);
  G.foil.offset.x = (P.yaw + spinE) * 1.4 + P.th * 2;
  G.renderer.render(G.scene, G.camera);
  if (!still && busy && !document.hidden) C.raf = requestAnimationFrame(frame);
}

function ndc(e) { const r = CARD.stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 2 - 1, y: -((e.clientY - r.top) / r.height * 2 - 1) }; }
function worldAt(n) { const G = CARD.gl; G.ray.setFromCamera(n, G.camera); const p = new G.THREE.Vector3(); return G.ray.ray.intersectPlane(G.plane, p) ? p : null; }
function hitCard(n) { const G = CARD.gl; if (!G) return false; G.ray.setFromCamera(n, G.camera); return G.ray.intersectObject(G.card, false).length > 0; }

function bindCard(tab, stage) {
  const C = CARD;
  // pointer over the tab: speed for the swing, position for the yaw
  tab.addEventListener('pointermove', e => {
    if (!C.gl || e.pointerType === 'touch' && !C.P?.grab) return;
    const n = ndc(e), t = performance.now() / 1000, I = C.input;
    if (I.lx != null && t > I.lt) I.vx = clamp(((e.clientX - I.lx) / innerWidth) / (t - I.lt), -20, 20);
    I.lx = e.clientX; I.lt = t; I.t = t; I.x = n.x; I.y = n.y; I.on = e.pointerType === 'mouse' || e.pointerType === 'pen';
    if (I.on && !C.P.grab) stage.classList.toggle('is-hover', hitCard(n));
    wake();
  }, { passive: true });
  tab.addEventListener('pointerleave', () => { C.input.on = false; wake(); });
  // grab and flick
  stage.addEventListener('pointerdown', e => {
    if (!C.gl || RM.matches || e.button > 0) return;
    const n = ndc(e); if (!hitCard(n)) return;
    const p = worldAt(n); if (!p) return;
    const P = C.P; P.grab = { id: e.pointerId, x: p.x, y: p.y, th0: P.th, th: P.th, pull: P.pull, pull0: P.pull, lx: e.clientX, lt: performance.now() / 1000, vx: 0 };
    P.fall = false; P.dy = Math.min(P.dy, 0);
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    stage.classList.add('is-grab'); wake();
  });
  stage.addEventListener('pointermove', e => {
    const P = C.P, g = P && P.grab; if (!g || e.pointerId !== g.id) return;
    const p = worldAt(ndc(e)); if (!p) return;
    g.th = clamp(g.th0 + Math.atan2(p.x - g.x, LS + 4) / SWING, -0.23, 0.23);   // the grabbed point follows the pointer round the neck
    const down = g.y - p.y;   // pulling down stretches the strap, with less give the further it goes
    g.pull = down > 0 ? g.pull0 + 3.2 * (1 - Math.exp(-down / 3.2)) : g.pull0 - 0.6 * (1 - Math.exp(down / 1.5));
    const t = performance.now() / 1000; if (t > g.lt) g.vx = (e.clientX - g.lx) / innerWidth / (t - g.lt); g.lx = e.clientX; g.lt = t;
    wake();
  });
  const drop = e => {
    const P = C.P, g = P && P.grab; if (!g || e.pointerId !== g.id) return;
    P.grab = null; stage.classList.remove('is-grab');
    P.yv += clamp(g.vx, -12, 12) * 2.4;       // a sideways flick spins it on the clip
    P.pullT = -9; wake();
  };
  stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);
  // scrolling: speed swings it, position turns it; pulling past the top stretches the strap
  tab.addEventListener('scroll', () => {
    const t = performance.now() / 1000, S = C.scroll, top = tab.scrollTop;
    if (t > S.lt) S.v = clamp((top - S.top) / innerHeight / Math.max(0.008, t - S.lt), -6, 6);
    S.top = top; S.lt = t;
    const range = Math.max(240, C.stage.offsetHeight * 0.9);
    C.spin = TAU * smooth(0, 1, top / range);
    wake();
  }, { passive: true });
  const feed = d => { const P = C.P; if (!P || RM.matches || P.grab) return; P.pull = Math.min(2.6, P.pull + d); P.pullv = 0; P.pullT = performance.now() / 1000; wake(); };
  tab.addEventListener('wheel', e => { if (tab.scrollTop <= 0 && e.deltaY < 0) feed(Math.min(60, -e.deltaY) * 0.012 * (1 - (C.P?.pull || 0) / 2.8)); }, { passive: true });
  let ty = null;
  tab.addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
  tab.addEventListener('touchmove', e => { if (ty == null) return; const y = e.touches[0].clientY, d = y - ty; ty = y; if (d > 0 && tab.scrollTop <= 0) feed(d * 0.012 * (1 - (C.P?.pull || 0) / 2.8)); }, { passive: true });
  tab.addEventListener('touchend', () => { ty = null; if (C.P) C.P.pullT = -9; wake(); }, { passive: true });
  new ResizeObserver(() => resize()).observe(stage);
}

function aboutHTML() {
  const S = Object.fromEntries(DATA.scenes.map(s => [s.id, s]));
  const a = (id, txt) => `<a href="#/work/${id}" data-go="/work/${id}">${esc(txt || S[id].nav)}</a>`;
  return `
  <div class="cc-about">
    <div class="cc-stage" role="img" aria-label="An ACM-VIT design team ID card on a lanyard: Vaidant Tyagi, Designer, ACM-VIT, based at VIT Vellore.">
      <p class="cc-hint" aria-hidden="true"><span class="cc-hf">Grab the card and flick it sideways, or pull it down.</span><span class="cc-ht">Swipe across the card to swing it.</span> Scroll to turn it over.</p>
    </div>
    <div class="cc-text">
      <h1 class="cc-riso" data-text="Hi, I’m Vaidant. I design for ACM‑VIT.">Hi, I’m Vaidant. I design for ACM‑VIT.</h1>
      <p>I study computer science at VIT Vellore, and I’m on the design team at ACM‑VIT, the ACM student chapter there. For the chapter I design websites, apps and Instagram posts.</p>
      <p>So far that’s the RSVP site and every post and story for ${a('c2c')}, and every post, story and both reels for ${a('zod', 'z0d1ak CTF')}. On the ${a('ocs', 'OCS')} application site I designed the home and landing pages, and the whole ${a('ocsd', 'Design domain')}.</p>
      <p>I also designed screens and the look of the ${a('acm')} app, the event site for ${a('dsp', 'DSP 2026')}, and every post in the ${a('logs')} blog series.</p>
      <a class="cc-go" href="#/work" data-go="/work">See the work</a>
    </div>
  </div>`;
}

const aboutHook = {
  enter(el) {
    const C = CARD;
    if (!el.dataset.built) {
      el.dataset.built = '1'; el.innerHTML = aboutHTML(); mountFooter(el);
      C.el = el; C.stage = el.querySelector('.cc-stage');
      bindCard(el, C.stage);
    }
    clearTimeout(C.disposeT);
    C.on = true; C.spin = TAU * smooth(0, 1, el.scrollTop / Math.max(240, C.stage.offsetHeight * 0.9));
    if (C.gl) { wake(); return; }
    startGL();
  },
  leave() {
    const C = CARD; C.on = false; cancelAnimationFrame(C.raf); C.raf = 0;
    clearTimeout(C.disposeT); C.disposeT = setTimeout(() => { if (!C.on) stopGL(); }, 420);   // after the tab's closing animation
  }
};
if (globalThis.document) {
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(CARD.raf); CARD.raf = 0; } else wake(); });
  RM.addEventListener?.('change', () => { if (CARD.P) Object.assign(CARD.P, newPhys()); wake(); });
}

// ===================================================================================
// CONTACT: three rows that stand out. Hover (or swipe left) for Copy and Open.
// ===================================================================================
const TICK = '<svg class="ct-tick" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>';
function contactHTML() {
  const rows = [
    { k: 'Email', v: CONTACT.email, copy: CONTACT.email, href: 'mailto:' + CONTACT.email, open: 'Write', w: 'Copy email address', hw: 76 },
    { k: 'Phone', v: CONTACT.phone, copy: CONTACT.phone, href: 'tel:' + CONTACT.tel, open: 'Call', w: 'Copy phone number', hw: 112 },
    { k: 'LinkedIn', v: CONTACT.linkedinName, copy: CONTACT.linkedin, href: CONTACT.linkedin, open: 'Open', w: 'Copy LinkedIn address', hw: 112, ext: true }
  ];
  const ext = r => r.ext ? ' target="_blank" rel="noopener"' : '';
  return `
  <div class="ct">
    <h1 class="cc-riso ct-h" data-text="Email me, call me, or find me on LinkedIn.">Email me, call me, or find me on LinkedIn.</h1>
    <p class="ct-sub"><span class="cc-hf">Hover a row to copy it or open it.</span><span class="cc-ht">Swipe a row left to copy it, or tap it to open it.</span></p>
    <ul class="ct-rows">
      ${rows.map(r => `
      <li class="ct-row" style="--hw:${r.hw}">
        <a class="ct-main" href="${esc(r.href)}"${ext(r)} aria-label="${esc(r.k + ': ' + r.v)}">
          <span class="ct-k">${r.k}</span>
          <span class="ct-v" translate="no">${r.k === 'Email' ? r.v.split('@').map((x, i) => `<span>${i ? '@' : ''}${esc(x)}</span>`).join('') : esc(r.v)}</span>
        </a>
        <div class="ct-acts">
          <button type="button" class="ct-b ct-copy" data-copy="${esc(r.copy)}" data-label="${esc(r.k === 'LinkedIn' ? 'LinkedIn address copied' : r.k + (r.k === 'Email' ? ' address' : ' number') + ' copied')}" aria-label="${esc(r.w)}">${TICK}<span class="ct-bl"><span class="ct-l0">Copy</span><span class="ct-l1" aria-hidden="true">Copied</span></span></button>
          <a class="ct-b ct-open" href="${esc(r.href)}"${ext(r)} aria-label="${esc(r.open + ': ' + r.v)}">${r.open}</a>
        </div>
      </li>`).join('')}
    </ul>
  </div>`;
}
// big type, as big as the row allows (measured at the wider hover width so hovering never overflows)
function fitRows(root) {
  const hover = !!globalThis.matchMedia && matchMedia('(hover: hover)').matches;
  root.querySelectorAll('.ct-row').forEach(row => {
    const v = row.querySelector('.ct-v'), main = row.querySelector('.ct-main');
    const cs = getComputedStyle(main), avail = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (hover ? row.querySelector('.ct-acts').scrollWidth + 8 : 0);
    const measure = () => {
      v.style.fontSize = '100px'; v.classList.add('is-measure'); v.style.setProperty('--mw', hover ? 'var(--hw)' : 'var(--w0)');
      const parts = v.classList.contains('is-2') ? [...v.children] : [v];
      const w = Math.max(...parts.map(x => x.scrollWidth || x.getBoundingClientRect().width)) || 1;
      v.classList.remove('is-measure'); v.style.removeProperty('--mw');
      return Math.min(112, Math.floor(100 * avail / w));
    };
    v.classList.remove('is-2');
    let fs = measure();
    if (fs < 40 && v.children.length > 1) { v.classList.add('is-2'); fs = measure(); }   // a long address breaks at the @ instead of shrinking
    v.style.fontSize = Math.max(22, fs) + 'px';
  });
}
function bindContact(root) {
  // copy: tick draws in, the value flashes, the button squashes
  root.addEventListener('click', async e => {
    const b = e.target.closest('.ct-copy'); if (!b) return;
    const ok = await (APP ? APP.copy(b.dataset.copy, b.dataset.label) : Promise.resolve(false));
    if (!ok) return;
    const row = b.closest('.ct-row');
    b.classList.remove('is-done'); row.classList.remove('is-flash'); void b.offsetWidth;
    b.classList.add('is-done'); row.classList.add('is-flash');
    clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('is-done'); row.classList.remove('is-flash'); }, 1800);
  });
  // swipe left on touch to show the actions
  root.querySelectorAll('.ct-row').forEach(row => {
    const main = row.querySelector('.ct-main'), acts = row.querySelector('.ct-acts');
    let s = null, moved = false;
    const open = v => { row.classList.toggle('is-open', v); main.style.removeProperty('translate'); row.style.removeProperty('--sx'); };
    main.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; s = { x: e.clientX, y: e.clientY, aw: acts.offsetWidth, o: row.classList.contains('is-open') }; moved = false; });
    main.addEventListener('pointermove', e => {
      if (!s) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!moved) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; } if (Math.abs(dx) < 8) return; moved = true; row.classList.add('is-drag'); try { main.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } }
      let x = (s.o ? -s.aw : 0) + dx;
      if (x > 0) x = 18 * (1 - Math.exp(-x / 60));                              // rubber band past the closed edge
      if (x < -s.aw) x = -s.aw - 30 * (1 - Math.exp((x + s.aw) / 80));          // and past the open one
      row.style.setProperty('--sx', x + 'px'); row.style.setProperty('--sp', clamp(-x / s.aw));
    });
    const end = e => {
      if (!s) return; const was = s; s = null; row.classList.remove('is-drag');
      if (!moved) return;
      const x = parseFloat(row.style.getPropertyValue('--sx')) || 0;
      open(x < -was.aw * (was.o ? 0.65 : 0.35));
      row.style.removeProperty('--sp');
    };
    main.addEventListener('pointerup', end); main.addEventListener('pointercancel', end);
    main.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } else if (row.classList.contains('is-open')) { e.preventDefault(); open(false); } });
  });
  root.addEventListener('focusin', e => { root.querySelectorAll('.ct-row.is-open').forEach(r => { if (!r.contains(e.target)) r.classList.remove('is-open'); }); });
  document.addEventListener('pointerdown', e => { if (!root.isConnected) return; root.querySelectorAll('.ct-row.is-open').forEach(r => { if (!r.contains(e.target)) r.classList.remove('is-open'); }); }, { passive: true });
}
const contactHook = {
  enter(el) {
    if (!el.dataset.built) {
      el.dataset.built = '1'; el.innerHTML = contactHTML(); mountFooter(el);
      bindContact(el);
      new ResizeObserver(() => fitRows(el)).observe(el.querySelector('.ct-rows'));
      document.fonts?.ready.then(() => fitRows(el));
    }
    requestAnimationFrame(() => fitRows(el));
  },
  leave(el) { el.querySelectorAll('.ct-row.is-open').forEach(r => r.classList.remove('is-open')); }
};

// ===================================================================================
// FOOTER: link columns on a paper plinth, with a print of each project standing on it.
// CSS 3D only (no WebGL). mountFooter(container) appends it and returns the element.
// ===================================================================================
const SHELF = [                       // which print stands for each project, and where it stands (x %, row)
  ['screen', 'reel1-a', 11, 'b'], ['zod', 'z-post7', 23, 'f'], ['c2c', 'c2c-landing', 36, 'b'], ['acm', 'acm-splash', 44, 'f'],
  ['ocs', 'ocs-l-design', 62, 'b'], ['dsp', 'dsp-story', 59, 'f'], ['ocsd', 'ocs-design-welcome', 88, 'b'], ['logs', 'logs-jiya', 78, 'f']
];
export function mountFooter(container) {
  if (!container || !globalThis.document) return null;
  const S = Object.fromEntries(DATA.scenes.map(s => [s.id, s]));
  const q = rng(5);
  const prints = SHELF.filter(([id, k]) => S[id] && DATA.works[k]).map(([id, k, x, row], i) => {
    const w = DATA.works[k], ar = w.w / w.h2, ry = ((q() - 0.5) * 34).toFixed(1);
    return `<a class="cf-p cf-${row}" href="#/work/${id}" data-go="/work/${id}" style="--x:${x};--ar:${ar.toFixed(3)};--ry:${ry}deg;--i:${i}" aria-label="${esc(S[id].title)}">
      <img src="${img(k)}" alt="" width="${w.w}" height="${w.h2}" loading="lazy" decoding="async" draggable="false"></a>`;
  }).join('');
  const pages = [['/work', 'Work'], ['/about', 'About'], ['/notes', 'How it’s made'], ['/refs', 'References'], ['/contact', 'Contact']];
  const f = document.createElement('footer'); f.className = 'cf';
  f.innerHTML = `
    <div class="cf-scene">
      <div class="cf-top">${prints}</div>
    </div>
    <div class="cf-slab">
      <nav class="cf-cols" aria-label="Footer">
        <div class="cf-col"><h2 class="cf-h">Pages</h2><ul>${pages.map(([r, t]) => `<li><a href="#${r}" data-go="${r}">${t}</a></li>`).join('')}</ul></div>
        <div class="cf-col"><h2 class="cf-h">Projects</h2><ul>${DATA.scenes.map(s => `<li><a href="#/work/${s.id}" data-go="/work/${s.id}">${esc(s.nav)}</a></li>`).join('')}</ul></div>
        <div class="cf-col"><h2 class="cf-h">Contact</h2><ul>
          <li><a href="mailto:${CONTACT.email}">Email</a></li>
          <li><a href="${CONTACT.linkedin}" target="_blank" rel="noopener">LinkedIn</a></li>
          <li><a href="tel:${CONTACT.tel}">Phone</a></li></ul></div>
      </nav>
      <p class="cf-name" aria-hidden="true"><span>Vaidant</span> <span>Tyagi</span></p>
      <p class="cf-credit">Designed and built by Vaidant Tyagi in Vellore, 2026.</p>
    </div>`;
  container.append(f);
  // the light follows the pointer: the embossed name's highlight and shade turn with it, the shelf leans a little
  if (globalThis.matchMedia && matchMedia('(hover: hover)').matches) {
    let pend = null, queued = false;
    f.addEventListener('pointermove', e => {
      if (RM.matches) return;
      const r = f.getBoundingClientRect(); pend = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
      if (queued) return; queued = true;
      requestAnimationFrame(() => { queued = false; if (!pend) return; const [x, y] = pend; pend = null;
        f.style.setProperty('--lx', (x * 100).toFixed(1) + '%'); f.style.setProperty('--ly', (y * 100).toFixed(1) + '%');
        f.style.setProperty('--ex', ((0.5 - x) * 2).toFixed(3)); f.style.setProperty('--ey', ((0.3 - y) * 2).toFixed(3)); });
    }, { passive: true });
    f.addEventListener('pointerleave', () => { for (const k of ['--lx', '--ly', '--ex', '--ey']) f.style.removeProperty(k); });
  }
  return f;
}

// for the node checks in /tmp/cardC
export const __test = { makeBadge, frame, CARD, newPhys, resizeFrame: () => resize(true), aboutHTML, contactHTML };

if (APP) {
  APP.on('/about', aboutHook);
  APP.on('/contact', contactHook);
}
