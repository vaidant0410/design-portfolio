// The blueprint: press G (or pick it in Jump to) on a project page, Work, About or Contact and a blueprint of that
// very page is laid over it. Every element is drawn from where it really is (getBoundingClientRect): boxes as white
// outlines with their own corner radii, pictures as boxes with a cross, headings as outlined type, labels in light
// type and running text as hairline line boxes. On top: the 12-column grid where the page has one, dimension lines
// with live numbers, and an architect's title block. It drafts itself on in under 600ms (any input finishes it at
// once; reduced motion draws it at once), follows scroll and resize, and G, Escape or its button closes it.
// The overlay lets the pointer through, so the page under it still scrolls.
import { html, ReactDOM, useEffect, useRef, useState, RM, ensureCss } from '../core.js';

ensureCss('blueprint.css');

const TOTAL = 560;                      // ms: the whole drawing is on by then
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const px = v => parseFloat(v) || 0;
const fmt = v => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
const h5 = v => Math.round(v) + 0.5;    // crisp 1px lines
const alpha = c => { if (!c || c === 'transparent') return 0; const m = c.match(/\/\s*([\d.]+%?)\s*\)|rgba?\([^)]*,\s*([\d.]+)\s*\)/); if (!m) return 1; const v = m[1] || m[2]; return v.endsWith('%') ? px(v) / 100 : px(v); };
const sqk = () => px(getComputedStyle(document.documentElement).getPropertyValue('--sq-k')) || 1;

/* ---------------------------------------------------------------- scanning the page (once per open, resize or change) */
const SKIP = '.vh, .sr-only, .bp, script, style, template';
// decoration is left out, but the animated headings keep their visible letters in an aria-hidden copy
// the 3D canvases are hidden from screen readers but are still on the sheet, so they are drawn too
const skipped = el => el.closest(SKIP) || (el.tagName !== 'CANVAS' && el.closest('[aria-hidden="true"]') && !el.closest('h1, h2'));
const LABEL = 'button, a, [role="tab"], [role="slider"], label, kbd, dt, dd, code, output, figcaption, h3';
const MEDIA = new Set(['IMG', 'CANVAS', 'VIDEO', 'PICTURE']);
// boxes that hold a picture or a live drawing get the picture cross too
const PICTURE = '[data-bp="picture"]';

function scan(root) {
  const boxes = [], texts = [], sticky = [];
  const stuck = n => sticky.some(s => s.contains(n));
  for (const el of root.querySelectorAll('*')) {
    if (skipped(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.position === 'sticky') sticky.push(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || +cs.zIndex < 0) continue;
    if (el instanceof SVGElement && el.tagName.toLowerCase() !== 'svg') continue;
    const k = sqk(), rad = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'].map(p => px(cs[p]) / k);
    const stick = stuck(el);
    if (MEDIA.has(el.tagName) || el.matches(PICTURE)) { boxes.push({ el, kind: 'media', rad, stick }); continue; }
    if (el.tagName.toLowerCase() === 'svg') { boxes.push({ el, kind: 'icon', stick }); continue; }
    const sides = ['Top', 'Right', 'Bottom', 'Left'].map(s => px(cs['border' + s + 'Width']) > 0 && alpha(cs['border' + s + 'Color']) > 0.02);
    const filled = alpha(cs.backgroundColor) > 0.02 || cs.backgroundImage !== 'none';
    if (filled || sides.every(Boolean)) boxes.push({ el, kind: 'box', rad, stick });
    else if (sides.some(Boolean)) boxes.push({ el, kind: 'edge', sides, stick });
  }
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.nodeValue.trim() && !skipped(n.parentElement) ? 1 : 2) });
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement, cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const size = px(cs.fontSize), short = n.nodeValue.trim().length <= 48;
    const mode = size >= 26 ? 'outline' : el.closest(LABEL) && short ? 'type' : 'lines';
    const font = mode === 'lines' ? '' : `font-family:${esc(cs.fontFamily)};font-size:${cs.fontSize};font-weight:${cs.fontWeight};font-variation-settings:${esc(cs.fontVariationSettings)};letter-spacing:${cs.letterSpacing};text-transform:${cs.textTransform};font-style:${cs.fontStyle}`;
    texts.push({ n, el, mode, font, stick: stuck(el) });
  }
  return { boxes, texts };
}

