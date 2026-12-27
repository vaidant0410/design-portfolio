// Home: where everything goes, in CSS px of the home screen. One pure function shared by the DOM (labels, hit areas,
// the still version), the WebGL field and the end of the intro, so nothing can drift apart.
// The mat lies on the desk under the bar; his name is in the middle of it and the eight projects' prints lie round it.
import { DATA } from '../../core.js';

export const NAME_TEXT = 'Vaidant Tyagi';
export const NAME_WEIGHT = 600;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rect = (x, y, w, h) => ({ x, y, w, h });

let measureCtx = null;
/** Width of the name at a font size of 100. */
function nameWidth() {
  measureCtx ||= document.createElement('canvas').getContext('2d');
  measureCtx.font = `${NAME_WEIGHT} 100px Archivo, system-ui, sans-serif`; try { measureCtx.fontStretch = 'condensed'; } catch { /* older engines */ }
  return measureCtx.measureText(NAME_TEXT).width || 500;
}

/** The fan of prints a project lays in the box `art`. The intro lands its pictures on exactly these places (intro-scene.js land()). */
export function fan(scene, art) {
  const keys = scene.order.slice(0, 3);
  return keys.map((key, i) => {
    const d = DATA.works[key], ar = d.w / d.h2, j = i - (keys.length - 1) / 2, w = Math.min(art.w * 0.58, art.h * 0.86 * ar);
    return { key, j, w, h: w / ar, cx: art.x + art.w / 2 + j * art.w * 0.17, cy: art.y + art.h / 2, rot: j * 0.105 };
  }).sort((a, b) => Math.abs(b.j) - Math.abs(a.j)); // bottom of the pile first
}
/** The box round a fan of turned prints. */
export function bounds(cards) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of cards) {
    const s = Math.abs(Math.sin(c.rot)), k = Math.cos(c.rot), w = (c.w * k + c.h * s) / 2, h = (c.w * s + c.h * k) / 2;
    x0 = Math.min(x0, c.cx - w); x1 = Math.max(x1, c.cx + w); y0 = Math.min(y0, c.cy - h); y1 = Math.max(y1, c.cy + h);
  }
  return rect(x0, y0, x1 - x0, y1 - y0);
}

// small fixed offsets, so the prints look put down by hand and not ruled into a grid (fractions of a cell)
const NUDGE = [[0.03, 0.02], [-0.05, -0.01], [-0.03, 0.03], [-0.02, -0.03], [-0.02, -0.02], [0.05, 0.01], [0.02, -0.02], [0.02, 0.03]];

/** n = 8 projects, in data.js order. Returns { mode, W, H, mat, name, labelH, items: [{ rest, focus }] } */
export function layoutHome(W, H, rem = 16) {
  const bar = Math.max(48, 3 * rem), dockH = W >= 56 * rem ? 0 : Math.max(64, 4 * rem);
  const m = Math.round(clamp(W * 0.016, 8, 28)), mat = rect(m, Math.round(bar + 2), W - 2 * m, Math.round(H - dockH - m - bar - 2));
  const pad = Math.round(clamp(W * 0.012, 6, 24)), inner = rect(mat.x + pad, mat.y + pad, mat.w - 2 * pad, mat.h - 2 * pad);
  const labelH = 24, tw = nameWidth(), columns = W >= 760 && W / H > 1.05, cells = new Array(8);
  let mode = 'stack', fs;
  if (columns && inner.h >= 440) {
    // three by three with the name in the middle cell, clockwise from the top left
    mode = 'columns';
    const rh = inner.h / 3, cw = inner.w / 3;
    fs = Math.min(100 * inner.w * 0.34 / tw, rh * 0.46, 136);
    const side = (inner.w - Math.max(fs * tw / 100 + 48, inner.w * 0.34)) / 2; // the middle cell is the name's
    [[0, 0], [1, 0], [2, 0]].forEach(([c, r], i) => { cells[i] = rect(inner.x + c * cw, inner.y + r * rh, cw, rh); });
    cells[3] = rect(inner.x + inner.w - side, inner.y + rh, side, rh); cells[7] = rect(inner.x, inner.y + rh, side, rh);
    [[2, 4], [1, 5], [0, 6]].forEach(([c, i]) => { cells[i] = rect(inner.x + c * cw, inner.y + 2 * rh, cw, rh); });
  } else {
    // the name across the middle, the prints in two rows above it and two below; short wide screens take four across
    const wide = columns || W > H * 1.3, cols = wide ? 4 : 2, rows = 8 / cols;
    const band = wide ? clamp(inner.h * 0.24, 60, 130) : clamp(inner.h * 0.17, 96, 220), rh = (inner.h - band) / rows, cw = inner.w / cols;
    fs = Math.min(100 * inner.w * (wide ? 0.5 : 0.84) / tw, band * 0.56, 112);
    const order = wide ? [0, 1, 2, 3, 7, 6, 5, 4] : [0, 1, 7, 2, 6, 3, 5, 4];
    order.forEach((i, n) => { const r = n / cols | 0; cells[i] = rect(inner.x + (n % cols) * cw, inner.y + r * rh + (r >= rows / 2 ? band : 0), cw, rh); });
  }
  const items = cells.map((c, i) => {
    const p = clamp(Math.min(c.w, c.h) * 0.05, 3, 14), h = Math.max(24, c.h - labelH - 2 * p), w = Math.min(c.w - 2 * p, h * 1.6);
    const art = rect(c.x + (c.w - w) / 2 + NUDGE[i][0] * (c.w - w) * 0.6, c.y + p + NUDGE[i][1] * h * 0.5, w, h);
    const b = bounds(fan(DATA.scenes[i], art)), lw = Math.min(160, c.w);
    const place = { art, label: rect(art.x + art.w / 2 - lw / 2, Math.min(b.y + b.h + 3, c.y + c.h - labelH), lw, labelH) };
    return { rest: place, focus: place };
  });
  const cy = mat.y + mat.h / 2 - 12, max = mode === 'columns' ? Math.max(fs * tw / 100 + 48, inner.w * 0.34) : inner.w;
  return { mode, W, H, mat, labelH, items, name: { cx: W / 2, cy, fs, max } };
}
