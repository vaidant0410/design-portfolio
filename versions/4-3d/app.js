import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { createAmbient } from './ambient.js';

const WORKS = JSON.parse(document.getElementById('works').textContent);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// phones and tablets get a lighter version of the 3D so it stays smooth
const LITE = matchMedia('(max-width: 900px)').matches || matchMedia('(pointer: coarse)').matches;
const canvas = document.getElementById('gl');
const root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const isDark = () => root.dataset.theme === 'dark';

/* ---------- which pieces each scene shows (also the lightbox order) ---------- */
const SCENES = {
  hero: { keys: ['c2c-landing', 'ocs-l-design', 'acm-splash', 'z-post7', 'logs-jiya', 'z-story'] },
  screen: { keys: ['reel1-a', 'reel2-a', 'pub-logs', 'pub-dsp'] },
  c2c: { keys: ['c2c-landing', 'c2c-teaser', 'c2c-post'] },
  zod: { keys: ['z-story', 'z-post7', 'z-post-prize', 'z-post-sponsors1', 'z-post-sponsors2', 'z-aftermovie'] },
  ocs: { keys: ['ocs-l-board', 'ocs-l-events1', 'ocs-l-design', 'ocs-l-faq2'] },
  ocsd: { keys: ['ocs-design-welcome', 'ocs-design-landing', 'ocs-design-aoi', 'ocs-design-flow'] },
  acm: { keys: ['acm-final-system-overview', 'acm-engraving-library', 'acm-splash', 'acm-login', 'acm-signup', 'acm-events', 'acm-calendar', 'acm-error'] },
  dsp: { keys: ['dsp-landing', 'dsp-story'] },
  logs: { keys: ['logs-jiya'] },
  foot: { keys: ['c2c-landing', 'z-post7', 'logs-jiya', 'acm-splash', 'ocs-l-design'] },
};

/* ---------- lightbox: with 3D, the device itself lifts to the middle of the page ---------- */
const lb = document.getElementById('lb'), lbimg = document.getElementById('lbimg'), lbcap = document.getElementById('lbcap');
const lbbg = document.getElementById('lbbg'), lbstage = lb.querySelector('.lbstage');
const prevB = document.getElementById('lbprev'), nextB = document.getElementById('lbnext'), closeB = document.getElementById('lbclose');
const flatB = document.getElementById('lbflat'), goB = document.getElementById('lbgo');
let lset = [], lat = 0, lopener = null, lscene = null, lclosing = false;
let fxHook = null; // set by the 3D code
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function lfill() {
  const k = lset[lat], w = WORKS[k];
  lbimg.src = 'i/' + k + '.webp'; lbimg.alt = w.a;
  lbcap.innerHTML = '<b>' + escH(w.t) + '</b> <span>' + escH(w.m) + '</span>' + (w.h ? '<a href="' + escH(w.h) + '" target="_blank" rel="noopener">Watch it on Instagram</a>' : '');
  prevB.hidden = nextB.hidden = lset.length < 2;
  goB.hidden = lscene !== 'hero';
}
function lshow(i) {
  const dir = i < lat ? -1 : 1;
  lat = (i + lset.length) % lset.length; lfill();
  if (fxHook && lb.classList.contains('fx')) fxHook.go(lset[lat], dir);
}
function openLB(keys, k, opener, scene) {
  if (lclosing) return;
  lset = keys; lopener = opener || document.activeElement; lscene = scene || null;
  lat = Math.max(0, keys.indexOf(k));
  lb.classList.remove('fx', 'flat');
  lfill();
  const three = !!(fxHook && fxHook.open(lset[lat], scene));
  lb.classList.toggle('fx', three); flatB.hidden = !three; flatB.textContent = 'See it flat';
  lbbg.hidden = false; lb.hidden = false; document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => lbbg.classList.add('on'));
  closeB.focus({ preventScroll: true });
}
function shutLB(quick) {
  if (lb.hidden || lclosing) return;
  const done = () => {
    lclosing = false; lb.hidden = true; lbbg.hidden = true; document.body.style.overflow = ''; lbimg.removeAttribute('src');
    lb.classList.remove('fx', 'flat');
    if (!quick && lopener && lopener.focus) lopener.focus({ preventScroll: true });
  };
  lbbg.classList.remove('on');
  if (fxHook && lb.classList.contains('fx') && !lb.classList.contains('flat') && !quick) {
    lclosing = true; lb.style.visibility = 'hidden';
    fxHook.close(() => { lb.style.visibility = ''; done(); });
  } else {
    if (fxHook) fxHook.close(null);
    if (reduce || quick) done(); else { lb.hidden = true; lclosing = true; setTimeout(done, 300); }
  }
}
prevB.onclick = () => lshow(lat - 1); nextB.onclick = () => lshow(lat + 1); closeB.onclick = () => shutLB();
flatB.onclick = () => {
  const f = lb.classList.toggle('flat');
  flatB.textContent = f ? 'See it in 3D' : 'See it flat';
  if (fxHook) fxHook.flat(f);
};
goB.onclick = () => {
  const t = document.getElementById(WORKS[lset[lat]].room);
  shutLB(true);
  if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
};
lb.addEventListener('click', e => {
  if (e.target !== lb && e.target !== lbstage) return;
  if (fxHook && lb.classList.contains('fx') && !lb.classList.contains('flat') && !fxHook.clickOutside(e)) return;
  shutLB();
});
addEventListener('keydown', e => {
  if (lb.hidden) return;
  if (e.key === 'Escape') shutLB();
  else if (e.key === 'ArrowLeft' && lset.length > 1) lshow(lat - 1);
  else if (e.key === 'ArrowRight' && lset.length > 1) lshow(lat + 1);
  else if (e.key === 'Tab') { const f = [...lb.querySelectorAll('button:not([hidden]),a')]; const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
});
document.querySelectorAll('.piece').forEach(b => b.addEventListener('click', () => {
  const id = b.closest('.proj').id; openLB(SCENES[id].keys, b.dataset.k, b, id);
}));

/* ---------- copy buttons, nav highlight ---------- */
function fallbackCopy(v) { const t = document.createElement('textarea'); t.value = v; t.style.position = 'fixed'; t.style.left = '-9999px'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e) { } t.remove(); }
document.querySelectorAll('.copyb').forEach(b => b.addEventListener('click', () => {
  const v = b.dataset.v, done = () => { b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy', 1600); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, () => { fallbackCopy(v); done(); }); else { fallbackCopy(v); done(); }
}));
const navLinks = [...document.querySelectorAll('#idx a')];
const secs = navLinks.map(a => document.getElementById(a.dataset.id));
const here = document.querySelector('.top .here'), idx = document.getElementById('idx'), idxB = document.getElementById('idxB');
let hereOn = -2;
function navPick() {
  let on = -1; const y = innerHeight * .4;
  secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= y) on = i; });
  if (on === hereOn) return;
  hereOn = on;
  navLinks.forEach((a, i) => a.classList.toggle('on', i === on));
  // the bar names the project you're in; it fades over when that changes
  const name = on >= 0 ? navLinks[on].dataset.name : '';
  here.classList.add('swap');
  setTimeout(() => { here.textContent = name; here.classList.remove('swap'); }, reduce ? 0 : 180);
}
let navTick = false;
addEventListener('scroll', () => { if (!navTick) { navTick = true; requestAnimationFrame(() => { navTick = false; navPick(); }); } }, { passive: true });
navPick();