/* ---------------------------------------------------------------- drawing helpers (SVG strings) */
function rrect(x, y, w, h, r = [0, 0, 0, 0]) {
  const m = Math.min(w, h) / 2, [a, b, c, d] = r.map(v => Math.max(0, Math.min(v, m)));
  const arc = (q, X, Y) => (q ? `A${q},${q} 0 0 1 ${X},${Y}` : '');
  return `M${x + a},${y}H${x + w - b}${arc(b, x + w, y + b)}V${y + h - c}${arc(c, x + w - c, y + h)}H${x + d}${arc(d, x, y + h - d)}V${y + a}${arc(a, x + a, y)}Z`;
}
// every stroke is timed to be finished inside TOTAL, whatever its place in the order
const st = (de, du = 200) => `style="--de:${Math.round(Math.max(0, Math.min(de, TOTAL - du)))}ms;--du:${du}ms"`;
const line = (x1, y1, x2, y2, cls, de, du, extra = '') => `<line class="${cls}" pathLength="1" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${st(de, du)} ${extra}/>`;
const label = (x, y, t, de, anchor = 'middle', cls = '') => `<text class="bp-lb bp-in ${cls}" x="${x}" y="${y}" text-anchor="${anchor}" ${st(de, 120)}>${esc(t)}</text>`;

/** A dimension between two points along one axis: extension lines, arrowheads, the number in a knockout. */
function dimH(x1, x2, y, t, de, ext = null, below = false) {
  x1 = Math.round(x1); x2 = Math.round(x2); y = h5(y);
  let s = '';
  if (ext) s += line(x1 + 0.5, ext[0], x1 + 0.5, y + 4, 'bp-d bp-ext', de, 120) + line(x2 - 0.5, ext[1] ?? ext[0], x2 - 0.5, y + 4, 'bp-d bp-ext', de, 120);
  const w = x2 - x1;
  if (w >= 26) s += line(x1 + 1, y, x2 - 1, y, 'bp-d bp-dim', de + 40, 160, 'marker-start="url(#bp-ar)" marker-end="url(#bp-ar)"') + label((x1 + x2) / 2, y - 5, t, de + 120);
  else s += line(x1 - 16, y, x1, y, 'bp-d bp-dim', de + 40, 120, 'marker-end="url(#bp-ar)"') + line(x2 + 16, y, x2, y, 'bp-d bp-dim', de + 40, 120, 'marker-end="url(#bp-ar)"')
    + line(x1, y, x2, y, 'bp-d bp-dim', de + 40, 80) + (below ? label((x1 + x2) / 2, y + 14, t, de + 120) : label(x2 + 20, y + 4, t, de + 120, 'start'));
  return s;
}
function dimV(y1, y2, x, t, de, ext = null, side = 'left') {
  y1 = Math.round(y1); y2 = Math.round(y2); x = h5(x);
  let s = '';
  if (ext) s += line(ext[0], y1 + 0.5, side === 'left' ? x - 4 : x + 4, y1 + 0.5, 'bp-d bp-ext', de, 120) + line(ext[1] ?? ext[0], y2 - 0.5, side === 'left' ? x - 4 : x + 4, y2 - 0.5, 'bp-d bp-ext', de, 120);
  const h = y2 - y1, lx = side === 'left' ? x - 6 : x + 6, a = side === 'left' ? 'end' : 'start';
  if (h >= 22) s += line(x, y1 + 1, x, y2 - 1, 'bp-d bp-dim', de + 40, 160, 'marker-start="url(#bp-ar)" marker-end="url(#bp-ar)"') + label(lx, (y1 + y2) / 2 + 4, t, de + 120, a);
  else s += line(x, y1 - 14, x, y1, 'bp-d bp-dim', de + 40, 120, 'marker-end="url(#bp-ar)"') + line(x, y2 + 14, x, y2, 'bp-d bp-dim', de + 40, 120, 'marker-end="url(#bp-ar)"') + label(lx, (y1 + y2) / 2 + 4, t, de + 120, a);
  return s;
}
/**
 * Detail A: the nested pair's top-left corner, magnified, as a draughtsman draws a detail. On the page a
 * circle marks the corner; in the detail the outer and inner corners are drawn to scale with their radii
 * from a shared centre (the rule makes them concentric), the padding dimensioned, and the sum written out.
 * It sits inside the inner element when that is big and empty enough, otherwise beside the pair.
 */
