// The intro in three.js: a dark pop-up book on a desk. Scrolling turns its pages; on every page a different world folds
// up (home/intro-plan.js says what, home/intro-props.js builds it). The last page is a window onto the home page that
// is already there underneath: the camera goes through it while his pictures fly to the exact places the home page
// draws them in (home/layout.js), so there is no cut. Scroll says which page should be open; pages, pieces and camera
// then move on their own springs, so a wheel's steps never show.
import * as THREE from 'three';
import { createStage, quality } from '../../lib/stage.js';
import { onQuality } from '../../lib/quality.js';
import { DATA, img } from '../../core.js';
import { fibreTile, loadImage } from '../work/style-kit.js';
import { plan, SPREADS, N, SEG, LIFT, smooth, sceneOf } from './intro-plan.js';
import { measure, advances, setFont, letterGeometry } from './intro-type.js';
import { propMaterial, loadModels } from './intro-models.js';
import { fuse, makeProps } from './intro-props.js';
import { rng, clamp, damp, lerp } from './util.js';

const HALF = Math.PI / 2, LEAN = 0.09, THICK = 0.05, SEGS = 26, DL = 11, PAPER = '#ded6c6';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

/** layout(): the home page's layoutHome for the current size. Resolves to null where 3D isn't available. */
export async function mountIntro(host, { layout, onTierOut, onCompile, settled }) {
  const stage = createStage(host, { fov: 32, near: 1, far: 120, env: 0.55, shadows: true, hold: true, className: 'intro-gl' });
  if (!stage) return null;
  const { scene, camera, keep, renderer } = stage, rich = quality.tier > 1, shadows = renderer.shadowMap.enabled;
  let dead = false, P = 0, goal = 0, live = false, book = null, W = 1, H = 1, home = null, t = 0, opening = 0;
  stage.canvas.style.visibility = 'hidden';
  await Promise.all([document.fonts.load('820 100px Archivo'), loadModels('title')].map(x => x.catch(() => { /* the fallback face, an emptier desk */ })));
  if (dead) return null;

  /* ---------- a dark room: one warm lamp over the book, a little cool light from the window, and what a page brings along ---------- */
  const side = [7, 4.5, 2], tones = SPREADS.map(s => ({ bg: new THREE.Color(s.page).lerp(new THREE.Color('#1a1613'), 0.55).multiplyScalar(0.42), a: new THREE.Color(s.a), b: new THREE.Color(s.light?.[3] || s.a), at: new THREE.Vector3(...(s.light || side).slice(0, 3)), k: s.light?.[4] || 2.2 })), bg = tones[0].bg.clone();
  scene.background = bg; scene.fog = new THREE.Fog(bg, 24, 46);
  scene.add(new THREE.HemisphereLight(0xd5dbe8, 0x1c1713, 0.6));
  const lamp = new THREE.SpotLight(0xffecd2, 4, 0, 0.52, 0.85, 0); lamp.position.set(-7, 19, 11); scene.add(lamp, lamp.target);
  if (shadows) { lamp.castShadow = true; lamp.shadow.mapSize.setScalar(quality.shadows); lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.03; lamp.shadow.radius = 4; lamp.shadow.camera.near = 6; lamp.shadow.camera.far = 40; }
  const La = new THREE.PointLight(0xffffff, 2.2, 17, 1), Lb = new THREE.PointLight(0xffffff, 2.2, 17, 1), Lp = new THREE.PointLight(0xffe2c4, 0, 7, 1); La.position.set(-7, 4.5, 3); Lb.position.set(...side); scene.add(La, Lb, Lp);

  /* ---------- shared materials ---------- */
  const env = scene.environment, M = keep(propMaterial({ env, fine: rich })), M2 = keep(propMaterial({ env, fine: rich, side: THREE.DoubleSide })), MG = keep(propMaterial({ env, fine: false, transparent: true, opacity: 0.17, depthWrite: false }));
  const fibre = fibreTile(512, 4, { light: 0.07, dark: 0.05, fibres: 240 });
  // pictures go to the graphics card one per frame, so none of them holds a frame up
  const texes = {}, cap = Math.min(quality.textureMax, rich ? 1024 : 512); let line = Promise.resolve();
  const upload = x => line = line.then(() => new Promise(ok => requestAnimationFrame(() => { if (!dead) renderer.initTexture(x); ok(); })));
  const tex = key => texes[key] ||= loadImage(img(key)).then(async im => { const s = Math.min(1, cap / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(im.naturalWidth * s, im.naturalHeight * s), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); const x = stage.texture(c); await upload(x); return x; });
  const blank = (() => { const c = canvas(2, 2), g = c.getContext('2d'); g.fillStyle = '#3c3a38'; g.fillRect(0, 0, 2, 2); return stage.texture(c); })();
  /** Bends a card along its height, as when it is pulled up faster than it wants to go. */
  function bendy(m, u) {
    m.onBeforeCompile = sh => {
      sh.uniforms.uBend = u.b; sh.uniforms.uTall = u.h;
      sh.vertexShader = 'uniform float uBend, uTall;\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n float bn = position.y / uTall * uBend; objectNormal = vec3(objectNormal.x, objectNormal.y * cos(bn) - objectNormal.z * sin(bn), objectNormal.z * cos(bn) + objectNormal.y * sin(bn));')
        .replace('#include <begin_vertex>', 'vec3 transformed = position; if (abs(uBend) > .002) { float th = position.y / uTall * uBend, r = uTall / uBend; transformed.y = sin(th) * r - position.z * sin(th); transformed.z = (1. - cos(th)) * r + position.z * cos(th); }');
    };
    m.customProgramCacheKey = () => 'bend'; return m;
  }

  /* ---------- the book: made for one shape of screen, made again if that changes between wide and tall ---------- */
  function build() {
    const L = plan(W / H, w => { const m = measure(w); return m.w / m.cap; }), R = rng(5), own = [], mine = x => { own.push(x); return x; }, { tall, PW, PL } = L;
    const root = new THREE.Group(); scene.add(root);
    const std = (color, o) => mine(new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...o }));
    let gone = false; const props = makeProps({ M, M2, MG, rich, shadows, R, mine, tall, std, gone: () => dead || gone, wake: () => { if (live) stage.wake(); }, shot: (key, crop, fix) => loadImage(img(key)).then(im => { const c = canvas(crop[2], crop[3]), g = c.getContext('2d'); g.drawImage(im, ...crop, 0, 0, crop[2], crop[3]); fix?.(g); const x = mine(stage.texture(c)); return upload(x).then(() => { if (live) stage.wake(); return x; }); }) });

    /* pages. A leaf has two faces that share one curve; leaf k has spread k-1 on its front (right) and spread k on its back (left) */
    const wait = std('#1c1b1a');
    const strip = (back, s1, t1, lift) => { // a grid along the curve, filled in by bend()
      const g = mine(new THREE.BufferGeometry()), n = (SEGS + 1) * 2, pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3), uv = new Float32Array(n * 2), ix = [];
      for (let i = 0; i <= SEGS; i++) for (let j = 0; j < 2; j++) { const s = i / SEGS, k = (i * 2 + j) * 2; if (tall) { uv[k] = j; uv[k + 1] = back ? s : 1 - s; } else { uv[k] = back ? 1 - s : s; uv[k + 1] = 1 - j; } }
      for (let i = 0; i < SEGS; i++) { const a = i * 2, q = [a, a + 1, a + 2, a + 2, a + 1, a + 3]; ix.push(...(back !== tall ? q.reverse() : q)); }
      g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30); return { g, pos, nor, back, s1, t1, lift };
    };
    const portal = mine(new THREE.MeshBasicMaterial({ color: 0, opacity: 0, transparent: true, blending: THREE.NoBlending, depthWrite: false, fog: false, toneMapped: false }));
    const leaves = Array.from({ length: N + 1 }, (_, k) => {
      const f = { k, a: k === 0 ? 0 : 0, v: 0, X: new Float32Array(SEGS + 1), Y: new Float32Array(SEGS + 1), F: new Float32Array(SEGS + 1), g: new THREE.Group(), parts: [], key: -1 };
      const face = back => { const s = strip(back, PW, PL / 2, 0), m = new THREE.Mesh(s.g, wait); m.receiveShadow = true; m.castShadow = !back; f.g.add(m); f.parts.push(s); return m; };
      f.front = k > 0 ? face(false) : null; f.back = k < N ? face(true) : null;
      // the last spread is the window: a hole in everything drawn, through which the page underneath shows
      for (const back of [true, false]) if (k === (back ? N - 1 : N)) { const s = strip(back, PW - 0.42, PL / 2 - 0.42, 0.012), m = new THREE.Mesh(s.g, portal); m.renderOrder = -5; f.g.add(m); f.parts.push(s); f.hole = m; }
      root.add(f.g); return f;
    });
    const sample = (f, s) => { const u = clamp(s / PW, 0, 1) * SEGS, i = Math.min(SEGS - 1, u | 0), q = u - i; return [lerp(f.X[i], f.X[i + 1], q), lerp(f.Y[i], f.Y[i + 1], q), lerp(f.F[i], f.F[i + 1], q)]; };
    /** The curve of a page that is a (0 right .. 1 left) of the way over: its outer edge goes first and lands first. */
    function bend(f) {
      const a = f.k === 0 ? opening : f.a, key = Math.round(a * 20000); if (key === f.key) return; f.key = key;
      const y0 = lerp((N - f.k) * 0.014, f.k * 0.014, a), ds = PW / SEGS; let x = 0, y = y0;
      for (let i = 0; i <= SEGS; i++) {
        const u = i / SEGS, q = f.k === 0 ? a : clamp(a * 1.42 - 0.42 * (1 - u), 0, 1), phi = Math.PI * q; f.F[i] = phi; f.X[i] = x; f.Y[i] = Math.max(y, y0 * 0.5); x += Math.cos(phi) * ds; y += Math.sin(phi) * ds;
      }
      for (const p of f.parts) {
        for (let i = 0; i <= SEGS; i++) { const [X, Y, F] = sample(f, i / SEGS * p.s1), sg = p.back ? -1 : 1, nx = -Math.sin(F) * sg, ny = Math.cos(F) * sg; for (let j = 0; j < 2; j++) { const k = i * 2 + j, tt = (j * 2 - 1) * p.t1; if (tall) { p.pos.setXYZ(k, tt, Y + ny * p.lift, X + nx * p.lift); p.nor.setXYZ(k, 0, ny, nx); } else { p.pos.setXYZ(k, X + nx * p.lift, Y + ny * p.lift, tt); p.nor.setXYZ(k, nx, ny, 0); } } }
        p.pos.needsUpdate = p.nor.needsUpdate = true;
      }
    }
    /** Puts a piece's frame on its page, wherever that page is at the moment. */
    function seat(w, i, x, z, hw = 0) {
      const left = tall ? z < 0 : x < 0, f = leaves[left ? i : i + 1], [X, Y, F] = sample(f, Math.abs(tall ? z : x)), r = left ? F - Math.PI : F;
      let up = 0; if (Math.abs(tall ? z : x) < hw && Math.abs(r) < 0.3) { const o = leaves[left ? i + 1 : i], s = sample(o, 0.05), q = left ? s[2] : s[2] - Math.PI; up = Math.max(0, s[1] - Y) * clamp(1 - Math.max(Math.abs(q), Math.abs(r)) / 0.3, 0, 1); } // across the fold it rests on the higher side
      if (tall) { w.position.set(x, Y, X); w.rotation.set(-r, 0, 0); } else { w.position.set(X, Y + up, z); w.rotation.set(0, 0, r); }
    }

    /* the block of pages, the cover and the desk */
    const edge = (() => { const c = canvas(8, 128), g = c.getContext('2d'); g.fillStyle = '#6d665a'; g.fillRect(0, 0, 8, 128); for (let y = 0; y < 128; y += 3) { g.fillStyle = `rgba(0,0,0,${0.25 + R() * 0.35})`; g.fillRect(0, y, 8, 1.4); } return mine(stage.texture(c)); })();
    const half = front => { const g = new THREE.Group(), sg = front ? 1 : -1, put = (w, h, d, x, y, m) => { const b = new THREE.Mesh(mine(tall ? new THREE.BoxGeometry(d, h, w) : new THREE.BoxGeometry(w, h, d)), m); tall ? b.position.set(0, y, x * sg) : b.position.set(x * sg, y, 0); b.castShadow = b.receiveShadow = true; g.add(b); }; put(PW, 0.42, PL, PW / 2, -0.222, std('#ffffff', { map: edge })); put(PW + 0.24, 0.12, PL + 0.44, (PW + 0.24) / 2, -0.49, std('#26231f', { roughness: 0.8 })); root.add(g); return g; };
    half(true); const cover = half(false);
    const desk = new THREE.Mesh(mine(fuse([[new THREE.PlaneGeometry(90, 90), '#3b2619', { r: [-HALF, 0.06, 0], kind: 'wood', rough: 0.62 }]])), M); desk.position.y = -0.56; desk.receiveShadow = true; root.add(desk);

    /* ---------- one spread: its two printed pages and everything that stands on them ---------- */
    const spreads = L.spreads.map(s => { const g = new THREE.Group(); root.add(g); return { s, i: s.i, g, pieces: [], maps: [], captions: [], job: null, done: false, warm: 0, on: false }; });
    function print(sp, left) {
      const s = sp.s;
      const px = quality.tier > 2 ? 112 : rich ? 88 : 60, pw = tall ? PL : PW, ph = tall ? PW : PL, c = canvas(pw * px, ph * px), g = c.getContext('2d'), x0 = tall ? -PL / 2 : left ? -PW : 0, z0 = tall ? (left ? -PW : 0) : -PL / 2;
      g.fillStyle = s.page; g.fillRect(0, 0, c.width, c.height); g.setTransform(px, 0, 0, px, -x0 * px, -z0 * px);
      const gr = g.createRadialGradient(-1.5, -0.5, 0, 0, 0, 10.5); gr.addColorStop(0, 'rgba(255,244,226,.10)'); gr.addColorStop(0.55, 'rgba(255,244,226,.03)'); gr.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = gr; g.fillRect(-20, -20, 40, 40);
      pattern(g, s);
      // where a piece was cut out and folds up: a dark opening with the cut and the crease drawn round it
      const cut = (x, z, w, h) => { g.strokeStyle = 'rgba(236,228,210,.3)'; g.lineWidth = 0.022; g.setLineDash([0.13, 0.09]); g.strokeRect(x, z, w, h); g.setLineDash([]); };
      if (s.id !== 'window') {
        const named = s.items.filter(it => it.type === 'card' && s.items.filter(c => c.type === 'card').length > 1); setFont(g, 1, 0.02, 600);
        const fs = Math.min(tall ? 0.48 : 0.5, ...named.map(it => it.w * 0.94 / g.measureText(DATA.works[it.key].t).width)); // one size for the whole page
        for (const it of s.items) {
          if (it.type === 'card' || it.type === 'ereader') {
            const hh = Math.min(it.h, tall ? 2.6 : 3.1), x = it.x - it.w / 2; g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(x, it.z, it.w, hh); const q = g.createLinearGradient(0, it.z, 0, it.z + 0.42); q.addColorStop(0, 'rgba(0,0,0,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x, it.z, it.w, 0.42); cut(x - 0.05, it.z - 0.03, it.w + 0.1, hh + 0.08);
            if (named.includes(it)) { const name = DATA.works[it.key].t; setFont(g, fs, 0.02, 600); g.fillStyle = PAPER; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(name, it.x, it.z + 0.28 + fs * 0.74); if (left) sp.captions.push({ t: name, x: it.x, z: it.z + 0.28 + fs * 0.4, w: g.measureText(name).width, h: fs * 0.8 }); }
          } else if (it.type === 'word') { // the letters' own openings
            const m = measure(it.text), k = it.h / m.cap; g.save(); g.translate(it.x - it.w / 2, it.z + 0.05); g.scale(1, -1); setFont(g, k); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(0,0,0,.42)'; g.fillText(it.text, 0, 0); g.strokeStyle = 'rgba(236,228,210,.2)'; g.lineWidth = 0.02; g.setLineDash([0.13, 0.09]); g.strokeText(it.text, 0, 0); g.setLineDash([]); g.restore();
          }
        }
      }
      // the fold's shade
      const f = tall ? g.createLinearGradient(0, left ? -1.3 : 0, 0, left ? 0 : 1.3) : g.createLinearGradient(left ? -1.3 : 0, 0, left ? 0 : 1.3, 0); f.addColorStop(left ? 1 : 0, 'rgba(0,0,0,.34)'); f.addColorStop(left ? 0 : 1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(-20, -20, 40, 40);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.5; for (let y = 0; y < c.height; y += 512) for (let x = 0; x < c.width; x += 512) g.drawImage(fibre, x, y); g.globalAlpha = 1;
      const x = mine(stage.texture(c)); sp.maps.push(x); return std('#ffffff', { map: x });
    }
    /** What is printed on the paper itself, a different drawing for every world. */
    function pattern(g, s) {
      const r = rng(9 + s.i), hw = tall ? PL / 2 : PW, hd = tall ? PW : PL / 2; g.save(); g.strokeStyle = g.fillStyle = s.a; g.lineWidth = 0.025; g.globalAlpha = 0.2;
      const ln = pts => { g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); };
      if (s.id === 'title') { // a cutting mat
        const X = hw - 0.5, Z = hd - 0.5, nx = Math.floor(X), nz = Math.floor(Z); setFont(g, 0.2, 0, 500, 'normal'); g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let x = -nx * 2; x <= nx * 2; x++) { g.globalAlpha = x % 2 ? 0.1 : 0.24; ln([[x / 2, -nz], [x / 2, nz]]); if (!(x % 2)) { g.globalAlpha = 0.5; g.fillText(x / 2 + nx, x / 2, nz + 0.2); } } for (let z = -nz * 2; z <= nz * 2; z++) { g.globalAlpha = z % 2 ? 0.1 : 0.24; ln([[-nx, z / 2], [nx, z / 2]]); if (!(z % 2)) { g.globalAlpha = 0.5; g.fillText(nz - z / 2, -nx - 0.22, z / 2); } }
        for (let x = -nx * 10; x <= nx * 10; x++) { g.globalAlpha = 0.3; ln([[x / 10, nz], [x / 10, nz - (x % 5 ? 0.07 : 0.13)]]); } g.globalAlpha = 0.2; ln([[-nx, nz], [-nx + nz * 2, -nz]]); ln([[nx, nz], [nx - nz * 2, -nz]]);
      }
      if (s.id === 'zod') { g.globalAlpha = 0.16; for (let z = -hd; z < hd; z += 0.62) ln(Array.from({ length: 90 }, (_, i) => { const x = -hw + i / 89 * hw * 2; return [x, z + Math.sin(x * 1.6 + z * 2) * 0.14]; })); }
      if (s.id === 'c2c') for (let i = 0; i < 70; i++) { g.save(); const a = r() * 6.3, q = Math.sqrt(r()) * 4.4; g.translate((tall ? 1.9 : 5.75) + Math.cos(a) * q, (tall ? 5 : 1) + Math.sin(a) * q * 0.9); g.rotate(r() * 6); g.globalAlpha = 0.18 + r() * 0.34; g.beginPath(); g.ellipse(0, 0, 0.11, 0.065, 0, 0, 7); g.fill(); g.restore(); } // fallen petals, under the tree
      if (s.id === 'ocs') { // the board, printed: a run of squares round the edge with the site's own colours
        const m = tall ? 1.15 : 1.25, X = hw - 0.3, Z = hd - 0.25, nx = Math.round(X * 2 / 1.5), w = X * 2 / nx, cs = ['#cf4b45', '#8f79c0', '#3fae86', '#c93a72', '#3b8fc4', '#d97a3a']; g.lineWidth = 0.035; g.globalAlpha = 0.42; g.strokeRect(-X, -Z, X * 2, Z * 2); g.strokeRect(-X + m, -Z + m, X * 2 - m * 2, Z * 2 - m * 2);
        for (let i = 0; i < nx; i++) for (const b of [-1, 1]) { const x = -X + i * w; g.globalAlpha = 0.42; if (i) ln([[x, b * Z], [x, b * (Z - m)]]); if (i && i < nx - 1) { g.globalAlpha = 0.62; g.fillStyle = cs[(i + (b > 0 ? 3 : 0)) % 6]; g.fillRect(x + 0.05, b > 0 ? Z - m + 0.05 : -Z + m - 0.33, w - 0.1, 0.28); } }
      }
      if (s.id === 'ocsd') for (const [c, y, f, ph] of [['#d9b43c', -0.7, 0.55, 0], ['#5a9c3c', 0.5, 0.42, 2], ['#3b93c4', 0.9, 0.6, 4], ['#cf7a9c', -0.25, 0.5, 5]]) { g.strokeStyle = c; g.globalAlpha = 0.5; g.lineWidth = 0.032; for (const k of [0, 0.12, 0.25]) ln(Array.from({ length: 120 }, (_, i) => { const x = -hw + i / 119 * hw * 2; return [x, y * hd + Math.sin(x * f + ph + k) * 1.1 + Math.sin(x * f * 2.3 + ph) * 0.4 + k]; })); } // the site's loose triple lines
      if (s.id === 'screen') { g.globalAlpha = 0.3; for (let i = 0; i < 40; i++) { const u = i / 40 * 2 - 1 + 0.025; for (const z of [-hd + 0.3, hd - 0.3]) g.strokeRect(u * hw - 0.1, z - 0.12, 0.2, 0.24); } }
      if (s.id === 'acm') { g.globalAlpha = 0.34; g.setLineDash([0.16, 0.14]); for (const [a, b, c] of [[-0.8, 1.3, 0.5], [0.75, -1.1, 0.42]]) ln(Array.from({ length: 90 }, (_, i) => { const x = -hw + i / 89 * hw * 2; return [x, a * hd * 0.8 + Math.sin(x * c) * b]; })); g.setLineDash([]); } // the app's dotted route
      if (s.id === 'dsp') { g.lineWidth = 0.014; g.globalAlpha = 0.34; for (let k = 0; k < 26; k++) ln(Array.from({ length: 181 }, (_, i) => { const a = i / 180 * Math.PI * 2, q = (tall ? 4 : 5) * (0.72 + 0.2 * Math.sin(a * 9 + k * 0.24) * (0.6 + 0.4 * Math.sin(a * 2 + k * 0.1))) * (0.55 + k * 0.018); return [Math.cos(a) * q * (tall ? 1 : 1.35), Math.sin(a) * q]; })); } // the talk's wire form
      if (s.id === 'logs') { g.globalAlpha = 0.1; for (const c of [-hw / 2, hw / 2]) for (let z = -hd + 0.7; z < hd - 0.5; z += 0.42) { const w = hw * 0.8 * (r() < 0.2 ? 0.4 + r() * 0.4 : 1); g.fillRect(c - hw * 0.4, z, w, 0.06); } } // set like a page of text
      g.restore();
    }

    const card = it => {
      const u = { b: { value: 0 }, h: { value: it.h } }, m = 0.045, g = new THREE.Group(), s = sceneOf(it.key), bd = mine(new THREE.BoxGeometry(it.w, it.h, THICK, 1, 8, 1)); bd.translate(0, it.h / 2, THICK / 2);
      const body = new THREE.Mesh(bd, bendy(std('#cfc6b4'), u)); body.castShadow = body.receiveShadow = true; if (shadows) body.customDepthMaterial = bendy(mine(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })), u);
      const fg = mine(new THREE.PlaneGeometry(it.w - m * 2, it.h - m * 2, 1, 8)); fg.translate(0, it.h / 2, THICK + 0.005); const fm = bendy(std('#5c5c5c', { roughness: 0.55, map: blank, emissive: '#c6c6c6', emissiveMap: blank }), u), face = new THREE.Mesh(fg, fm); face.receiveShadow = true;
      g.add(body, face); const ready = tex(it.key).then(x => { fm.map = fm.emissiveMap = x; if (live) stage.wake(); }, () => { }), o = s.order.slice(0, 3), j = o.indexOf(it.key);
      return { g, u, ready, k: 95, c: 12.5, fly: { scene: DATA.scenes.indexOf(s), j: j < 0 ? 0 : j - (o.length - 1) / 2, back: j < 0, d: R() }, pose: q => { g.rotation.x = (1 - q) * (HALF + LEAN) - LEAN; g.visible = q > 0.012; } };
    };
    const addPiece = (sp, it, o, x = it.x) => { const w = new THREE.Group(); w.add(o.g); w.visible = false; sp.g.add(w); const p = { it, w, x, z: it.z, i: sp.i, at: it.at, wait: it.late || 0, e: 0, v: 0, k: 70, c: 10.5, far: Math.abs(x) / PW * 0.35 + R() * 0.25, ...o }; sp.pieces.push(p); return p; };
    // made a little at a time (every yield may wait for the next frame), or all at once when its page is already turning
    function* make(sp) {
      const s = sp.s, L0 = leaves[sp.i], R0 = leaves[sp.i + 1]; L0.back.material = print(sp, true); yield; R0.front.material = print(sp, false); yield;
      for (const it of s.items) {
        yield;
        if (it.type === 'card') addPiece(sp, it, card(it));
        else if (it.type === 'word') {
          const adv = advances(it.text), k = it.h / measure('H').cap, deep = it.h * 0.17;
          for (const [i, ch] of [...it.text].entries()) {
            const geo = ch === ' ' ? null : letterGeometry(ch, it.h, deep, rich); if (!geo) continue; yield; geo.computeBoundingBox(); const b = geo.boundingBox, cx = (b.min.x + b.max.x) / 2; geo.translate(-cx, 0, 0);
            const { c, ...how } = s.skin, col = c.length > 2 ? [c[i % c.length], '#' + new THREE.Color(c[i % c.length]).multiplyScalar(0.5).getHexString()] : c;
            const m = new THREE.Mesh(mine(fuse([[geo, col, { ...how, ao: y => 0.45 + y / it.h * 1.1 }]])), M); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); const n = Math.min(3, Math.round((it.step?.[i] || 0) * it.h / 0.3)); m.position.y = 0.02 + n * 0.3;
            if (n) { const bk = props('step' + n, 'logs', { s: 1 }); bk.pose(1, 0); bk.g.children[0].scale.x = b.max.x - b.min.x + 0.12; g.add(bk.g); } // a raised letter stands on books
            addPiece(sp, it, { g, k: 130, c: 12.5, at: it.at < 0 ? -1 : it.at + i / it.text.length * SEG * 0.09, wait: it.at < 0 ? 0.35 + i * 0.05 : 0, letter: true, ch, hw: (b.max.x - b.min.x) / 2, pose: q => { g.rotation.x = (1 - q) * HALF; g.visible = q > 0.012; } }, it.x - it.w / 2 + adv[i] * k + cx);
          }
        } else { const o = props(it.type, s.id, { ...it.o, s: it.s, narrow: it.narrow }); addPiece(sp, it, o); }
      }
      sp.done = true;
    }
    /** Works on a spread for up to `ms`; true once it is finished. */
    function fill(sp, ms = Infinity) { if (sp.done) return true; sp.job ||= make(sp); const t0 = performance.now(); while (!sp.job.next().done) if (performance.now() - t0 > ms) return false; return true; }
    camera.fov = L.fov; camera.updateProjectionMatrix();
    return { L, root, leaves, spreads, fill, bend, seat, cover, tall, dispose() { gone = true; scene.remove(root); own.forEach(o => o.dispose()); } };
  }
  /** Makes the rest of the book a page at a time while the visitor looks at the first ones. */
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
  async function fillAll(b) {
    for (const sp of b.spreads) {
      if (sp.i < N - 1) { await loadModels(sp.s.id).catch(() => { }); await nextFrame(); if (dead || b !== book) return; }
      while (!b.fill(sp, 5)) { await nextFrame(); if (dead || b !== book) return; }
      for (const m of sp.maps) { await upload(m); if (dead || b !== book) return; }
      // compileAsync throws from a timer if the book is thrown away meanwhile (a resize), so start it and wait here
      try { renderer.compile(sp.g, camera, scene); } catch { /* compiles on first draw */ }
      await stage.compiled(2000); if (dead || b !== book) return;
      while (sp.warm < sp.pieces.length) { if (dead || b !== book) return; warm(b, sp, 5); await nextFrame(); }
    }
  }
  /** Draws a few pieces into one pixel, so their shapes and shaders are on the graphics card before their page opens. */
  function warm(b, sp, n) {
    const now = sp.pieces.slice(sp.warm, sp.warm += n).filter(p => !p.w.visible); if (!now.length || stage.hold) return;
    const others = b.root.children.filter(c => c !== sp.g && c.visible), sibs = sp.pieces.filter(p => p.w.visible), cull = [];
    others.forEach(c => { c.visible = false; }); sibs.forEach(p => { p.w.visible = false; });
    for (const p of now) { p.w.visible = true; p.pose(1, t); p.w.position.set(0, 0, 0); p.g.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; cull.push(o); } }); }
    renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.render(scene, camera); renderer.setScissorTest(false);
    for (const p of now) { p.w.visible = false; p.pose(0, t); } cull.forEach(o => { o.frustumCulled = true; }); others.forEach(c => { c.visible = true; }); sibs.forEach(p => { p.w.visible = true; }); stage.render();
  }

  /* ---------- the frame ---------- */
  const V = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), from = new THREE.Vector3(), ptr = { x: 0, y: 0, sx: 0, sy: 0, gx: 99, gz: 99, on: 0 }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.8);
  let q = 0, turn = 0;
  const diveAt = () => (P - LIFT) / 0.088;
  function shoot() {
    const here = clamp((P - q * SEG) / SEG, 0, 1), dive = diveAt(), u = smooth(dive), c = book.L.cam(q, turn, here, dive), k = 1 - u, o = 1 - smooth(opening);
    const yaw = c.yaw + ptr.sx * 0.07 * k, pitch = Math.min(HALF, c.pitch - ptr.sy * 0.035 * k + o * 0.18), d = c.d * (1 + o * 0.16), cp = Math.cos(pitch);
    camera.position.set(Math.sin(yaw) * cp * d, Math.sin(pitch) * d + c.y, Math.cos(yaw) * cp * d + c.z); camera.rotation.set(-pitch, yaw, 0, 'YXZ'); camera.updateMatrixWorld();
    const i = Math.min(N - 2, Math.floor(q)), f = smooth(q - i), A = tones[i], B = tones[i + 1]; bg.lerpColors(A.bg, B.bg, f); scene.fog.color.copy(bg); La.color.lerpColors(A.a, B.a, f); Lb.color.lerpColors(A.b, B.b, f); Lb.position.lerpVectors(A.at, B.at, f); Lb.intensity = lerp(A.k, B.k, f);
    scene.fog.near = d + 4; scene.fog.far = d + 26;
  }
  // the pictures leave for the home page: each target is a place on the screen, a fixed way in front of the camera
  function land(p) {
    const e = smooth((P - LIFT - 0.004 - 0.014 * p.fly.d) / 0.078); if (e <= 0) return; const r = home.items[p.fly.scene].rest.art, px = 2 * DL * Math.tan(camera.fov * Math.PI / 360) / H, w0 = Math.min(r.w * 0.58, r.h * 0.86 * p.it.w / p.it.h), s = w0 * px / p.it.w, rot = -p.fly.j * 0.105, hh = p.it.h * s / 2;
    const cx = (r.x + r.w / 2 + p.fly.j * r.w * 0.17 - W / 2) * px, cy = (H / 2 - r.y - r.h / 2) * px;
    V.set(cx + Math.sin(rot) * hh, cy - Math.cos(rot) * hh, -DL - (p.fly.back ? 0.4 : 0) - Math.abs(p.fly.j) * 0.12).applyMatrix4(camera.matrixWorld);
    from.copy(p.w.position); p.w.position.lerpVectors(from, V, e); p.w.position.y += Math.sin(e * Math.PI) * 1.1;
    Q2.copy(p.w.quaternion); Q.copy(camera.quaternion).multiply(Q2.setFromEuler(E.set(0, 0, rot))); Q2.identity(); p.w.quaternion.slerp(Q, e); p.w.scale.setScalar(lerp(p.it.seat.k, s, e)); p.g.rotation.x *= 1 - e;
  }
  const target = k => P >= k * SEG + 0.0005 ? 1 : 0;
  function step(dt) {
    t += dt; let ups = 0; const b = book, { leaves, spreads, L } = b, sub = Math.max(1, Math.ceil(dt / 0.01)), h = dt / sub;
    // the way into the home page opens only once the last page lies flat
    const to1 = leaves[N - 1].a > 0.97 || goal < LIFT ? goal : Math.min(goal, LIFT - 0.002); P = damp(P, to1, P > LIFT ? 6.5 : 9, dt); if (Math.abs(to1 - P) < 0.00004) P = to1;
    ptr.sx = damp(ptr.sx, ptr.x, 3.5, dt); ptr.sy = damp(ptr.sy, ptr.y, 3.5, dt);
    opening = Math.min(1, opening + dt / 1.25);

    // the pages: each goes over on its own, one after the other, however fast the scroll went past
    let behind = 0; for (let k = 1; k < N; k++) behind += Math.abs(target(k) - leaves[k].a); q = 0; turn = 0; const w = 6.2 + Math.max(0, behind - 1) * 1.7;
    for (let k = 1; k < N; k++) {
      const f = leaves[k], to = target(k), near = to ? 0 : smooth((P - k * SEG + 0.02) / 0.02) * 0.035, aim = to || near; // the next page lifts a little before it goes
      for (let n = 0; n < sub; n++) { f.v += ((aim - f.a) * w * w - f.v * 2 * w) * h; f.a += f.v * h; } f.a = clamp(f.a, 0, 1); if (Math.abs(aim - f.a) < 0.0002 && Math.abs(f.v) < 0.001) { f.a = aim; f.v = 0; }
    }
    for (let k = 2; k < N; k++) if (target(k)) leaves[k].a = Math.min(leaves[k].a, leaves[k - 1].a > 0.985 ? 1 : Math.max(0, leaves[k - 1].a - 0.2));
    for (let k = N - 2; k > 0; k--) if (!target(k)) leaves[k].a = Math.max(leaves[k].a, leaves[k + 1].a < 0.05 ? 0 : Math.min(1, leaves[k + 1].a + 0.2));
    leaves[0].a = smooth(opening); const op = opening; opening = leaves[0].a;
    for (let k = 1; k < N; k++) { q += leaves[k].a; turn = Math.max(turn, Math.sin(leaves[k].a * Math.PI)); }
    shoot();
    const cr = (1 - opening) * Math.PI; b.tall ? b.cover.rotation.x = cr : b.cover.rotation.z = -cr;
    // only the pages that can be seen: the top one on each side, and those in the air
    let topL = 0, topR = N; for (let k = 0; k <= N; k++) { const a = leaves[k].a; if (a > 0.999) topL = k; if (a < 0.001 && k < topR) topR = k; }
    for (const f of leaves) { f.g.visible = f.k === topL || f.k === topR || (f.a >= 0.001 && f.a <= 0.999); if (f.g.visible) b.bend(f); }

    if (ptr.on) { ndc.set(ptr.x, ptr.y); ray.setFromCamera(ndc, camera); if (ray.ray.intersectPlane(ground, V)) { ptr.gx = V.x; ptr.gz = V.z; Lp.position.set(damp(Lp.position.x, V.x, 9, dt), 2.4, damp(Lp.position.z, V.z + 0.6, 9, dt)); } } Lp.intensity = damp(Lp.intensity, ptr.on && P < LIFT ? 7 : 0, 5, dt);
    const last = leaves[N - 1].a, away = 1 - smooth((P - LIFT + 0.012) / 0.03);
    for (const sp of spreads) {
      const i = sp.i, open = smooth((leaves[i].a - 0.42) / 0.5) * (i < N - 1 ? 1 - smooth((leaves[i + 1].a - 0.045) / 0.34) : 1);
      if (open > 0 && !sp.done) b.fill(sp, 9); if (!sp.pieces.length) continue;
      const asleep = open <= 0 && !sp.on && !(last > 0.4); if (asleep) continue; let any = false;
      for (const p of sp.pieces) {
        const it = p.it; let to;
        if (p.fly && (p.moved ? last > 0.4 : last > 0.55 && p.e < 0.01)) { p.moved = true; to = clamp(smooth((last - 0.55) / 0.42) * 1.5 - p.far, 0, 1); if (to > 0 && P < (N - 1) * SEG + 0.004 + (it.seat.z + 7) * 0.0028) to = 0; }
        else { if (p.moved && p.e < 0.02) p.moved = false; to = p.moved ? 0 : P >= p.at ? clamp(open * 1.55 - p.far * 0.9, 0, 1) : 0; if (i === N - 1 && !p.fly) to *= away; }
        if (p.wait > 0) { p.wait -= dt; to = 0; any = true; }
        // a hand passing over leans the paper back a little
        if (to === 1 && ptr.on && P < LIFT) { const wp = p.w.position, d = Math.hypot(ptr.gx - wp.x, (ptr.gz - wp.z) * 0.7); to += (p.fly || p.letter ? 0.15 : 0.1) * Math.exp(-d * d * 0.8); }
        const stiff = to < p.e && open < 0.999 ? 2.2 : 1; // folding with the page has to keep up with it
        for (let n = 0; n < sub; n++) { p.v += ((to - p.e) * p.k * stiff - p.v * p.c * Math.sqrt(stiff)) * h; p.e += p.v * h; if (p.e < 0) { p.e = 0; p.v *= -0.1; } }
        const still = Math.abs(p.e - to) < 0.0006 && Math.abs(p.v) < 0.004; if (still) { p.e = to; p.v = 0; }
        if (p.e > 0.5) ups++;
        p.w.visible = p.e > 0.01; if (!p.w.visible) { if (p.was) { p.was = 0; p.pose(0, t); } continue; } any = true;
        const seatOf = p.moved; b.seat(p.w, seatOf ? N - 1 : i, seatOf ? it.seat.x : p.x, seatOf ? it.seat.z : p.z, p.letter ? p.hw : p.fly ? it.w / 2 * (seatOf ? it.seat.k : 1) : 0); if (p.fly) p.w.scale.setScalar(seatOf ? it.seat.k : 1);
        if (!still || p.live || p.was !== p.e || seatOf) p.pose(p.e, t); p.was = p.e;
        if (p.u) p.u.b.value = clamp(p.v * 0.07, -0.55, 0.75) * (1 - smooth((P - LIFT) / 0.03));
        if (seatOf && P > LIFT) land(p);
      }
      sp.on = any;
    }
    stage.canvas.style.opacity = (1 - smooth((P - 0.966) / 0.028)).toFixed(3);
    opening = op;
    api.onProgress?.(P, ups);
    return P < 1 || goal < 1;
  }
  const api = {
    onProgress: null,
    set(v) { goal = clamp(v, 0, 1); if (live) stage.wake(); },
    get p() { return P; },
    point(e) { if (e) { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = 1 - e.clientY / innerHeight * 2; ptr.on = 1; } else { ptr.on = 0; ptr.x = ptr.y = 0; ptr.gx = 99; } if (live) stage.wake(); },
    setActive(on) { stage.setActive(on); },
    relayout() { home = layout(); if (live) stage.wake(); },
    dispose() { dead = true; off(); book?.dispose(); stage.dispose(); delete window.__intro; },
  };
  const off = onQuality(x => { if (x.tier === 0) onTierOut?.(); });
  let shapeOf = 0;
  stage.onResize((w, h) => {
    W = w; H = h; home = layout(); const k = Math.round(Math.log2(w / h) * 5);
    if (!book || k !== shapeOf) { const old = book; shapeOf = k; book = build(); if (old) { old.dispose(); book.leaves.forEach((f, i) => { f.a = i && i < N ? target(i) : f.a; }); for (const s of book.spreads) if (Math.abs(s.i - P / SEG) < 1.2) book.fill(s); fillAll(book); } else book.fill(book.spreads[0]); }
    camera.fov = book.L.fov; camera.updateProjectionMatrix();
  });
  // one hidden sample of every kind of drawing the later pages need, so their shaders are ready before they are
  const sample = keep(fuse([[new THREE.PlaneGeometry(0.1, 0.1), '#fff', {}]])); for (const m of [M, M2, MG]) for (const kind of [0, 1, 2]) { if (kind === 2 && m !== M2) continue; const x = kind ? keep(new THREE.InstancedMesh(sample, m, 1)) : new THREE.Mesh(sample, m); if (kind === 2) x.setColorAt(0, new THREE.Color(1, 1, 1)); x.receiveShadow = m !== MG; x.visible = false; scene.add(x); }
  // the home page's own 3D is prepared in the same pause, while nothing moves yet, so that it never costs a frame later
  step(0.001); const compiled = stage.ready(); onCompile?.(); await compiled; if (dead) return null;
  await Promise.race([settled?.() || 0, new Promise(r => setTimeout(r, 900))]); if (dead) return null;
  live = true; opening = 0; stage.canvas.style.visibility = ''; stage.onFrame(step); fillAll(book);
  window.__intro = { api, get book() { return book; }, renderer, camera, THREE };
  return api;
}
