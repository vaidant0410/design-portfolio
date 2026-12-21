import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import * as SH from './shaders.js?v=3c91e0d4';
// Lenis smooths the wheel, GSAP's ScrollTrigger scrubs the film's clock from the scroll position.
// Theatre.js (camera keyframes) is loaded lazily inside main(), and Theatre Studio only with ?studio.
import { gsap, ScrollTrigger } from '../vendor/gsap.js';
import Lenis from '../vendor/lenis.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const root = document.documentElement;
const DATA = JSON.parse($('#data').textContent);
const SC = DATA.scenes;              // the eight projects
const LAST = SC.length + 1;          // scene index of the end credits (9)
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease3 = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- colour: palettes are mixed in OKLab so the in-between colours stay clean ----------
function hex2lin(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); }
function lin2ok([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
function ok2lin([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map(v => Math.max(0, v));
}
const PAL = [DATA.pal.intro, ...SC.map(s => s.pal), DATA.pal.end].map(p => p.map(h => lin2ok(hex2lin(h))));
function palMix(i, j, t, k) { const a = PAL[i][k], b = PAL[j][k]; return ok2lin([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]); }

// ---------- timeline: hold on each scene, then a camera move to the next ----------
const H0 = 1.2, MV = 1.6, HE = 1.7;
// a scene holds long enough for each of its pieces to get its own stop: scrolling through a hold walks the camera along the pieces
const HD = s => 1.4 + 1.0 * (SC[s - 1].order.length - 1);
const SEG = []; const HOLD = []; const MOVE_IN = []; const MOVE_OUT = [];
(() => {
  let t = 0; const add = o => { o.t0 = t; t += o.len; o.t1 = t; SEG.push(o); return o; };
  HOLD[0] = add({ type: 'hold', s: 0, len: H0 });
  for (let s = 1; s <= LAST; s++) {
    const m = add({ type: 'move', from: s - 1, to: s, len: MV }); MOVE_OUT[s - 1] = m; MOVE_IN[s] = m;
    HOLD[s] = add({ type: 'hold', s, len: s === LAST ? HE : HD(s) });
  }
})();
const TOTAL = SEG[SEG.length - 1].t1;
function at(t) {
  t = clamp(t, 0, TOTAL);
  for (const g of SEG) if (t <= g.t1) return { g, p: clamp((t - g.t0) / g.len) };
  const g = SEG[SEG.length - 1]; return { g, p: 1 };
}
function stairs(h, n) {
  if (n < 2) return 0;
  const Rr = 1 / (n + 0.7 * (n - 1)), Gg = 0.7 * Rr; let x = h;
  for (let i = 0; i < n; i++) { if (x <= Rr || i === n - 1) return i; x -= Rr; if (x <= Gg) { const t = x / Gg; return i + t * t * (3 - 2 * t); } x -= Gg; }
  return n - 1;
}
function io(s, t) {
  const pin = s === 0 ? 1 : clamp((t - MOVE_IN[s].t0) / MOVE_IN[s].len);
  const pout = s === LAST ? 0 : clamp((t - MOVE_OUT[s].t0) / MOVE_OUT[s].len);
  return [pin, pout];
}

function grain() {
  const c = document.createElement('canvas'); c.width = c.height = 180; const g = c.getContext('2d'); const d = g.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const el = $('#grain'); if (el) el.style.backgroundImage = `url(${c.toDataURL()})`;
}

function reader() {
  const t = $('#txt');
  $$('a[href="#txt"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); root.classList.add('reader'); t.focus(); }));
  $$('#txt .x').forEach(a => a.addEventListener('click', e => { e.preventDefault(); root.classList.remove('reader'); if (location.hash === '#txt') history.replaceState(null, '', location.pathname + location.search); }));
}

// each hand-off between projects has its own transition
// mode: 0 flow, 1 vortex, 2 via a shape or tunnel, 3 rain, 4 burst. pat: order pixels leave/arrive in.
const TRN = [
  { mode: 0, pat: 0 },
  { mode: 2, pat: 2, shape: 'blossom', cam: 'plateau' },
  { mode: 2, pat: 3, shape: 'turtle', cam: 'plateau', crt: true },
  { mode: 2, pat: 1, shape: 'board', cam: 'plateau' },
  { mode: 2, pat: 4, shape: 'tangram', cam: 'plateau' },
  { mode: 2, pat: 3, shape: 'phone', cam: 'plateau' },
  { mode: 2, pat: 2, shape: 'globe', cam: 'plateau', lens: 0.4 },
  { mode: 2, pat: 0, shape: 'type', cam: 'plateau' },
  { mode: 4, pat: 0, cam: 'pullback' },
];
// camera time with a near stop between 0.45 and 0.58, so a shape can be seen whole
function hermite(p0, p1, m0, m1, t, d) { const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0 * d + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1 * d; }
function plateau(p) {
  const s1 = 0.02 / 0.13;
  if (p < 0.45) return hermite(0, 0.49, 0, s1, p / 0.45, 0.45);
  if (p < 0.58) return 0.49 + (p - 0.45) * s1;
  return hermite(0.51, 1, s1, 0, (p - 0.58) / 0.42, 0.42);
}
function warp(p, A) { const f = x => x - A * Math.sin(2 * Math.PI * (x - 0.515)) / (2 * Math.PI); const a = f(0), b = f(1); return (f(p) - a) / (b - a); }

function main() {
  grain(); reader();
  // ---------- renderer ----------
  const canvas = $('#gl');
  const LITE = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !LITE, powerPreference: 'high-performance' });
    if (!renderer.capabilities.isWebGL2) throw new Error('webgl2');
  } catch (e) { root.classList.add('nogl'); return; }
  root.classList.add('gl'); root.classList.remove('nogl');
  if (LITE) root.classList.add('lite');
  const DPR = Math.min(window.devicePixelRatio || 1, LITE || innerWidth <= 900 ? 1.5 : 2);
  renderer.setPixelRatio(DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const FINE = matchMedia('(pointer: fine)').matches;
  const WIDEQ = matchMedia('(min-width: 1000px) and (min-aspect-ratio: 5/4)');

  const scene = new THREE.Scene();
  const FOV = 32;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x30302c, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(-0.75, 0.85, 0.55); scene.add(sun); scene.add(sun.target);

  // background sky, drawn first
  const bgU = { uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2() } };
  // the opening and closing fields (getgradients-style Silk and Columns), with OKLab stops from the projects' palettes
  {
    const ok = h => new THREE.Vector3(...lin2ok(hex2lin(h)));
    const mixOk = (a, b, t) => a.clone().lerp(b, t);
    const p1 = SC[0].pal; // the first project: the silk opens into its colours
    const top = ok(p1[0]), bot = ok(p1[1]), ink = ok(p1[3]), acc = ok(p1[2]);
    // each project's accent, held under a lightness ceiling so the contact text stays readable over it
    const accs = SC.map(sc => { const v = ok(sc.pal[2]); v.x = Math.min(v.x, 0.66); return v; });
    Object.assign(bgU, {
      uFI: { value: 0 }, uFE: { value: 0 }, uScroll: { value: 0 },
      uSilk: { value: [bot, top, mixOk(top, ink, 0.45), ink, acc] }, uAcc: { value: accs }, uBase: { value: ok(DATA.pal.end[1]) },
      uAng: { value: 26 }, uFolds: { value: 1.5 }, uSheen: { value: 0.3 }, uColsN: { value: 16 }, uRefr: { value: 0.95 },
      uTxtI: { value: new THREE.Vector4() }, uTxtE: { value: new THREE.Vector4() }, uTxtN: { value: new THREE.Vector4() },
    });
  }
  // the text blocks on the two cards, in the shader's device pixels, so the fields step down behind the words (never a glow)
  function textRects() {
    const put = (v, els) => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      els.forEach(el => { if (!el) return; const r = el.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); });
      if (x1 < x0) { v.set(0, 0, 0, 0); return; }
      v.set(x0 * DPR, (H - y1) * DPR, x1 * DPR, (H - y0) * DPR);
    };
    put(bgU.uTxtI.value, [$('#intro .l1'), $('#intro .l2'), $('#intro .cue')]);
    put(bgU.uTxtE.value, [$('#end .fl'), $('#end .notes'), ...$$('#end .again')]);
  }
  const bgGeo = new THREE.BufferGeometry(); bgGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const bg = new THREE.Mesh(bgGeo, new THREE.ShaderMaterial({ vertexShader: SH.bgVert, fragmentShader: SH.bgFrag, uniforms: bgU, depthTest: false, depthWrite: false }));
  bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);

  // ---------- scene anchors ----------
  const C = []; const G = [];
  for (let i = 0; i <= LAST; i++) {
    C[i] = new THREE.Vector3(Math.sin(i * 1.7) * 14, Math.sin(i * 1.1) * 5, -i * 46);
    G[i] = new THREE.Group(); G[i].position.copy(C[i]); scene.add(G[i]);
  }

  // ---------- textures ----------
  const loader = new THREE.TextureLoader();
  const TEX = {}; const users = {};
  let keysLeft = SC.length;
  function tex(k) {
    if (TEX[k]) return TEX[k];
    const isKey = SC.some(s => s.key === k);
    const t = loader.load('../i/' + k + '.webp' + (DATA.works[k] && DATA.works[k].v ? '?v=' + DATA.works[k].v : ''), () => {
      t.userData.ready = true;
      try { renderer.initTexture(t); } catch (e) { /* uploads on first use instead */ }
      (users[k] || []).forEach(m => { m.uniforms.uReady.value = 1; });
      if (isKey && --keysLeft === 0) ready();
    }, undefined, () => { if (isKey && --keysLeft === 0) ready(); });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return (TEX[k] = t);
  }
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  // the mount behind each screen: a lighter surface than the sky, so the screen stands off its set
  const matCol = si => { const t = PAL[si][0]; return ok2lin([Math.min(0.62, t[0] + 0.13), t[1] * 0.7, t[2] * 0.7]); };
  SC.forEach(s => tex(s.key));
  SC.forEach(s => s.order.forEach(tex));

  // ---------- screens ----------
  const unit = new THREE.PlaneGeometry(1, 1);
  const PL = [];          // every plane: {mesh, k, s, j}
  const KEYIN = [], KEYOUT = [];   // first and last piece of each project: where points arrive and leave
  const PCS = [];                  // pieces of each project, in viewing order
  // screens never run under the caption column: left of it they break up into pixels, like the dissolves
  const CLIPU = { value: new THREE.Vector2(0, 1) };
  // the liquid reveal's trail: a small canvas in screen space, blobs drawn where the pointer goes, fading out
  const LIQ = { cv: document.createElement('canvas'), on: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, t: { value: 0 }, x: null, y: null };
  LIQ.cv.width = 256; LIQ.cv.height = 160; LIQ.g = LIQ.cv.getContext('2d'); LIQ.g.fillStyle = '#000'; LIQ.g.fillRect(0, 0, 256, 160);
  LIQ.tex = new THREE.CanvasTexture(LIQ.cv); LIQ.tex.minFilter = LIQ.tex.magFilter = THREE.LinearFilter; LIQ.tex.generateMipmaps = false; LIQ.tex.flipY = true;
  LIQ.u = { value: LIQ.tex };
  SC.forEach((s, i) => {
    const si = i + 1;
    PCS[si] = [];
    s.order.forEach((k, j) => {
      const mk = (solid) => ({
        map: { value: solid ? blank : tex(k) }, uSize: { value: new THREE.Vector2(1, 1) }, uRad: { value: 0.1 }, uIn: { value: 0 }, uOut: { value: 0 },
        uSeed: { value: si * 1.37 + j * 0.61 + (solid ? 0.29 : 0) }, uReady: { value: solid || TEX[k].userData.ready ? 1 : 0 }, uEdge: { value: new THREE.Color(s.pal[2]) },
        uPatIn: { value: TRN[si - 1].pat }, uPatOut: { value: TRN[si].pat }, uSolid: { value: solid ? 1 : 0 }, uClip: CLIPU, uLiq: LIQ.u, uLiqRes: LIQ.res, uLiqOn: LIQ.on, uLiqT: LIQ.t, uCol: { value: new THREE.Color().setRGB(...matCol(si)) }
      });
      const u = mk(false), um = mk(true);
      const mat = new THREE.ShaderMaterial({ vertexShader: SH.planeVert, fragmentShader: SH.planeFrag, uniforms: u });
      (users[k] = users[k] || []).push(mat);
      const mesh = new THREE.Mesh(unit, mat); mesh.userData = { k, s: si, j };
      const back = new THREE.Mesh(unit, new THREE.ShaderMaterial({ vertexShader: SH.planeVert, fragmentShader: SH.planeFrag, uniforms: um })); back.position.z = -0.03; back.userData = { mat: true };
      mesh.add(back);
      G[si].add(mesh); PL.push({ mesh, k, s: si, j, u, um, back, ph: Math.random() * 6.28 });
      mesh.userData.n = s.order.length; PCS[si].push(mesh);
      if (j === 0) KEYIN[si] = mesh;
      if (j === s.order.length - 1) KEYOUT[si] = mesh;
    });
  });

  // the name, made of points, opens and closes the film
  const TXT = [];
  for (const i of [0, LAST]) { const o = new THREE.Object3D(); o.scale.set(10, 5, 1); G[i].add(o); TXT[i] = o; }
  const name = { uv: null, box: [0.1, 0.25, 0.9, 0.75], fill: 0.3, face: null, aspect: 0.5, tall: null };

  // ---------- particles ----------
  const N = LITE ? 30000 : 64000;
  const pg = new THREE.BufferGeometry();
  const r = rng(7);
  const aUvA = new Float32Array(N * 2), aUvB = new Float32Array(N * 2), aUvT = new Float32Array(N * 2), aRnd = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    aUvA[i * 2] = r(); aUvA[i * 2 + 1] = r(); aUvB[i * 2] = r(); aUvB[i * 2 + 1] = r();
    aRnd[i * 4] = r(); aRnd[i * 4 + 1] = r(); aRnd[i * 4 + 2] = r(); aRnd[i * 4 + 3] = r();
  }
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  pg.setAttribute('aUvA', new THREE.BufferAttribute(aUvA, 2));
  pg.setAttribute('aUvB', new THREE.BufferAttribute(aUvB, 2));
  const uvTAttr = new THREE.BufferAttribute(aUvT, 2); pg.setAttribute('aUvT', uvTAttr);
  pg.setAttribute('aRnd', new THREE.BufferAttribute(aRnd, 4));
  const uvMAttr = new THREE.BufferAttribute(new Float32Array(N * 2), 2); pg.setAttribute('aUvM', uvMAttr);
  let shapeOn = -1;
  const PU = {
    texA: { value: blank }, texB: { value: blank }, matA: { value: new THREE.Matrix4() }, matB: { value: new THREE.Matrix4() },
    sizeA: { value: new THREE.Vector2(1, 1) }, sizeB: { value: new THREE.Vector2(1, 1) }, uP: { value: 0 }, uTxtA: { value: 1 }, uTxtB: { value: 0 },
    uSeedA: { value: 0 }, uSeedB: { value: 0 }, uRad: { value: 0.1 }, uPtA: { value: 0.03 }, uPtB: { value: 0.03 }, uScreenK: { value: 500 },
    uMaxPt: { value: 8 }, uTime: { value: 0 }, uSpread: { value: 14 }, uStill: { value: 0.012 }, uTxtCol: { value: new THREE.Color('#f2f2f2') },
    matM: { value: new THREE.Matrix4() }, camA: { value: new THREE.Vector3() }, camB: { value: new THREE.Vector3() }, uMode: { value: 0 }, uVia: { value: 0 }, uPat: { value: 0 },
    uPtM: { value: 0.03 }, uShapeCol: { value: new THREE.Color('#ffffff') }, uShapeMix: { value: 1 }, uMouse: { value: new THREE.Vector3() }, uMouseR: { value: 0 }, texM: { value: blank }, uMTex: { value: 0 }
  };
  const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ vertexShader: SH.ptsVert, fragmentShader: SH.ptsFrag, uniforms: PU }));
  pts.frustumCulled = false; scene.add(pts);

  // the opening card: a two-ink point portrait (from Vaidant's photos) beside his name
  const face = { c: null, a: null };
  let nameCanvas = null; const nameTex = new THREE.CanvasTexture(document.createElement('canvas'));
  nameTex.colorSpace = THREE.SRGBColorSpace; nameTex.generateMipmaps = false; nameTex.minFilter = THREE.LinearFilter;
  ['c', 'a'].forEach(k => { const im = new Image(); im.decoding = 'async'; im.onload = () => { face[k] = im; if (face.c && face.a) { makeName(); if (W > 1) layout(); } }; im.onerror = () => { face.failed = true; makeName(); if (W > 1) layout(); }; im.src = '../i/x-face-' + k + '.webp'; });
  function makeName() {
    const tall = NARROW;
    const cw = tall ? 1000 : 1600, ch = tall ? 1400 : 800;
    const col = document.createElement('canvas'); col.width = cw; col.height = ch; const gc = col.getContext('2d');
    const wt = document.createElement('canvas'); wt.width = cw; wt.height = ch; const g = wt.getContext('2d', { willReadFrequently: true });
    gc.fillStyle = '#000'; gc.fillRect(0, 0, cw, ch);
    const fam = '"Archivo", "Arial Narrow", Arial, sans-serif';
    const hasFace = !!(face.c && face.a);
    // where the portrait and the name go
    const fa = face.c ? face.c.width / face.c.height : 0.66, fh = tall ? 950 : 780, fw = fh * fa;
    const fb = tall ? { x: (cw - fw) / 2, y: 10, w: fw, h: fh } : { x: 360 - fw / 2, y: 10, w: fw, h: fh };
    const tb = !hasFace && face.failed ? { x: 40, y: 40, w: cw - 80, h: ch - 80 } : tall ? { x: 60, y: 1000, w: 880, h: 380 } : { x: 720, y: 170, w: 840, h: 460 };
    for (const c of [g, gc]) { try { c.fontStretch = 'condensed'; } catch (e) { /* older canvas */ } c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; }
    let fs = 340; g.font = `800 ${fs}px ${fam}`;
    const wMax = Math.max(g.measureText('VAIDANT').width, g.measureText('TYAGI').width) || 1;
    fs = Math.floor(Math.min(fs * tb.w / wMax, tb.h / 1.64));
    const y1 = tb.y + tb.h / 2 - 0.81 * fs + 0.72 * fs;
    for (const c of [g, gc]) { c.font = `800 ${fs}px ${fam}`; c.fillText('VAIDANT', tb.x + tb.w / 2, y1); c.fillText('TYAGI', tb.x + tb.w / 2, y1 + fs * 0.9); }
    // the portrait: a two-ink print. Its colours go on the colour canvas, its ink density adds to the weights.
    if (hasFace) { gc.drawImage(face.c, fb.x, fb.y, fb.w, fb.h); g.globalCompositeOperation = 'lighter'; g.drawImage(face.a, fb.x, fb.y, fb.w, fb.h); g.globalCompositeOperation = 'source-over'; }
    // the weight canvas is grey: text white, portrait by ink density. Sample points by weight.
    const d = g.getImageData(0, 0, cw, ch).data; const idx = []; let sum = 0;
    let x0 = cw, x1 = 0, y0 = ch, yy1 = 0;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = y * cw + x; const v = d[i * 4] * d[i * 4 + 3] / 255; if (v > 10) { idx.push(i); sum += v; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > yy1) yy1 = y; } }
    if (idx.length < 100) return;
    const rr = rng(11); let n = 0, guard = 0;
    while (n < N && guard++ < N * 40) { const p = idx[(rr() * idx.length) | 0]; const v = d[p * 4] * d[p * 4 + 3] / 255; if (rr() * 255 > v) continue; const x = p % cw, y = (p / cw) | 0; aUvT[n * 2] = (x + rr()) / cw; aUvT[n * 2 + 1] = 1 - (y + rr()) / ch; n++; }
    uvTAttr.needsUpdate = true;
    if (hasFace) { x0 = Math.min(x0, fb.x); x1 = Math.max(x1, fb.x + fb.w); y0 = Math.min(y0, fb.y); yy1 = Math.max(yy1, fb.y + fb.h); }
    name.box = [x0 / cw, 1 - yy1 / ch, x1 / cw, 1 - y0 / ch];
    name.fill = sum / 255 / (cw * ch);
    name.face = hasFace ? [fb.x / cw, 1 - (fb.y + fb.h) / ch, (fb.x + fb.w) / cw, 1 - fb.y / ch] : null;
    name.aspect = ch / cw; name.tall = tall;
    for (const i of [0, LAST]) TXT[i].scale.set(10, 10 * name.aspect, 1);
    if (nameCanvas && (nameCanvas.width !== col.width || nameCanvas.height !== col.height)) nameTex.dispose();
    nameCanvas = col; nameTex.image = col; nameTex.needsUpdate = true; name.ok = hasFace || face.failed;
  }

  // shapes the points gather into between some projects: things a designer draws
  const SHAPE = {};
  function sampleShape(draw, seed) {
    const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineCap = 'round'; draw(g, S);
    const d = g.getImageData(0, 0, S, S).data; const idx = [];
    for (let i = 0; i < S * S; i += 1) if (d[i * 4 + 3] > 140) idx.push(i);
    const uv = new Float32Array(N * 2); const q = rng(seed);
    if (idx.length > 50) for (let i = 0; i < N; i++) { const p = idx[(q() * idx.length) | 0]; uv[i * 2] = ((p % S) + q()) / S; uv[i * 2 + 1] = 1 - (((p / S) | 0) + q()) / S; }
    return { uv, fill: Math.max(0.02, idx.length / (S * S)), cv };
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function makeType() {
    SHAPE.type = sampleShape((g, S) => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      try { g.fontStretch = 'normal'; } catch (e) { /* older canvas */ }
      g.font = `800 ${Math.round(S * 0.62)}px "Archivo", Arial, sans-serif`; g.fillText('Aa', S / 2, S * 0.5);
    }, 54);
  }
  // a game board: corner squares, a ring of property tiles with colour bands, the name across the middle
  function makeBoard() {
    if (SHAPE.board && SHAPE.board.tex) SHAPE.board.tex.dispose();
    SHAPE.board = sampleShape((g, S) => {
      const o = S * 0.04, B = S - 2 * o, c = B / 8.4, cs = c * 1.4, cols = ['#e5533d', '#f2c14e', '#4fa3d9', '#5aa635', '#b06ad6'];
      g.lineWidth = 7; g.strokeRect(o, o, B, B); g.strokeRect(o + cs, o + cs, B - 2 * cs, B - 2 * cs);
      const n = 6, tl = (B - 2 * cs) / n; let ci = 0;
      for (let i = 0; i < n; i++) {
        const a0 = o + cs + i * tl;
        const tiles = [[a0, o, tl, cs, 'top'], [a0, o + B - cs, tl, cs, 'bot'], [o, a0, cs, tl, 'lft'], [o + B - cs, a0, cs, tl, 'rgt']];
        tiles.forEach(([x, y, w, h, side]) => {
          g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(x, y, w, h);
          g.fillStyle = cols[ci++ % 5]; const bw = 0.26;
          if (side === 'top') g.fillRect(x + 4, y + h * (1 - bw), w - 8, h * bw - 4); else if (side === 'bot') g.fillRect(x + 4, y + 4, w - 8, h * bw - 4);
          else if (side === 'lft') g.fillRect(x + w * (1 - bw), y + 4, w * bw - 4, h - 8); else g.fillRect(x + 4, y + 4, w * bw - 4, h - 8);
        });
      }
      g.fillStyle = '#fff';
      [[o, o], [o + B - cs, o], [o, o + B - cs], [o + B - cs, o + B - cs]].forEach(([x, y]) => { g.lineWidth = 6; g.strokeRect(x + 10, y + 10, cs - 20, cs - 20); });
      g.save(); g.translate(S / 2, S / 2); g.rotate(-Math.PI / 4); g.textAlign = 'center'; g.textBaseline = 'middle';
      try { g.fontStretch = 'condensed'; } catch (e) { /* older canvas */ }
      g.font = `800 ${Math.round(S * 0.2)}px "Archivo", Arial, sans-serif`; g.fillText('OCS', 0, 0); g.restore();
    }, 51);
    SHAPE.board.tex = new THREE.CanvasTexture(SHAPE.board.cv); SHAPE.board.tex.colorSpace = THREE.SRGBColorSpace; SHAPE.board.tex.generateMipmaps = false; SHAPE.board.tex.minFilter = THREE.LinearFilter;
  }
  function makeShapes() {
    makeBoard();
    SHAPE.tangram = sampleShape((g, S) => {
      const P7 = [[[0, 4], [4, 4], [2, 2]], [[0, 0], [0, 4], [2, 2]], [[4, 0], [4, 2], [2, 0]], [[0, 0], [2, 0], [1, 1]], [[1, 1], [2, 0], [3, 1], [2, 2]], [[2, 2], [3, 1], [3, 3]], [[3, 1], [4, 2], [4, 4], [3, 3]]];
      const k = S * 0.82 / 4, o = S * 0.09;
      P7.forEach(poly => { const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length; g.beginPath(); poly.forEach(([x, y], j) => { const X = o + (cx + (x - cx) * 0.93) * k, Y = o + (cy + (y - cy) * 0.93) * k; j ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.fill(); });
    }, 52);
    SHAPE.phone = sampleShape((g, S) => {
      const w = S * 0.46, h = S * 0.88, x = (S - w) / 2, y = (S - h) / 2, bz = S * 0.035;
      rr(g, x, y, w, h, S * 0.08); g.fill();
      g.globalCompositeOperation = 'destination-out';
      const sx = x + bz, sy = y + bz * 2.2, sw = w - 2 * bz, sh = h - bz * 3.6; rr(g, sx, sy, sw, sh, S * 0.05); g.fill();
      g.globalCompositeOperation = 'source-over';
      const ix = sx + sw * 0.1, iw = sw * 0.8; let cy = sy + sh * 0.07;
      g.fillRect(ix, cy, iw * 0.5, sh * 0.05); cy += sh * 0.1;
      rr(g, ix, cy, iw, sh * 0.28, S * 0.02); g.fill(); cy += sh * 0.33;
      [1, 0.82, 0.92, 0.6].forEach(f => { g.fillRect(ix, cy, iw * f, sh * 0.035); cy += sh * 0.07; });
      cy += sh * 0.03; rr(g, ix, cy, iw, sh * 0.1, S * 0.02); g.fill();
    }, 53);
    // DSP: a globe, since the session was online for anyone anywhere. Lines of latitude and longitude are cut out of a solid disc
    SHAPE.globe = sampleShape((g, S) => {
      const R = S * 0.42; g.save(); g.translate(S / 2, S / 2);
      g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = 'destination-out'; g.lineWidth = S * 0.018;
      for (let i = -2; i <= 2; i++) { const yy = i * R * 0.36, rx = Math.sqrt(Math.max(0, R * R - yy * yy)); g.beginPath(); g.ellipse(0, yy, rx, rx * 0.16, 0, 0, Math.PI * 2); g.stroke(); }
      for (let i = 1; i <= 3; i++) { g.beginPath(); g.ellipse(0, 0, R * i / 4, R, 0, 0, Math.PI * 2); g.stroke(); }
      g.globalCompositeOperation = 'source-over'; g.restore();
    }, 57);
    // Code2Create: the cherry blossom from its logo, five notched petals round an open centre
    SHAPE.blossom = sampleShape((g, S) => {
      g.save(); g.translate(S / 2, S / 2);
      for (let i = 0; i < 5; i++) {
        g.save(); g.rotate(i * Math.PI * 2 / 5);
        const L = S * 0.4, Wd = S * 0.17;
        g.beginPath(); g.moveTo(0, -S * 0.05);
        g.bezierCurveTo(Wd, -L * 0.3, Wd * 1.05, -L * 0.85, Wd * 0.32, -L);
        g.lineTo(0, -L * 0.86); g.lineTo(-Wd * 0.32, -L);
        g.bezierCurveTo(-Wd * 1.05, -L * 0.85, -Wd, -L * 0.3, 0, -S * 0.05); g.fill();
        g.restore();
      }
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, S * 0.075, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = 'source-over';
      g.restore();
    }, 55);
    // z0d1ak: the sea turtle from its logo, seen from above, shell plates cut out of the shell
    SHAPE.turtle = sampleShape((g, S) => {
      g.save(); g.translate(S / 2, S * 0.53);
      const el = (x, y, rx, ry, a) => { g.beginPath(); g.ellipse(x, y, rx, ry, a || 0, 0, Math.PI * 2); g.fill(); };
      el(0, -S * 0.36, S * 0.075, S * 0.09);                                        // head
      el(-S * 0.25, -S * 0.15, S * 0.15, S * 0.055, 0.6); el(S * 0.25, -S * 0.15, S * 0.15, S * 0.055, -0.6);   // front flippers
      el(-S * 0.17, S * 0.23, S * 0.09, S * 0.045, -0.7); el(S * 0.17, S * 0.23, S * 0.09, S * 0.045, 0.7);       // back flippers
      g.beginPath(); g.moveTo(-S * 0.025, S * 0.27); g.lineTo(0, S * 0.36); g.lineTo(S * 0.025, S * 0.27); g.fill();  // tail
      el(0, 0, S * 0.21, S * 0.27);                                                  // shell
      g.globalCompositeOperation = 'destination-out'; g.lineWidth = S * 0.016; g.lineJoin = 'round';
      // a centre plate and six seams out to the rim
      const hr = S * 0.075, V = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; V.push([Math.cos(a) * hr, Math.sin(a) * hr * 1.2]); }
      g.beginPath(); V.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke();
      V.forEach(([x, y]) => { const k = 1 / Math.hypot(x / (S * 0.18), y / (S * 0.24)); g.beginPath(); g.moveTo(x, y); g.lineTo(x * k, y * k); g.stroke(); });
      g.beginPath(); g.ellipse(0, 0, S * 0.18, S * 0.24, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(-S * 0.03, -S * 0.39, S * 0.012, 0, Math.PI * 2); g.arc(S * 0.03, -S * 0.39, S * 0.012, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = 'source-over'; g.restore();
    }, 56);
    makeType();
  }
  makeShapes();
  const SHAPEOBJ = [];
  TRN.forEach((X, i) => { if (X.shape) { const o = new THREE.Object3D(); scene.add(o); SHAPEOBJ[i] = o; } });

  // ---------- sets for each project ----------
  const PROPS = [];
  const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75, metalness: 0 }, o));
  const dummy = new THREE.Object3D();
  const CNT = f => Math.round(f * (LITE ? 0.45 : 1));
  function heartShape(sz) { const s = new THREE.Shape(); s.moveTo(0, -0.9 * sz); s.bezierCurveTo(-1.4 * sz, 0.1 * sz, -0.6 * sz, 1.1 * sz, 0, 0.45 * sz); s.bezierCurveTo(0.6 * sz, 1.1 * sz, 1.4 * sz, 0.1 * sz, 0, -0.9 * sz); return s; }
  function field(n, seed, box) { const q = rng(seed); return Array.from({ length: n }, () => ({ x: lerp(box[0], box[1], q()), y: lerp(box[2], box[3], q()), z: lerp(box[4], box[5], q()), a: q(), b: q(), c: q(), v: 0.4 + q() * 0.6 })); }

  // Instagram: hearts rising behind the screens
  {
    const n = CNT(34), geo = new THREE.ExtrudeGeometry(heartShape(0.28), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
    const im = new THREE.InstancedMesh(geo, std('#ed4956', { roughness: 0.45 }), n); const F = field(n, 3, [-13, 13, -8, 8, -15, -4]);
    G[1].add(im);
    PROPS[1] = { g: im, upd(t) { F.forEach((f, i) => { let y = f.y + t * 0.45 * f.v; y = ((y + 8) % 16 + 16) % 16 - 8; dummy.position.set(f.x + 0.4 * Math.sin(t * 0.6 + f.a * 9), y, f.z); dummy.rotation.set(0, Math.sin(t * 0.5 + f.b * 6) * 0.6, Math.sin(t * 0.4 + f.c * 6) * 0.2); dummy.scale.setScalar((0.7 + f.v * 0.6) * Math.max(0.001, smooth(-8, -6.8, y) * (1 - smooth(6.8, 8, y)))); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); im.instanceMatrix.needsUpdate = true; } };
  }
  // Code2Create: petals falling and paper lanterns
  {
    const ps = new THREE.Shape(); ps.moveTo(0, -0.5); ps.quadraticCurveTo(0.45, -0.1, 0.22, 0.42); ps.lineTo(0, 0.3); ps.lineTo(-0.22, 0.42); ps.quadraticCurveTo(-0.45, -0.1, 0, -0.5);
    const n = CNT(240), im = new THREE.InstancedMesh(new THREE.ShapeGeometry(ps, 6), std('#f0a3c0', { side: THREE.DoubleSide, roughness: 0.8 }), n);
    const pinks = ['#e38aab', '#f4b8cd', '#b44e75', '#f7c9d8'].map(c => new THREE.Color(c));
    const F = field(n, 5, [-15, 15, -9, 9, -16, -3]); F.forEach((f, i) => im.setColorAt(i, pinks[i % 4]));
    const lan = new THREE.Group(); const body = new THREE.CylinderGeometry(0.36, 0.36, 0.62, 24, 1, true), cap = new THREE.CylinderGeometry(0.24, 0.3, 0.1, 20);
    const paper = std('#f1a15a', { emissive: '#b5501c', emissiveIntensity: 0.6, side: THREE.DoubleSide, roughness: 0.9 }), wood = std('#2a1712');
    const L = [];
    const nl = LITE ? 5 : 7;
    for (let i = 0; i < nl; i++) {
      const g = new THREE.Group(); const b = new THREE.Mesh(body, paper); const c1 = new THREE.Mesh(cap, wood); c1.position.y = 0.36; const c2 = c1.clone(); c2.position.y = -0.36; c2.rotation.x = Math.PI;
      const str = new THREE.Mesh(new THREE.BoxGeometry(0.015, 2.4, 0.015), wood); str.position.y = 1.6;
      g.add(b, c1, c2, str); const x = lerp(-11, 11, i / (nl - 1)); g.position.set(x, 4.4 + Math.cos(i * 1.9) * 1.1, -6.5 - (i % 3) * 2.3);
      g.userData = { y: g.position.y, ph: i * 1.3 }; lan.add(g); L.push(g);
    }
    const grp = new THREE.Group(); grp.add(im, lan); G[2].add(grp);
    PROPS[2] = { g: grp, gust: -99, upd(t) {
      const gw = t > this.gust ? Math.exp(-(t - this.gust) * 0.9) * Math.min(1, (t - this.gust) * 4) : 0;
      F.forEach((f, i) => { let y = f.y - t * 0.55 * f.v; y = ((y + 9) % 18 + 18) % 18 - 9; dummy.position.set(f.x + Math.sin(t * 0.5 + f.a * 10) * 0.8 + gw * (5 + 4 * f.b), y + gw * 1.5 * (f.c - 0.3), f.z); dummy.rotation.set(t * 0.7 * f.b + f.a * 6, t * 0.5 * f.c + f.b * 6, Math.sin(t * 0.8 + f.c * 6)); dummy.scale.setScalar((0.32 + 0.22 * f.v) * Math.max(0.001, smooth(-9, -7.8, y) * (1 - smooth(7.8, 9, y)))); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
      im.instanceMatrix.needsUpdate = true;
      L.forEach(g => { const ph = g.userData.ph; g.position.y = g.userData.y + 0.14 * Math.sin(t * 0.45 + ph); g.rotation.z = 0.05 * Math.sin(t * 0.38 + ph); g.rotation.y = t * 0.15 + ph; });
    } };
  }
  // z0d1ak: bubbles, a school of fish and the sand floor
  {
    const n = CNT(130), bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), std('#cdeef8', { roughness: 0.08, transparent: true, opacity: 0.42, depthWrite: false }), n);
    const F = field(n, 9, [-14, 14, -9, 9, -15, -3.5]);
    const fs = new THREE.Shape(); fs.moveTo(0.55, 0); fs.quadraticCurveTo(0.25, 0.26, -0.3, 0.08); fs.lineTo(-0.62, 0.24); fs.lineTo(-0.54, 0); fs.lineTo(-0.62, -0.24); fs.lineTo(-0.3, -0.08); fs.quadraticCurveTo(0.25, -0.26, 0.55, 0);
    const nf = CNT(44), fish = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(fs, { depth: 0.08, bevelEnabled: false }), std('#ffffff', { roughness: 0.5 }), nf);
    const fc = ['#2395C7', '#D6D1C6', '#87C9E7', '#005A7D'].map(c => new THREE.Color(c)); const q = rng(21);
    const FF = Array.from({ length: nf }, (_, i) => ({ a: q() * 6.28, R: 7 + q() * 6, y: -2 + q() * 6, w: 0.12 + q() * 0.06, s: 0.5 + q() * 0.6 }));
    FF.forEach((f, i) => fish.setColorAt(i, fc[i % 4]));
    const sg = new THREE.PlaneGeometry(70, 46, 70, 46); const pa = sg.attributes.position; const qq = rng(4);
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, 0.35 * Math.sin(x * 0.6) * Math.cos(y * 0.5) + 0.12 * qq()); }
    sg.computeVertexNormals();
    const sand = new THREE.Mesh(sg, std('#c9c2b2', { roughness: 1, transparent: true })); sand.rotation.x = -Math.PI / 2; sand.position.set(0, -6, -14);
    const grp = new THREE.Group(); grp.add(bub, fish, sand); G[3].add(grp);
    PROPS[3] = { g: grp, floor: sand, upd(t) {
      F.forEach((f, i) => { let y = f.y + t * 0.7 * f.v; y = ((y + 9) % 18 + 18) % 18 - 9; dummy.position.set(f.x + 0.3 * Math.sin(t * 1.3 + f.a * 9), y, f.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar((0.04 + 0.13 * f.b) * Math.max(0.001, smooth(-9, -7.8, y) * (1 - smooth(7.8, 9, y)))); dummy.updateMatrix(); bub.setMatrixAt(i, dummy.matrix); });
      bub.instanceMatrix.needsUpdate = true;
      // each fish faces the way it swims: along the tangent of its loop
      FF.forEach((f, i) => { const a = f.a + t * f.w; dummy.position.set(Math.cos(a) * f.R, f.y + 0.35 * Math.sin(t * 0.8 + i), -10 + Math.sin(a) * f.R * 0.35); const vx = -Math.sin(a), vz = Math.cos(a) * 0.35; dummy.rotation.set(0, Math.atan2(-vz, vx), 0.08 * Math.sin(t * 3 + i)); dummy.scale.setScalar(f.s); dummy.updateMatrix(); fish.setMatrixAt(i, dummy.matrix); });
      fish.instanceMatrix.needsUpdate = true;
    } };
  }
  // OCS: a game board under the screens, tiles stepping, two dice
  {
    const grp = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(26, 0.5, 15), std('#2f2924', { roughness: 0.9 })); grp.add(board);
    const cols = ['#e5533d', '#f2c14e', '#4fa3d9', '#5aa635', '#b06ad6'].map(c => new THREE.Color(c));
    const spots = []; const W2 = 12, D2 = 6.6, st = 1.2;
    for (let x = -W2; x <= W2 + 1e-6; x += st) { spots.push([x, -D2]); }
    for (let z = -D2 + st; z <= D2 - st + 1e-6; z += st) { spots.push([W2, z]); }
    for (let x = W2; x >= -W2 - 1e-6; x -= st) { spots.push([x, D2]); }
    for (let z = D2 - st; z >= -D2 + st - 1e-6; z -= st) { spots.push([-W2, z]); }
    const tiles = new THREE.InstancedMesh(new RoundedBoxGeometry(1.02, 0.2, 1.02, 2, 0.06), std('#ffffff', { roughness: 0.6 }), spots.length);
    spots.forEach((p, i) => tiles.setColorAt(i, cols[i % 5])); grp.add(tiles);
    const pip = n => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1d1a17'; const P = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]], 5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] }[n]; P.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return std('#ffffff', { map: t, roughness: 0.4 }); };
    const dm = [1, 6, 2, 5, 3, 4].map(pip); const dice = [];
    for (let i = 0; i < 2; i++) { const d = new THREE.Mesh(new RoundedBoxGeometry(1.3, 1.3, 1.3, 4, 0.18), dm); d.position.set(i ? 7.5 : -8, 3.5, -3.5); dice.push(d); grp.add(d); }
    G[4].add(grp);
    PROPS[4] = { g: grp, floor: grp, dice, dm, held: null, roll: null, upd(t) {
      spots.forEach((p, i) => { const w = Math.max(0, Math.sin(t * 1.6 - i * 0.32)); dummy.position.set(p[0], 0.35 + 0.35 * Math.pow(w, 12), p[1]); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); tiles.setMatrixAt(i, dummy.matrix); });
      tiles.instanceMatrix.needsUpdate = true;
      dice.forEach((d, i) => {
        const home = d.userData.home || (d.userData.home = d.position.clone());
        if (i === 0 && this.held) { d.position.copy(this.held); d.rotation.x += 0.02; return; }
        if (i === 0 && this.roll) {
          const k = clamp((t - this.roll.t0) / 1.4), e = 1 - Math.pow(1 - k, 3);
          d.position.lerpVectors(this.roll.from, home, e); d.position.y += Math.sin(k * Math.PI) * 3.2 * (1 - k * 0.4) + Math.abs(Math.sin(k * Math.PI * 3)) * 0.6 * (1 - k);
          d.rotation.set(this.roll.r0.x + this.roll.spin.x * e, this.roll.r0.y + this.roll.spin.y * e, this.roll.r0.z + this.roll.spin.z * e);
          if (k >= 1) this.roll = null; return;
        }
        d.rotation.set(t * (0.31 + i * 0.07) + i, t * (0.23 + i * 0.05), t * 0.17); d.position.set(home.x, home.y + 0.3 * Math.sin(t * 0.7 + i * 2), home.z);
      });
    } };
  }
  // OCS Design: the seven tangram pieces come together behind the screens
  {
    const P7 = [[[0, 4], [4, 4], [2, 2]], [[0, 0], [0, 4], [2, 2]], [[4, 0], [4, 2], [2, 0]], [[0, 0], [2, 0], [1, 1]], [[1, 1], [2, 0], [3, 1], [2, 2]], [[2, 2], [3, 1], [3, 3]], [[3, 1], [4, 2], [4, 4], [3, 3]]];
    const cols = ['#FF793E', '#F0A3C2', '#FFD82E', '#5AA635', '#ffb08a', '#f7d1e1', '#e05a2a'];
    const grp = new THREE.Group(); const tq = rng(31); const pieces = [];
    // soft, rounded pieces: each outline is pulled in by the bevel plus a hairline gap, its corners
    // are filleted, and the normals are smoothed across the bevel so the edges catch light like
    // moulded plastic instead of showing facets
    const DEP = 0.3, BS = 0.06, BT = 0.07, GAP = 0.03, FIL = 0.11;
    const exOpt = { depth: DEP, bevelEnabled: true, bevelThickness: BT, bevelSize: BS, bevelSegments: LITE ? 3 : 5, curveSegments: LITE ? 5 : 8 };
    function inset(poly, d) {
      const n = poly.length; let ar = 0; for (let j = 0; j < n; j++) { const [x0, y0] = poly[j], [x1, y1] = poly[(j + 1) % n]; ar += x0 * y1 - x1 * y0; }
      const sg = ar > 0 ? 1 : -1;
      const nrm = poly.map((p, j) => { const q = poly[(j + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [-dy / l * sg, dx / l * sg]; });
      return poly.map((p, j) => { const na = nrm[(j + n - 1) % n], nb = nrm[j], s = d / (1 + na[0] * nb[0] + na[1] * nb[1]); return [p[0] + (na[0] + nb[0]) * s, p[1] + (na[1] + nb[1]) * s]; });
    }
    function rounded(poly) {
      const n = poly.length, sh = new THREE.Shape();
      const cut = (a, b, r) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), t = Math.min(r, l * 0.3) / l; return [a[0] + dx * t, a[1] + dy * t]; };
      poly.forEach((v, j) => {
        const pv = poly[(j + n - 1) % n], nx = poly[(j + 1) % n], a = cut(v, pv, FIL), b = cut(v, nx, FIL);
        if (j === 0) sh.moveTo(a[0], a[1]); else sh.lineTo(a[0], a[1]);
        sh.quadraticCurveTo(v[0], v[1], b[0], b[1]);
      });
      sh.closePath(); return sh;
    }
    // smooth normals across shallow creases (bevel and fillet steps); the flat faces stay flat
    function creaseNormals(geo, ang) {
      const P = geo.attributes.position.array, nf = (P.length / 9) | 0, FN = new Float32Array(nf * 3), cap = new Uint8Array(nf), map = new Map(), c = Math.cos(ang);
      const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), key = o => Math.round(P[o] * 1e4) + ',' + Math.round(P[o + 1] * 1e4) + ',' + Math.round(P[o + 2] * 1e4);
      for (let f = 0; f < nf; f++) {
        const o = f * 9; A.fromArray(P, o); B.fromArray(P, o + 3).sub(A); D.fromArray(P, o + 6).sub(A); B.cross(D); const l = B.length() || 1; B.divideScalar(l);
        FN[f * 3] = B.x; FN[f * 3 + 1] = B.y; FN[f * 3 + 2] = B.z; cap[f] = Math.abs(B.z) > 0.999 ? 1 : 0;
        for (let v = 0; v < 3; v++) { const k = key(o + v * 3); let L = map.get(k); if (!L) map.set(k, L = []); L.push(f); }
      }
      const N = new Float32Array(P.length);
      for (let f = 0; f < nf; f++) for (let v = 0; v < 3; v++) {
        const o = f * 9 + v * 3; let x = 0, y = 0, z = 0;
        if (cap[f]) { x = FN[f * 3]; y = FN[f * 3 + 1]; z = FN[f * 3 + 2]; }
        else for (const g of map.get(key(o))) { const d = FN[f * 3] * FN[g * 3] + FN[f * 3 + 1] * FN[g * 3 + 1] + FN[f * 3 + 2] * FN[g * 3 + 2]; if (d > c) { x += FN[g * 3]; y += FN[g * 3 + 1]; z += FN[g * 3 + 2]; } }
        const l = Math.hypot(x, y, z) || 1; N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l;
      }
      geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    }
    P7.forEach((poly, i) => {
      const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
      const geo = new THREE.ExtrudeGeometry(rounded(inset(poly.map(([x, y]) => [x - cx, y - cy]), BS + GAP)), exOpt);
      geo.translate(0, 0, -DEP / 2); creaseNormals(geo, THREE.MathUtils.degToRad(70));
      const m = new THREE.Mesh(geo, std(cols[i], { roughness: 0.42 }));
      m.userData = { home: new THREE.Vector3(cx - 2, cy - 2, 0), from: new THREE.Vector3((tq() - 0.5) * 22, (tq() - 0.5) * 12, (tq() - 0.5) * 6), rf: new THREE.Euler((tq() - 0.5) * 4, (tq() - 0.5) * 4, (tq() - 0.5) * 6) };
      pieces.push(m); grp.add(m);
    });
    grp.position.set(0, 0.4, -9); grp.rotation.z = Math.PI / 4; grp.scale.setScalar(2.3);
    G[5].add(grp);
    PROPS[5] = { g: grp, tangram: true, a: 0, v: 0, lt: -9, upd(t, h, pin) {
      const aT = RM.matches ? 1 : smooth(0.15, 1, pin * 0.55 + h * 0.6);
      // follow the scroll target with a critically damped spring on real time, so the pieces glide
      // between wheel notches instead of stepping with them
      const dt = t - this.lt; this.lt = t;
      if (RM.matches || !(dt > 0) || dt > 0.25) { this.a = aT; this.v = 0; }
      else { const w = 6.5, x = this.a - aT, e = Math.exp(-w * dt), s = (this.v + w * x) * dt; this.v = (this.v - w * s) * e; this.a = aT + (x + s) * e; }
      const a = clamp(this.a), sw = RM.matches ? 0 : 1;
      grp.rotation.x = 0.07 * Math.sin(t * 0.21) * sw; grp.rotation.y = 0.1 * Math.sin(t * 0.17 + 1) * sw;
      pieces.forEach((m, i) => {
        const u = m.userData, k = smooth(i * 0.06, 0.58 + i * 0.06, a), f = 1 - k;
        m.position.lerpVectors(u.from, u.home, k);
        // a shallow arc toward the camera on the way in, then a slow breath once the square is made
        m.position.z += Math.sin(Math.PI * k) * 0.7 + Math.sin(t * 0.6 + i) * 0.25 * f + 0.045 * Math.sin(t * 0.8 + i * 1.7) * sw;
        m.rotation.set(u.rf.x * f + 0.025 * Math.sin(t * 0.5 + i) * sw, u.rf.y * f + 0.025 * Math.sin(t * 0.43 + i * 2.1) * sw, u.rf.z * f);
      });
    } };
  }
  // ACM Connect: a stone wall with the app's engravings pressed into it
  {
    const et = loader.load('../i/x-engravings.webp'); et.wrapS = et.wrapT = THREE.RepeatWrapping; et.repeat.set(3, 2.2);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(56, 34), std('#77746a', { roughness: 0.96, bumpMap: et, bumpScale: 7, transparent: true }));
    wall.position.set(0, 0, -6);
    G[6].add(wall);
    PROPS[6] = { g: wall, upd() {} };
  }
  // DSP: the wire mesh floor, and an engraved globe rising behind it (the session was online, for anyone anywhere)
  {
    const seg = LITE ? 30 : 48; const wu = { uTime: { value: 0 }, uCol: { value: new THREE.Color('#6f8197') }, uPulse: { value: new THREE.Vector3(0, 0, -99) } };
    const wm = new THREE.ShaderMaterial({ vertexShader: SH.wireVert, fragmentShader: SH.wireFrag, uniforms: wu, wireframe: true });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 60, seg, seg), wm); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -6, -16);
    const globe = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: SH.engVert, fragmentShader: SH.engFrag, uniforms: { uTime: wu.uTime, uCol: { value: new THREE.Color('#CECFCF') }, uA: { value: 0.5 }, uLines: { value: 64 } }, transparent: true, depthWrite: false }));
    globe.position.set(0, 8, -40); globe.scale.setScalar(26);
    const grp = new THREE.Group(); grp.add(floor, globe); G[7].add(grp);
    PROPS[7] = { g: grp, floor, globe, wu, upd(t) { wu.uTime.value = t; } };
  }
  // LOGS: article pages drifting up behind the e-reader
  {
    const c = document.createElement('canvas'); c.width = 170; c.height = 220; const g = c.getContext('2d');
    g.fillStyle = '#f3f1ee'; g.fillRect(0, 0, 170, 220); g.fillStyle = '#2b2b2b'; g.fillRect(16, 18, 110, 11); g.fillStyle = '#9a948f';
    for (let y = 44; y < 205; y += 11) g.fillRect(16, y, (y % 33 === 0 ? 90 : 138), 4);
    const t0 = new THREE.CanvasTexture(c); t0.colorSpace = THREE.SRGBColorSpace;
    const n = CNT(44), im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.85, 1.1), std('#ffffff', { map: t0, side: THREE.DoubleSide, roughness: 0.9 }), n);
    const F = field(n, 41, [-14, 14, -9, 9, -15, -4]); G[8].add(im);
    PROPS[8] = { g: im, flip: -99, upd(t) { const fw = t > this.flip ? Math.exp(-(t - this.flip) * 0.8) * Math.min(1, (t - this.flip) * 3) : 0; F.forEach((f, i) => { let y = f.y + t * 0.3 * f.v; y = ((y + 9) % 18 + 18) % 18 - 9; dummy.position.set(f.x + Math.sin(t * 0.3 + f.a * 9) * 0.6, y + fw * 2.5 * f.v, f.z); dummy.rotation.set(Math.sin(t * 0.4 + f.b * 6) * 0.5 + fw * 7 * f.c, t * 0.2 * (f.c - 0.5) + f.a * 6 + fw * 5 * f.b, Math.sin(t * 0.3 + f.c * 6) * 0.4); dummy.scale.setScalar((0.9 + f.v * 0.6) * Math.max(0.001, smooth(-9, -7.8, y) * (1 - smooth(7.8, 9, y)))); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); im.instanceMatrix.needsUpdate = true; } };
  }

  // ---------- print techniques from the reel, each used once where it means something ----------
  // emboss (end card), engraving (DSP globe, above), CRT (z0d1ak's screens power on), fisheye (the tunnel), thermal (the end card under the pointer)
  PU.uLens = { value: 0 }; PU.uAsp = { value: 1 }; PU.uHeat = { value: 0 };
  const CRTPL = [];
  PL.forEach(pl => { const on = TRN[pl.s - 1] && TRN[pl.s - 1].crt ? 1 : 0; pl.u.uCrt = { value: on }; pl.um.uCrt = { value: 0 }; if (on) CRTPL.push(pl); });
  // the end card: an ID card on a lanyard. The points (portrait and name) are the print on the card; the card, its strap and the clip are meshes.
  // The whole badge hangs from a pivot high up the strap and swings when the page scrolls or the pointer moves; the card twists on its clip.
  const okCol = (L, a, b) => new THREE.Color().setRGB(...ok2lin([L, a, b]));
  const okHex = (L, C, h) => { const r = THREE.MathUtils.degToRad(h); return '#' + okCol(L, C * Math.cos(r), C * Math.sin(r)).getHexString(THREE.SRGBColorSpace); };
  // a QR code for his LinkedIn address (29 x 29 modules, made with segno)
  const QR = { n: 29, hex: 'fe2c23fc17d6506eba64bb751b95dba567aec1240107faaaafe01d530082dff670e61bcda5bc5080eaf7328b7608b09868fd4f2d1ebd8b3a11f5bf5f5164afefddf6c9e6132a15570af856fb804fb463f9bf6b904a4311ba469fd5d1ecab6e9175fd042942dfec953e0' };
  const CARD = { box: null, frame: null, mesh: null, key: '', timer: 0, P0: new THREE.Vector3(), Pc: new THREE.Vector3(), zc: -0.175, th: 0, tv: 0, yaw: 0, yv: 0, lt: null, mx: null, holo: null, parts: [] };
  const BADGE = new THREE.Group(), HANG = new THREE.Group(), CARDG = new THREE.Group(), STRAPG = new THREE.Group();
  BADGE.add(HANG); HANG.add(CARDG); BADGE.add(STRAPG); G[LAST].add(BADGE); BADGE.visible = false;
  G[LAST].remove(TXT[LAST]); CARDG.add(TXT[LAST]);
  const cardMat = [
    LITE ? std(okCol(0.6, 0, 0), { roughness: 0.62 }) : new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.58, clearcoat: 0.45, clearcoatRoughness: 0.32 }),
    std(okCol(0.36, 0.002, -0.012), { roughness: 0.5 })
  ];
  cardMat[0].color.set(0xffffff);
  const metal = std(okCol(0.84, 0.001, -0.006), { metalness: 0.45, roughness: 0.3 });
  function boxBlur(a, w, h, r) {
    const t = new Float32Array(a.length), k = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) { const o = y * w; let s = a[o] * (r + 1); for (let i = 1; i <= r; i++) s += a[o + Math.min(w - 1, i)]; for (let x = 0; x < w; x++) { t[o + x] = s * k; s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = t[x] * (r + 1); for (let i = 1; i <= r; i++) s += t[Math.min(h - 1, i) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s * k; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
  }
  // where the card sits round the points, and where the clip and the top of the strap are. Called from layout.
  function cardPlace() {
    const SY = 10 * name.aspect, nb = name.box, tall = !!name.tall;
    const bx0 = (nb[0] - 0.5) * 10, bx1 = (nb[2] - 0.5) * 10, by0 = (nb[1] - 0.5) * SY, by1 = (nb[3] - 0.5) * SY, bw = bx1 - bx0, bh = by1 - by0;
    const m = (tall ? 0.06 : 0.045) * bw, top = (tall ? 0.15 : 0.27) * bh, bot = (tall ? 0.21 : 0.34) * bh;
    const b = { x0: bx0 - m, x1: bx1 + m, y0: by0 - bot, y1: by1 + top, bx0, bx1, by0, by1, m, top, bot, tall };
    b.sw = b.x1 - b.x0; b.sh = b.y1 - b.y0; b.cx = (b.x0 + b.x1) / 2;
    b.slotW = 0.11 * Math.min(b.sw, 11); b.slotH = b.slotW * 0.22; b.slotTop = b.y1 - Math.min(0.34, 0.2 * top);
    b.ringR = b.slotW * 0.3; b.ringY = b.slotTop - b.slotH * 0.5 + b.ringR;
    b.claspL = b.slotW * 0.62; b.swR = b.slotW * 0.14;
    b.swY = b.ringY + b.ringR + b.claspL + b.swR * 0.8;
    CARD.box = b;
    // the camera frames the card and its clip
    CARD.frame = { x0: b.x0, x1: b.x1, y0: b.y0, y1: b.swY + b.swR * 1.6 };
    CARD.Pc.set(b.cx, b.swY, CARD.zc);
    CARD.P0.set(b.cx, b.y1 + Math.max(14, b.sh * 1.7), CARD.zc - b.sh * 0.35);
    badgeRest();
  }
  function badgeRest() {
    BADGE.position.copy(CARD.P0); BADGE.rotation.set(0, 0, 0);
    HANG.position.copy(CARD.Pc).sub(CARD.P0); HANG.rotation.set(0, 0, 0);
    CARDG.position.copy(CARD.Pc).negate(); STRAPG.position.copy(CARD.P0).negate();
  }
  function rrPath(p, x, y, w, h, r, cw) {
    // rounded rectangle, counter-clockwise unless cw (holes go the other way round)
    if (!cw) { p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); }
    else { p.moveTo(x + r, y); p.quadraticCurveTo(x, y, x, y + r); p.lineTo(x, y + h - r); p.quadraticCurveTo(x, y + h, x + r, y + h); p.lineTo(x + w - r, y + h); p.quadraticCurveTo(x + w, y + h, x + w, y + h - r); p.lineTo(x + w, y + r); p.quadraticCurveTo(x + w, y, x + w - r, y); p.lineTo(x + r, y); }
  }
  const FAM = '"Archivo", "Arial Narrow", Arial, sans-serif';
  function label(g, s, x, y, px, col, align) {
    g.font = `600 ${px}px ${FAM}`; try { g.fontStretch = 'semi-condensed'; g.letterSpacing = (px * 0.14).toFixed(1) + 'px'; } catch (e) { /* older canvas */ }
    g.fillStyle = col; g.textAlign = align || 'left'; g.fillText(s.toUpperCase(), x, y);
    try { g.letterSpacing = '0px'; } catch (e) { /* older canvas */ }
  }
  function value(g, s, x, y, px, col, wt, align, maxW) {
    g.font = `${wt || 500} ${px}px ${FAM}`; try { g.fontStretch = 'normal'; } catch (e) { /* older canvas */ }
    g.fillStyle = col; g.textAlign = align || 'left';
    if (!maxW || g.measureText(s).width <= maxW) { g.fillText(s, x, y); return 1; }
    // wrap at commas onto a second line
    const parts = s.split(', '); let a = '', i = 0;
    for (; i < parts.length; i++) { const t = a ? a + ', ' + parts[i] : parts[i]; if (g.measureText(t + ',').width > maxW && a) break; a = t; }
    g.fillText(a + (i < parts.length ? ',' : ''), x, y); if (i < parts.length) g.fillText(parts.slice(i).join(', '), x, y + px * 1.25); return 2;
  }
  function buildCard() {
    CARD.timer = 0;
    const src = nameCanvas, b = CARD.box; if (!src || !b) return;
    const { x0, x1, y0, y1, sw, sh, tall } = b, f = name.face, SY = 10 * name.aspect;
    let TW = LITE ? 1024 : 1600, TH = Math.round(TW * sh / sw);
    if (TH > 2048) { TW = Math.round(TW * 2048 / TH); TH = 2048; }
    const U = TW / sw, px = x => (x - x0) * U, py = y => (y1 - y) * U;
    const C = { base: okHex(0.25, 0.012, 285), band: okHex(0.31, 0.014, 285), lab: okHex(0.7, 0.012, 285), val: okHex(0.95, 0.006, 285), line: 'rgb(255 255 255 / 0.12)', pink: '#ff5c8a', ink: okHex(0.2, 0.02, 10), gold: okHex(0.8, 0.09, 85), goldD: okHex(0.6, 0.08, 80), blue: okHex(0.66, 0.17, 245) };
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const g = cv.getContext('2d', { willReadFrequently: true });
    // height map, drawn alongside: white is raised, black pressed in
    const hv = document.createElement('canvas'); hv.width = TW; hv.height = TH; const hg = hv.getContext('2d', { willReadFrequently: true });
    hg.fillStyle = '#808080'; hg.fillRect(0, 0, TW, TH);
    g.fillStyle = C.base; g.fillRect(0, 0, TW, TH);
    // header: a lighter surface for depth, then a thin foil line under it
    const hb = py(b.by1 + b.top * 0.1);
    g.fillStyle = C.band; g.fillRect(0, 0, TW, hb);
    g.fillStyle = C.line; g.fillRect(0, hb, TW, Math.max(1, U * 0.012));
    hg.fillStyle = '#909090'; hg.fillRect(0, 0, TW, hb);
    const L = px(x0 + b.m), R = px(x1 - b.m);
    // the slot for the clip, with a darker ring pressed round it
    const sx = px(b.cx - b.slotW / 2), sy = py(b.slotTop), sW = b.slotW * U, sH = b.slotH * U;
    g.fillStyle = C.base; rr(g, sx - sH * 0.35, sy - sH * 0.35, sW + sH * 0.7, sH * 1.7, sH * 0.6); g.fill();
    hg.fillStyle = '#5a5a5a'; rr(hg, sx - sH * 0.35, sy - sH * 0.35, sW + sH * 0.7, sH * 1.7, sH * 0.6); hg.fill();
    // header row: the chapter on the left, the access tag on the right
    const wm = (tall ? 0.27 : 0.19) * b.top * U, tagPx = (tall ? 0.135 : 0.105) * b.top * U;
    const rowY = tall ? py(b.slotTop - b.slotH - 0.14) + wm * 0.75 : py(b.y1 - b.top * 0.5);
    g.textBaseline = 'middle';
    g.font = `850 ${wm}px ${FAM}`; try { g.fontStretch = 'condensed'; } catch (e) { /* older canvas */ }
    g.fillStyle = C.val; g.textAlign = 'left'; g.fillText('ACM-VIT', L, rowY - wm * 0.18);
    const wmW = g.measureText('ACM-VIT').width;
    hg.font = g.font; hg.textBaseline = 'middle'; hg.textAlign = 'left'; hg.fillStyle = '#c0c0c0'; hg.fillText('ACM-VIT', L, rowY - wm * 0.18);
    label(g, 'Design team', L, rowY + wm * 0.55, tagPx * 0.92, C.lab);
    g.font = `700 ${tagPx}px ${FAM}`; try { g.fontStretch = 'semi-condensed'; g.letterSpacing = (tagPx * 0.12).toFixed(1) + 'px'; } catch (e) { /* older canvas */ }
    const tag = 'Access: all areas'.toUpperCase(), tw = g.measureText(tag).width, tp = tagPx * 0.7, tH = tagPx * 1.9, tX = R - tw - 2 * tp;
    g.fillStyle = C.pink; rr(g, tX, rowY - tH / 2, tw + 2 * tp, tH, tagPx * 0.22); g.fill();
    hg.fillStyle = '#a8a8a8'; rr(hg, tX, rowY - tH / 2, tw + 2 * tp, tH, tagPx * 0.22); hg.fill();
    g.fillStyle = C.ink; g.textAlign = 'left'; g.fillText(tag, tX + tp, rowY + tagPx * 0.04);
    try { g.letterSpacing = '0px'; } catch (e) { /* older canvas */ }
    // the photo: crop marks round it and a plate pressed into the card
    let fr = null;
    if (f) {
      fr = [px((f[0] - 0.5) * 10), py((f[3] - 0.5) * SY), px((f[2] - 0.5) * 10), py((f[1] - 0.5) * SY)];
      const pp = (fr[2] - fr[0]) * 0.035, cl = (fr[2] - fr[0]) * 0.08, lw = Math.max(1.5, U * 0.016);
      g.strokeStyle = C.lab; g.lineWidth = lw; g.beginPath();
      for (const [cx0, cy0, dx, dy] of [[fr[0] - pp, fr[1] - pp, 1, 1], [fr[2] + pp, fr[1] - pp, -1, 1], [fr[2] + pp, fr[3] + pp, -1, -1], [fr[0] - pp, fr[3] + pp, 1, -1]]) { g.moveTo(cx0, cy0 + dy * cl); g.lineTo(cx0, cy0); g.lineTo(cx0 + dx * cl, cy0); }
      g.stroke();
      hg.fillStyle = '#585858'; rr(hg, fr[0] - pp * 0.5, fr[1] - pp * 0.5, fr[2] - fr[0] + pp, fr[3] - fr[1] + pp, pp * 0.4); hg.fill();
    }
    // the name, pressed into the card under the printed points
    const nm = document.createElement('canvas'); nm.width = TW; nm.height = TH; const ng = nm.getContext('2d');
    ng.fillStyle = '#fff'; ng.fillRect(0, 0, TW, TH); ng.globalCompositeOperation = 'difference'; ng.drawImage(src, px(-5), py(SY / 2), 10 * U, SY * U); ng.globalCompositeOperation = 'source-over';
    if (fr) ng.fillRect(fr[0] - 4, fr[1] - 4, fr[2] - fr[0] + 8, fr[3] - fr[1] + 8);
    hg.globalAlpha = 0.6; hg.globalCompositeOperation = 'multiply'; hg.drawImage(nm, 0, 0); hg.globalCompositeOperation = 'source-over'; hg.globalAlpha = 1;
    // footer: chip, fields, and on wide cards a QR code to his LinkedIn
    const fTop = py(b.by0 - b.bot * 0.2), fBot = py(y0 + b.bot * 0.12), fh = fBot - fTop;
    g.fillStyle = C.line; g.fillRect(L, py(b.by0 - b.bot * 0.11), R - L, Math.max(1, U * 0.012));
    const chH = fh * (tall ? 0.5 : 0.56), chW = chH * 1.3, chX = L, chY = tall ? fTop + (fh - chH) / 2 - fh * 0.08 : fTop + fh * 0.1;
    { const gr = g.createLinearGradient(chX, chY, chX + chW, chY + chH); gr.addColorStop(0, C.gold); gr.addColorStop(1, C.goldD); g.fillStyle = gr; rr(g, chX, chY, chW, chH, chH * 0.16); g.fill();
      g.strokeStyle = 'rgb(0 0 0 / 0.28)'; g.lineWidth = Math.max(1, chH * 0.035); g.beginPath();
      g.moveTo(chX + chW * 0.33, chY); g.lineTo(chX + chW * 0.33, chY + chH); g.moveTo(chX + chW * 0.67, chY); g.lineTo(chX + chW * 0.67, chY + chH);
      g.moveTo(chX, chY + chH * 0.5); g.lineTo(chX + chW * 0.33, chY + chH * 0.5); g.moveTo(chX + chW * 0.67, chY + chH * 0.5); g.lineTo(chX + chW, chY + chH * 0.5);
      g.moveTo(chX + chW * 0.33, chY + chH * 0.3); g.lineTo(chX + chW * 0.67, chY + chH * 0.3); g.moveTo(chX + chW * 0.33, chY + chH * 0.7); g.lineTo(chX + chW * 0.67, chY + chH * 0.7);
      g.stroke();
      hg.fillStyle = '#b8b8b8'; rr(hg, chX, chY, chW, chH, chH * 0.16); hg.fill(); }
    const fl = fh * (tall ? 0.15 : 0.11), fv = fh * (tall ? 0.22 : 0.155);
    const fx0 = chX + chW + fh * (tall ? 0.28 : 0.3);
    g.textBaseline = 'alphabetic';
    if (tall) {
      const rows = [['Role', 'Designer, ACM-VIT'], ['Based', 'VIT Vellore']];
      rows.forEach((r, i) => { const yy = fTop + fh * (0.24 + i * 0.46); label(g, r[0], fx0, yy, fl, C.lab); value(g, r[1], fx0, yy + fv * 1.15, fv, C.val, 600); });
    } else {
      const ly = fTop + fh * 0.22, qY = ly + fl * 0.55, qs = fBot - qY, qX = R - qs;
      const cols = [['Role', 'Designer, ACM-VIT', 0.27], ['Based', 'VIT Vellore', 0.2], ['Work', 'Code2Create, z0d1ak, OCS, ACM Connect, DSP, LOGS', 0.53]];
      const span = qX - fh * 0.32 - fx0; let xx = fx0;
      cols.forEach(c => { label(g, c[0], xx, ly, fl, C.lab); value(g, c[1], xx, ly + fv * 1.3, fv, C.val, 600, 'left', span * c[2] - fh * 0.15); xx += span * c[2]; });
      // the QR code: dark modules on a light tile, with its quiet zone
      g.fillStyle = okHex(0.96, 0.004, 285); rr(g, qX, qY, qs, qs, qs * 0.06); g.fill();
      const n = QR.n, mod = qs / (n + 4); g.fillStyle = C.ink;
      const bits = QR.hex.split('').map(h => parseInt(h, 16).toString(2).padStart(4, '0')).join('');
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (bits[r * n + c] === '1') g.fillRect(Math.floor(qX + (c + 2) * mod), Math.floor(qY + (r + 2) * mod), Math.ceil(mod), Math.ceil(mod));
      label(g, 'LinkedIn', R, ly, fl, C.lab, 'right');
    }
    // the card's height map becomes a normal map, so the pressed and raised parts catch the light
    const n = TW * TH, hgt = new Float32Array(n), d = hg.getImageData(0, 0, TW, TH).data;
    for (let i = 0; i < n; i++) hgt[i] = d[i * 4] / 255;
    const r1 = Math.max(1, Math.round(TW * 0.0016)); boxBlur(hgt, TW, TH, r1); boxBlur(hgt, TW, TH, r1);
    const q = rng(77); for (let i = 0; i < n; i++) hgt[i] += 0.035 * q();
    const S = 2.6 * r1, nc = document.createElement('canvas'); nc.width = TW; nc.height = TH; const nctx = nc.getContext('2d'), img = nctx.createImageData(TW, TH), o = img.data;
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
      const i = y * TW + x;
      const nx = -(hgt[y * TW + Math.min(TW - 1, x + 1)] - hgt[y * TW + Math.max(0, x - 1)]) * 0.5 * S;
      const ny = -(hgt[Math.max(0, y - 1) * TW + x] - hgt[Math.min(TH - 1, y + 1) * TW + x]) * 0.5 * S;
      const l = 1 / Math.hypot(nx, ny, 1);
      o[i * 4] = (nx * l * 0.5 + 0.5) * 255; o[i * 4 + 1] = (ny * l * 0.5 + 0.5) * 255; o[i * 4 + 2] = (l * 0.5 + 0.5) * 255; o[i * 4 + 3] = 255;
    }
    nctx.putImageData(img, 0, 0);
    const an = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const ctex = new THREE.CanvasTexture(cv); ctex.colorSpace = THREE.SRGBColorSpace; ctex.anisotropy = an;
    const ntex = new THREE.CanvasTexture(nc); ntex.anisotropy = an;
    // the card: a rounded rectangle with the slot cut through, thick enough for its edge to catch the light
    const Rr = Math.min(sw, sh) * 0.05, shp = new THREE.Shape(); rrPath(shp, x0, y0, sw, sh, Rr);
    const hole = new THREE.Path(); rrPath(hole, b.cx - b.slotW / 2, b.slotTop - b.slotH, b.slotW, b.slotH, b.slotH * 0.3, true); shp.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shp, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 6 });
    const pa = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pa.count; i++) uv.setXY(i, (pa.getX(i) - x0) / sw, (pa.getY(i) - y0) / sh);
    // the holographic seal on the photo's corner and the foil line under the header: a rainbow that slides as the card turns
    const mk = document.createElement('canvas'), MW = 512, MH = Math.round(512 * sh / sw); mk.width = MW; mk.height = MH; const mg = mk.getContext('2d');
    mg.fillStyle = '#000'; mg.fillRect(0, 0, MW, MH); mg.fillStyle = '#fff';
    const ms = MW / TW;
    mg.fillRect(0, hb * ms, MW, Math.max(1.5, U * 0.03 * ms));
    if (fr) {
      const sr = (fr[2] - fr[0]) * (tall ? 0.15 : 0.17) * ms, scx = fr[2] * ms, scy = fr[3] * ms;
      mg.beginPath(); mg.arc(scx, scy, sr, 0, Math.PI * 2); mg.fill();
      mg.fillStyle = '#3a3a3a'; mg.font = `850 ${sr * 0.8}px ${FAM}`; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText('VT', scx, scy + sr * 0.04);
      mg.strokeStyle = '#3a3a3a'; mg.lineWidth = Math.max(1, sr * 0.05); mg.beginPath(); mg.arc(scx, scy, sr * 0.8, 0, Math.PI * 2); mg.stroke();
    }
    const rb = document.createElement('canvas'); rb.width = 256; rb.height = 2; const rg = rb.getContext('2d');
    for (let x = 0; x < 256; x++) { rg.fillStyle = okHex(0.84, 0.1, (x / 256) * 360 + 200); rg.fillRect(x, 0, 1, 2); }
    const rtex = new THREE.CanvasTexture(rb); rtex.colorSpace = THREE.SRGBColorSpace; rtex.wrapS = rtex.wrapT = THREE.RepeatWrapping; rtex.repeat.set(1.6, 1); rtex.center.set(0.5, 0.5); rtex.rotation = 0.7;
    const mtex = new THREE.CanvasTexture(mk);
    // the strap: woven ACM-VIT blue with the chapter's name along it, and pink edges
    const st = document.createElement('canvas'); st.width = 1024; st.height = 128; const sg = st.getContext('2d');
    sg.fillStyle = okHex(0.45, 0.16, 262); sg.fillRect(0, 0, 1024, 128);
    sg.fillStyle = C.pink; sg.fillRect(0, 6, 1024, 7); sg.fillRect(0, 115, 1024, 7);
    for (let y = 18; y < 110; y += 4) { sg.fillStyle = 'rgb(0 0 0 / 0.08)'; sg.fillRect(0, y, 1024, 1); }
    sg.font = `850 54px ${FAM}`; try { sg.fontStretch = 'condensed'; sg.letterSpacing = '6px'; } catch (e) { /* older canvas */ }
    sg.fillStyle = okHex(0.94, 0.01, 262); sg.textBaseline = 'middle'; sg.textAlign = 'center'; sg.fillText('ACM-VIT', 256, 66); sg.fillText('DESIGN', 768, 66);
    const stex = new THREE.CanvasTexture(st); stex.colorSpace = THREE.SRGBColorSpace; stex.wrapS = THREE.RepeatWrapping; stex.anisotropy = an;
    // throw the old badge away
    for (const m of CARD.parts) { m.parent && m.parent.remove(m); m.geometry.dispose(); if (m.userData.own) [].concat(m.material).forEach(mm => { for (const k of ['map', 'alphaMap']) if (mm[k]) mm[k].dispose(); mm.dispose(); }); }
    CARD.parts = [];
    for (const k of ['map', 'normalMap']) if (cardMat[0][k]) cardMat[0][k].dispose();
    cardMat[0].map = ctex; cardMat[0].normalMap = ntex; cardMat[0].normalScale.set(1, 1); cardMat[0].needsUpdate = true;
    const zc = CARD.zc, z0 = zc - 0.031;
    // the back of the card: its own face, so the spin shows a real back and not the front in a mirror
    { const g0 = geo.groups[0], half = g0.count / 2, zA = pa.getZ(g0.start), zB = pa.getZ(g0.start + half);
      const backFirst = zA < zB; geo.clearGroups();
      geo.addGroup(g0.start, half, backFirst ? 2 : 0); geo.addGroup(g0.start + half, half, backFirst ? 0 : 2);
      const gs = geo.attributes.position.count; geo.addGroup(g0.start + g0.count, gs - g0.count - g0.start, 1); }
    { const bc = document.createElement('canvas'), BW = 512, BH = Math.round(512 * sh / sw); bc.width = BW; bc.height = BH; const bg = bc.getContext('2d');
      bg.translate(BW, 0); bg.scale(-1, 1); // the back is seen from behind
      bg.fillStyle = C.base; bg.fillRect(0, 0, BW, BH);
      bg.fillStyle = okHex(0.16, 0.006, 285); bg.fillRect(0, BH * 0.1, BW, BH * 0.14);
      const u = BW / sw, fs = Math.min(BW * 0.045, BH * 0.06);
      bg.fillStyle = C.lab; bg.textAlign = 'left'; bg.textBaseline = 'alphabetic';
      bg.font = `600 ${fs * 0.8}px ${FAM}`; try { bg.letterSpacing = (fs * 0.1).toFixed(1) + 'px'; } catch (e) { /* older canvas */ }
      bg.fillText('IF FOUND, RETURN TO', b.m * u, BH * 0.4); try { bg.letterSpacing = '0px'; } catch (e) { /* older canvas */ }
      bg.fillStyle = C.val; bg.font = `700 ${fs * 1.3}px ${FAM}`; bg.fillText('Vaidant Tyagi', b.m * u, BH * 0.4 + fs * 1.7);
      bg.fillStyle = C.lab; bg.font = `500 ${fs}px ${FAM}`; bg.fillText('ACM-VIT design team, VIT Vellore', b.m * u, BH * 0.4 + fs * 3.1);
      bg.fillStyle = C.pink; bg.fillRect(b.m * u, BH * 0.82, BW - 2 * b.m * u, Math.max(2, BH * 0.012));
      if (cardMat[2]) { if (cardMat[2].map) cardMat[2].map.dispose(); } else cardMat[2] = std('#ffffff', { roughness: 0.6 });
      const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; cardMat[2].map = bt; cardMat[2].needsUpdate = true; }
    const card = new THREE.Mesh(geo, cardMat); card.position.z = z0; CARDG.add(card); CARD.parts.push(card); CARD.mesh = card;
    const holo = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: rtex, alphaMap: mtex, transparent: true, opacity: 0.9, depthWrite: false }));
    holo.position.set(b.cx, (y0 + y1) / 2, z0 + 0.0625 + 0.004); holo.userData.own = true; CARDG.add(holo); CARD.parts.push(holo); CARD.holo = rtex;
    // the clip: a ring through the slot, a clasp, and a swivel the strap is sewn round
    const ring = new THREE.Mesh(new THREE.TorusGeometry(b.ringR, b.slotH * 0.2, 8, 28), metal); ring.rotation.y = Math.PI / 2; ring.position.set(b.cx, b.ringY, zc); CARDG.add(ring); CARD.parts.push(ring);
    const clasp = new THREE.Mesh(new THREE.CapsuleGeometry(b.slotW * 0.085, b.claspL * 0.7, 4, 12), metal); clasp.position.set(b.cx, b.ringY + b.ringR + b.claspL * 0.45, zc); CARDG.add(clasp); CARD.parts.push(clasp);
    const sw0 = new THREE.Mesh(new THREE.TorusGeometry(b.swR, b.slotH * 0.22, 8, 24), metal); sw0.position.set(b.cx, b.swY, zc); STRAPG.add(sw0); CARD.parts.push(sw0);
    // two straps from the swivel up to the neck, out of the top of the frame
    const ws = Math.min(sw, 11) * 0.11, len = CARD.P0.y - b.swY;
    const smat = std('#ffffff', { map: stex, roughness: 0.85, side: THREE.DoubleSide }); smat.userData = {};
    for (const s of [-1, 1]) {
      const n = 28, pos = new Float32Array((n + 1) * 2 * 3), uvs = new Float32Array((n + 1) * 2 * 2), idx = [];
      const A = new THREE.Vector3(b.cx + s * ws * 0.3, b.swY + b.swR * 0.6, zc + s * 0.012), B = new THREE.Vector3(b.cx + s * Math.min(sw, 11) * 0.36, CARD.P0.y, CARD.P0.z + s * 0.05);
      const pt = new THREE.Vector3(), nx = new THREE.Vector3(), tg = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
      for (let i = 0; i <= n; i++) {
        const t = i / n; pt.lerpVectors(A, B, t); pt.x += s * Math.sin(t * Math.PI) * ws * 0.6; // a little belly in each strap
        tg.subVectors(B, A).normalize(); nx.crossVectors(tg, up).normalize();
        const tw = Math.sin(t * Math.PI) * 0.35 * s; // the strap turns a little on its way up
        nx.applyAxisAngle(tg, tw);
        const w2 = ws / 2 * (t < 0.04 ? 0.7 + t * 7.5 : 1);
        pos.set([pt.x - nx.x * w2, pt.y - nx.y * w2, pt.z - nx.z * w2, pt.x + nx.x * w2, pt.y + nx.y * w2, pt.z + nx.z * w2], i * 6);
        const u = t * len / (ws * 8); uvs.set([u, 0, u, 1], i * 4);
        if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sgeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); sgeo.setIndex(idx); sgeo.computeVertexNormals();
      const strap = new THREE.Mesh(sgeo, smat); strap.frustumCulled = false; strap.userData.own = s > 0; STRAPG.add(strap); CARD.parts.push(strap);
    }
    // the strap folded round the swivel
    const fold = new THREE.Mesh(new THREE.BoxGeometry(ws * 0.95, b.swR * 1.6, 0.03), smat); fold.position.set(b.cx, b.swY + b.swR * 1.5, zc); STRAPG.add(fold); CARD.parts.push(fold);
    scene.updateMatrixWorld(true);
  }
  // swing: a pendulum about the top of the strap, pushed by scrolling and by the pointer; the card turns on its clip toward the pointer
  function badge(dt) {
    if (!CARD.box) return;
    const key = (nameCanvas ? nameCanvas.width + 'x' + nameCanvas.height : '') + ':' + CARD.box.x0.toFixed(3) + CARD.box.y0.toFixed(3) + CARD.box.sh.toFixed(3);
    if (nameCanvas && (key !== CARD.key || nameCanvas !== CARD.src)) {
      CARD.key = key; CARD.src = nameCanvas; clearTimeout(CARD.timer);
      const go = () => { const run = () => { if (window.requestIdleCallback) requestIdleCallback(buildCard, { timeout: 1200 }); else buildCard(); }; if (document.fonts && document.fonts.ready) document.fonts.ready.then(run); else run(); };
      CARD.timer = setTimeout(go, CARD.mesh ? 250 : 600);
    }
    const pin = io(LAST, tl)[0];
    BADGE.visible = pin > 0.25 && !!CARD.mesh;
    const still = RM.matches;
    const vtl = CARD.lt == null || dt <= 0 ? 0 : (tl - CARD.lt) / dt; CARD.lt = tl;
    let mvx = 0; if (FINE && mouse.on) { if (CARD.mx != null && dt > 0) mvx = (mouse.x - CARD.mx) / W / dt; CARD.mx = mouse.x; } else CARD.mx = null;
    if (!BADGE.visible || still) { CARD.th = CARD.tv = CARD.yaw = CARD.yv = 0; }
    else {
      const h = Math.min(dt, 1 / 20), steps = 3;
      const drive = -Math.tanh(vtl * 0.8) * (FINE ? 0.45 : 0.28) + Math.tanh(mvx * 0.5) * 0.3 + Math.sin(T * 1.05) * 0.03;
      for (let i = 0; i < steps; i++) { const a = -9 * Math.sin(CARD.th) - 1.3 * CARD.tv + drive; CARD.tv += a * h / steps; CARD.th += CARD.tv * h / steps; }
      if (Math.abs(CARD.th) > 0.08) { CARD.th = Math.sign(CARD.th) * 0.08; CARD.tv *= -0.25; }
      // the card turns toward the pointer, and a little with the swing
      let ty = 0; if (FINE && mouse.on) { const sp = new THREE.Vector3(); CARDG.localToWorld(sp.set(CARD.box.cx, (CARD.box.y0 + CARD.box.y1) / 2, 0)); sp.project(camera); ty = clamp((mouse.x / W * 2 - 1 - sp.x) * 0.45, -0.32, 0.32); }
      ty += CARD.tv * 0.5;
      CARD.yv += ((ty - CARD.yaw) * 26 - CARD.yv * 5.5) * h; CARD.yaw += CARD.yv * h;
    }
    // scrolling spins it: the card turns one full time on its clip as it is lowered in, and lands face on
    const kin = still ? 1 : smooth(0, 0.95, pin), spin = still ? 0 : Math.PI * 2 * Math.pow(1 - kin, 1.6);
    BADGE.rotation.set(0, 0, CARD.th); HANG.rotation.set(clamp(-CARD.tv * 0.04, -0.03, 0.03), CARD.yaw + spin, 0);
    // it is lowered in on its strap as the end card arrives
    const k = still ? 1 : smooth(0, 0.95, pin), drop = (1 - k) * (1 - k) * CARD.box.sh * 0.9;
    // rubber band: pull past the end of the page and the card stretches down on its strap, then springs back on release
    const RB = CARD.rb || (CARD.rb = { raw: 0, v: 0, t: -9 });
    if (still || !BADGE.visible) { RB.raw = RB.v = 0; }
    else if (T - RB.t > 0.12) { const h = Math.min(dt, 1 / 30); for (let i = 0; i < 2; i++) { RB.v += (-70 * RB.raw - 9 * RB.v) * h / 2; RB.raw += RB.v * h / 2; } if (Math.abs(RB.raw) < 0.05 && Math.abs(RB.v) < 0.5) RB.raw = RB.v = 0; }
    const pull = RB.raw > 0 ? CARD.box.sh * 0.16 * (1 - Math.exp(-RB.raw / 260)) : RB.raw * CARD.box.sh * 0.0006;
    BADGE.position.set(CARD.P0.x, CARD.P0.y + drop - pull, CARD.P0.z);
    if (CARD.holo) CARD.holo.offset.x = CARD.yaw * 1.6 + CARD.th * 3;
    BADGE.updateMatrixWorld(true);
  }
  { // pulling past the bottom of the page (wheel or finger) feeds the rubber band
    const atEnd = () => window.scrollY >= document.documentElement.scrollHeight - innerHeight - 2;
    const feed = d => { if (!BADGE.visible || RM.matches) return; const RB = CARD.rb || (CARD.rb = { raw: 0, v: 0, t: -9 }); RB.raw = Math.min(900, RB.raw + d); RB.v = 0; RB.t = T; };
    window.addEventListener('wheel', e => { if (e.deltaY > 0 && atEnd()) feed(Math.min(80, e.deltaY) * 0.6); }, { passive: true });
    let ty = null; window.addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
    window.addEventListener('touchmove', e => { if (ty == null) return; const y = e.touches[0].clientY, d = ty - y; ty = y; if (d > 0 && atEnd()) feed(d); }, { passive: true });
    window.addEventListener('touchend', () => { ty = null; if (CARD.rb) CARD.rb.t = -9; }, { passive: true });
  }
  // the engraved globe sits in a free corner of the DSP frame, partly behind the screen
  const GLB = { key: '' };
  function placeGlobe() {
    const P = POSE[7], gm = PROPS[7] && PROPS[7].globe; if (!P || !P.pc || !gm) return;
    const A = P.pc[0], key = W + 'x' + H + ':' + A.d.toFixed(3); if (key === GLB.key) return; GLB.key = key;
    const th = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), zb = -40, D = A.target.z - C[7].z + A.d - zb, Hf = 2 * D * th, Wf = Hf * W / H;
    const [gx, gy, rf] = NARROW ? [0.76, 0.44, 0.15] : [0.27, 0.27, 0.25];
    gm.position.set((gx - P.reg.cx) * Wf, A.target.y - C[7].y - (gy - P.reg.cy) * Hf, zb);
    gm.scale.setScalar(2 * rf * Hf);
    gm.material.uniforms.uA.value = NARROW ? 0.32 : 0.5; gm.material.uniforms.uLines.value = NARROW ? 46 : 64;
  }
  function fx(dt, g, p) {
    PU.uAsp.value = W / H;
    // fisheye: a wide lens for the middle of the tunnel
    const X = g.type === 'move' ? TRN[g.from] : null;
    PU.uLens.value = X && X.lens && !RM.matches ? X.lens * smooth(0.12, 0.42, p) * (1 - smooth(0.62, 0.9, p)) : 0;
    // CRT: off for reduced motion
    for (const pl of CRTPL) pl.u.uCrt.value = RM.matches ? 0 : 1;
    // thermal: on the end card the pointer warms the ink it pushes aside
    const heat = FINE && !RM.matches && mouse.on && g.type === 'hold' && g.s === LAST ? 1 : 0;
    PU.uHeat.value += (heat - PU.uHeat.value) * (1 - Math.exp(-dt * 5));
    if (PU.uHeat.value < 1e-3) PU.uHeat.value = 0;
    placeGlobe();
  }

  // liquid reveal, desktop only: the pointer paints a fading trail over the project's screens
  function liquid(dt, g) {
    const want = FINE && !RM.matches && mouse.on && g.type === 'hold' && g.s >= 1 && g.s < LAST && lb.hidden ? 1 : 0;
    LIQ.on.value += (want - LIQ.on.value) * (1 - Math.exp(-dt * 8)); if (LIQ.on.value < 0.01) LIQ.on.value = 0;
    if (!LIQ.on.value && !want) { LIQ.x = null; return; }
    const c = LIQ.g, cw = LIQ.cv.width, ch = LIQ.cv.height;
    LIQ.res.value.set(W * DPR, H * DPR); LIQ.t.value = T;
    c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgb(0 0 0 / ${Math.min(1, dt * 1.6).toFixed(3)})`; c.fillRect(0, 0, cw, ch);
    if (want) {
      const x = mouse.x / W * cw, y = mouse.y / H * ch, r = ch * 0.16;
      const x0 = LIQ.x == null ? x : LIQ.x, y0 = LIQ.y == null ? y : LIQ.y, n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / (r * 0.3)));
      c.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= n; i++) { const px = x0 + (x - x0) * i / n, py = y0 + (y - y0) * i / n, gr = c.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgb(255 255 255 / 0.22)'); gr.addColorStop(1, 'rgb(255 255 255 / 0)'); c.fillStyle = gr; c.fillRect(px - r, py - r, 2 * r, 2 * r); }
      LIQ.x = x; LIQ.y = y;
    }
    LIQ.tex.needsUpdate = true;
  }

  // ---------- layout: where each screen sits, and where the camera stops ----------
  let W = 1, H = 1, NARROW = false;
  const POSE = [];
  const REG = { proj: null, intro: null, end: null };
  function sizeOf(k) { const w = DATA.works[k]; return [w.w, w.h2]; }
  function fitBox(k, bw, bh) { const [w, h] = sizeOf(k); const s = Math.min(bw / w, bh / h); return [w * s, h * s]; }
  function place(m, x, y, z, w, h, ry) {
    m.position.set(x, y, z); m.scale.set(w, h, 1); m.rotation.set(0, ry || 0, 0); const pl = PL.find(p => p.mesh === m);
    const rad = Math.min(w, h) * 0.022 + 0.04, pad = Math.min(w, h) * 0.035 + 0.06;
    pl.u.uSize.value.set(w, h); pl.u.uRad.value = rad; pl.base = { x, y, z };
    pl.back.scale.set((w + 2 * pad) / w, (h + 2 * pad) / h, 1); pl.um.uSize.value.set(w + 2 * pad, h + 2 * pad); pl.um.uRad.value = rad + pad;
  }
  const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:100svh;visibility:hidden;pointer-events:none'; document.body.appendChild(probe);
  function layout() {
    NARROW = W / H < 0.9 || W < 700;
    const sv = clamp((probe.offsetHeight || H) / H, 0.7, 1);
    REG.proj = NARROW ? { cx: 0.5, cy: 0.655, w: 0.9, h: 0.41 } : { cx: 0.665, cy: 0.455, w: 0.63, h: 0.7 };
    REG.intro = NARROW ? { cx: 0.5, cy: 0.36, w: 0.92, h: 0.5 } : { cx: 0.5, cy: 0.41, w: 0.84, h: 0.56 };
    const WIDE = !NARROW && WIDEQ.matches;
    REG.end = NARROW ? { cx: 0.5, cy: 0.36, w: 0.86, h: 0.6 } : WIDE ? { cx: 0.3, cy: 0.52, w: 0.44, h: 0.74 } : { cx: 0.5, cy: 0.3, w: 0.6, h: 0.44 };
    if (NARROW && sv < 1) for (const k in REG) { REG[k].cy *= sv; REG[k].h *= sv; }
    // keep the portrait card clear of the text under it: the opening lines and the end card's contact block
    const tb0 = $('.top'), barB = (tb0 && tb0.getBoundingClientRect && tb0.getBoundingClientRect().bottom) || 52;
    const fitAbove = (R, el, pad = 10) => {
      if (!el || !el.getBoundingClientRect) return; const r = el.getBoundingClientRect(); if (!(r.height > 0) || !(r.top > 0)) return;
      const top = (R.cy - R.h / 2) * H, bot = (R.cy + R.h / 2) * H, lim = r.top - 14;
      const nt = Math.max(top, barB + pad); if (bot <= lim && nt === top) return; const nb = Math.min(bot, lim); if (nb - nt < 80) return;
      R.cy = (nt + nb) / 2 / H; R.h = (nb - nt) / H;
    };
    // the ID card sits left of the contact text on wide screens, above it everywhere else
    const fitLeft = (R, el) => {
      if (!el || !el.getBoundingClientRect) return; const r = el.getBoundingClientRect(); if (!(r.width > 0)) return;
      const l = (R.cx - R.w / 2) * W, rt = Math.min((R.cx + R.w / 2) * W, r.left - 32); if (rt - l < 160) return;
      R.cx = (l + rt) / 2 / W; R.w = (rt - l) / W;
      const t = Math.max((R.cy - R.h / 2) * H, barB + 18), b = (R.cy + R.h / 2) * H; R.cy = (t + b) / 2 / H; R.h = (b - t) / H;
    };
    fitAbove(REG.intro, $('#intro'));
    if (WIDE) fitLeft(REG.end, $('#end')); else fitAbove(REG.end, $('#end'), 12);
    const th0 = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), asp0 = W / H;
    SC.forEach((s, i) => {
      const si = i + 1; const R0 = REG.proj; const pc = [];
      // every piece gets its own stop: a row the camera tracks along, one piece filling the frame at a time
      let x = 0;
      PCS[si].forEach((m, j) => {
        const [w, h] = NARROW ? fitBox(m.userData.k, 6.4, 6.8) : fitBox(m.userData.k, 8.6, 5.8);
        const d = Math.max(h / (2 * th0 * R0.h), w / (2 * th0 * asp0 * R0.w)) * 1.04;
        if (j > 0) {
          // far enough apart that a neighbour is off screen while the camera rests on a piece
          const prev = pc[j - 1], wv = dd => 2 * dd * th0 * asp0 * 1.15;
          x += Math.max(R0.cx * wv(d) + prev.w / 2, (1 - R0.cx) * wv(prev.d) + w / 2) + 0.6;
        }
        const y = j === 0 ? 0 : Math.sin(j * 1.9) * 0.9, z = j === 0 ? 0 : Math.cos(j * 1.3) * 1.2;
        place(m, x, y, z, w, h, 0); m.userData.hidden = false;
        pc.push({ w, h, d, target: C[si].clone().add(new THREE.Vector3(x, y, z)) });
      });
      POSE[si] = { pc, reg: R0 };
      const P = PROPS[si];
      if (P && P.floor) { const low = Math.min(...pc.map(q => q.target.y - C[si].y - q.h / 2)); if (si === 4) P.g.position.set(0, low - 2.2, -4); else P.floor.position.y = low - 3; }
    });
    if (name.tall !== NARROW) makeName();
    const nb = name.box, sy = 10 * name.aspect; const tb = { x0: (nb[0] - 0.5) * 10, x1: (nb[2] - 0.5) * 10, y0: (nb[1] - 0.5) * sy, y1: (nb[3] - 0.5) * sy };
    cardPlace();
    POSE[0] = { box: tb, reg: REG.intro }; POSE[LAST] = { box: CARD.frame, reg: REG.end };
    const th = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), asp = W / H;
    scene.updateMatrixWorld(true);
    const fc = new THREE.PerspectiveCamera(FOV, asp, 0.1, 400), pv = new THREE.Vector3();
    POSE.forEach((P, i) => {
      P.side = i % 2 ? 1 : -1;
      if (P.pc) { P.target = P.pc[0].target; P.d = P.pc[0].d; return; }
      const bw = P.box.x1 - P.box.x0, bh = P.box.y1 - P.box.y0;
      P.d = Math.max(bh / (2 * th * P.reg.h), bw / (2 * th * asp * P.reg.w)) * 1.03;
      P.target = C[i].clone().add(new THREE.Vector3((P.box.x0 + P.box.x1) / 2, (P.box.y0 + P.box.y1) / 2, 0));
      P.side = i % 2 ? 1 : -1;
      // measure the real projected corners and correct size and centring
      const pts = [];
      if (i === LAST) { const fb = CARD.frame; for (const [x, y] of [[fb.x0, fb.y0], [fb.x1, fb.y0], [fb.x1, fb.y1], [fb.x0, fb.y1]]) pts.push(new THREE.Vector3(x, y, 0).applyMatrix4(G[LAST].matrixWorld)); }
      else if (i === 0) { const nb = name.box; for (const [u, v] of [[nb[0], nb[1]], [nb[2], nb[1]], [nb[2], nb[3]], [nb[0], nb[3]]]) pts.push(new THREE.Vector3(u - 0.5, v - 0.5, 0).applyMatrix4(TXT[i].matrixWorld)); }
      else G[i].children.forEach(m => { if (m.isMesh && m.userData.k && !m.userData.hidden) for (const [u, v] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) pts.push(new THREE.Vector3(u, v, 0).applyMatrix4(m.matrixWorld)); });
      const R = P.reg, aim = 0.95;
      for (let it = 0; it < 5; it++) {
        fc.position.copy(P.target); fc.position.z += P.d; fc.up.set(0, 1, 0); fc.lookAt(P.target);
        fc.setViewOffset(W, H, -(R.cx - 0.5) * W, -(R.cy - 0.5) * H, W, H); fc.updateMatrixWorld(); fc.updateProjectionMatrix();
        let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
        pts.forEach(q => { pv.copy(q).project(fc); const x = pv.x * 0.5 + 0.5, y = 0.5 - pv.y * 0.5; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
        const f = Math.max((x1 - x0) / (R.w * aim), (y1 - y0) / (R.h * aim));
        const mx = (x0 + x1) / 2 - R.cx, my = (y0 + y1) / 2 - R.cy;
        P.target.x += mx * 2 * P.d * th * asp; P.target.y -= my * 2 * P.d * th;
        P.d *= f;
      }
    });
    placeShapes();
    scene.updateMatrixWorld(true);
  }

  // ---------- Theatre.js: the camera's keyframes ----------
  // The film's clock (film seconds, 0..TOTAL) is the position of a Theatre sequence, sheet "Film" of project "Vaidant film".
  //   Camera            sequenced: sway and lift (the drift while the camera rests on a project), push, roll, look.x/y
  //   Flights / n ...   the two bezier handles and the bank of each flight between projects
  //   Fields            the getgradients-style backdrops on the opening and closing cards
  // The keyframes live in film/theatre-state.json. To tune them yourself:
  //   1. serve the site locally and open film/?studio (or film/#studio); Theatre Studio opens over the film.
  //      Studio's playhead scrubs the film (the page scrolls with it) and scrolling moves the playhead.
  //   2. edit keyframes and values. Studio keeps your edits in this browser's localStorage until you export.
  //   3. export: select the project "Vaidant film" in Studio's outline panel and press "Export Vaidant film to JSON",
  //      or run  copy(JSON.stringify(__theatreStudio.createContentOfSaveFile('Vaidant film'), null, 1))  in the console,
  //      and save it over film/theatre-state.json. Without ?studio only @theatre/core loads (vendor/theatre.js, no Studio code).
  const STUDIO = /[?&]studio\b/.test(location.search) || location.hash === '#studio';
  const CAMV = { sway: 0, lift: 0, push: 0, roll: 0, lookX: 0, lookY: 0 };
  const FLIGHT0 = TRN.map(X => X.cam === 'pullback' ? { c1: { side: 0, up: 3, back: 16 }, c2: { side: 0, up: 4, back: 20 }, roll: 0 }
    : X.cam === 'plateau' ? { c1: { side: 5, up: 2, back: 8 }, c2: { side: -3, up: 1, back: 12 }, roll: 0.05 }
      : { c1: { side: 7, up: 3.5, back: 6 }, c2: { side: -4, up: 2, back: 14 }, roll: 0.07 });
  const FIELD0 = { angle: 26, folds: 1.5, sheen: 0.3, columns: 16, refraction: 0.95, strength: 1 };
  const TH = { seq: null, cam: null, flights: [], fields: null, set: -1 };
  const flight = i => (TH.flights[i] ? TH.flights[i].value : FLIGHT0[i]) || FLIGHT0[0];
  const fieldsV = () => TH.fields ? TH.fields.value : FIELD0;
  const theatreReady = (async () => {
    try {
      // with ?studio, core and Studio come from one bundle (film/theatre-studio-kit.js) so they share one copy of
      // @theatre/dataverse; vendor/theatre-studio.js on its own can't attach to vendor/theatre.js
      const [mod, state] = await Promise.all([
        STUDIO ? import('./theatre-studio-kit.js') : import('../vendor/theatre.js'),
        fetch('./theatre-state.json').then(r => r.ok ? r.json() : undefined).catch(() => undefined),
      ]);
      const core = STUDIO ? mod.core : mod.default;
      const { getProject, types: tt } = core;
      if (STUDIO) { mod.studio.initialize(); window.__theatreStudio = mod.studio; }
      const project = getProject('Vaidant film', state ? { state } : undefined);
      const sheet = project.sheet('Film');
      const num = (v, range, nudge = 0.01) => tt.number(v, { range, nudgeMultiplier: nudge });
      TH.cam = sheet.object('Camera', {
        sway: num(0, [-3, 3]), lift: num(0, [-3, 3]), push: num(0, [-20, 20]), roll: num(0, [-1, 1], 0.002),
        look: tt.compound({ x: num(0, [-10, 10]), y: num(0, [-10, 10]) }),
      });
      const v3 = o => tt.compound({ side: num(o.side, [-30, 30], 0.1), up: num(o.up, [-30, 30], 0.1), back: num(o.back, [-10, 40], 0.1) });
      const nm = i => i === 0 ? 'Opening' : i === LAST ? 'Contact' : SC[i - 1].nav;
      TRN.forEach((X, i) => { const d = FLIGHT0[i]; TH.flights[i] = sheet.object(`Flights / ${i + 1} ${nm(i)} to ${nm(i + 1)}`, { c1: v3(d.c1), c2: v3(d.c2), roll: num(d.roll, [-1, 1], 0.002) }); });
      TH.fields = sheet.object('Fields', {
        angle: num(FIELD0.angle, [-180, 180], 1), folds: num(FIELD0.folds, [0.2, 6], 0.05), sheen: num(FIELD0.sheen, [0, 1]),
        columns: num(FIELD0.columns, [2, 48], 1), refraction: num(FIELD0.refraction, [0, 2]), strength: num(FIELD0.strength, [0, 1]),
      });
      await project.ready;
      TH.seq = sheet.sequence;
    } catch (e) { if (STUDIO) console.warn('Theatre Studio could not start: ' + (e && e.stack || e)); /* the film runs on its built-in defaults: no drift, the flights as designed */ }
  })();
  // set the sequence to the film's clock and read the Camera track there
  function theatreTick(t) {
    const q = TH.seq; if (!q) return;
    if (STUDIO && TH.set >= 0 && Math.abs(q.position - TH.set) > 1e-3) { TH.set = -1; jumpT(q.position); t = tl; }
    q.position = clamp(t, 0, TOTAL); TH.set = q.position;
    const v = TH.cam.value; CAMV.sway = v.sway; CAMV.lift = v.lift; CAMV.push = v.push; CAMV.roll = v.roll; CAMV.lookX = v.look.x; CAMV.lookY = v.look.y;
  }

  // ---------- camera ----------
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), tmpD = new THREE.Vector3(), look = new THREE.Vector3();
  const par = { x: 0, y: 0, tx: 0, ty: 0 };
  const tmpL = new THREE.Vector3();
  // which piece the camera is on during a hold, as a fraction while it glides between two.
  // Nothing changes by itself: the scroll position inside a project's hold picks the piece (see stairs()),
  // and the thumbnails, arrow keys and sideways swipes scroll the page to a piece.
  const PLAY = []; for (let i = 1; i <= SC.length; i++) PLAY[i] = { f: 0, cur: 0 };
  const focus = (i) => PLAY[i] ? PLAY[i].f : 0;
  function setFocus(s, f) { const P = PLAY[s]; if (!P) return; P.f = f; P.cur = Math.round(f); }
  function holdPos(i, h, out, lk) {
    const P = POSE[i]; const m = RM.matches ? 0 : 1;
    if (!P.pc) { out.copy(P.target); out.x += P.side * 0.35 * (h - 0.5) * m; out.z += P.d * (1 - 0.05 * h * m); if (lk) lk.copy(P.target); return out; }
    const f = focus(i), a = Math.floor(f), b = Math.min(a + 1, P.pc.length - 1), t = f - a;
    const A = P.pc[a], B = P.pc[b];
    tmpL.lerpVectors(A.target, B.target, t); const d = lerp(A.d, B.d, t);
    out.copy(tmpL); out.z += d * (1 + 0.16 * Math.sin(Math.PI * t) * m);
    if (lk) lk.copy(tmpL);
    return out;
  }
  function bez(a, b, c, d, t, out) { const u = 1 - t; return out.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t); }
  const lkA = new THREE.Vector3(), lkB = new THREE.Vector3();
  const camOut = { pos: new THREE.Vector3(), look: new THREE.Vector3(), reg: { cx: 0.5, cy: 0.5 }, roll: 0 };
  const V = (x, y, z) => tmpB.set(x, y, z);
  function camPose(tl, o) {
    const { g, p } = at(tl);
    o.roll = 0;
    if (g.type === 'hold') {
      holdPos(g.s, p, o.pos, o.look); o.reg.cx = POSE[g.s].reg.cx; o.reg.cy = POSE[g.s].reg.cy;
      return o;
    }
    const a = POSE[g.from], b = POSE[g.to], X = TRN[g.from] || {};
    holdPos(g.from, 1, tmpA, lkA); holdPos(g.to, 0, tmpD, lkB); const sx = lkB.x >= lkA.x ? 1 : -1;
    let t, c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), roll = 0.07 * sx;
    // the two bezier handles of each flight are Theatre.js values (Flights / ...), so they can be shaped in Studio.
    // side is mirrored to whichever way the flight turns; up and back are world units.
    const F = flight(g.from);
    switch (X.cam) {
      case 'tunnel': t = ease3(warp(p, -0.55)); c1.lerpVectors(tmpA, tmpD, 0.33); c2.lerpVectors(tmpA, tmpD, 0.67); roll = 0; break;
      default:
        t = X.cam === 'plateau' ? plateau(p) : ease3(p);
        c1.copy(tmpA).add(V(sx * F.c1.side, F.c1.up, F.c1.back)); c2.copy(tmpD).add(V(sx * F.c2.side, F.c2.up, F.c2.back)); roll = F.roll * sx;
    }
    if (X.roll) roll = X.roll * sx;
    bez(tmpA, c1, c2, tmpD, t, o.pos);
    const q = X.cam === 'plateau' ? t : p;
    o.look.lerpVectors(lkA, lkB, X.cam === 'tunnel' ? t : smooth(0.08, 0.92, q));
    if (X.cam === 'tunnel') { o.look.copy(o.pos).add(tmpC.subVectors(tmpD, tmpA).normalize().multiplyScalar(20)); const e = smooth(0.75, 1, p); o.look.lerp(lkB, e); const e0 = 1 - smooth(0, 0.25, p); o.look.lerp(lkA, e0); }
    const k = smooth(0.2, 0.8, q); o.reg.cx = lerp(a.reg.cx, b.reg.cx, k); o.reg.cy = lerp(a.reg.cy, b.reg.cy, k);
    o.roll = Math.sin(Math.PI * t) * roll * (RM.matches ? 0 : 1);
    if (X.cam === 'tunnel' && !RM.matches) o.roll = Math.sin(Math.PI * t) * 0.9 * t;
    return o;
  }
  function camAt(tl) {
    camPose(tl, camOut);
    camera.position.copy(camOut.pos); look.copy(camOut.look);
    // the Theatre.js Camera track, read at this point of the film: drift on each project (sway, lift), and
    // push, roll and look offsets that are flat by default and his to keyframe in Studio
    const cv = CAMV, m = RM.matches ? 0 : 1;
    if (cv.push) camera.position.add(tmpC.subVectors(camera.position, look).normalize().multiplyScalar(cv.push));
    camera.position.x += cv.sway * m; camera.position.y += cv.lift * m;
    look.x += cv.lookX; look.y += cv.lookY;
    camera.position.x += par.x * 0.35; camera.position.y += par.y * 0.22;
    look.x += par.x * 0.05; look.y += par.y * 0.03;
    const roll = camOut.roll + cv.roll;
    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.lookAt(look);
    camera.setViewOffset(W, H, -(camOut.reg.cx - 0.5) * W, -(camOut.reg.cy - 0.5) * H, W, H);
    camera.updateMatrixWorld();
  }
  // place each shape where the camera slows down to look at it
  const sp = { pos: new THREE.Vector3(), look: new THREE.Vector3(), reg: { cx: 0.5, cy: 0.5 }, roll: 0 };
  const fc2 = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  function placeShapes() {
    const th = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    SHAPEOBJ.forEach((o, i) => {
      if (!o) return;
      // during a flight the camera leaves from the project's last piece and heads for the next one's first (as in frame())
      if (i >= 1) setFocus(i, PCS[i].length - 1); if (i + 1 <= SC.length) setFocus(i + 1, 0);
      camPose(MOVE_OUT[i].t0 + 0.515 * MV, sp);
      fc2.aspect = W / H; fc2.position.copy(sp.pos); fc2.up.set(Math.sin(sp.roll), Math.cos(sp.roll), 0); fc2.lookAt(sp.look);
      fc2.setViewOffset(W, H, -(sp.reg.cx - 0.5) * W, -(sp.reg.cy - 0.5) * H, W, H); fc2.updateMatrixWorld(); fc2.updateProjectionMatrix();
      const D = 13; const sy = NARROW ? 0.52 : 0.47;
      const dir = tmpC.set(0, 1 - 2 * sy, 0.5).unproject(fc2).sub(sp.pos).normalize();
      o.position.copy(sp.pos).addScaledVector(dir, D);
      const vh = 2 * D * th, vw = vh * W / H; const size = Math.min(vh * 0.56, vw * 0.8);
      o.scale.set(size, size, 1); o.quaternion.copy(fc2.quaternion);
      o.updateMatrixWorld(true);
    });
  }

  // ---------- scroll ----------
  // The page scrolls; the film follows. Lenis smooths the wheel on computers (native scrolling on touch and with
  // reduced motion), and a GSAP ScrollTrigger scrubs the film's clock from the scroll position. Nothing moves
  // the page by itself: a key, a thumbnail or the index glides it to a stop, and any wheel, touch or drag takes it back.
  const track = $('#track');
  let UNIT = 600, tl = 0, lastW = 0, lastH = 0;
  const nPieces = s => s >= 1 && s <= SC.length ? PCS[s].length : 1;
  // where piece i rests inside its project's hold, as a fraction of the hold (the inverse of stairs())
  function restH(s, i) { const n = nPieces(s); if (n < 2) return 0.3; const R = 1 / (n + 0.7 * (n - 1)); return i * 1.7 * R + R / 2; }
  const pieceT = (s, i) => HOLD[s].t0 + restH(s, clamp(i, 0, nPieces(s) - 1)) * HOLD[s].len;
  // the stops: the intro, the first piece of each project, the end card
  const stopT = s => s <= 0 ? 0 : s >= LAST ? TOTAL : pieceT(s, 0);
  // each part of the film gets its own share of the page, in screens: a flight between projects two thirds of a screen,
  // a project a third of a screen plus almost half a screen for each extra piece
  function scrollShare(g) { if (g.type === 'hold') return g.s === 0 ? 0.35 : g.s === LAST ? 0.6 : 0.3 + 0.45 * (nPieces(g.s) - 1); return 0.65; }
  // the film's clock as a GSAP timeline: one linear tween per segment, as long as its share of the page
  const clock = { t: 0 };
  const master = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  SEG.forEach(g => { master.fromTo(clock, { t: g.t0 }, { t: g.t1, duration: scrollShare(g), immediateRender: false }); });
  const DUR = master.duration();
  function t2tt(t) { t = clamp(t, 0, TOTAL); let acc = 0; for (const g of SEG) { const d = scrollShare(g); if (t <= g.t1) return acc + d * (t - g.t0) / g.len; acc += d; } return acc; }
  const SMOOTH = !RM.matches && !matchMedia('(pointer: coarse)').matches;
  // keep the scroll free inside panels and dialogs that scroll on their own
  const LKEEP = '#idx,#lb,#txt,.notes,.lyr';
  const lenis = SMOOTH ? new Lenis({ autoRaf: false, lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, prevent: node => !!(node.closest && node.closest(LKEEP)) }) : null;
  ScrollTrigger.config({ autoRefreshEvents: 'visibilitychange,DOMContentLoaded,load' }); // resizing is handled below, keeping the film where it was
  let st = null;
  function sizeTrack() {
    UNIT = Math.max(380, H);
    track.style.height = `calc(${Math.round(UNIT * DUR)}px + 100lvh)`;
    if (lenis) lenis.resize();
    if (!st) st = ScrollTrigger.create({ trigger: track, start: 'top top', end: () => '+=' + Math.round(UNIT * DUR), animation: master, scrub: SMOOTH || RM.matches ? true : 0.45 });
    else st.refresh();
  }
  const yOfT = t => st.start + t2tt(t) / DUR * (st.end - st.start);
  const scrollNow = () => lenis ? lenis.scroll : window.scrollY;
  function setScroll(y) { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); }
  // jump the page and the film to a time, with no catch-up
  function jumpT(t) {
    setScroll(Math.round(yOfT(t))); ScrollTrigger.update();
    const tw = st.getTween && st.getTween(); if (tw) tw.progress(1);
    master.progress(t2tt(t) / DUR); tl = clock.t;
  }
  // settle the film on wherever the page is now
  function settle() { ScrollTrigger.update(); const tw = st.getTween && st.getTween(); if (tw) tw.progress(1); tl = clock.t; }
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    // the lightbox and the text version lock the page; Lenis stops with them
    new MutationObserver(() => { const lock = root.classList.contains('lbo') || root.classList.contains('reader'); if (lock && !lenis.isStopped) lenis.stop(); else if (!lock && lenis.isStopped) lenis.start(); }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  // a glide: a key, a tick, the index or a thumbnail moves the page to a stop, paced in film time so flights get
  // most of it and the rests pass quickly. It is the visitor's own action and any input of theirs cancels it.
  const NAV = { g: null };
  const KMV = 3.2, RAMP = 0.26;
  function wMv(u) { let m = 0; for (let s = 1; s <= LAST; s++) { const a = MOVE_IN[s].t0, b = MOVE_IN[s].t1; m = Math.max(m, smooth(a - 0.2, a + 0.2, u) * (1 - smooth(b - 0.2, b + 0.2, u))); } const rest = u > HOLD[0].t1 && u < HOLD[LAST].t0 ? 0.4 : 1; return rest + (KMV - rest) * m; }
  function costTable(u0, u1) { const n = 160, c = new Float64Array(n + 1), d = Math.abs(u1 - u0) / n; for (let i = 1; i <= n; i++) c[i] = c[i - 1] + wMv(lerp(u0, u1, (i - 0.5) / n)) * d; return c; }
  function uAt(g, f) {
    const c = g.c, n = c.length - 1, want = f * c[n]; let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] < want) lo = m; else hi = m; }
    const k = c[hi] > c[lo] ? (want - c[lo]) / (c[hi] - c[lo]) : 0;
    return lerp(g.u0, g.u1, (lo + clamp(k)) / n);
  }
  // soft start and stop, an even pace in the middle
  function prof(x) {
    if (x <= 0) return 0; if (x >= 1) return 1; if (x > 0.5) return 1 - prof(1 - x);
    const a = RAMP, v = 1 / (1 - a);
    if (x < a) { const r = x / a; return v * a * (r * r * r - r * r * r * r / 2); }
    return v * (a / 2 + x - a);
  }
  let HOP = 0;
  function navArrive(s) { NAV.arr = T; if (s >= 0) try { sessionStorage.setItem('film.stop', String(s)); } catch (e) { } }
  function navRestore() { try { const n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0]; if (!n || (n.type !== 'reload' && n.type !== 'back_forward')) return -1; const v = parseInt(sessionStorage.getItem('film.stop'), 10); return v >= 0 && v <= LAST ? v : -1; } catch (e) { return -1; } }
  // glide to film time u1; s is the stop it lands on (-1 for a piece inside a project); short for steps between pieces
  function glideT(u1, s, short) {
    const u0 = tl; if (u1 > 0.05) root.classList.add('moved');
    if (RM.matches || Math.abs(u1 - u0) < 1e-6) { NAV.g = null; jumpT(u1); navArrive(s); return; }
    if (!HOP) HOP = costTable(stopT(1), stopT(2))[160];
    const c = costTable(u0, u1), k = c[c.length - 1] / HOP;
    const dur = short ? 0.9 : k <= 1 ? 3.4 * Math.max(0.5, k) : Math.min(5.5, 3.4 + 0.5 * (k - 1));
    NAV.g = { s, u0, u1, c, dur, e: 0, dir: Math.sign(u1 - u0), y: scrollNow() };
  }
  const glideTo = s => glideT(stopT(clamp(s, 0, LAST)), clamp(s, 0, LAST), false);
  function goTo(s, instant) { if (instant) { NAV.g = null; jumpT(stopT(s)); } else glideTo(s); }
  // step to a piece inside a project: the page scrolls to where that piece rests
  function goPiece(s, i) { const n = nPieces(s); if (n < 2) return; i = clamp(i, 0, n - 1); glideT(pieceT(s, i), -1, true); if (NAV.g) NAV.g.pi = i; }
  const cancelGlide = () => { NAV.g = null; };
  // runs every frame: plays a glide by scrolling the page; the film follows through ScrollTrigger
  function navTick(dt) {
    const g = NAV.g;
    if (g) {
      // the visitor scrolled, dragged the scrollbar or swiped: the page is theirs again
      if (Math.abs(scrollNow() - g.y) > 6) { NAV.g = null; return; }
      g.e += dt; const x = clamp(g.e / g.dur);
      const u = x >= 1 ? g.u1 : uAt(g, prof(x));
      g.y = Math.round(yOfT(u)); setScroll(g.y); ScrollTrigger.update();
      if (x >= 1) { NAV.g = null; navArrive(g.s); }
    }
    tl = clock.t;
    if (tl > 0.05) root.classList.add('moved');
  }
  function resize(force) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!force && w === lastW && h === lastH) return;
    const keep = tl; lastW = W = w; lastH = H = h;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    PU.uScreenK.value = (H * DPR) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    PU.uMaxPt.value = 7 * DPR;
    bgU.uRes.value.set(W * DPR, H * DPR);
    layout(); sizeTrack();
    $$('.thumbs').forEach(t => t.classList.toggle('ov', t.scrollWidth > t.clientWidth + 2));
    textRects();
    if (!force) { NAV.g = null; jumpT(keep); }
  }

  // ---------- captions and the rest of the overlay ----------
  const caps = $$('.cap'); const intro = $('#intro'), end = $('#end'), now = $('.now');
  caps.forEach((c, i) => { const p = SC[i].pal; c.style.setProperty('--acc', p[2]); c.style.setProperty('--ink2', p[3]); });
  const ticks = $$('.tk'); const fill = $('.trk .fill');
  ticks.forEach(b => { const s = +b.dataset.s; b.style.left = (t2tt(stopT(s)) / DUR * 100) + '%'; b.addEventListener('click', () => goTo(s)); });
  $$('[data-go]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); goTo(+b.dataset.go); closeIdx(); }));
  const idx = $('#idx'), idxb = $('#idxb');
  $$('li', idx).forEach((li, i) => li.style.setProperty('--i', i));
  function closeIdx() { if (!idx.hidden) { const had = idx.contains(document.activeElement); idx.hidden = true; idxb.setAttribute('aria-expanded', 'false'); if (had) idxb.focus(); } }
  idxb.addEventListener('click', () => { const o = idx.hidden; idx.hidden = !o; idxb.setAttribute('aria-expanded', String(o)); if (o) $('button', idx).focus(); });
  $$('#idx button').forEach(b => b.addEventListener('click', () => { goTo(+b.dataset.s); closeIdx(); }));
  const state = { cap: -1, p2: false, intro: true, end: false, cur: 0 };
  function overlay(t) {
    const { g, p } = at(t);
    let on = -1, h = 0;
    for (let s = 1; s <= SC.length; s++) {
      const [pin, pout] = io(s, t);
      if (pin > 0.78 && pout < 0.22) { on = s; h = g.type === 'hold' && g.s === s ? p : pin < 1 ? 0 : 1; }
    }
    if (on !== state.cap) { caps.forEach((c, i) => { c.classList.toggle('on', i + 1 === on); c.inert = i + 1 !== on; }); state.cap = on; }
    if (state.capW !== W + 'x' + H) { state.capW = W + 'x' + H; const r = caps[0] && caps[0].getBoundingClientRect ? caps[0].getBoundingClientRect() : null; state.capR = r && r.right > 0 ? r.right : 0; }
    { const rl = REG.proj ? (REG.proj.cx - REG.proj.w / 2) * W - 2 : 1e9, want = !NARROW && on > 0 && state.capR > 0 ? Math.min(state.capR + 22, rl) * DPR : 0, cv = CLIPU.value;
      cv.y = 56 * DPR; cv.x = want === 0 ? (cv.x < 2 ? 0 : cv.x * 0.8) : (cv.x < 2 ? want * 0.6 : cv.x + (want - cv.x) * 0.2); }
    // the second paragraph takes over from the first halfway through a project: from its second piece on, or halfway
    // through the rest of a one-piece project. Captions with one paragraph keep it.
    const p2 = on > 0 && !!caps[on - 1].querySelector('.t2') && (nPieces(on) > 1 ? focus(on) >= 0.5 : h > 0.5);
    if (p2 !== state.p2) { caps.forEach(c => c.classList.toggle('p2', p2)); state.p2 = p2; }
    const iOn = t < HOLD[0].t1 + MV * 0.18; if (iOn !== state.intro) { intro.classList.toggle('on', iOn); state.intro = iOn; }
    const eOn = t > MOVE_IN[LAST].t0 + MV * 0.8; if (eOn !== state.end) { end.classList.toggle('on', eOn); end.inert = !eOn; state.end = eOn; }
    fill.style.transform = `scaleX(${clamp(t2tt(t) / DUR)})`;
    if (on >= 1) {
      const P = PLAY[on];
      if (state.pk !== on * 100 + P.cur) { state.pk = on * 100 + P.cur; const c = caps[on - 1]; $$('.th', c).forEach(b => b.classList.toggle('cur', +b.dataset.i === P.cur)); $$('.pc', c).forEach(b => b.classList.toggle('play', b.dataset.k === PCS[on][P.cur].userData.k)); state.thumbEl = $$('.th.cur, .pc.play', c); const th = $('.th.cur', c); if (th && th.scrollIntoView && th.parentElement.scrollWidth > th.parentElement.clientWidth) th.parentElement.scrollTo({ left: th.offsetLeft - th.parentElement.clientWidth / 2 + th.offsetWidth / 2, behavior: RM.matches ? 'auto' : 'smooth' }); }
    }
    const cur = g.type === 'hold' ? g.s : (p < 0.5 ? g.from : g.to);
    if (cur !== state.cur) { state.cur = cur; ticks.forEach(b => b.classList.toggle('cur', +b.dataset.s === cur)); now.textContent = cur >= 1 && cur <= SC.length ? SC[cur - 1].nav : ''; }
  }

  // ---------- the designer's cursor: selects each piece, and does one thing of its own in every project ----------
  const sel = $('#sel'), cur = $('#cur'), selName = $('#sel .fn'); const pq = new THREE.Vector3();
  const mq = $('#mq'), heart = $('#heart'), chip = $('#chip'), pen = $('#pen'), penPath = $('#pen path'), cmt = $('#cmt');
  const fig = { on: false, con: false, key: '', icon: 'arrow', act: -1, t0: 0, fired: {}, scene: -2, done: {} };
  function rectOf(m, box) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const b = box || [0, 0, 1, 1];
    for (const [u, v] of [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]) { pq.set(u - 0.5, v - 0.5, 0).applyMatrix4(m.matrixWorld).project(camera); const x = (pq.x * 0.5 + 0.5) * W, y = (0.5 - pq.y * 0.5) * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
  }
  function toScreen(v3) { pq.copy(v3).project(camera); return [(pq.x * 0.5 + 0.5) * W, (0.5 - pq.y * 0.5) * H]; }
  const ease = t => t * t * (3 - 2 * t);
  function path(e, K) { // keyframes [[time, x, y], ...]
    if (e <= K[0][0]) return [K[0][1], K[0][2]];
    for (let i = 1; i < K.length; i++) if (e <= K[i][0]) { const a = K[i - 1], b = K[i], k = ease((e - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
    const z = K[K.length - 1]; return [z[1], z[2]];
  }
  function once(name, e, at, fn) { if (e >= at && !fig.fired[name]) { fig.fired[name] = 1; fn(); } }
  function icon(n) { if (fig.icon !== n) { cur.dataset.icon = n; fig.icon = n; } }
  function press(on) { cur.classList.toggle('down', on); }
  function place2(el, x, y) { el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  const penRects = $$('#pen rect');
  function resetAct() { if (AD.mesh) AD.mesh.visible = false; AD.phase = 0; AD.last = undefined; fig.fired = {}; [mq, heart, chip, pen, cmt].forEach(el => el.classList.remove('on', 'go', 'small')); penRects.forEach(r => { r.style.visibility = 'hidden'; }); icon('arrow'); press(false); const P4 = PROPS[4]; if (P4) P4.held = null; }
  const ACTLEN = { 0: 4.4, 1: 3.3, 2: 2.8, 3: 3.4, 4: 5.4, 5: 3.6, 6: 5.4, 7: 2.5, 8: 2.7 };
  const dieW = new THREE.Vector3(), dragPlane = new THREE.Plane(), hitV = new THREE.Vector3();
  const AD = {};
  // the nearest orientation with a face pointing straight up and square to the camera
  function snapQ(q) {
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(); m.extractBasis(x, y, z);
    const near = (v, skip) => { let best = null, bd = -2; for (const a of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { const u = new THREE.Vector3(...a); if (skip && Math.abs(u.dot(skip)) > 0.5) continue; const d = v.dot(u); if (Math.abs(d) > bd) { bd = Math.abs(d); best = u.multiplyScalar(Math.sign(d) || 1); } } return best; };
    const sx = near(x), sy = near(y, sx), sz = new THREE.Vector3().crossVectors(sx, sy);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(sx, sy, sz));
  }
  // the script for each project; e = seconds since the camera arrived. Returns the cursor position, or null when it has left.
  const ACT = {
    0: (e, R) => { // marquee-select the portrait
      const k = path(e, [[0, R.x1 + 220, R.y1 + 160], [0.9, R.x0 - 8, R.y0 - 8], [2.1, R.x1 + 6, R.y1 + 6], [3.4, R.x1 + 6, R.y1 + 6], [4.3, R.x1 + 260, R.y1 + 220]]);
      if (e > 0.9 && e < 2.1) { press(true); mq.classList.add('on'); place2(mq, R.x0 - 8, R.y0 - 8); mq.style.width = Math.max(0, k[0] - R.x0 + 8) + 'px'; mq.style.height = Math.max(0, k[1] - R.y0 + 8) + 'px'; }
      else { press(false); mq.classList.remove('on'); }
      return e < 4.3 ? k : null;
    },
    1: (e, R) => { // double-click like
      const cx = R.x0 + R.w * 0.5, cy = R.y0 + R.h * 0.5;
      const k = path(e, [[0, R.x1 + 200, R.y1 + 140], [0.9, cx, cy], [2.4, cx, cy], [3.2, R.x1 + 240, R.y1 + 200]]);
      press((e > 1.0 && e < 1.1) || (e > 1.22 && e < 1.32));
      once('heart', e, 1.3, () => { place2(heart, cx, cy); heart.classList.remove('go'); void heart.offsetWidth; heart.classList.add('go'); });
      return e < 3.2 ? k : null;
    },
    2: (e, R) => { // a gust through the blossoms
      const y = R.y0 + R.h * 0.15;
      const k = path(e, [[0, R.x0 - 120, y + 80], [0.8, R.x0 + R.w * 0.1, y], [1.0, R.x0 + R.w * 0.1, y], [1.9, R.x1 - R.w * 0.05, y - 20], [2.7, R.x1 + 220, y + 120]]);
      press(e > 0.95 && e < 1.9);
      once('gust', e, 1.0, () => { PROPS[2].gust = T; });
      return e < 2.7 ? k : null;
    },
    3: (e, R) => { // eyedropper picks a colour from the post
      const px = R.x0 + R.w * 0.3, py = R.y0 + R.h * 0.42;
      icon(e > 0.5 && e < 2.6 ? 'drop' : 'arrow');
      const k = path(e, [[0, R.x1 + 200, R.y1 + 120], [1.0, px, py], [2.6, px, py], [3.3, R.x1 + 240, R.y1 + 200]]);
      press(e > 1.1 && e < 1.25);
      once('chip', e, 1.25, () => {
        let hex = (SC[2].sw && SC[2].sw[2]) || '#2395C7';
        try { const im = TEX[PCS[3][0].userData.k].image; const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.drawImage(im, im.width * 0.3, im.height * 0.42, 2, 2, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; hex = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase(); } catch (err) { /* keep the palette colour */ }
        chip.querySelector('i').style.background = hex; chip.querySelector('code').textContent = hex;
        chip.style.translate = `${(px + 14).toFixed(1)}px ${(py - 58).toFixed(1)}px`; chip.classList.add('on');
      });
      if (e > 2.9) chip.classList.add('small');
      return e < 3.3 ? k : null;
    },
    4: (e, R) => { // picks a die up, shakes it, throws it along the bottom of the frame and it settles on a face
      const A = AD; const m = PCS[4][Math.round(focus(4))];
      if (!A.mesh) { A.mesh = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.5, 0.5, 3, 0.07), PROPS[4].dm); A.mesh.visible = false; scene.add(A.mesh); }
      const D = A.mesh; m.getWorldPosition(tmpC);
      const half = 0.25, pad = Math.min(m.scale.x, m.scale.y) * 0.035 + 0.06;
      const zf = tmpC.z + 0.9, floorC = tmpC.y - m.scale.y / 2 - pad - half - 0.05, xL = tmpC.x - m.scale.x / 2 + 0.4, xR = tmpC.x + m.scale.x / 2 - 0.3;
      const proj = v => { pq.copy(v).project(camera); return [(pq.x * 0.5 + 0.5) * W, (0.5 - pq.y * 0.5) * H]; };
      const spawn = (A.spawn || (A.spawn = new THREE.Vector3())).set(xL + 0.3, floorC + 0.6, zf); const [sx0, sy0] = proj(spawn);
      if (e < 0.9) { D.visible = false; A.phase = 0; A.last = e; return path(e, [[0, R.x0 + R.w * 0.2, R.y1 + 140], [0.9, sx0, sy0]]); }
      const dt = clamp(e - (A.last ?? e), 0, 0.05); A.last = e;
      let k;
      if (e < 1.8) { // held: shaken in the hand
        press(true);
        k = [sx0 + Math.sin(e * 26) * 10 + (e - 0.9) * 40, sy0 - (e - 0.9) * 30 + Math.cos(e * 31) * 5];
        ndc.set((k[0] / W) * 2 - 1, -(k[1] / H) * 2 + 1); ray.setFromCamera(ndc, camera); dragPlane.setFromNormalAndCoplanarPoint(hitV.set(0, 0, 1), spawn);
        if (ray.ray.intersectPlane(dragPlane, hitV)) { D.position.copy(hitV); D.position.y -= 0.18; }
        D.visible = true; D.scale.setScalar(Math.min(1, (e - 0.9) / 0.22)); D.rotation.x += dt * 9; D.rotation.z += dt * 7;
        if (A.phase !== 1) { A.phase = 1; A.prev = (A.prev || new THREE.Vector3()).copy(D.position); A.vel = A.vel || new THREE.Vector3(); A.q = A.q || new THREE.Quaternion(); }
        A.vel.copy(D.position).sub(A.prev).divideScalar(Math.max(dt, 1e-3)); A.prev.copy(D.position);
        return k;
      }
      if (A.phase === 1) { // let go: thrown to the right with spin
        press(false); A.phase = 2; A.vel.set(3.6, 2.4, 0); A.ang = (A.ang || new THREE.Vector3()).set(7 + Math.random() * 4, 5 + Math.random() * 4, -9); A.settle = null;
      }
      if (A.phase === 2) {
        const v = A.vel, p = D.position;
        v.y -= 8 * dt; p.addScaledVector(v, dt);
        if (p.y < floorC) { p.y = floorC; if (Math.abs(v.y) > 0.6) { v.y = -v.y * 0.42; v.x *= 0.82; A.ang.multiplyScalar(0.7); } else { v.y = 0; v.x *= Math.exp(-2.2 * dt); A.ang.set(0, 0, -v.x / half); } }
        if (p.x > xR) { p.x = xR; v.x = -Math.abs(v.x) * 0.5; }
        const w = A.ang.length(); if (w > 1e-3) D.quaternion.premultiply(A.q.setFromAxisAngle(tmpA.copy(A.ang).divideScalar(w), w * dt));
        if (v.y === 0 && Math.abs(v.x) < 0.2) { A.phase = 3; A.settle = { q0: D.quaternion.clone(), q1: snapQ(D.quaternion), t: e }; }
      } else if (A.phase === 3) {
        const k2 = ease(clamp((e - A.settle.t) / 0.3)); D.quaternion.slerpQuaternions(A.settle.q0, A.settle.q1, k2); D.position.y = floorC;
      }
      if (e > 4.9) D.scale.setScalar(Math.max(0.001, 1 - (e - 4.9) / 0.35));
      if (e > 5.3) D.visible = false;
      return e < 3.0 ? path(e, [[1.8, sx0 + 36, sy0 - 27], [3.0, R.x1 + 240, R.y1 + 200]]) : null;
    },
    5: (e, R) => { // pen tool draws a tangram triangle by the frame
      icon(e > 0.4 && e < 3.0 ? 'pen' : 'arrow');
      const s0 = Math.min(110, R.w * 0.22), ox = R.x1 - s0 * 0.5, oy = R.y0 - s0 * 0.35;
      const A = [ox, oy], B = [ox + s0, oy + s0], C2 = [ox, oy + s0];
      const k = path(e, [[0, R.x1 + 160, R.y1 + 100], [0.9, A[0], A[1]], [1.5, B[0], B[1]], [2.1, C2[0], C2[1]], [2.7, A[0], A[1]], [3.5, R.x1 + 240, R.y1 + 200]]);
      if (e > 0.9) {
        place2(pen, 0, 0); pen.classList.add('on');
        const pts = [A]; if (e > 1.5) pts.push(B); if (e > 2.1) pts.push(C2); if (e > 2.7) pts.push(A);
        const live = e < 2.7 ? [k] : [];
        penPath.setAttribute('d', [...pts, ...live].map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ') + (e > 2.7 ? 'Z' : ''));
        penRects.forEach((r, i) => { const q = [A, B, C2][i]; const vis = (i === 0 && e > 0.9) || (i === 1 && e > 1.5) || (i === 2 && e > 2.1); r.setAttribute('x', (q[0] - 4).toFixed(1)); r.setAttribute('y', (q[1] - 4).toFixed(1)); r.style.visibility = vis ? 'inherit' : 'hidden'; });
      }
      press([0.9, 1.5, 2.1, 2.7].some(tk => e > tk && e < tk + 0.12));
      return e < 3.5 ? k : null;
    },
    6: (e, R) => { // leaves a comment
      const px = R.x0 + R.w * 0.62, py = R.y0 + R.h * 0.22;
      const k = path(e, [[0, R.x1 + 200, R.y1 + 120], [1.0, px, py], [1.4, px, py], [2.1, R.x1 + 240, R.y1 + 200]]);
      press(e > 1.05 && e < 1.2);
      once('cmt', e, 1.2, () => { place2(cmt, px, py); cmt.classList.toggle('lft', px > W - 300); cmt.classList.add('on'); });
      if (e > 4.6) cmt.classList.add('small');
      return e < 2.1 ? k : null;
    },
    7: (e, R) => { // sends a pulse through the wire floor
      const fl = PROPS[7].floor; const fx = R.x0 + R.w * 0.5, fy = Math.min(H - 70, R.y1 + 34);
      const k = path(e, [[0, R.x1 + 200, R.y1 + 80], [0.9, fx, fy], [1.6, fx, fy], [2.4, R.x1 + 240, R.y1 + 200]]);
      press(e > 1.0 && e < 1.15);
      once('pulse', e, 1.1, () => {
        ndc.set((fx / W) * 2 - 1, -(fy / H) * 2 + 1); ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObject(fl, false)[0]; const lp = hit ? fl.worldToLocal(hit.point.clone()) : new THREE.Vector3(0, 0, 0);
        PROPS[7].wu.uPulse.value.set(lp.x, lp.y, PROPS[7].wu.uTime.value);
      });
      return e < 2.4 ? k : null;
    },
    8: (e, R) => { // turns the pages
      const px = R.x1 + Math.min(80, (W - R.x1) * 0.5), py = R.y0 + R.h * 0.4;
      const k = path(e, [[0, R.x1 + 200, R.y1 + 100], [0.9, px, py], [1.1, px, py], [1.8, px - 60, py - 30], [2.6, R.x1 + 240, R.y1 + 200]]);
      press(e > 1.0 && e < 1.8);
      once('flip', e, 1.1, () => { PROPS[8].flip = T; });
      return e < 2.6 ? k : null;
    },
  };
  function figma(t) {
    const { g, p } = at(t);
    let rect = null, key = '', show = false, s = -1, rest = false, pi = 0;
    if (g.type === 'hold' && lb.hidden && g.s < LAST) {
      s = g.s;
      if (s === 0) { if (name.face) { rect = rectOf(TXT[0], name.face); key = 'face'; rest = true; } }
      else {
        const f = focus(s), i = Math.round(f); pi = i; rest = Math.abs(f - i) < 0.02; const m = PCS[s][i];
        if (m.visible && m.material.uniforms.uIn.value >= 1) { rect = rectOf(m); key = m.userData.k; }
      }
    }
    // the layers panel follows the piece on screen
    if (key && key !== fig.key) {
      fig.key = key;
      if (s > 0) { $$(`.cap[data-s="${s}"] .pc`).forEach(b => b.classList.toggle('sel', b.dataset.k === key)); selName.textContent = DATA.works[key].t; }
      else selName.textContent = 'Portrait';
    }
    if (rect) { place2(sel, rect.x0, rect.y0); sel.style.width = rect.w.toFixed(1) + 'px'; sel.style.height = rect.h.toFixed(1) + 'px'; }
    // the act plays once each time the camera arrives at a project
    // it plays on the piece the camera is resting on, once per visit to a project
    if (s !== fig.scene) { fig.scene = s; fig.done = {}; }
    const actKey = rect && rest && !fig.done[s] ? s * 100 + pi : -1;
    if (actKey !== fig.act) { fig.act = actKey; fig.t0 = T; resetAct(); root.classList.toggle('act4', actKey >= 0 && s === 4); }
    let k = null;
    if (actKey >= 0 && !RM.matches) {
      const e = (T - fig.t0) / (s === 4 ? 1 : 1.4);
      k = ACT[s] ? ACT[s](e, rect) : null;
      if (e > (ACTLEN[s] || 3)) { fig.done[s] = 1; k = null; }
    }
    if (rect) show = s === 0 ? (RM.matches || fig.done[0] || T - fig.t0 > 2.95) : rest && p > 0.02 && p < 0.97;
    if (k) { const x = k[0] + 5 * Math.sin(T * 0.9), y = k[1] + 4 * Math.sin(T * 0.7 + 1); place2(cur, x, y); }
    const con = !!k;
    if (show !== fig.on) { sel.classList.toggle('on', show); fig.on = show; }
    if (con !== fig.con) { cur.classList.toggle('on', con); fig.con = con; if (!con) press(false); }
  }

  // ---------- lightbox ----------
  const lb = $('#lb'), lbImg = $('#lb img'), lbT = $('#lbt'), lbM = $('#lbm'), lbA = $('#lba'), lbN = $('#lbn');
  let lbList = [], lbI = 0, lbBack = null, lbTimer = 0;
  function lbShow() { const k = lbList[lbI], w = DATA.works[k]; lbImg.src = '../i/' + k + '.webp' + (w.v ? '?v=' + w.v : ''); lbImg.alt = w.a; lbImg.width = w.w; lbImg.height = w.h2; lbT.textContent = w.t; lbM.textContent = w.m; if (w.h) { lbA.href = w.h; lbA.hidden = false; } else lbA.hidden = true; lbN.hidden = lbList.length < 2; }
  function openLB(k, s, x, y) {
    clearTimeout(lbTimer); lbList = SC[s - 1].order; lbI = Math.max(0, lbList.indexOf(k)); lbBack = document.activeElement; lbShow();
    lb.style.setProperty('--ox', (x ?? W / 2) + 'px'); lb.style.setProperty('--oy', (y ?? H / 2) + 'px');
    lb.hidden = false; requestAnimationFrame(() => lb.classList.add('on')); root.classList.add('lbo'); $('#lbx').focus();
  }
  function closeLB() { if (lb.hidden) return; lb.classList.remove('on'); root.classList.remove('lbo'); lbTimer = setTimeout(() => { lb.hidden = true; }, RM.matches ? 0 : 300); if (lbBack && lbBack.focus) lbBack.focus(); }
  $('#lbx').addEventListener('click', closeLB);
  lb.addEventListener('click', e => { if (e.target === lb) closeLB(); });
  $('#lbp').addEventListener('click', () => { lbI = (lbI + lbList.length - 1) % lbList.length; lbShow(); });
  $('#lbq').addEventListener('click', () => { lbI = (lbI + 1) % lbList.length; lbShow(); });
  let sx0 = null; lb.addEventListener('touchstart', e => { sx0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => { if (sx0 == null) return; const dx = e.changedTouches[0].clientX - sx0; sx0 = null; if (Math.abs(dx) > 50 && lbList.length > 1) { lbI = (lbI + (dx < 0 ? 1 : lbList.length - 1)) % lbList.length; lbShow(); } });
  $$('.pc, .th').forEach(b => b.addEventListener('click', () => { const s = +b.closest('.cap').dataset.s; const i = PCS[s].findIndex(m => m.userData.k === b.dataset.k); if (i >= 0) goPiece(s, i, true); }));
  // swipe sideways on a project to move between its pieces
  let tx0 = null, ty0 = 0;
  canvas.addEventListener('touchstart', e => { tx0 = e.touches[0].clientX; ty0 = e.touches[0].clientY; }, { passive: true });
  canvas.addEventListener('touchend', e => { if (tx0 == null) return; const dx = e.changedTouches[0].clientX - tx0, dy = e.changedTouches[0].clientY - ty0; tx0 = null; if (state.cap >= 1 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) goPiece(state.cap, PLAY[state.cap].cur + (dx < 0 ? 1 : -1), true); }, { passive: true });
  window.addEventListener('wheel', e => { if (lb.hidden && !(e.target.closest && e.target.closest('.thumbs')) && state.cap >= 1 && PCS[state.cap].length > 1 && Math.abs(e.deltaX) > 30 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5 && T - (state.wx || 0) > 0.6) { state.wx = T; goPiece(state.cap, PLAY[state.cap].cur + (e.deltaX > 0 ? 1 : -1), true); } }, { passive: true });
  $$('.allp').forEach(b => b.addEventListener('click', () => { const s = +b.closest('.cap').dataset.s, r = b.getBoundingClientRect(); openLB(PCS[s][PLAY[s].cur].userData.k, s, r.left + r.width / 2, r.top + r.height / 2); }));

  // pick a screen with the pointer
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(x, y) {
    if (state.cap < 1) return null;
    ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
    const cand = PL.filter(p => p.s === state.cap && p.mesh.visible && p.u.uIn.value >= 1 && p.u.uOut.value === 0).map(p => p.mesh);
    const hit = ray.intersectObjects(cand, false)[0]; return hit ? hit.object : null;
  }
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', e => { if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (moved > 8) return; const m = pick(e.clientX, e.clientY); if (m) openLB(m.userData.k, m.userData.s, e.clientX, e.clientY); });
  let hoverAt = null; const mouse = { x: 0, y: 0, on: false };
  document.addEventListener('pointerleave', () => { mouse.on = false; });
  window.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; par.tx = (e.clientX / W - 0.5) * 2; par.ty = (e.clientY / H - 0.5) * 2; hoverAt = [e.clientX, e.clientY]; mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; }, { passive: true });

  // keys
  function nearest(u = tl) { let best = 0, bd = 1e9; for (let i = 0; i <= LAST; i++) { const d = Math.abs(stopT(i) - u); if (d < bd) { bd = d; best = i; } } return best; }
  // one key press, one move to the next stop. While a glide runs only a press the other way counts, and it turns the glide round.
  function gesture(dir) {
    if (!dir) return;
    const g = NAV.g; if (g && g.dir === dir) return;
    let s = -1;
    if (g) { const o = nearest(g.u0); if (Math.abs(stopT(o) - g.u0) < 0.01 && (stopT(o) - tl) * dir > 0) s = o; }
    if (s < 0) {
      if (dir > 0) { for (let i = 0; i <= LAST; i++) if (stopT(i) > tl + 0.01) { s = i; break; } }
      else { for (let i = LAST; i >= 0; i--) if (stopT(i) < tl - 0.01) { s = i; break; } }
    }
    if (s < 0) return;
    closeIdx(); glideTo(s);
  }
  // where a wheel or a swipe belongs: 'native' lets an inner scroller have it, 'eat' swallows it, 'film' scrolls the page
  const KEEP = '#idx,#lb,#txt,.notes,.lyr';
  function zone(t, ax, dir) {
    if (!lb.hidden || root.classList.contains('reader') || location.hash === '#txt') return 'native';
    for (let el = t; el && el.nodeType === 1 && el !== root && el !== document.body; el = el.parentElement) {
      const cs = getComputedStyle(el), o = ax === 'y' ? cs.overflowY : cs.overflowX;
      if (o !== 'auto' && o !== 'scroll') continue;
      const max = ax === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
      if (max < 2) continue;
      const pos = ax === 'y' ? el.scrollTop : el.scrollLeft;
      if (!dir || (dir > 0 ? pos < max - 1 : pos > 1)) return 'native';
    }
    return t && t.closest && t.closest(KEEP) ? 'eat' : 'film';
  }
  // the wheel scrolls the page (through Lenis on a computer) and the film follows; a vertical wheel ends a glide
  window.addEventListener('wheel', e => {
    if (e.ctrlKey) return;
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1, dx = e.deltaX * k, dy = e.deltaY * k;
    const ax = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y', z = zone(e.target, ax, Math.sign(ax === 'x' ? dx : dy));
    if (z === 'native') return;
    if (z === 'eat') { if (e.cancelable) e.preventDefault(); return; }
    if (ax === 'y') { if (dy) cancelGlide(); return; }
    if (e.cancelable) e.preventDefault(); // sideways: steps between pieces (above), never the browser's back gesture
  }, { passive: false });
  // touch scrolls natively; a touch ends a glide; panels that hold their own scroll keep it
  const TCH = { on: false, z: 'film' };
  window.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { TCH.on = false; return; }
    TCH.on = true; TCH.z = zone(e.target, 'y', 0);
    if (TCH.z === 'film') cancelGlide();
  }, { passive: true });
  window.addEventListener('touchmove', e => {
    if (!TCH.on || TCH.z !== 'eat') return;
    if (e.touches.length !== 1) { TCH.on = false; return; }
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  const tEnd = () => { TCH.on = false; }; window.addEventListener('touchend', tEnd, { passive: true }); window.addEventListener('touchcancel', tEnd, { passive: true });
  // the scrollbar: grabbing it ends a glide too
  window.addEventListener('pointerdown', e => { if (e.target === root || e.target === document.body) cancelGlide(); }, { passive: true });
  window.addEventListener('keydown', e => {
    if (!lb.hidden) { if (e.key === 'Escape') closeLB(); else if (e.key === 'ArrowRight' && lbList.length > 1) $('#lbq').click(); else if (e.key === 'ArrowLeft' && lbList.length > 1) $('#lbp').click(); else if (e.key === 'Tab') trap(e); return; }
    if (root.classList.contains('reader') || location.hash === '#txt') { if (e.key === 'Escape') { root.classList.remove('reader'); if (location.hash === '#txt') history.replaceState(null, '', location.pathname + location.search); } return; }
    if (e.key === 'Escape') { closeIdx(); return; }
    if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    const fwd = ['ArrowDown', 'PageDown', ' ', 'ArrowRight'].includes(e.key) && !e.shiftKey, back = ['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key) || (e.key === ' ' && e.shiftKey);
    if (e.key === ' ' && e.target.closest && e.target.closest('button,a')) return;
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && state.cap >= 1 && PCS[state.cap].length > 1 && idx.hidden) {
      const P = PLAY[state.cap], i = (NAV.g && NAV.g.pi != null ? NAV.g.pi : P.cur) + (e.key === 'ArrowRight' ? 1 : -1);
      if (i >= 0 && i < PCS[state.cap].length) { e.preventDefault(); goPiece(state.cap, i); return; }
    }
    if (fwd || back) { e.preventDefault(); gesture(fwd ? 1 : -1); }
    if (e.key === 'Home') { e.preventDefault(); goTo(0); } if (e.key === 'End') { e.preventDefault(); goTo(LAST); }
  });
  function trap(e) { const f = $$('button:not([hidden]),a[href]:not([hidden])', lb).filter(x => x.offsetParent); if (!f.length) return; const i = f.indexOf(document.activeElement); if (i === -1) { e.preventDefault(); f[0].focus(); return; } if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }

  // contact copy
  const cp = $('#copy'); if (cp) cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText(cp.dataset.v); } catch (e) { const r = document.createRange(); r.selectNodeContents($('#mail')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } cp.classList.add('done'); const ml = $('#mail'); if (ml) { ml.classList.remove('flash'); void ml.offsetWidth; ml.classList.add('flash'); } setTimeout(() => cp.classList.remove('done'), 1800); });

  function ready() { root.classList.add('ready'); }
  if (document.fonts && document.fonts.load) {
    Promise.race([document.fonts.load('800 200px "Archivo"'), new Promise(r => setTimeout(r, 2500))]).then(() => { makeName(); makeBoard(); makeType(); shapeOn = -1; layout(); }).catch(() => {});
  }

  // ---------- frame ----------
  let last = performance.now(), T = 0, TP = 0;
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now; T += dt; TP += dt;
    navTick(dt);
    theatreTick(tl);
    if (FINE && !RM.matches) { par.x += (par.tx - par.x) * (1 - Math.exp(-dt * 3)); par.y += (par.ty - par.y) * (1 - Math.exp(-dt * 3)); }
    const { g, p } = at(tl);

    // which piece: where the scroll is inside the project's hold. A flight leaves from the last piece and lands on the first.
    if (g.type === 'hold' && g.s >= 1 && g.s <= SC.length) setFocus(g.s, stairs(p, nPieces(g.s)));
    else if (g.type === 'move') { if (g.from >= 1) setFocus(g.from, nPieces(g.from) - 1); if (g.to <= SC.length) setFocus(g.to, 0); }
    // sky colours
    let i0, i1, k;
    if (g.type === 'hold') { i0 = i1 = g.s; k = 0; } else { i0 = g.from; i1 = g.to; k = smooth(0.25, 0.75, p); }
    bgU.uTop.value.setRGB(...palMix(i0, i1, k, 0)); bgU.uBot.value.setRGB(...palMix(i0, i1, k, 1)); bgU.uTime.value = RM.matches ? 0 : T;
    // the opening silk gives way to the first project's sky as the camera leaves; the columns rise behind the contact card
    {
      const FV = fieldsV();
      const fI = g.type === 'hold' ? (g.s === 0 ? 1 : 0) : g.from === 0 ? 1 - smooth(0.04, 0.55, p) : 0;
      const fE = g.type === 'hold' ? (g.s === LAST ? 1 : 0) : g.to === LAST ? smooth(0.3, 0.92, p) : 0;
      bgU.uFI.value = fI * FV.strength; bgU.uFE.value = fE * FV.strength; bgU.uScroll.value = RM.matches ? 0 : tl;
      // the silk falls into shadow under the point portrait and the name, so the points keep their contrast
      if (fI > 0 && name.box) { const r = rectOf(TXT[0], name.box); bgU.uTxtN.value.set(r.x0 * DPR, (H - r.y1) * DPR, r.x1 * DPR, (H - r.y0) * DPR); }
      bgU.uAng.value = FV.angle; bgU.uFolds.value = FV.folds; bgU.uSheen.value = FV.sheen; bgU.uColsN.value = FV.columns; bgU.uRefr.value = FV.refraction;
    }

    // screens
    for (const pl of PL) {
      const [pin, pout] = io(pl.s, tl);
      let uIn, uOut;
      const isCur = pl.j === Math.round(focus(pl.s)), first = isCur, lastp = isCur;
      if (first) uIn = pin >= 1 ? 1.001 : pin; else { const rr = clamp((pin - 0.5) / 0.3); uIn = rr >= 1 ? 1.001 : 0.575 + 0.425 * rr; }
      if (lastp) uOut = pout; else uOut = 0.43 * clamp(pout / 0.25);
      pl.u.uIn.value = pl.um.uIn.value = uIn; pl.u.uOut.value = pl.um.uOut.value = uOut;
      pl.mesh.visible = !pl.mesh.userData.hidden && uIn > (first ? 0.0 : 0.576) && uOut < (lastp ? 0.42 : 0.43) && (!first || pin > 0.0);
    }

    // sets
    for (let s = 1; s <= SC.length; s++) {
      const P = PROPS[s]; if (!P) continue;
      const [pin, pout] = io(s, tl);
      const vis = pin > 0.02 && pout < 0.98; P.g.visible = vis;
      if (!vis) continue;
      const grow = smooth(0, 1, pin * 1.5 - 0.25) * (1 - smooth(0.55, 1, pout));
      const host = P.g;
      const base = host.userData.s0 || (host.userData.s0 = host.scale.clone());
      host.scale.copy(base).multiplyScalar(Math.max(0.001, grow));
      if (s === 6) host.position.y = -40 * smooth(0.12, 0.4, pout);
      { const pc = POSE[s].pc; const f = focus(s), a0 = Math.floor(f), b0 = Math.min(a0 + 1, pc.length - 1); host.position.x = lerp(pc[a0].target.x, pc[b0].target.x, f - a0) - C[s].x; }
      const h = g.type === 'hold' && g.s === s ? p : pin < 1 ? 0 : 1;
      P.upd(RM.matches ? 0 : TP, h, pin);
    }
    // ACM Connect's stone wall stands between it and DSP, so it fades as the camera leaves and the globe can be seen
    if (PROPS[6] && PROPS[6].g) { const op = 1 - smooth(0.04, 0.3, io(6, tl)[1]); PROPS[6].g.material.opacity = op; const [pi6, po6] = io(6, tl); PROPS[6].g.visible = pi6 > 0.02 && po6 < 0.98 && op > 0.01; }
    if (PROPS[3] && PROPS[3].floor) { const [pi3, po3] = io(3, tl), op = smooth(0.6, 0.92, pi3) * (1 - smooth(0.06, 0.34, po3)); PROPS[3].floor.material.opacity = op; PROPS[3].floor.visible = op > 0.01; }

    badge(dt);
    liquid(dt, g);
    // particles
    let tr = -1, P = 0;
    if (g.type === 'hold' && g.s === 0) { tr = 0; P = 0; }
    else if (g.type === 'hold' && g.s === LAST) { tr = LAST - 1; P = 1; }
    else if (g.type === 'move') { tr = g.from; P = p; }
    pts.visible = tr >= 0 && !((tr === 0 && P === 0 || tr === LAST - 1 && P === 1) && !name.ok);
    if (tr >= 0) {
      const a = tr, b = tr + 1, X = TRN[tr]; const tArea = 100 * name.aspect * name.fill;
      const setEnd = (s, pre) => {
        const txt = s === 0 || s === LAST;
        PU['uTxt' + pre].value = txt ? 1 : 0;
        if (txt) { PU['mat' + pre].value.copy(TXT[s].matrixWorld); PU['size' + pre].value.set(10, 10 * name.aspect); PU['tex' + pre].value = nameCanvas ? nameTex : blank; PU['uPt' + pre].value = Math.sqrt(tArea / N) * (LITE ? 1.45 : 1.25); PU['uSeed' + pre].value = 0.5; }
        else { const m = PCS[s][Math.round(focus(s))]; PU['mat' + pre].value.copy(m.matrixWorld); PU['size' + pre].value.set(m.scale.x, m.scale.y); const t = TEX[m.userData.k]; PU['tex' + pre].value = t.userData.ready ? t : blank; PU['uPt' + pre].value = Math.sqrt(m.scale.x * m.scale.y / N) * 1.2; PU['uSeed' + pre].value = m.material.uniforms.uSeed.value; }
      };
      setEnd(a, 'A'); setEnd(b, 'B');
      PU.uMode.value = X.mode; PU.uPat.value = X.pat; PU.uVia.value = X.tunnel ? 1 : 0;
      if (X.mode === 2) {
        if (X.shape) { if (shapeOn !== tr) { uvMAttr.copyArray(SHAPE[X.shape].uv); uvMAttr.needsUpdate = true; shapeOn = tr; } PU.matM.value.copy(SHAPEOBJ[tr].matrixWorld); const sc = SHAPEOBJ[tr].scale.x; PU.uPtM.value = Math.sqrt(sc * sc * SHAPE[X.shape].fill / N) * 1.35; PU.uShapeCol.value.set(SC[b - 1] ? SC[b - 1].pal[2] : '#ffffff'); PU.uShapeMix.value = 1; const st = SHAPE[X.shape].tex; PU.texM.value = st || blank; PU.uMTex.value = st ? 1 : 0; }
        else { holdPos(a, 1, PU.camA.value); holdPos(b, 0, PU.camB.value); PU.uPtM.value = PU.uPtA.value * 1.6; PU.uShapeMix.value = 0; }
      }
      PU.uRad.value = 0.12; PU.uP.value = P; PU.uTime.value = RM.matches ? 0 : T; PU.uStill.value = RM.matches ? 0 : 0.012;
      PU.uSpread.value = C[a].distanceTo(C[b]) * 0.3;
      // on the opening and closing cards the points make room for the pointer
      let mr = 0;
      if (FINE && !RM.matches && mouse.on && g.type === 'hold' && (g.s === 0 || g.s === LAST)) {
        ndc.set((mouse.x / W) * 2 - 1, -(mouse.y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
        TXT[g.s].getWorldPosition(tmpC); dragPlane.setFromNormalAndCoplanarPoint(hitV.set(0, 0, 1), tmpC);
        if (ray.ray.intersectPlane(dragPlane, hitV)) { PU.uMouse.value.copy(hitV); mr = 0.9; }
      }
      PU.uMouseR.value += (mr - PU.uMouseR.value) * (1 - Math.exp(-dt * 6));
    }

    fx(dt, g, p);
    camAt(tl);
    overlay(tl);
    figma(tl);
    if (hoverAt && FINE) { const m = pick(hoverAt[0], hoverAt[1]); canvas.style.cursor = m ? 'zoom-in' : ''; hoverAt = null; }
    renderer.render(scene, camera);
  }

  // ---------- start ----------
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  resize(true);
  // film/#<project id> starts at that project
  const id = (location.hash || '').slice(1); const hs = SC.findIndex(s => s.id === id);
  const rs = hs >= 0 ? hs + 1 : navRestore();
  if (rs > 0) { jumpT(stopT(rs)); root.classList.add('moved'); }
  else settle();
  // ScrollTrigger refreshes itself on load and when the tab comes back; keep the film where it was through that
  let keepT = 0;
  ScrollTrigger.addEventListener('refreshInit', () => { keepT = tl; });
  ScrollTrigger.addEventListener('refresh', () => { if (!NAV.g) jumpT(keepT); });
  window.addEventListener('hashchange', () => { const i = SC.findIndex(s => s.id === location.hash.slice(1)); if (i >= 0) { NAV.g = null; jumpT(stopT(i + 1)); root.classList.add('moved'); } });
  window.addEventListener('resize', () => resize(false));
  if (window.ResizeObserver) new ResizeObserver(() => resize(false)).observe(canvas);
  window.addEventListener('pageshow', e => { if (!e.persisted) return; NAV.g = null; settle(); });
  caps.forEach(c => { c.inert = true; }); end.inert = true;
  if (renderer.compileAsync) renderer.compileAsync(scene, camera).catch(() => {});
  // one clock for everything: GSAP's ticker runs Lenis, then the film's frame
  last = performance.now();
  gsap.ticker.add(() => { if (!document.hidden) frame(performance.now()); });
  window.__film = { at, io, TOTAL, DUR, master, st, lenis, NAV, theatre: TH, theatreReady, jumpT, stopT, pieceT, get T() { return T; }, get tl() { return tl; } };
}

main();

// ---------- design notes: the layout grid (G or the Grid button), spacing redlines on the panels, live type and contrast specs ----------
function craft() {
  if (!root.classList.contains('gl') || typeof getComputedStyle !== 'function' || !document.body || !document.body.append) return;
  const px = v => parseFloat(v) || 0, num = v => String(Math.round(v * 10) / 10), pct = v => Math.abs(v) < 0.05 ? '0%' : (v < 0 ? '\u2212' : '') + num(Math.abs(v)) + '%';
  const phone = matchMedia('(max-width:699px),(max-aspect-ratio:9/10)');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  // the grid itself: twelve columns (four on phones) and baseline rows half a body line apart
  const grid = el('div'); grid.id = 'grid'; grid.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 12; i++) grid.appendChild(el('i'));
  const probe = el('b', '', '<span style="display:inline-block;width:0;height:0"></span>x'); grid.appendChild(probe);
  const key = el('p'); key.id = 'gridk'; key.setAttribute('aria-hidden', 'true');
  document.body.append(grid, key);
  const btn = el('button', 'gridb', '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M1.5 1.5h11v11h-11zM5.2 1.5v11M8.8 1.5v11"/><path d="M2 2h2.7v10H2zM9.3 2H12v10H9.3z"/></svg>Grid');
  btn.type = 'button'; btn.title = 'Layout grid (G)'; btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-keyshortcuts', 'G');
  const nav = $('.top nav'); if (nav && nav.parentNode) nav.parentNode.insertBefore(btn, nav);
  const sel = $('#sel'), gl = $('#gl');
  let on = false, raf = 0, capAt, hole = null, holeK = '';
  function measure() {
    const g = getComputedStyle(grid), m = px(g.paddingLeft), gap = px(g.columnGap), n = phone.matches ? 4 : 12;
    const col = (grid.clientWidth - 2 * m - (n - 1) * gap) / n;
    const p = $('.cap.on .tx p') || $('.cap .tx p'); if (!p) return;
    const c = getComputedStyle(p), fs = px(c.fontSize), lh = /px$/.test(c.lineHeight) ? px(c.lineHeight) : (parseFloat(c.lineHeight) || 1.2) * fs;
    Object.assign(probe.style, { fontFamily: c.fontFamily, fontSize: c.fontSize, fontWeight: c.fontWeight, fontStretch: c.fontStretch, lineHeight: lh + 'px' });
    const base = p.getBoundingClientRect().top + probe.firstChild.offsetTop - grid.getBoundingClientRect().top, bl = lh / 2;
    grid.style.setProperty('--bl', bl + 'px'); grid.style.setProperty('--bo', ((((base + 1) % bl) + bl) % bl) + 'px');
    key.textContent = `${n} columns of ${num(col)}, ${num(gap)} gutters, ${num(m)} margins, ${num(bl)} baseline`;
  }
  // the grid steps around the screen on show, so it never sits on the work
  function tick() {
    raf = 0; if (!on) return;
    const cap = $('.cap.on'); if (cap !== capAt) { capAt = cap; measure(); }
    let h = null;
    if (sel && sel.classList.contains('on')) { const b = sel.getBoundingClientRect(); if (b.width > 4) h = [b.left - 10, b.top - 10, b.width + 20, b.height + 20].map(Math.round); }
    if (!h && cap) h = hole; hole = h;
    const k = h ? h.join() : '';
    if (k !== holeK) {
      holeK = k; const s = grid.style;
      const v = h ? ['linear-gradient(#000 0 0),linear-gradient(#000 0 0)', `100% 100%,${h[2]}px ${h[3]}px`, `0 0,${h[0]}px ${h[1]}px`] : ['none', '', ''];
      s.webkitMaskImage = s.maskImage = v[0]; s.webkitMaskSize = s.maskSize = v[1]; s.webkitMaskPosition = s.maskPosition = v[2];
      s.webkitMaskRepeat = s.maskRepeat = 'no-repeat'; s.webkitMaskComposite = 'xor'; s.maskComposite = 'exclude';
    }
    raf = requestAnimationFrame(tick);
  }
  function set(v) { on = v; root.classList.toggle('grid', v); btn.setAttribute('aria-pressed', String(v)); if (v) { capAt = undefined; measure(); if (!raf) raf = requestAnimationFrame(tick); } }
  btn.addEventListener('click', () => set(!on));
  window.addEventListener('keydown', e => {
    if ((e.key !== 'g' && e.key !== 'G') || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
    if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (root.classList.contains('lbo') || root.classList.contains('reader') || location.hash === '#txt') return;
    set(!on);
  });

  // Inspect-style type specs in the notes, read from the CSS the captions actually use
  function typeSpec() {
    const spec = (sel2, f, m) => {
      const e = $(sel2), a = $(`#end [data-ts="${f}"]`), b = $(`#end [data-ts="${m}"]`); if (!e || !a || !b) return;
      const c = getComputedStyle(e), fs = px(c.fontSize), lh = /px$/.test(c.lineHeight) ? px(c.lineHeight) : (parseFloat(c.lineHeight) || 1.2) * fs;
      const ls = c.letterSpacing === 'normal' ? 0 : px(c.letterSpacing), wd = parseFloat(c.fontStretch);
      a.textContent = `${c.fontFamily.split(',')[0].replace(/["']/g, '').trim()} ${c.fontWeight}${wd && wd !== 100 ? `, ${num(wd)}% wide` : ''}`;
      b.textContent = `${num(fs)}/${num(lh)}, ${pct(ls / fs * 100)}`;
    };
    spec('.cap .riso .a', 'hf', 'hm'); spec('.cap .tx p', 'bf', 'bm');
  }

  // WCAG contrast of the caption text against the sky behind it (the sky is a vertical blend, so the worst case is at the top or bottom of the text)
  const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  function fgLin() {
    const v = getComputedStyle(root).getPropertyValue('--fg').match(/oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)/);
    const L = v ? +v[1] / 100 : 0.965, C = v ? +v[2] : 0.004, h = (v ? +v[3] : 280) * Math.PI / 180;
    return ok2lin([L, C * Math.cos(h), C * Math.sin(h)]);
  }
  function contrast() {
    const fy = lum(fgLin()), Hh = (gl && gl.clientHeight) || innerHeight;
    $$('.cap').forEach((c, i) => {
      const out = $('.wc code', c), grade = $('.wc b', c), tx = $('.tx', c), sc = SC[i]; if (!out || !tx || !sc) return;
      const top = hex2lin(sc.pal[0]), bot = hex2lin(sc.pal[1]), r = tx.getBoundingClientRect();
      const sky = y => { let t = clamp(1 - y / Hh); t = t * t * (3 - 2 * t); t *= t; return lum([0, 1, 2].map(k => lerp(bot[k], top[k], t))); };
      const ratio = Math.min(...[r.top, r.bottom].map(y => { const by = sky(y); return (Math.max(fy, by) + 0.05) / (Math.min(fy, by) + 0.05); }));
      out.textContent = ratio.toFixed(1) + ':1';
      grade.textContent = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large' : 'Low';
      grade.classList.toggle('lo', ratio < 4.5);
    });
  }

  // redlines for the panel's padding, the gap between its columns, and its corner radii (outer minus padding)
  const RL = $$('.pnl').map(p => {
    const mk = (cls) => { const s = el('span', 'rd ' + cls, '<i></i>'); s.setAttribute('aria-hidden', 'true'); p.appendChild(s); return s; };
    const arc = el('span', 'rda'), tag = el('i', 'rdr'); arc.setAttribute('aria-hidden', 'true'); tag.setAttribute('aria-hidden', 'true'); p.append(arc, tag);
    return { p, t: mk('v'), l: mk('h'), g: mk('h'), arc, tag };
  });
  function redlines() {
    RL.forEach(({ p, t, l, g, arc, tag }) => {
      if (!p.offsetWidth) return;
      const c = getComputedStyle(p), pad = px(c.paddingTop), padL = px(c.paddingLeft), gap = px(c.columnGap), R = px(c.borderTopLeftRadius);
      const lyr = $('.lyr', p), cs = $('.cs', p), pc = $('.pc', p), r = pc ? px(getComputedStyle(pc).borderTopLeftRadius) : 0;
      const put = (e, x, y, w, h, label) => { Object.assign(e.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); e.firstChild.textContent = label; };
      put(t, lyr ? lyr.offsetLeft + lyr.offsetWidth * 0.62 : p.clientWidth / 2, 0, 1, pad, num(pad));
      put(l, 0, Math.max(pad, p.clientHeight - pad - 14), padL, 1, num(padL));
      if (lyr && cs && cs.offsetWidth) { g.hidden = false; put(g, lyr.offsetLeft + lyr.offsetWidth, pad + 9, gap, 1, num(gap)); } else g.hidden = true;
      Object.assign(arc.style, { width: R + 'px', height: R + 'px', borderTopLeftRadius: R + 'px' });
      tag.textContent = r ? `Radius ${num(R)}, inside ${num(r)}` : `Radius ${num(R)}`;
    });
  }

  let pend = 0;
  function refresh() { pend = 0; try { typeSpec(); contrast(); redlines(); if (on) { capAt = undefined; measure(); } } catch (e) { /* notes only; never break the film */ } }
  const later = () => { if (!pend) pend = requestAnimationFrame(refresh); };
  window.addEventListener('resize', later);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  later();
}
try { craft(); } catch (e) { /* design notes only; the film runs without them */ }