/* ---------- the index: every project in one list, opened from the bar ---------- */
let idxOpener = null;
function idxSet(open) {
  idx.classList.toggle('open', open); idxB.setAttribute('aria-expanded', open);
  idxB.querySelector('span').textContent = open ? 'Close' : 'Index';
  document.documentElement.style.overflow = open ? 'hidden' : '';
  if (open) { idxOpener = document.activeElement; (navLinks[Math.max(0, hereOn)] || navLinks[0]).focus({ preventScroll: true }); }
  else if (idxOpener && idxOpener.focus) idxOpener.focus({ preventScroll: true });
}
idxB.addEventListener('click', () => idxSet(!idx.classList.contains('open')));
navLinks.forEach(a => a.addEventListener('click', e => {
  e.preventDefault(); idxSet(false); idxOpener = null;
  const t = document.getElementById(a.dataset.id); if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
}));
addEventListener('keydown', e => {
  if (!idx.classList.contains('open')) return;
  if (e.key === 'Escape') { e.preventDefault(); idxSet(false); }
  else if (e.key === 'Tab') {
    const f = [idxB, ...navLinks], i = f.indexOf(document.activeElement);
    e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }
});

/* ---------- the footer's text rises in as you reach it ---------- */
const desk = document.getElementById('desk');
if (desk && 'IntersectionObserver' in globalThis) new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) desk.classList.add('in'); }), { threshold: .12 }).observe(desk);
else if (desk) desk.classList.add('in');

/* ---------- light and dark: the new theme spreads out from the switch ---------- */
const themeT = document.getElementById('themeT'), themeL = themeT.querySelector('.lbl');
let onTheme = () => { };
function applyTheme(d) {
  if (d) root.dataset.theme = 'dark'; else delete root.dataset.theme;
  themeT.setAttribute('aria-pressed', d); themeL.textContent = d ? 'Light' : 'Dark';
  themeT.setAttribute('aria-label', d ? 'Switch to light mode' : 'Switch to dark mode');
  onTheme(d);
}
applyTheme(isDark());
themeT.addEventListener('click', () => {
  const d = !isDark();
  try { localStorage.setItem('vt3-theme', d ? 'dark' : 'light'); } catch (e) { }
  if (!document.startViewTransition || reduce) { applyTheme(d); return; }
  const r = themeT.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(() => applyTheme(d)).ready.then(() => {
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 700, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
  });
});

/* ---------- flat fallback when there is no WebGL ---------- */
function flatten() {
  canvas.remove();
  document.querySelectorAll('.stage').forEach(el => {
    const id = el.dataset.scene, keys = SCENES[id].keys;
    if (id === 'foot') { el.remove(); return; }
    if (id === 'hero') {
      el.remove(); const h = document.querySelector('.hero'), t = document.querySelector('.hero-txt');
      h.style.height = 'auto'; h.style.minHeight = '0'; t.style.position = 'static'; t.style.padding = '120px clamp(16px,4vw,64px) 60px';
      document.querySelector('.hint').remove(); return;
    }
    el.classList.add('flat'); el.removeAttribute('role');
    el.innerHTML = keys.map(k => '<img src="i/' + k + '.webp" alt="' + escH(WORKS[k].a) + '" data-k="' + k + '" loading="lazy">').join('');
    el.querySelectorAll('img').forEach(im => im.addEventListener('click', () => openLB(keys, im.dataset.k, im)));
  });
}