function detail(o, ir, R, p, rr, vw, maxY, top, de) {
  const s = R >= 16 ? 4 : R >= 9 ? 6 : 8, m = 12;
  const W = Math.round((R + p + 6) * s + m), H = W + 6;
  let fx, fy;
  if (ir.width >= W + 36 && ir.height >= H + 64 && ir.top + 24 + H + 40 < maxY) { fx = ir.left + 24; fy = Math.max(ir.top + 24, top + 70); }
  else if (o.left > W + 36) { fx = o.left - W - 24; fy = o.top; }
  else if (vw - o.right > W + 36) { fx = o.right + 24; fy = o.top; }
  else return '';
  if (fy + H + 40 > maxY) return '';
  fx = Math.round(fx); fy = Math.round(fy);
  const P = p * s, ox = fx + m, oy = fy + m, Rs = R * s, rs = rr * s, x2 = fx + W, y2 = fy + H;
  let g = '';
  // on the page: the corner ringed, tagged A, with a leader to the detail
  const cx = o.left + R * 0.55, cy = o.top + R * 0.55, cr = Math.max(14, R * 0.9 + 6);
  g += `<circle class="bp-d bp-dim" pathLength="1" cx="${cx}" cy="${cy}" r="${cr}" ${st(de, 180)}/>`;
  const tx = Math.min(Math.max(cx, fx), x2), tyy = Math.min(Math.max(cy, fy), y2), dl = Math.hypot(tx - cx, tyy - cy);
  if (dl > cr + 4) g += line(cx + (tx - cx) / dl * cr, cy + (tyy - cy) / dl * cr, tx, tyy, 'bp-d bp-ext', de + 60, 160);
  // the window
  g += `<rect class="bp-d bp-frame" pathLength="1" x="${fx + 0.5}" y="${fy + 0.5}" width="${W}" height="${H}" ${st(de + 40, 200)}/>`;
  // outer corner, then inner corner, to scale
  const corner = (x, y, r) => `M${x},${y2 - 1}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}H${x2 - 1}`;
  g += `<path class="bp-d bp-detail" pathLength="1" d="${corner(ox, oy, Rs)}" ${st(de + 80, 220)}/>`;
  g += `<path class="bp-d bp-detail" pathLength="1" d="${corner(ox + P, oy + P, rs)}" ${st(de + 120, 220)}/>`;
  // the centres (one, when the rule holds), and the two radii
  const C = [ox + Rs, oy + Rs], c2 = [ox + P + rs, oy + P + rs], same = Math.abs(C[0] - c2[0]) < 1.5;
  const mark = ([x, y]) => line(x - 5, y, x + 5, y, 'bp-d bp-ext', de + 140, 80) + line(x, y - 5, x, y + 5, 'bp-d bp-ext', de + 140, 80);
  g += mark(C) + (same ? '' : mark(c2));
  const ray = ([x, y], r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
  const aR = Math.PI * 1.33, ar = Math.PI * 1.14, pR = ray(C, Rs, aR), pr = ray(c2, rs, ar);
  g += line(C[0], C[1], pR[0], pR[1], 'bp-d bp-dim', de + 180, 140, 'marker-end="url(#bp-ar)"');
  g += line(c2[0], c2[1], pr[0], pr[1], 'bp-d bp-dim', de + 200, 140, 'marker-end="url(#bp-ar)"');
  // each number set along its own radius, as a draughtsman letters a dimension
  const along = (c, r, a, t, d) => { const [x, y] = ray(c, r, a), deg = a * 180 / Math.PI - 180;
    return `<text class="bp-lb bp-in" x="${x}" y="${y}" dy="-4" text-anchor="middle" transform="rotate(${deg.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" ${st(d, 120)}>${esc(t)}</text>`; };
  g += along(C, rs + (Rs - rs) * 0.5, aR, 'R ' + fmt(R), de + 260) + along(c2, rs * 0.52, ar, 'r ' + fmt(rr), de + 270);
  // the padding between the two walls, low in the detail
  g += dimH(ox, ox + P, y2 - 16, 'p ' + fmt(p), de + 200);
  // the caption and the sum
  const ok = Math.abs(R - p - rr) < 0.6;
  g += `<g class="bp-in" ${st(de + 300, 120)}><text class="bp-lb bp-note" x="${fx}" y="${y2 + 15}">Detail A, ${s}:1</text>`
    + `<text class="bp-lb" x="${fx}" y="${y2 + 30}">r = R \u2212 p = ${fmt(R)} \u2212 ${fmt(p)} = ${fmt(R - p)}${ok ? '' : `, drawn ${fmt(rr)}`}</text></g>`;
  return g;
}

/* ---------------------------------------------------------------- the drawing, from the page as it is now */
/**
 * part 'grid': the columns, fixed to the sheet. part 'flow': everything that scrolls, for a band a screen
 * above and below the view (it is then moved with the scroll and drawn again once the scroll settles), and
 * the measurements. part 'stick': what is sticky, drawn where it is now, on every frame of a scroll.
 */
function draw(root, scanned, vw, vh, part) {
  const top = px(getComputedStyle(document.documentElement).getPropertyValue('--bar-h')) || 44;
  const delay = y => 90 + Math.max(0, Math.min(1, y / vh)) * 260;   // drafts from the top down
  const lo = part === 'flow' ? -vh * 0.8 : -20, hi = part === 'flow' ? vh * 1.8 : vh + 20;
  const vis = r => r.width >= 1 && r.height >= 1 && r.bottom > lo && r.top < hi && r.right > -20 && r.left < vw + 20;
  const mine = it => (part === 'stick') === !!it.stick;
  let g = '', ru = '', el = '', tx = '', ty = '';

  // the 12 columns, their bubbles and the chain of dimensions along the foot
  const wrap = part === 'grid' && [...root.querySelectorAll('.pg')].find(e => e.offsetWidth);
  if (wrap) {
    const wr = wrap.getBoundingClientRect(), cs = getComputedStyle(wrap), pl = px(cs.paddingLeft), gap = px(cs.columnGap);
    const x0 = wr.left + pl, W = wr.width - pl - px(cs.paddingRight), cw = (W - 11 * gap) / 12;
    const yb = top + 14, small = cw < 30;
    for (let i = 0; i < 12; i++) {
      const x = x0 + i * (cw + gap);
      g += `<rect class="bp-col bp-grow" x="${x}" y="${yb + 12}" width="${cw}" height="${vh}" ${st(i * 12, 200)}/>`;
      g += line(h5(x), yb + 12, h5(x), vh, 'bp-d bp-colx', i * 12, 220) + line(h5(x + cw) - 1, yb + 12, h5(x + cw) - 1, vh, 'bp-d bp-colx', i * 12 + 6, 220);
      ru += `<circle class="bp-d bp-bub" pathLength="1" cx="${x + cw / 2}" cy="${yb}" r="${small ? 8 : 10}" ${st(i * 12, 160)}/>` + label(x + cw / 2, yb + (small ? 3 : 4), String(i + 1), i * 12 + 60, 'middle', small ? 'bp-sm' : '');
    }
    // margin, column and gutter, chained along the foot of the sheet, clear of the dock
    const dock = px(getComputedStyle(document.documentElement).getPropertyValue('--dock-h')) || 64;
    const yd = vh - dock - 34;
    if (small) {
      // on a phone the chain would be too tight to read: the column on its own, the rest written out
      ru += `<rect class="bp-in bp-mask" x="0" y="${yd - 18}" width="${Math.round(x0 + cw + 230)}" height="26" ${st(100, 100)}/>`;
      ru += dimH(x0, x0 + cw, yd, '', 150, [yd - 14]) + label(x0 + cw + 24, yd + 4, `column ${fmt(cw)}, gutter ${fmt(gap)}, margin ${fmt(pl)}`, 200, 'start');
    } else {
      ru += `<rect class="bp-in bp-mask" x="0" y="${yd - 18}" width="${Math.round(x0 + 2 * cw + 2 * gap + 8)}" height="36" ${st(100, 100)}/>`;
      ru += dimH(0, x0, yd, fmt(pl), 120, [yd - 14]) + dimH(x0, x0 + cw, yd, fmt(cw), 150, [yd - 14]) + dimH(x0 + cw, x0 + cw + gap, yd, fmt(gap), 180, [yd - 14], true)
        + dimH(x0 + cw + gap, x0 + 2 * cw + gap, yd, fmt(cw), 210, [yd - 14]);
    }
  }

  if (part === 'grid') return { grid: g, rule: ru };

  // every element where it is
  for (const b of scanned.boxes) {
    if (!mine(b)) continue;
    const r = b.el.getBoundingClientRect(); if (!vis(r)) continue;
    const de = delay(r.top);
    if (b.kind === 'icon') {
      if (r.width > 40) { el += `<path class="bp-d bp-box" pathLength="1" d="${rrect(h5(r.left), h5(r.top), Math.round(r.width) - 1, Math.round(r.height) - 1)}" ${st(de)}/>`; continue; }
      const svg = b.el.cloneNode(true); svg.removeAttribute('class'); svg.setAttribute('width', r.width); svg.setAttribute('height', r.height);
      ty += `<span class="bp-w bp-ic" style="left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--de:${Math.round(Math.min(de, TOTAL - 180))}ms">${svg.outerHTML}</span>`;
      continue;
    }
    if (b.kind === 'edge') {
      const [t, rr, bt, l] = b.sides, x1 = h5(r.left), x2 = h5(r.right) - 1, y1 = h5(r.top), y2 = h5(r.bottom) - 1;
      if (t) el += line(x1, y1, x2, y1, 'bp-d bp-edge', de, 260);
      if (bt) el += line(x1, y2, x2, y2, 'bp-d bp-edge', de, 260);
      if (l) el += line(x1, y1, x1, y2, 'bp-d bp-edge', de, 200);
      if (rr) el += line(x2, y1, x2, y2, 'bp-d bp-edge', de, 200);
      continue;
    }
    const x = h5(r.left), y = h5(r.top), w = Math.round(r.width) - 1, h = Math.round(r.height) - 1;
    el += `<path class="bp-d ${b.kind === 'media' ? 'bp-media' : 'bp-box'}" pathLength="1" d="${rrect(x, y, w, h, b.rad)}" ${st(de, 240)}/>`;
    // the draughtsman's mark for a picture: a cross corner to corner
    if (b.kind === 'media' && w > 24 && h > 24) el += line(x, y, x + w, y + h, 'bp-d bp-x', de + 60, 220) + line(x + w, y, x, y + h, 'bp-d bp-x', de + 90, 220);
  }

  // text: outlined headings, labels in light type, running text as hairline line boxes
  const range = document.createRange();
  for (const t of scanned.texts) {
    if (!mine(t)) continue;
    const pr = t.el.getBoundingClientRect(); if (!vis(pr)) continue;
    range.selectNodeContents(t.n);
    const rects = [...range.getClientRects()].filter(q => q.width > 1 && vis(q));
    if (!rects.length) continue;
    if (t.mode === 'lines') {
      for (const q of rects) {
        const yy = q.top + q.height * 0.3, hh = q.height * 0.48;
        tx += `<rect class="bp-d bp-txt" pathLength="1" x="${h5(q.left)}" y="${h5(yy)}" width="${Math.max(1, Math.round(q.width) - 1)}" height="${Math.round(hh)}" ${st(delay(q.top) + 40, 200)}/>`;
      }
      continue;
    }
    // type: one span per word, laid on the word's own box, so wrapping always matches the page
    const s = t.n.nodeValue, cls = t.mode === 'outline' ? 'bp-w bp-ol' : 'bp-w bp-ty';
    const re = /\S+/g; let m;
    while ((m = re.exec(s))) {
      range.setStart(t.n, m.index); range.setEnd(t.n, m.index + m[0].length);
      const q = range.getBoundingClientRect(); if (!q.width || !vis(q)) continue;
      ty += `<span class="${cls}" style="left:${q.left}px;top:${q.top}px;height:${q.height}px;line-height:${q.height}px;${t.font};--de:${Math.round(Math.min(delay(q.top) + 30, TOTAL - 180))}ms">${esc(m[0])}</span>`;
    }
  }
  range.detach?.();
  if (part === 'stick') return { els: el + tx, type: ty };

  // the measurements, taken from real elements on screen
  let dm = '';
  const dock = px(getComputedStyle(document.documentElement).getPropertyValue('--dock-h')) || 64;
  const inView = r => r.top > top + 70 && r.bottom < vh - dock - 40 && r.left > 4 && r.right < vw - 4;
  const D = 300;
  // a nested pair: a magnified detail of its corner, with the rule worked out on the real numbers
  let pairEl = null;
  const boxesOn = scanned.boxes.filter(x => x.kind !== 'icon' && x.rad?.[0] >= 4).map(x => x.el);
  for (const oe of boxesOn) {
    {
      const r = oe.getBoundingClientRect();
      if (r.top < top + 60 || r.top > vh - dock - 170 || r.left < 4 || r.right > vw - 4 || r.width < 90) continue;
      const ie = boxesOn.find(x => { if (x === oe || !oe.contains(x)) return false; const q = x.getBoundingClientRect(), dx = q.left - r.left, dy = q.top - r.top; return dx >= 2 && dx <= 40 && Math.abs(dx - dy) < 1.5; });
      if (!ie) continue;
      const k = sqk(), co = getComputedStyle(oe), ci = getComputedStyle(ie), ir = ie.getBoundingClientRect();
      const R = px(co.borderTopLeftRadius) / k, rr = px(ci.borderTopLeftRadius) / k, p = ir.left - r.left - px(co.borderLeftWidth);
      if (R < 4) continue;
      const out = detail(r, ir, R, p, rr, vw, vh - dock - 30, top, D);
      if (!out) continue;
      dm += out;
      // and the gap to its neighbour on the same row
      const sib = oe.nextElementSibling || oe.parentElement?.nextElementSibling;
      const sr = sib?.getBoundingClientRect();
      if (sr && Math.abs(sr.top - r.top) < 2 && sr.left > r.right && sr.left < vw) {
        const y = Math.min(r.bottom, vh - dock - 50) - 40;
        dm += dimH(r.right, sr.left, y, fmt(sr.left - r.right), D + 80, [y - 12]);
      }
      pairEl = oe; break;
    }
    if (pairEl) break;
  }
  // a control: its height (the 44px target) and its corner
  for (const sel of ['.btn-ink', '[role="radiogroup"], [role="tablist"]', 'button, a']) {
    const b = [...root.querySelectorAll(sel)].find(x => inView(x.getBoundingClientRect()) && !(pairEl && pairEl.contains(x)));
    if (!b) continue;
    const r = b.getBoundingClientRect(), R = px(getComputedStyle(b).borderTopRightRadius) / sqk();
    dm += dimV(r.top, r.bottom, r.right + 14, fmt(r.height), D + 20, [r.right + 2], 'right');
    if (R >= 4) dm += `<g class="bp-in" ${st(D + 120, 120)}><text class="bp-lb" x="${r.right + 8}" y="${r.top - 6}">R ${fmt(R)}</text></g>`;
    break;
  }
  // a paragraph: type size and line height, measured between two real lines
  for (const p of root.querySelectorAll('p')) {
    const r = p.getBoundingClientRect(); if (!inView(r) || (pairEl && pairEl.contains(p))) continue;
    const rg = document.createRange(); rg.selectNodeContents(p);
    const ls = [...rg.getClientRects()].filter(q => q.width > 4).reduce((a, q) => (a.length && Math.abs(a[a.length - 1].top - q.top) < 2 ? a : [...a, q]), []);
    rg.detach?.();
    if (ls.length < 2) continue;
    const fs = px(getComputedStyle(p).fontSize), lh = ls[1].top - ls[0].top, roomy = r.left > 170;
    const x = roomy ? r.left - 12 : r.left + 2;
    dm += dimV(ls[0].top, ls[1].top, x, fmt(lh), D + 40, roomy ? [r.left - 2] : null, roomy ? 'left' : 'right');
    const t1 = `Archivo ${fmt(fs)} / ${fmt(lh)}`, t2 = `size / leading, ${(lh / fs).toFixed(2)}`;
    dm += roomy
      ? `<g class="bp-in" ${st(D + 140, 120)}><text class="bp-lb" x="${x - 8}" y="${ls[1].top + 18}" text-anchor="end">${t1}</text><text class="bp-lb bp-note" x="${x - 8}" y="${ls[1].top + 32}" text-anchor="end">${t2}</text></g>`
      : `<g class="bp-in" ${st(D + 140, 120)}><text class="bp-lb" x="${r.left}" y="${r.bottom + 16}">${t1}</text><text class="bp-lb bp-note" x="${r.left}" y="${r.bottom + 30}">${t2}</text></g>`;
    break;
  }
  return { els: el + tx, dims: dm, type: ty };
}

/* ---------------------------------------------------------------- the overlay */
function today() {
  try { return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date()); } catch { return new Date().toDateString(); }
}

