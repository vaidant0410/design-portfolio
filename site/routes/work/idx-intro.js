// Effect 3, "image stack intro": the first time he lands on Work in a session, the eight covers
// pile up fast in the middle of the screen and then fly out to their places in the layout that is
// showing (a FLIP done with GSAP: each flying image is laid out at its final box and animated from
// the pile back to identity). Under ~860ms in all. It sits on a layer that takes no input, and any
// wheel, key, pointer or touch finishes it at once. Skipped under reduced motion and on later visits.
import { gsap } from '../../vendor/gsap.js';
import { RM, img } from '../../core.js';
import { SCENES, WORKS } from './util.js';

const KEY = 'wk-stack-intro';
const TILT = [-7, 4, -3, 8, -5, 3, -8, 5];
let seen = false;

/** True once per session (sessionStorage when the sandbox allows it, else this page load). */
export function introWanted() {
  if (RM || seen) return false;
  seen = true;
  try { if (sessionStorage.getItem(KEY)) return false; sessionStorage.setItem(KEY, '1'); } catch { /* storage blocked: the module flag stands in */ }
  return true;
}

/**
 * root: the index element (the layer is added inside it). targets(): the eight elements, in SCENES
 * order, that the images land on (null where a project has no box). Returns cancel().
 */
export function playStackIntro(root, targets) {
  const els = targets();
  if (!root || !els.some(Boolean)) return () => {};
  const hidden = els.filter(Boolean);
  hidden.forEach(el => { el.style.visibility = 'hidden'; });
  const layer = document.createElement('div');
  layer.className = 'wk-intro'; layer.setAttribute('aria-hidden', 'true');
  const ims = SCENES.map(s => {
    const i = new Image(); i.className = 'wk-intro-i'; i.alt = ''; i.decoding = 'async'; i.draggable = false;
    i.src = img(s.key); return i;
  });
  layer.append(...ims); root.append(layer);

  let tl = null, done = false, waitT = 0, raf = 0;
  const kill = ['wheel', 'keydown', 'pointerdown', 'touchstart'];
  function finish() {
    if (done) return; done = true;
    clearTimeout(waitT); cancelAnimationFrame(raf); tl?.kill(); layer.remove();
    hidden.forEach(el => { el.style.visibility = ''; });
    kill.forEach(t => removeEventListener(t, finish, true));
  }
  kill.forEach(t => addEventListener(t, finish, { capture: true, passive: true }));

  // never hold the page for images: if the covers aren't decoded almost at once, skip the intro
  const ready = Promise.all(ims.map(i => (i.decode ? i.decode() : Promise.resolve()).catch(() => { throw 0; })));
  const timeout = new Promise((_, no) => { waitT = setTimeout(() => no(0), 380); });
  Promise.race([ready, timeout]).then(start, finish);

  function start() {
    if (done) return;
    const box = layer.getBoundingClientRect();
    if (!box.width) return finish();
    const cx = box.width / 2, cy = box.height * 0.48, pileH = Math.min(box.height * 0.34, 300), pileW = Math.min(box.width * 0.7, 480);
    // driven by the wall clock (not GSAP's lag smoothing), so a busy first frame never stretches it
    tl = gsap.timeline({ paused: true });
    let k = 0;
    els.forEach((el, i) => {
      const im = ims[i];
      if (!el) { im.remove(); return; }
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) { im.remove(); return; }
      const cs = getComputedStyle(el);
      const fil = cs.filter && cs.filter !== 'none' ? cs.filter : 'blur(0px)';
      const op = cs.opacity === '' ? 1 : +cs.opacity;
      const rad = cs.borderRadius || '14px';
      const left = r.left - box.left, top = r.top - box.top;
      Object.assign(im.style, { left: left + 'px', top: top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: rad, zIndex: i + 1 });
      // the pile: every cover at the same height, centred, a little rotated
      const ar = WORKS[SCENES[i].key].w / WORKS[SCENES[i].key].h2;
      const s = Math.min(pileH / r.height, Math.min(pileW, pileH * ar) / r.width);
      const dx = cx - (left + r.width / 2), dy = cy - (top + r.height / 2);
      gsap.set(im, { x: dx, y: dy, scale: s * 0.72, rotate: TILT[i] * 1.8, opacity: 0, filter: 'blur(0px)', transformOrigin: '50% 50%' });
      tl.to(im, { scale: s, rotate: TILT[i], opacity: 1, duration: 0.15, ease: 'power2.out' }, k * 0.03);
      tl.to(im, { x: 0, y: 0, scale: 1, rotate: 0, filter: fil, opacity: op, duration: 0.4, ease: 'power3.inOut' }, 0.34 + (SCENES.length - 1 - i) * 0.017);
      k++;
    });
    if (!k) return finish();
    const t0 = performance.now(), end = tl.duration(), slow = globalThis.__wkIntroSlow || 1; // test hook: slow it down to look at it
    const run = now => { const t = (now - t0) / 1000 / slow; tl.time(Math.min(t, end)); if (t >= end) finish(); else raf = requestAnimationFrame(run); };
    tl.time(0); raf = requestAnimationFrame(run);
  }
  return finish;
}
