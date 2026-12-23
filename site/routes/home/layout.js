// Home: where everything goes, in CSS px of the home screen. One pure function shared by the DOM
// (labels, hit areas, the still version) and the WebGL field, so nothing can drift apart.
// At rest the eight projects stand around his name. When one is focused they move out to the edges
// and its picture forms in the middle, in a box none of them reach.
export const NAME_TEXT = 'Vaidant Tyagi';
export const NAME_FROM = { wght: 400, wdth: 75 };
export const NAME_TO = { wght: 900, wdth: 125 };
export const LABEL_H = 44;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

let measureCtx = null;
/** Font size (px) that makes the resting name `wpx` wide. */
function fitName(wpx) {
  measureCtx ||= document.createElement('canvas').getContext('2d');
  measureCtx.font = `${NAME_FROM.wght} 100px Archivo, system-ui, sans-serif`; try { measureCtx.fontStretch = 'condensed'; } catch { }
  const tw = measureCtx.measureText(NAME_TEXT).width || 480;
  return clamp(100 * wpx / tw, 30, 184);
}
const rect = (x, y, w, h) => ({ x, y, w, h });
/** The biggest box of aspect ar inside r, centred. */
export function contain(r, ar) {
  const w = Math.min(r.w, r.h * ar), h = w / ar;
  return rect(r.x + (r.w - w) / 2, r.y + (r.h - h) / 2, w, h);
}

// ring order (as data.js): top left first, clockwise. Left column top to bottom: screen, logs, dsp, acm.
const LEFT = [0, 7, 6, 5], RIGHT = [1, 2, 3, 4];

/** n = 8 projects. Returns { mode, nav, name, labelPx, items: [{ rest, focus }], pic, hint, W, H } */
export function layoutHome(W, H, rem = 16) {
  const bar = Math.max(44, 2.75 * rem), dockH = Math.max(64, 4 * rem);
  const columns = W >= 760 && W / H > 1.05;
  const navInBar = W >= 760 && rem <= 20;
  const nav = rect(0, navInBar ? 0 : bar, W, navInBar ? bar : Math.max(44, 2.75 * rem));
  const top = nav.y + nav.h + 6, bot = H - dockH - (columns ? 26 : 20);
  const items = new Array(8);
  const labelPx = columns ? clamp(Math.min(W * 0.0168, H * 0.033), 19, 34) : clamp(W * 0.05, 17, 26);
  const labelH = Math.max(LABEL_H, Math.round(labelPx * 1.45));
  // one station: the art box and the label under it (lx = label centre)
  const station = (x, y, w, h) => ({ art: rect(x, y, w, Math.max(0, h - labelH - 2)), label: rect(x, y + h - labelH, w, labelH) });
  let name, pic, mode;

  if (columns) {
    mode = 'columns';
    const m = clamp(W * 0.016, 12, 36), avail = bot - top;
    // four rows a side; on short screens two columns of two a side, so each project stays big enough
    const twin = avail / 4 < 128, rows = twin ? 2 : 4;
    const cw = twin ? clamp(W * 0.14, 108, 300) : clamp(W * 0.185, 170, 370);
    const side = twin ? cw * 2 + 8 : cw, ch = avail / rows, gapY = clamp(ch * 0.05, 4, 14);
    const gap = clamp(W * 0.022, 14, 44);
    const slack = clamp(W * 0.5 - m - side - Math.max(150, W * 0.15), 0, W * 0.085);
    const arc = twin ? [0.5, 0.5] : [1, 0.12, 0.12, 1];
    [LEFT, RIGHT].forEach((list, sideI) => list.forEach((i, r) => {
      const row = twin ? (r >> 1) : r, col = twin ? r % 2 : 0, y = top + row * ch + gapY / 2, h = ch - gapY;
      const at = push => station(sideI ? W - m - side + col * (cw + 8) - push : m + col * (cw + 8) + push, y, cw, h);
      items[i] = { rest: at(slack * arc[row]), focus: at(0) };
    }));
    const inner = m + side + gap;
    pic = rect(inner, top + 4, W - 2 * inner, bot - top - 8);
    // the name lives between the two middle rows, whose stations sit (almost) at the edges
    const nameHole = W - 2 * (m + side + slack * (twin ? 0.5 : 0.12) + gap);
    const fs = fitName(nameHole * 0.86);
    name = { cx: W / 2, cy: top + avail / 2 - 18, fs, max: nameHole };
  } else {
    mode = 'stack';
    const m = clamp(W * 0.03, 8, 28), cw = (W - 2 * m - 8) / 2;
    const band = clamp(H * 0.15, 92, 170), y0 = top + band, ch = (bot - y0) / 4;
    // focused: two rows of names above the picture and two below it; the art steps aside
    const lh = Math.min(labelH, 46), head = top, foot = bot - lh * 2;
    for (let i = 0; i < 8; i++) {
      const col = i % 2, row = i >> 1, x = m + col * (cw + 8);
      const fy = row < 2 ? head + row * lh : foot + (row - 2) * lh;
      items[i] = { rest: station(x, y0 + row * ch, cw, ch - 4), focus: { art: rect(x, row < 2 ? head : foot, cw, 0), label: rect(x, fy, cw, lh) } };
    }
    pic = rect(m, head + lh * 2 + 10, W - 2 * m, foot - 10 - (head + lh * 2 + 10));
    name = { cx: W / 2, cy: top + band * 0.34, fs: Math.min(fitName(W * 0.86), band * 0.6, 96), max: W - 24 };
  }
  // the hint sits beside the dock, in the dock's own band
  const dockHalf = Math.max(170, rem * 11), room = W / 2 - dockHalf - 28;
  const hint = room >= 250 && columns ? rect(20, H - dockH - 6, Math.min(room, 360), dockH - 10) : null;
  return { mode, W, H, nav, top, bot, name, labelPx, labelH, items, pic, hint };
}