/** getRoot() returns the element to draw; name is the page's name for the title block. */
export function Blueprint({ getRoot, name, onClose }) {
  const box = useRef(null), move = useRef(null), svgR = useRef(null), svgG = useRef(null), svgE = useRef(null), svgD = useRef(null), type = useRef(null), svgS = useRef(null), typeS = useRef(null);
  const [sheet, setSheet] = useState('');
  useEffect(() => {
    const root = getRoot(), bp = box.current; if (!root || !bp) return;
    const sc = root.closest('.route') || document.scrollingElement;
    let scanned = null, raf = 0, full = true, done = RM, dirty = true, S0 = 0, idle = 0, held = false;
    // changes to the page while it drafts (the toggle's own icon swap) wait until the drawing is on
    const finish = () => { if (done) return; done = true; bp.classList.add('is-done'); if (held) { held = false; dirty = true; redraw(); } };
    if (RM) bp.classList.add('is-done');
    const view = (svg, vw, vh) => svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    const paint = () => {
      raf = 0;
      if (dirty) { scanned = scan(root); dirty = false; }
      const vw = innerWidth, vh = innerHeight;
      if (full) {
        full = false; S0 = sc.scrollTop; move.current.style.transform = '';
        const grid = draw(root, scanned, vw, vh, 'grid'), flow = draw(root, scanned, vw, vh, 'flow');
        [svgG, svgE, svgD, svgS, svgR].forEach(r => view(r.current, vw, vh));
        svgG.current.innerHTML = grid.grid; svgR.current.innerHTML = grid.rule; svgE.current.innerHTML = flow.els; svgD.current.innerHTML = flow.dims; type.current.innerHTML = flow.type;
        setSheet(`${vw} \u00d7 ${vh}`);
      }
      const stick = draw(root, scanned, vw, vh, 'stick');
      // keyboard focus on the page under the sheet is drawn on the sheet, so it never goes missing
      const f = document.activeElement, fr = f && f !== root && root.contains(f) && f.matches(':focus-visible') ? f.getBoundingClientRect() : null;
      const ring = fr && fr.width ? `<rect class="bp-focus" x="${fr.left - 4}" y="${fr.top - 4}" width="${fr.width + 8}" height="${fr.height + 8}" rx="6"/>` : '';
      svgS.current.innerHTML = stick.els + ring; typeS.current.innerHTML = stick.type;
    };
    const later = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const redraw = () => { full = true; later(); };
    // scrolling moves the drawing on the compositor; it is measured again once the scroll settles,
    // or sooner if the scroll runs past the band that was drawn. After the first drawing nothing drafts again.
    const onScroll = e => {
      if (e.target !== sc && !(sc === document.scrollingElement && e.target === document)) return;
      finish();
      const dy = S0 - sc.scrollTop;
      move.current.style.transform = `translate3d(0,${dy}px,0)`;
      if (Math.abs(dy) > innerHeight * 0.7) full = true;
      later();
      clearTimeout(idle); idle = setTimeout(redraw, 140);
    };
    const onResize = () => { finish(); dirty = true; redraw(); };
    let size = `${root.offsetWidth}x${innerHeight}`;
    const onBox = () => { const n = `${root.offsetWidth}x${innerHeight}`; if (n !== size) { size = n; onResize(); } };
    // first drawing on the next frame, outside the view transition's update, so the sheet opens at once
    later();
    const t = setTimeout(finish, TOTAL + 40);
    const inputs = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
    inputs.forEach(e => addEventListener(e, finish, { capture: true, passive: true }));
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('focusin', later); document.addEventListener('focusout', later);
    addEventListener('resize', onResize);
    const ro = new ResizeObserver(onBox); ro.observe(root);
    let mt = 0;
    const mo = new MutationObserver(() => { clearTimeout(mt); mt = setTimeout(() => { if (!done) { held = true; return; } dirty = true; redraw(); }, 120); });
    mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state', 'aria-selected', 'hidden'] });
    return () => {
      clearTimeout(t); clearTimeout(mt); clearTimeout(idle); cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect();
      inputs.forEach(e => removeEventListener(e, finish, { capture: true }));
      document.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('focusin', later); document.removeEventListener('focusout', later);
      removeEventListener('resize', onResize);
    };
  }, []);

  return ReactDOM.createPortal(html`<div className="bp" ref=${box}>
    <svg className="bp-svg" aria-hidden="true" ref=${svgG}></svg>
    <div className="bp-move" ref=${move}>
      <svg className="bp-svg" aria-hidden="true" ref=${svgE}></svg>
      <div className="bp-type" aria-hidden="true" ref=${type}></div>
      <svg className="bp-svg bp-dims" aria-hidden="true" ref=${svgD}></svg>
    </div>
    <svg className="bp-svg" aria-hidden="true" ref=${svgS}></svg>
    <div className="bp-type" aria-hidden="true" ref=${typeS}></div>
    <svg className="bp-svg" aria-hidden="true" ref=${svgR}></svg>
    <svg className="bp-svg" aria-hidden="true">
      <defs><marker id="bp-ar" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
        <path d="M0,1.6 L10,5 L0,8.4 Z" style=${{ fill: 'var(--bp-ink)' }} /></marker></defs>
    </svg>
    <div className="bp-tb" role="group" aria-label="Blueprint title block">
      <div className="bp-tb-t"><span className="bp-k">Drawing</span><span className="bp-name" translate="no">${name}</span></div>
      <div><span className="bp-k">Drawn by</span><span translate="no">Vaidant Tyagi</span></div>
      <div><span className="bp-k">Date</span><span>${today()}</span></div>
      <div><span className="bp-k">Scale</span><span>1:1</span></div>
      <div><span className="bp-k">Sheet</span><span className="bp-num">${sheet}</span></div>
      <button type="button" className="bp-close" aria-keyshortcuts="Escape" onClick=${onClose}>Hide the blueprint<kbd aria-hidden="true">Esc</kbd></button>
    </div>
  </div>`, document.body);
}