let renderer = null;
try {
  const test = document.createElement('canvas');
  if (test.getContext('webgl2') || test.getContext('webgl')) renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { renderer = null; }
if (!renderer) flatten(); else start();

function start() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LITE ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ENV = pmrem.fromScene(new RoomEnvironment(), .04).texture;

  /* ---------- shared materials: devices, paper, acrylic ---------- */
  const M = {
    alu: new THREE.MeshStandardMaterial({ color: 0xbfc2c6, metalness: .75, roughness: .32 }),
    aluDark: new THREE.MeshStandardMaterial({ color: 0x9a9da2, metalness: .75, roughness: .4 }),
    black: new THREE.MeshStandardMaterial({ color: 0x18191b, metalness: .35, roughness: .38 }),
    keys: new THREE.MeshStandardMaterial({ color: 0x2a2c2f, metalness: .1, roughness: .7 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xf3f3f1, roughness: .92 }),
    board: new THREE.MeshStandardMaterial({ color: 0xdcdcda, roughness: .9 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x7b6a58, roughness: .75 }),
    acrylic: new THREE.MeshStandardMaterial({ color: 0xdfe8ee, metalness: 0, roughness: .08, transparent: true, opacity: .22, depthWrite: false }),
    base: new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: .2, roughness: .55 }),
    plinth: new THREE.MeshStandardMaterial({ color: 0xd2d4d7, metalness: 0, roughness: .62 }),
  };
  const loader = new THREE.TextureLoader();
  const tex = {};
  function texture(k) {
    if (tex[k]) return tex[k];
    const holder = { t: null, mats: [] };
    loader.load('i/' + k + '.webp', t => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; holder.t = t;
      holder.mats.forEach(m => { m.map = t; m.color.set(0xffffff); m.needsUpdate = true; });
    });
    return (tex[k] = holder);
  }
  // a lit screen keeps its true colours; paper and e-ink take the room's light
  function screenMat(k) {
    const h = texture(k), m = new THREE.MeshBasicMaterial({ color: 0x9aa0a6, toneMapped: false });
    if (h.t) { m.map = h.t; m.color.set(0xffffff); } else h.mats.push(m);
    return m;
  }
  function printMat(k) {
    const h = texture(k), m = new THREE.MeshStandardMaterial({ color: 0xbfc3c7, roughness: .78, metalness: 0 });
    if (h.t) { m.map = h.t; m.color.set(0xffffff); } else h.mats.push(m);
    return m;
  }
  const ar = k => WORKS[k].w / WORKS[k].hh;
  const shadowAll = g => g.traverse(o => { if (o.isMesh && o.material !== M.acrylic) { o.castShadow = true; o.receiveShadow = true; } });
  const keyed = (g, k) => { g.userData.key = k; shadowAll(g); return g; };

  /* ---------- devices; every one stands on the floor at y = 0 ---------- */
  function _monitor(k, sw, lift = .6) {
    const sh = sw / ar(k), b = .07, g = new THREE.Group();
    const panel = new THREE.Group(); panel.position.y = lift + sh / 2 + b;
    panel.add(new THREE.Mesh(new RoundedBoxGeometry(sw + 2 * b, sh + 2 * b, .09, 3, .03), M.black));
    const s = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screenMat(k)); s.position.z = .046; panel.add(s);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(Math.min(.5, sw * .12), lift + sh * .4, .07), M.alu);
    neck.position.set(0, (lift + sh * .4) / 2 + .03, -.13);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(Math.min(1.5, sw * .34), .05, .75, 2, .02), M.alu);
    foot.position.set(0, .025, -.05);
    g.add(panel, neck, foot); g.userData.panel = panel; g.userData.face = s;
    return keyed(g, k);
  }
  function _laptop(k, sw) {
    const sh = sw / ar(k), b = .06, D = (sh + 2 * b) * .92, g = new THREE.Group();
    const base = new THREE.Mesh(new RoundedBoxGeometry(sw + 2 * b + .04, .07, D, 2, .025), M.alu);
    base.position.y = .035; g.add(base);
    const deck = new THREE.Mesh(new THREE.PlaneGeometry((sw + 2 * b) * .86, D * .42), M.keys);
    deck.rotation.x = -Math.PI / 2; deck.position.set(0, .0715, -D * .12); g.add(deck);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(sw * .3, D * .26), M.aluDark);
    pad.rotation.x = -Math.PI / 2; pad.position.set(0, .0715, D * .3); g.add(pad);
    const hinge = new THREE.Group(); hinge.position.set(0, .07, -D / 2 + .02); g.add(hinge);
    const lid = new THREE.Mesh(new RoundedBoxGeometry(sw + 2 * b, sh + 2 * b, .04, 2, .02), M.alu);
    lid.position.y = (sh + 2 * b) / 2; hinge.add(lid);
    const bez = new THREE.Mesh(new THREE.PlaneGeometry(sw + 2 * b - .02, sh + 2 * b - .02), M.black);
    bez.position.set(0, (sh + 2 * b) / 2, .0205); hinge.add(bez);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screenMat(k)); s.position.set(0, (sh + 2 * b) / 2 + .01, .022); hinge.add(s);
    g.userData.face = s; g.userData.hinge = hinge; g.userData.open = o => { hinge.rotation.x = (1 - o) * Math.PI / 2 - o * .2; };
    g.userData.open(1);
    return keyed(g, k);
  }
  function _phone(k, h = 2.2, lean = .12) {
    const sw = h * ar(k), g = new THREE.Group(), tilt = new THREE.Group();
    tilt.rotation.x = -lean; g.add(tilt);
    const body = new THREE.Mesh(new RoundedBoxGeometry(sw + .12, h + .12, .12, 4, .07), M.black);
    body.position.y = (h + .12) / 2 + .02; tilt.add(body);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(sw, h), screenMat(k)); s.position.set(0, (h + .12) / 2 + .02, .0615); tilt.add(s);
    const stand = new THREE.Mesh(new RoundedBoxGeometry(sw * .7, .34, .5, 2, .05), M.base);
    stand.position.set(0, .17, -.24); g.add(stand);
    g.userData.tilt = tilt; g.userData.face = s;
    return keyed(g, k);
  }
  function _ereader(k, h) {
    const sw = h * ar(k), g = new THREE.Group(), tilt = new THREE.Group();
    tilt.rotation.x = -.14; g.add(tilt);
    const side = .16, top = .16, chin = .42, W = sw + 2 * side, H = h + top + chin;
    const body = new THREE.Mesh(new RoundedBoxGeometry(W, H, .14, 4, .08), M.black);
    body.position.y = H / 2 + .02; tilt.add(body);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(sw, h), printMat(k)); s.position.set(0, chin + h / 2 + .02, .0715); tilt.add(s);
    const stand = new THREE.Mesh(new RoundedBoxGeometry(W * .62, .5, .8, 2, .06), M.wood);
    stand.position.set(0, .25, -.4); g.add(stand); g.userData.face = s;
    return keyed(g, k);
  }
  function _print(k, h, lean = .14) {
    const w = h * ar(k), m = Math.max(.08, h * .045), g = new THREE.Group(), tilt = new THREE.Group();
    g.add(tilt);
    const board = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * m, h + 2 * m, .05), M.board);
    board.position.y = (h + 2 * m) / 2; tilt.add(board);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(w + 2 * m - .01, h + 2 * m - .01), M.paper);
    mat.position.set(0, (h + 2 * m) / 2, .0255); tilt.add(mat);
    const img = new THREE.Mesh(new THREE.PlaneGeometry(w, h), printMat(k)); img.position.set(0, (h + 2 * m) / 2, .027); tilt.add(img);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.07, h * .62, .04), M.board);
    leg.geometry.translate(0, -h * .31, 0); leg.position.set(0, (h + 2 * m) * .62, -.04); tilt.add(leg);
    g.userData.tilt = tilt; g.userData.face = img; g.userData.leg = leg; g.userData.lean = lean;
    g.userData.stand = s => { tilt.rotation.x = lerp(-Math.PI / 2, -lean, s); leg.rotation.x = lean * 1.9 * s + (1 - s) * .02; };
    g.userData.stand(1);
    return keyed(g, k);
  }
  const V3 = THREE.Vector3;
  function strut(A, B, t = .07, mat = M.wood) {
    const d = B.clone().sub(A), m = new THREE.Mesh(new THREE.BoxGeometry(t, d.length(), t), mat);
    m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize());
    return m;
  }
  // a studio easel: the board rests on a ledge in front of two splayed legs, a third leg props it from behind
  function _easel(k, w, lift = 1.5) {
    const h = w / ar(k), m = .09, H = h + 2 * m, g = new THREE.Group();
    const fr = new THREE.Group(); fr.rotation.x = -.12; g.add(fr);
    const board = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * m, H, .05), M.board); board.position.set(0, lift + H / 2, .035); fr.add(board);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(w + 2 * m - .01, H - .01), M.paper); mat.position.set(0, lift + H / 2, .0605); fr.add(mat);
    const img = new THREE.Mesh(new THREE.PlaneGeometry(w, h), printMat(k)); img.position.set(0, lift + H / 2, .062); fr.add(img);
    const L = lift + H + .3, a = w * .34, b = w * .09, len = Math.hypot(L, a - b);
    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.08, len, .08), M.wood);
      leg.position.set(s * (a + b) / 2, L / 2, -.05); leg.rotation.z = s * Math.atan((a - b) / L); fr.add(leg);
    });
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(w * .82, .07, .26), M.wood); ledge.position.set(0, lift - .035, .04); fr.add(ledge);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w * .82, .12, .035), M.wood); lip.position.set(0, lift + .02, .165); fr.add(lip);
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(w * .24, .12, .17), M.wood); clamp.position.set(0, lift + H + .03, .0); fr.add(clamp);
    const top = new V3(0, L * .9, -.1).applyEuler(fr.rotation);
    g.add(strut(top, new V3(0, 0, top.z - L * .42), .075));
    g.userData.face = img;
    return keyed(g, k);
  }
  function _sheet(k, w) {
    const h = w / ar(k), g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w + .2, h + .2, .035), M.acrylic); glass.position.y = (h + .2) / 2 + .1;
    const img = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat(k)); img.position.set(0, (h + .2) / 2 + .1, .019); img.castShadow = true;
    g.add(glass, img); g.userData.key = k; g.userData.face = img;
    return g;
  }

  // each piece remembers how it was made, so the focus view can build its own copy
  const mk = f => (...a) => { const g = f(...a); g.userData.make = () => f(...a); return g; };
  const monitor = mk(_monitor), laptop = mk(_laptop), phone = mk(_phone), ereader = mk(_ereader), print = mk(_print), easel = mk(_easel), sheet = mk(_sheet);

  /* ---------- one stage = one scene drawn into one box on the page ---------- */
  const stages = [];
  class Stage {
    constructor(el) {
      this.el = el; this.id = el.dataset.scene; this.def = SCENES[this.id]; this.built = false;
      this.p = 0; this.yaw = 0; this.yawV = 0; this.lo = -.3; this.hi = .3; this.ang = 0; this.fitY = [-.86, .86];
      this.sec = el.closest('section, footer') || el; this.tx = 0; this.ty = 0; this.cx = 0; this.cy = 0; this.drag = null;
    }
    build() {
      const s = new THREE.Scene(); this.scene = s; s.environment = ENV;
      this.cam = new THREE.PerspectiveCamera(28, 1, .1, 140);
      this.camBase = new THREE.Vector3(0, 3.6, 14); this.look = new THREE.Vector3(0, 1.3, 0); this.fitAspect = 1.45; this.maxFit = 2.3;
      this.hemi = new THREE.HemisphereLight(0xffffff, 0x8d9095, .8); s.add(this.hemi);
      const sun = new THREE.DirectionalLight(0xffffff, 1.6); this.sun = sun;
      sun.position.set(-5, 11, 7); sun.castShadow = true;
      sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048); sun.shadow.radius = 7; sun.shadow.bias = -.0003; sun.shadow.normalBias = .02;
      Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
      s.add(sun);
      this.ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: .2 }));
      this.ground.rotation.x = -Math.PI / 2; this.ground.receiveShadow = true;
      s.add(this.ground);
      this.root = new THREE.Group(); s.add(this.root);
      BUILD[this.id](this);
      this.calcRange();
      this.theme(isDark());
      this.bind();
      this.built = true;
    }
    turn(y) {
      if (this.turnFn) this.turnFn(y); else this.root.rotation.y = (this.baseYaw || 0) + y;
    }
    // how far the scene may turn either way while every screen in it still faces the viewer
    calcRange() {
      const faces = []; this.root.traverse(o => { if (o.userData.face && !faces.includes(o.userData.face)) faces.push(o.userData.face); });
      const cam = this.look.clone().addScaledVector(this.camBase.clone().sub(this.look), 1.25);
      const n = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion();
      const dots = () => { this.scene.updateMatrixWorld(true); return faces.map(f => { if (!f.visible) return 1; f.getWorldPosition(c); n.set(0, 0, 1).applyQuaternion(f.getWorldQuaternion(q)); return n.dot(cam.clone().sub(c).normalize()); }); };
      let lo = -1.2, hi = 1.2;
      for (const p of [.5, .65, .8]) {
        if (this.update) this.update(p, 0, 0);
        this.turn(0); const d0 = dots(), need = d0.map(d => Math.min(.42, d - .06));
        const ok = () => dots().every((d, i) => d >= need[i]);
        let a = 0; while (a < 1.6) { this.turn(a + .02); if (!ok()) break; a += .02; }
        let b = 0; while (b > -1.6) { this.turn(b - .02); if (!ok()) break; b -= .02; }
        hi = Math.min(hi, a); lo = Math.max(lo, b);
      }
      this.turn(0);
      this.hi = Math.max(.1, hi - .14); this.lo = Math.min(-.1, lo + .14);
    }
    // on tall, narrow screens: move the camera back until the whole scene fits inside its box
    fitFor(aspect, f0) {
      if (this.id === 'hero' && aspect > 1.1) { this._dy = 0; return f0; }
      if (this._fa && Math.abs(this._fa - aspect) < .01 && this._f0 === f0 && Math.abs(this._rx - this.root.position.x) < .05) return this._ff;
      if (!this.pts) {
        if (this.update) this.update(.65, 0, 0);
        this.turn(0); this.scene.updateMatrixWorld(true);
        const pts = [], bb = new THREE.Box3(), inv = this.root.matrixWorld.clone().invert();
        this.root.traverse(o => {
          if (!o.isMesh || !o.visible) return;
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
          for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) pts.push(new THREE.Vector3(x, y, z).applyMatrix4(inv));
        });
        this.pts = pts;
      }
      this.root.updateMatrixWorld(true);
      const cam = this.cam, v = new THREE.Vector3(), dir = this.camBase.clone().sub(this.look), [y0, y1] = this.fitY, tgt = new THREE.Vector3(), rm = this.root.matrixWorld;
      cam.aspect = aspect; cam.updateProjectionMatrix();
      const place = (f, dy) => { cam.position.copy(this.look).addScaledVector(dir, f); cam.position.y += dy; tgt.copy(this.look); tgt.y += dy; cam.lookAt(tgt); cam.updateMatrixWorld(); };
      const box = () => { let a = 9, b = -9, c = 9, d = -9; for (const p of this.pts) { v.copy(p).applyMatrix4(rm).project(cam); a = Math.min(a, v.x); b = Math.max(b, v.x); c = Math.min(c, v.y); d = Math.max(d, v.y); } return [a, b, c, d]; };
      // first the size: wide enough to fit across, short enough to fit in the band
      let f = Math.max(.5, f0 * .55);
      for (let i = 0; i < 140; i++, f += .025) { place(f, 0); const [a, b, c, d] = box(); if (Math.max(-a, b) <= (this.fitX || .88) && d - c <= (y1 - y0) * .97) break; }
      // then slide the camera up or down so the scene sits in the middle of its band
      let dy = 0; const T = Math.tan(THREE.MathUtils.degToRad(14)), dist = dir.length() * f;
      for (let i = 0; i < 4; i++) { place(f, dy); const [, , c, d] = box(); dy += ((c + d) / 2 - (y0 + y1) / 2) * dist * T; }
      this._fa = aspect; this._f0 = f0; this._ff = f; this._dy = dy; this._rx = this.root.position.x; return f;
    }
    theme(d) {
      if (!this.scene) return;
      this.scene.environmentIntensity = d ? .42 : .95;
      this.hemi.intensity = d ? .28 : .8;
      this.sun.intensity = d ? 2.2 : 1.6;
      this.ground.material.opacity = d ? .62 : .2;
    }
    bind() {
      const el = this.el, ray = new THREE.Raycaster(), v = new THREE.Vector2();
      const pick = (e) => {
        const r = el.getBoundingClientRect();
        v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(v, this.cam);
        for (const hit of ray.intersectObjects(this.root.children, true)) {
          let o = hit.object; while (o && !o.userData.key) o = o.parent;
          if (o) return o.userData.key;
        }
        return null;
      };
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        this.tx = ((e.clientX - r.left) / r.width) * 2 - 1; this.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
        if (this.drag) {
          const dx = e.clientX - this.drag.x;
          const out = (this.ang > this.hi && dx > 0) || (this.ang < this.lo && dx < 0), f = out ? .22 : 1;
          this.yaw += dx * .006 * f; this.yawV = dx * .006 * f / Math.max(.008, (e.timeStamp - this.drag.t) / 1000);
          this.drag.x = e.clientX; this.drag.t = e.timeStamp;
        } else if (e.pointerType === 'mouse') el.classList.toggle('hot', !!pick(e));
      });
      el.addEventListener('pointerleave', () => { this.tx = 0; this.ty = 0; el.classList.remove('hot'); });
      el.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        this.drag = { x: e.clientX, sx: e.clientX, sy: e.clientY, t: e.timeStamp };
        this.yawV = 0; el.classList.add('drag');
        try { el.setPointerCapture(e.pointerId); } catch (err) { }
      });
      const end = e => {
        if (!this.drag) return;
        const d = this.drag; this.drag = null; el.classList.remove('drag');
        if (e.type === 'pointerup' && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) {
          this.yawV = 0;
          const k = pick(e);
          if (k) openLB(this.def.keys, k, el, this.id);
        }
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    }
    frame(rect, dt, t, vh) {
      const p = clamp((vh - rect.top) / (vh + rect.height));
      this.p = reduce ? p : lerp(this.p, p, Math.min(1, dt * 5));
      const k = Math.min(1, dt * 4);
      this.cx = lerp(this.cx, this.tx, k); this.cy = lerp(this.cy, this.ty, k);
      if (this.update) this.update(this.p, reduce ? 0 : t, dt);
      const idle = this.idle && !reduce ? this.idle(t) : 0;
      if (!this.drag) {
        this.yaw += this.yawV * dt; this.yawV *= Math.pow(.04, dt);
        if (Math.abs(this.yawV) < .05) this.yaw *= Math.pow(.5, dt * .6);
        // past the edge: spring back to where the screens face you
        const a = idle + this.yaw + this.cx * .16;
        if (a > this.hi || a < this.lo) { const e = a > this.hi ? this.hi - a : this.lo - a; this.yaw += e * (1 - Math.pow(.002, dt)); this.yawV *= Math.pow(.01, dt); }
      }
      let a = idle + this.yaw + this.cx * .16;
      if (a > this.hi) a = this.hi + Math.min(.22, (a - this.hi) * .5); else if (a < this.lo) a = this.lo - Math.min(.22, (this.lo - a) * .5);
      this.ang = a; this.turn(a);
      const aspect = rect.width / rect.height;
      this.cam.aspect = aspect;
      const fit = this.fitFor(aspect, clamp(this.fitAspect / aspect, 1, this.maxFit));
      const dy = this._dy || 0;
      this.cam.position.copy(this.look).addScaledVector(this.camBase.clone().sub(this.look), fit);
      this.cam.position.y += this.cy * -.35 + dy;
      this.cam.lookAt(this.look.x, this.look.y + dy, this.look.z);
      this.cam.updateProjectionMatrix();
    }
  }

  /* ---------- the scenes ---------- */
  const at = (o, x, z, ry = 0, y = 0) => { o.position.set(x, y, z); o.rotation.y = ry; o.userData.base = { x, y, z, ry }; return o; };
  const BUILD = {
    hero(st) {
      st.camBase.set(0, 6.2, 21); st.look.set(0, 1.0, 0); st.fitAspect = 1.7; st.maxFit = 2.0;
      const table = new THREE.Group(); st.root.add(table);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.6, .2, 96), M.plinth); disc.position.y = .1; disc.receiveShadow = true; disc.castShadow = true;
      const top = new THREE.Group(); top.position.y = .2; table.add(disc, top);
      top.add(at(monitor('c2c-landing', 3.0, .55), 0, -1.7));
      top.add(at(laptop('ocs-l-design', 2.1), -2.45, .35, .62));
      top.add(at(phone('acm-splash', 1.75), 2.35, .95, -.5));
      top.add(at(print('z-post7', 1.9), 2.55, -1.55, -.75));
      top.add(at(ereader('logs-jiya', 1.7), -2.35, -2.0, .55));
      top.add(at(phone('z-story', 1.6), .35, 2.25, -.15));
      st.turnFn = y => { table.rotation.y = y; }; st.fitY = [.12, .9]; st.fitX = .78;
      st.idle = t => { const m = (st.lo + st.hi) / 2, w = (st.hi - st.lo) / 2; return m + w * .8 * Math.sin(t * .22); };
      st.update = (p, t) => {
        const wide = st.cam.aspect > 1.2;
        st.root.position.x = lerp(st.root.position.x, wide ? 3.0 : 0, .1);
        st.root.rotation.y = st.cx * .08;
        st.look.y = (wide ? 1.0 : -1.4) + p * .8;
      };
    },
    screen(st) {
      st.camBase.set(0, 4.2, 15); st.look.set(0, 1.6, 0);
      const m1 = at(monitor('reel1-a', 3.5, 1.15), -2.0, -.8, .16), m2 = at(monitor('reel2-a', 3.5, 1.15), 2.0, -.8, -.16);
      const l1 = at(laptop('pub-logs', 2.5), -2.1, 1.7, .1), l2 = at(laptop('pub-dsp', 2.5), 2.1, 1.7, -.1);
      st.root.add(m1, m2, l1, l2);
      st.update = (p) => {
        l1.userData.open(smooth(.12, .38, p)); l2.userData.open(smooth(.2, .46, p));
        m1.userData.panel.rotation.y = lerp(.7, 0, smooth(.05, .35, p)); m2.userData.panel.rotation.y = lerp(-.7, 0, smooth(.05, .35, p));
      };
    },
    c2c(st) {
      st.camBase.set(0, 3.8, 14.5); st.look.set(0, 1.5, 0); st.fitAspect = 1.6;
      const M1 = at(monitor('c2c-landing', 4.0, .6), 0, -.6), P = at(phone('c2c-teaser', 2.4), -3.2, .8, .38), Q = at(print('c2c-post', 2.3), 3.25, .7, -.38);
      st.root.add(M1, P, Q);
      st.update = (p) => {
        const e = smooth(.06, .42, p);
        P.position.set(lerp(-1.2, -3.2, e), 0, lerp(-1.4, .8, e)); P.rotation.y = lerp(0, .38, e);
        Q.position.set(lerp(1.2, 3.25, e), 0, lerp(-1.4, .7, e)); Q.rotation.y = lerp(0, -.38, e);
      };
    },
    zod(st) {
      st.camBase.set(0, 4.4, 15.5); st.look.set(0, 1.0, 0); st.fitAspect = 1.6;
      const R = 10, gap = .32;
      const items = st.def.keys.map(k => (k === 'z-story' || k === 'z-aftermovie') ? phone(k, 1.9, .1) : print(k, 1.85, .13));
      const widths = items.map(g => { const b = new THREE.Box3().setFromObject(g); return b.max.x - b.min.x; });
      const total = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
      let acc = -total / 2;
      items.forEach((g, i) => {
        const a = (acc + widths[i] / 2) / R; acc += widths[i] + gap;
        at(g, Math.sin(a) * R, R * (1 - Math.cos(a)) * .9 - .3, -a);
        st.root.add(g);
      });
      st.update = (p) => {
        items.forEach((g, i) => {
          const s = smooth(.04 + i * .045, .3 + i * .045, p);
          if (g.userData.stand) g.userData.stand(s);
          else { g.userData.tilt.rotation.x = lerp(-Math.PI / 2 + .02, -.1, s); }
        });
      };
    },
    ocs(st) {
      st.camBase.set(0, 4.3, 15); st.look.set(0, 1.7, 0); st.fitAspect = 1.6;
      const A = at(monitor('ocs-l-board', 3.9, 1.3), -1.35, -.9, .08), B = at(monitor('ocs-l-events1', 2.5, 1.3), 2.55, -.7, -.3);
      const C = at(laptop('ocs-l-design', 2.2), -2.85, 1.7, .22), D = at(laptop('ocs-l-faq2', 2.2), 1.1, 1.95, -.12);
      st.root.add(A, B, C, D);
      st.update = (p) => {
        A.userData.panel.rotation.y = lerp(-.8, 0, smooth(.04, .34, p));
        B.userData.panel.rotation.y = lerp(.8, 0, smooth(.1, .4, p));
        C.userData.open(smooth(.16, .42, p)); D.userData.open(smooth(.22, .48, p));
      };
    },
    ocsd(st) {
      st.baseYaw = -.62; st.camBase.set(0, 3.8, 14.5); st.look.set(0, 1.5, 0);
      const W = 4.0;
      const sheets = st.def.keys.map(k => { const g = sheet(k, W); st.root.add(g); return g; });
      const base = new THREE.Mesh(new RoundedBoxGeometry(W * .62, .12, 6.4, 2, .04), M.base); base.position.set(0, .06, -.9); base.castShadow = true; base.receiveShadow = true;
      st.root.add(base);
      st.update = (p) => {
        const e = smooth(.05, .5, p), gap = lerp(.32, 1.75, e);
        sheets.forEach((g, i) => g.position.set(0, .02, (1.5 - i) * gap - .9 + 1.5 * .32 * (1 - e)));
      };
    },
    acm(st) {
      st.camBase.set(0, 4.4, 16); st.look.set(0, 1.85, 0); st.fitAspect = 1.55;
      const O = at(easel('acm-final-system-overview', 3.9, 1.75), -2.35, -2.1, .16), G = at(easel('acm-engraving-library', 3.6, 1.75), 2.35, -2.1, -.16);
      st.root.add(O, G);
      const phones = st.def.keys.slice(2).map(k => { const g = phone(k, 1.85, .1); st.root.add(g); return g; });
      st.update = (p) => {
        const e = smooth(.06, .45, p), R = 9;
        phones.forEach((g, i) => {
          const a = (i - 2.5) * .135 * e;
          g.position.set(Math.sin(a) * R + (1 - e) * (i - 2.5) * .12, 0, 1.0 + R * (1 - Math.cos(a)) * .8 - (1 - e) * .1 * i);
          g.rotation.y = -a * .9;
        });
      };
    },
    dsp(st) {
      st.camBase.set(0, 3.9, 14.5); st.look.set(0, 1.35, 0);
      const L = at(laptop('dsp-landing', 3.7), -1.25, .2, .14), P = at(phone('dsp-story', 2.6), 3.05, .5, -.42);
      st.root.add(L, P);
      st.update = (p) => {
        L.userData.open(smooth(.08, .4, p));
        P.position.x = lerp(4.6, 3.05, smooth(.12, .45, p)); P.rotation.y = lerp(-.9, -.42, smooth(.12, .45, p));
      };
    },
    foot(st) {
      // the close: one piece from every project drops onto a long plinth as you reach the end of the page
      const narrow = innerWidth <= 900;
      st.camBase.set(0, 5.2, 18); st.look.set(0, narrow ? 1.2 : 2.6, 0); st.fitAspect = narrow ? 1.2 : 1.9; st.maxFit = 2.6; st.fitY = narrow ? [-.85, .85] : [-.92, .06];
      const PW = narrow ? 7.6 : 13.4, PD = narrow ? 6.2 : 4.4;
      const plinth = new THREE.Mesh(new RoundedBoxGeometry(PW, .5, PD, 3, .08), M.plinth); plinth.position.y = .25; plinth.castShadow = true; plinth.receiveShadow = true;
      st.root.add(plinth);
      const top = new THREE.Group(); top.position.y = .5; st.root.add(top);
      const L = narrow ? {
        mon: [0, -1.9, 0], pr: [-2.75, -1.6, .3], er: [2.8, -1.7, -.3], ph: [-1.7, .7, .25], lap: [1.5, .9, -.15],
        props: [[-3.0, 2.1], [-2.35, 2.4], [-.4, 2.3], [.25, 2.0], [2.7, 2.2], [3.1, 1.5], [3.3, 2.5], [-.9, 1.6], [1.0, 2.7], [-3.2, 1.1]],
      } : {
        mon: [-.6, -1.1, .05], pr: [-3.55, -.8, .28], er: [5.0, -.6, -.42], ph: [-5.45, .55, .38], lap: [2.45, .3, -.2],
        props: [[-2.2, 1.45], [-1.55, 1.75], [.45, 1.6], [1.05, 1.25], [3.9, 1.35], [4.45, 1.0], [4.6, 1.75], [-4.4, 1.6], [.2, 1.95], [-6.0, 1.5]],
      };
      const pieces = [];
      const put = (o, x, z, ry, y = 0) => { at(o, x, z, ry, y); top.add(o); pieces.push(o); return o; };
      put(monitor('c2c-landing', narrow ? 2.7 : 3.0, .45), L.mon[0], L.mon[1], L.mon[2]);
      put(print('z-post7', 1.6), L.pr[0], L.pr[1], L.pr[2]);
      put(ereader('logs-jiya', 1.45), L.er[0], L.er[1], L.er[2]);
      put(phone('acm-splash', 1.55), L.ph[0], L.ph[1], L.ph[2]);
      put(laptop('ocs-l-design', narrow ? 1.7 : 2.0), L.lap[0], L.lap[1], L.lap[2]);
      // small pieces from each project's world: dice and a house and hotel (OCS), tangram (Design), petals (Code2Create), a stone hourglass (ACM Connect)
      const ivory = new THREE.MeshStandardMaterial({ color: 0xF4EFE6, roughness: .35 }), pip = new THREE.MeshStandardMaterial({ color: 0x1d1d1f, roughness: .5 });
      const die = () => {
        const g = new THREE.Group(); g.add(new THREE.Mesh(new RoundedBoxGeometry(.42, .42, .42, 3, .07), ivory));
        const pg = new THREE.SphereGeometry(.036, 10, 6), o = .105;
        const F = [[[0, 1, 0], [[0, 0]]], [[0, 0, 1], [[-o, -o], [o, o]]], [[1, 0, 0], [[-o, -o], [0, 0], [o, o]]], [[-1, 0, 0], [[-o, -o], [o, -o], [-o, o], [o, o]]], [[0, 0, -1], [[-o, -o], [o, -o], [0, 0], [-o, o], [o, o]]], [[0, -1, 0], [[-o, -o], [-o, 0], [-o, o], [o, -o], [o, 0], [o, o]]]];
        F.forEach(([n, ps]) => { const N3 = new THREE.Vector3(...n), u = Math.abs(N3.y) > .5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), w = new THREE.Vector3().crossVectors(N3, u); ps.forEach(([a, b]) => { const m = new THREE.Mesh(pg, pip); m.position.copy(N3).multiplyScalar(.2).addScaledVector(u, a).addScaledVector(w, b); m.scale.setScalar(.6); g.add(m); }); });
        g.position.y = .21; const h = new THREE.Group(); h.add(g); return h;
      };
      const ext = (pts, depth, color) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: .015, bevelSize: .015, bevelSegments: 1 }); g.center(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: .45 })); };
      const house = () => { const m = ext([[-.13, 0], [.13, 0], [.13, .16], [0, .27], [-.13, .16]], .18, 0x2F9E54); m.position.y = .14; const h = new THREE.Group(); h.add(m); return h; };
      const hotel = () => { const m = ext([[-.25, 0], [.25, 0], [.25, .18], [0, .31], [-.25, .18]], .22, 0xC8352E); m.position.y = .16; const h = new THREE.Group(); h.add(m); return h; };
      const tan = (pts, color) => { const m = ext(pts, .06, color); m.rotation.x = -Math.PI / 2; m.position.y = .035; const h = new THREE.Group(); h.add(m); return h; };
      const petal = () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.14, .06, .19, .25, .08, .4); sh.lineTo(0, .36); sh.lineTo(-.08, .4); sh.bezierCurveTo(-.19, .25, -.14, .06, 0, 0); const g = new THREE.ShapeGeometry(sh, 8); g.center(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xF2A9C4, roughness: .55, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = .012; const h = new THREE.Group(); h.add(m); return h; };
      const hourglass = () => {
        const h = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: 0xC9C6B6, roughness: .88 }), glass = new THREE.MeshStandardMaterial({ color: 0xEAF2F2, roughness: .05, metalness: .2, transparent: true, opacity: .35, depthWrite: false });
        h.add(new THREE.Mesh(new THREE.LatheGeometry([[0, .04], [.19, .07], [.21, .19], [.05, .4], [.21, .61], [.19, .73], [0, .76]].map(([x, y]) => new THREE.Vector2(x, y)), 20), glass));
        [.02, .78].forEach(y => { const d = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .05, 20), stone); d.position.y = y; h.add(d); });
        for (let i = 0; i < 3; i++) { const a = i * 2.094, q = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .76, 6), stone); q.position.set(Math.cos(a) * .23, .4, Math.sin(a) * .23); h.add(q); }
        const sand = new THREE.Mesh(new THREE.ConeGeometry(.16, .14, 16), new THREE.MeshStandardMaterial({ color: 0xB9A77F, roughness: 1 })); sand.position.y = .11; h.add(sand);
        return h;
      };
      const P = L.props, props = [
        [die(), .3], [die(), -.5], [house(), .4], [hotel(), -.3],
        [tan([[0, 0], [.6, 0], [0, .6]], 0xFF793E), .2], [tan([[0, 0], [.42, 0], [.42, .42]], 0x5AA635), -.6], [tan([[0, 0], [.3, 0], [.44, .15], [.14, .15]], 0xFFD82E), 1.1],
        [petal(), .4], [petal(), 2.0], [hourglass(), .3],
      ];
      props.forEach(([o, ry], i) => { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); put(o, P[i][0], P[i][1], ry); });
      // every piece starts above the plinth and drops into place, one after another
      const from = pieces.map((o, i) => ({ y: 6 + (i % 4) * .8, rx: (Math.random() - .5) * 1.4, rz: (Math.random() - .5) * 1.4, ry: (Math.random() - .5) * 1.2, a: .04 + (i / pieces.length) * .24 }));
      st.update = (p) => {
        st.look.y = narrow ? 1.2 : 2.6;
        pieces.forEach((o, i) => {
          const f = from[i], b = o.userData.base, e = reduce ? 1 : smooth(f.a, f.a + .16, p), k = 1 - Math.pow(1 - e, 2.4);
          o.position.y = b.y + (1 - k) * f.y;
          o.rotation.set((1 - e) * f.rx, b.ry + (1 - e) * f.ry, (1 - e) * f.rz);
          o.visible = e > 0 || p > f.a - .02;
        });
      };
    },
    logs(st) {
      st.camBase.set(0, 3.0, 11); st.look.set(0, 1.9, 0);
      const E = ereader('logs-jiya', 3.3); st.root.add(E);
      st.update = (p, t) => { E.rotation.y = (p - .5) * .9 + Math.sin(t * .4) * .05; };
    },
  };

  /* ---------- each project's own world, moving behind its scene ---------- */
  const AMB = createAmbient(THREE, RoundedBoxGeometry, { ENV, reduce, lite: LITE });
  const AMBIENT_ON = !document.documentElement.dataset.noamb;
  let baseBg = '#E6E7E8';
  const readBg = () => { const v = getComputedStyle(root).getPropertyValue('--bg').trim(); if (/^#[0-9a-f]{3,8}$/i.test(v)) baseBg = v; };
  onTheme = d => {
    M.plinth.color.set(d ? 0x2a2c30 : 0xd2d4d7); stages.forEach(s => s.theme(d));
    readBg(); AMB.theme(d); AMB.retint(root, baseBg);
  };
  onTheme(isDark());

  /* ---------- focus: a copy of the clicked device lifts out of its scene to the middle of the page ---------- */
  const fxCanvas = document.getElementById('fx');
  let fxR = null;
  try { fxR = new THREE.WebGLRenderer({ canvas: fxCanvas, antialias: true, alpha: true }); } catch (e) { fxR = null; }
  const FX = { on: false };
  if (fxR) {
    fxR.setPixelRatio(Math.min(devicePixelRatio || 1, LITE ? 1.5 : 2));
    fxR.setClearColor(0x000000, 0);
    fxR.shadowMap.enabled = true; fxR.shadowMap.type = THREE.PCFSoftShadowMap;
    fxR.outputColorSpace = THREE.SRGBColorSpace; fxR.toneMapping = THREE.NeutralToneMapping;
    const sc = new THREE.Scene(); sc.environment = new THREE.PMREMGenerator(fxR).fromScene(new RoomEnvironment(), .04).texture;
    const cam = new THREE.PerspectiveCamera(28, 1, .05, 300);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x8d9095, .8); sc.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6), sunT = new THREE.Object3D(); sun.target = sunT;
    sun.castShadow = true; sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048); sun.shadow.radius = 6; sun.shadow.bias = -.0003; sun.shadow.normalBias = .02;
    sc.add(sun, sunT);
    const holder = new THREE.Group(), spin = new THREE.Group(); sc.add(holder); holder.add(spin);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .2 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; holder.add(ground);
    const ray = new THREE.Raycaster(), nv = new THREE.Vector2(), T = 2 * Math.tan(THREE.MathUtils.degToRad(14));
    const easeOut = u => 1 - Math.pow(1 - u, 3), easeIn = u => u * u * (3 - 2 * u);
    const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
    const FXLIM = .78;
    let W = 0, H = 0;

    const srcObj = (sid, k) => {
      const st = stages.find(x => x.id === sid); if (!st || !st.built) return null;
      let f = null; st.root.traverse(o => { if (!f && o.userData.key === k && o.userData.make) f = o; });
      return f ? { st, o: f } : null;
    };
    function mount(k, src) {
      if (FX.clone) spin.remove(FX.clone);
      if (FX.src && FX.src.o !== src.o) FX.src.o.visible = true;
      const c = src.o.userData.make(); c.updateMatrixWorld(true);
      const face = c.userData.face, hh = face.geometry.parameters.height / 2;
      FX.F = face.getWorldPosition(new V3());
      FX.ftop = new V3(0, hh, 0).applyMatrix4(face.matrixWorld); FX.fbot = new V3(0, -hh, 0).applyMatrix4(face.matrixWorld);
      FX.n = new V3(0, 0, 1).applyQuaternion(face.getWorldQuaternion(new THREE.Quaternion()));
      const box = new THREE.Box3().setFromObject(c);
      FX.C = box.getCenter(new V3()); FX.r = box.getSize(new V3()).length() / 2;
      FX.corners = [0, 1, 2, 3, 4, 5, 6, 7].map(i => new V3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
      spin.position.set(FX.C.x, 0, FX.C.z); spin.rotation.set(0, 0, 0);
      c.position.set(-FX.C.x, 0, -FX.C.z); spin.add(c);
      const e = FX.r * 1.6; Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: .5, far: 60 }); sun.shadow.camera.updateProjectionMatrix();
      FX.clone = c; FX.k = k; FX.src = src; src.o.visible = false;
    }
    // the camera faces the screen square on, a little from above, centred on the lightbox's stage
    function view() {
      const w = innerWidth, h = innerHeight;
      if (w !== W || h !== H) { W = w; H = h; fxR.setSize(W, H, false); }
      const r = lbstage.getBoundingClientRect(), sw = Math.max(80, r.width), sh = Math.max(80, r.height);
      const dir = new V3(FX.n.x, Math.max(FX.n.y, 0) + .16, FX.n.z).normalize();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const place = d => {
        cam.position.copy(FX.C).addScaledVector(dir, d); cam.lookAt(FX.C);
        cam.aspect = W / H; cam.near = Math.max(.05, d - FX.r * 3); cam.far = d + FX.r * 6;
        cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
        cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      };
      // start from a sphere that surely fits, then grow until the device fills most of the stage
      let d = Math.max(FX.r * H / (.47 * sh * T), FX.r * H / (.47 * sw * T));
      for (let i = 0; i < 2; i++) {
        place(d);
        let fx = 0, fy = 0;
        for (const c of FX.corners) { const q = c.clone().project(cam); fx = Math.max(fx, Math.abs((q.x + 1) / 2 * W - cx) / (sw / 2)); fy = Math.max(fy, Math.abs((1 - q.y) / 2 * H - cy) / (sh / 2)); }
        d *= Math.max(fx, fy) / .9;
      }
      place(d);
      FX.d = d; FX.box = r;
    }
    const toPx = p => { const q = p.clone().project(cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; };
    // a point on the plane through the face centre that shows at a given pixel
    function atPx(x, y) {
      const dir = new V3(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).sub(cam.position).normalize();
      const fwd = cam.getWorldDirection(new V3());
      return cam.position.clone().addScaledVector(dir, FX.F.clone().sub(cam.position).dot(fwd) / dir.dot(fwd));
    }
    // where the original piece sits on the page right now, if it is in view
    function srcPose() {
      const src = FX.src; if (!src) return null;
      const st = src.st, r = st.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.width < 2) return null;
      st.frame(r, 0, performance.now() / 1000, H); st.scene.updateMatrixWorld(true);
      const face = src.o.userData.face, hh = face.geometry.parameters.height / 2;
      const px = p => { const q = p.clone().project(st.cam); return [r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height]; };
      const c = face.getWorldPosition(new V3()), [x, y] = px(c);
      const a = px(new V3(0, hh, 0).applyMatrix4(face.matrixWorld)), b = px(new V3(0, -hh, 0).applyMatrix4(face.matrixWorld));
      if (x < -100 || x > W + 100 || y < -100 || y > H + 100) return null;
      const n = new V3(0, 0, 1).applyQuaternion(face.getWorldQuaternion(new THREE.Quaternion())), tc = st.cam.position.clone().sub(c);
      const [fa, fb] = [toPx(FX.ftop), toPx(FX.fbot)], full = Math.max(1, Math.hypot(fa[0] - fb[0], fa[1] - fb[1]));
      return { W: atPx(x, y), s: clamp(Math.hypot(a[0] - b[0], a[1] - b[1]) / full, .05, 1.5), yaw: wrapA(Math.atan2(n.x, n.z) - Math.atan2(tc.x, tc.z)) };
    }
    const below = () => ({ W: atPx(FX.box.left + FX.box.width / 2, H * 1.25), s: .7, yaw: .5 });
    function pose(e, t) {
      const a = FX.a.from, s = lerp(a.s, 1, e);
      holder.scale.setScalar(s);
      holder.position.copy(a.W).lerp(FX.F, e).addScaledVector(FX.F, -s);
      const y = FX.yaw > FXLIM ? FXLIM + Math.min(.2, (FX.yaw - FXLIM) * .5) : FX.yaw < -FXLIM ? -FXLIM - Math.min(.2, (-FXLIM - FX.yaw) * .5) : FX.yaw;
      spin.rotation.y = lerp(a.yaw, 0, e) + y + (reduce ? 0 : Math.sin(t * .55) * .14 * e);
    }
    function theme() {
      const d = isDark();
      sc.environmentIntensity = d ? .42 : .95; hemi.intensity = d ? .28 : .8; sun.intensity = d ? 2.2 : 1.6; ground.material.opacity = d ? .55 : .18;
    }
    function finish() {
      if (FX.src) FX.src.o.visible = true;
      if (FX.clone) spin.remove(FX.clone);
      FX.clone = null; FX.src = null; FX.on = false; FX.a = null; FX.cover = false; clearTimeout(FX.coverT);
      fxCanvas.classList.remove('on');
    }
    FX.frame = (now) => {
      if (!FX.on || FX.flat || !FX.clone) return;
      const t = now / 1000, dt = clamp((now - (FX.last || now)) / 1000, 0, .05); FX.last = now;
      view();
      if (FX.pending) {
        const p = FX.pending; FX.pending = null;
        if (p.type === 'in') FX.a = { from: srcPose() || below(), t0: now, dur: reduce ? 0 : 720, out: false };
        else {
          const side = new V3().setFromMatrixColumn(cam.matrixWorld, 0), wv = FX.d * T * W / H;
          FX.a = { from: { W: FX.F.clone().addScaledVector(side, p.dir * wv * .55), s: 1, yaw: -p.dir * .9 }, t0: now, dur: reduce ? 0 : 560, out: false };
        }
      }
      if (!FX.drag) {
        FX.yaw += FX.yawV * dt; FX.yawV *= Math.pow(.04, dt);
        if (Math.abs(FX.yawV) < .05) FX.yaw *= Math.pow(.5, dt * .7);
        if (Math.abs(FX.yaw) > FXLIM) { FX.yaw += (Math.sign(FX.yaw) * FXLIM - FX.yaw) * (1 - Math.pow(.002, dt)); FX.yawV *= Math.pow(.01, dt); }
      }
      const A = FX.a, u = A.dur ? clamp((now - A.t0) / A.dur) : 1;
      pose(A.out ? 1 - easeIn(u) : easeOut(u), t);
      sunT.position.copy(holder.position); sun.position.copy(holder.position).add(new V3(-4, 9, 6.5));
      fxR.render(sc, cam);
      if (A.out && u >= 1) { const cb = A.cb; finish(); if (cb) cb(); }
    };
    fxHook = {
      open(k, sid) {
        const src = sid && srcObj(sid, k); if (!src) return false;
        if (FX.on) finish();
        FX.sid = sid; FX.on = true; FX.flat = false; FX.yaw = 0; FX.yawV = 0; FX.last = 0;
        mount(k, src); theme(); W = 0;
        FX.pending = { type: 'in' }; fxCanvas.classList.add('on');
        clearTimeout(FX.coverT); FX.cover = false; FX.coverT = setTimeout(() => { FX.cover = true; }, reduce ? 0 : 420);
        return true;
      },
      go(k, dir) {
        if (!FX.on) return;
        const src = srcObj(FX.sid, k); if (!src) return;
        mount(k, src); FX.yaw = 0; FX.yawV = 0; FX.pending = { type: 'go', dir };
      },
      close(cb) {
        if (!FX.on) { if (cb) cb(); return; }
        clearTimeout(FX.coverT); FX.cover = false;
        if (!cb || FX.flat || !FX.clone) { finish(); if (cb) cb(); return; }
        FX.pending = null;
        if (!FX.a) { finish(); cb(); return; }
        view(); FX.yaw = 0; FX.yawV = 0;
        FX.a = { from: srcPose() || below(), t0: performance.now(), dur: reduce ? 0 : 460, out: true, cb };
      },
      flat(f) {
        FX.flat = f; fxCanvas.classList.toggle('on', !f && FX.on); FX.last = 0;
      },
      clickOutside(e) {
        if (FX.moved) return false;
        if (!FX.clone) return true;
        nv.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1); ray.setFromCamera(nv, cam);
        return ray.intersectObject(spin, true).length === 0;
      },
    };
    lbstage.addEventListener('pointerdown', e => {
      if (!FX.on || FX.flat || e.button !== 0) return;
      FX.drag = { x: e.clientX, sx: e.clientX, sy: e.clientY, t: e.timeStamp }; FX.moved = false; FX.yawV = 0;
      try { lbstage.setPointerCapture(e.pointerId); } catch (err) { }
    });
    lbstage.addEventListener('pointermove', e => {
      const d = FX.drag; if (!d) return;
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) FX.moved = true;
      const dx = e.clientX - d.x;
      const f = (FX.yaw > FXLIM && dx > 0) || (FX.yaw < -FXLIM && dx < 0) ? .22 : 1;
      FX.yaw += dx * .008 * f; FX.yawV = dx * .008 * f / Math.max(.008, (e.timeStamp - d.t) / 1000);
      d.x = e.clientX; d.t = e.timeStamp;
    });
    const fxEnd = () => { FX.drag = null; };
    lbstage.addEventListener('pointerup', fxEnd); lbstage.addEventListener('pointercancel', fxEnd);
  }

  /* ---------- run ---------- */
  document.querySelectorAll('.stage').forEach(el => stages.push(new Stage(el)));
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) { const s = stages.find(x => x.el === en.target); if (s && !s.built) s.build(); }
  }), { rootMargin: '900px 0px' });
  stages.forEach(s => io.observe(s.el));

  let last = performance.now(), W = 0, H = 0;
  const ambBoxes = [...document.querySelectorAll('.hero .stage, .proj .stage, #strip')];
  function loop(now) {
    const dt = clamp((now - last) / 1000, 0, .05); last = now;
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (cw !== W || ch !== H) { W = cw; H = ch; renderer.setSize(W, H, false); }
    renderer.setScissorTest(false); renderer.clear();
    const t = now / 1000;
    if (!FX.cover) {
      renderer.setViewport(0, 0, W, H);
      if (AMBIENT_ON) {
        AMB.frame(dt, t, W, H, root, baseBg);
        if (W < 900) {
          renderer.setScissorTest(true);
          for (const el of ambBoxes) {
            const r = el.getBoundingClientRect(), y0 = Math.max(60, r.top), y1 = Math.min(H, r.bottom);
            if (y1 - y0 < 2) continue;
            renderer.setScissor(0, H - y1, W, y1 - y0); renderer.render(AMB.back, AMB.cam);
          }
          renderer.setScissorTest(false);
        } else renderer.render(AMB.back, AMB.cam);
      }
      renderer.setScissorTest(true);
      for (const s of stages) {
        if (!s.built) continue;
        const r = s.el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > H || r.width < 2 || r.height < 2) continue;
        s.frame(r, dt, t, H);
        // draw past the box a little, so the scene sits in the page rather than in a frame
        const flat = s.id === 'hero' || s.id === 'foot' || W < 900, mx = flat ? 0 : Math.min(60, r.width * .06), my = flat ? 0 : r.height * .16;
        const sr = s.sec.getBoundingClientRect();
        const x0 = Math.max(0, sr.left, r.left - mx), x1 = Math.min(W, sr.right, r.right + mx), y0 = Math.max(60, sr.top, r.top - my), y1 = Math.min(H, sr.bottom, r.bottom + my);
        if (x1 - x0 < 2 || y1 - y0 < 2) continue;
        s.cam.setViewOffset(r.width, r.height, -r.left, -r.top, W, H);
        renderer.setViewport(0, 0, W, H);
        renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0);
        renderer.clearDepth();
        renderer.render(s.scene, s.cam);
        s.cam.clearViewOffset();
      }
      renderer.setScissorTest(false);
      if (AMBIENT_ON) { renderer.clearDepth(); renderer.render(AMB.front, AMB.cam); }
    }
    if (FX.frame) FX.frame(now);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
