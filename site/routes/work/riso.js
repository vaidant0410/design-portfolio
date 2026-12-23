// The Work index cards print as a two-ink risograph (each ink on its own dot screen, a little out of
// register) and open into the real image from where the pointer came in. Each card prints once into a
// plain 2D canvas; the opening is a CSS mask, so nothing runs while it rests.
import { byId, DPR } from './util.js';

function print(e) {
  const W = Math.round(e.frame.offsetWidth), H = Math.round(e.frame.offsetHeight);
  if (!W || !H || !e.img.naturalWidth || (W === e.w && H === e.h)) return;
  e.w = W; e.h = H;
  const d = Math.min(DPR(), 1.5), cell = 5;
  const cv = e.cv; cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  // one sample per dot: the picture, cover-fitted like the <img> under it
  const gw = Math.ceil(W / cell) + 1, gh = Math.ceil(H / cell) + 1;
  const small = document.createElement('canvas'); small.width = gw; small.height = gh;
  const sg = small.getContext('2d', { willReadFrequently: true });
  const iw = e.img.naturalWidth, ih = e.img.naturalHeight, k = Math.max(W / iw, H / ih);
  sg.drawImage(e.img, (iw - W / k) / 2, (ih - H / k) / 2, W / k, H / k, 0, 0, gw, gh);
  const px = sg.getImageData(0, 0, gw, gh).data;
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
  g.fillStyle = e.paper; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'screen';
  const screen = (color, ox, oy, value) => {
    g.fillStyle = color; g.beginPath();
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = (y * gw + x) * 4, r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255;
      const rad = Math.sqrt(value(r, gg, b)) * cell * 0.62;
      if (rad < 0.35) continue;
      const cx = x * cell + (y & 1) * cell / 2 + ox, cy = y * cell + oy;
      g.moveTo(cx + rad, cy); g.arc(cx, cy, rad, 0, 6.2832);
    }
    g.fill();
  };
  const lum = (r, gg, b) => 0.2126 * r + 0.7152 * gg + 0.0722 * b;
  screen(e.inkB, 2.4, -1.4, (r, gg, b) => { const mx = Math.max(r, gg, b), sat = mx ? (mx - Math.min(r, gg, b)) / mx : 0; return Math.min(0.85, sat * Math.min(1, lum(r, gg, b) * 2.4)); });
  screen(e.inkA, 0, 0, (r, gg, b) => Math.pow(Math.max(0, Math.min(1, (lum(r, gg, b) - 0.1) / 0.85)), 1.5));
}

/**
 * Register a card. frame: the positioned box that holds the <img>. The print goes over the image
 * (pointer-events: none). Returns enter/move/leave/hold/stop.
 */
export function risoCard(frame, imgEl, id) {
  const s = byId(id);
  const cv = document.createElement('canvas'); cv.className = 'wk-riso'; cv.setAttribute('aria-hidden', 'true');
  const e = { frame, img: imgEl, cv, w: 0, h: 0, paper: s.pal[1], inkA: s.pal[2], inkB: s.pal[3] };
  let ro = null, held = false, open = false;
  const draw = () => print(e);
  const io = new IntersectionObserver(es => {
    if (!es.some(x => x.isIntersecting)) return;
    io.disconnect(); frame.append(cv);
    ro = new ResizeObserver(draw); ro.observe(frame);
    if (!imgEl.complete) imgEl.addEventListener('load', draw, { once: true });
  }, { rootMargin: '300px' });
  io.observe(frame);
  const set = (on, ev) => {
    if (ev) {
      const r = frame.getBoundingClientRect(), k = frame.offsetWidth / (r.width || 1);
      cv.style.setProperty('--rx', (ev.clientX - r.left) * k + 'px'); cv.style.setProperty('--ry', (ev.clientY - r.top) * k + 'px');
    } else { cv.style.removeProperty('--rx'); cv.style.removeProperty('--ry'); }
    open = on;
    cv.style.setProperty('--rr', on ? Math.ceil(Math.hypot(frame.offsetWidth, frame.offsetHeight)) + 'px' : '-24px');
  };
  return {
    enter(ev) { set(true, ev); },
    move() { if (!open) set(true); },
    leave(ev) { if (!held) set(false, ev); },
    /** keep resolved (touch: the centred card) */
    hold(on) { held = on; set(on); },
    stop() { io.disconnect(); ro?.disconnect(); imgEl.removeEventListener('load', draw); cv.remove(); },
  };
}
