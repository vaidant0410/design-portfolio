// Home: the field, in three.js. It only draws: names, links and hit areas are the DOM's (routes/home.js), and every
// position comes from home/layout.js. The camera looks straight at the plane z = 0, where K world units are one CSS
// px, so a rect from the layout lands exactly where the DOM puts things. Eight clusters (a fan of his frames as real
// objects, with the project's own things around them: home/motifs.js), dust round each, and the sand that is his name
// and gathers into the picked project's picture (home/sand.js).
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';
import { createStage } from '../../lib/stage.js';
import { quality, onQuality } from '../../lib/quality.js';
import { DATA, img, RM } from '../../core.js';
import { makeMotifs, loadImage } from './motifs.js';
import { sandVS, sandFS, HN } from './sand.js';
import { rng, cardSize, kindOf, clamp, damp, lerp, easeOut3, easeBack, band, resist, travelOf, cloudParams, cloudSafe, cloudTotal, windFrom } from './util.js';
import { NAME_FROM, NAME_TEXT } from './layout.js';

const FOV = 42, CAM = 30;
export const UW = 6.3, UH = 3.55;       // the box one project is drawn in, in its own units
const SCENES = DATA.scenes, NL = NAME_TEXT.length;
const DEPTH = [1.6, -2.2, 2.2, -1.4, 1.2, -2.4, 2.0, -1.8]; // each stands at its own depth, sized so the layout still holds
const pack = (r, g, b) => (r & 255) * 65536 + (g & 255) * 256 + (b & 255);
const BONE = pack(245, 240, 228);

export async function mountField(host, { root, onLive }) {
  if (quality.tier < 1) return null;

  const stage = createStage(host, { fov: FOV, near: 6, far: 90, env: 0.85, shadows: true, hold: true });
  if (!stage) return null;
  const { scene, camera, keep } = stage, rich = quality.tier > 1, phone = matchMedia('(pointer: coarse), (max-width: 900px)').matches, fine = matchMedia('(pointer: fine)').matches;
  let dead = false, W = 1, H = 1, K = 0.02, L = null, focus = null, active = true, lively = 0;
  camera.position.set(0, 0, CAM); camera.lookAt(0, 0, 0); stage.canvas.style.visibility = 'hidden';

  scene.add(new THREE.HemisphereLight(0xf2f0ff, 0x2a2630, 1.1));
  const sun = new THREE.DirectionalLight(0xfff6ea, 2.15); sun.position.set(-8, 13, 17); scene.add(sun);
  if (stage.renderer.shadowMap.enabled) {
    sun.castShadow = true; sun.shadow.mapSize.set(quality.shadows, quality.shadows); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
    Object.assign(sun.shadow.camera, { near: 4, far: 46 });
  }
  const field = new THREE.Group(); scene.add(field);
  const wx = px => (px - W / 2) * K, wy = py => (H / 2 - py) * K;
  const wake = (s = 1.2) => { lively = Math.max(lively, s); stage.wake(); };
  const T = { value: 0 }, px = { value: 1 };

  /* ---------- shared pieces ---------- */
  const cap = Math.min(quality.textureMax, rich && !phone ? 768 : 512), texes = {}, geos = {};
  const shrink = (im, max, [x, y, w, h] = [0, 0, im.naturalWidth, im.naturalHeight], up = 1) => {
    const s = Math.min(up, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, c.width, c.height); return stage.texture(c);
  };
  const tex = key => texes[key] ||= loadImage(img(key)).then(im => shrink(im, cap));
  const cropTex = (src, r, up) => loadImage(src).then(im => shrink(im, 1024, r, up));
  const rbox = (w, h, d, r) => geos[[w, h, d, r].map(v => v.toFixed(3))] ||= keep(new RoundedBoxGeometry(w, h, d, 3, r));
  function facePlane(w, h, r) {
    const s = new THREE.Shape(), x = w / 2, y = h / 2; r = Math.min(r, x, y);
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    const g = keep(new THREE.ShapeGeometry(s, 8)), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return g;
  }
  const BODY = {
    phone: { m: 0.07, d: 0.13, r: 0.06, col: '#1b1b20', rough: 0.3, metal: 0.75, corner: 0.2 }, ereader: { m: 0.15, d: 0.12, r: 0.055, col: '#2a2a2c', rough: 0.55, metal: 0.1, corner: 0.02 },
    panel: { m: 0.07, d: 0.07, r: 0.03, col: '#1c1c21', rough: 0.35, metal: 0.5, corner: 0.03 }, screen: { m: 0.08, d: 0.09, r: 0.04, col: '#141418', rough: 0.35, metal: 0.4, corner: 0.03 }, print: { m: 0.055, d: 0.035, r: 0.015, col: '#f1efe9', rough: 0.85, metal: 0, corner: 0 },
  };

  /* ---------- eight clusters ---------- */
  const clusters = SCENES.map((s, i) => {
    const g = new THREE.Group(), cards3 = new THREE.Group(); field.add(g); g.add(cards3);
    const c = { s, i, g, cards3, cards: [], mats: [], f: 0, dim: 1, dimU: { value: 1 }, x: 0, y: 0, k: 0, placed: false, ph: i * 1.7 };
    c.reg = m => { c.mats.push({ m, c: m.color.clone(), e: m.emissive ? m.emissive.clone() : null }); return m; };
    c.std = (color, o) => c.reg(new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...o }));
    c.basic = (color, o) => c.reg(new THREE.MeshBasicMaterial({ color, ...o }));
    c.basicSprite = o => c.reg(new THREE.SpriteMaterial(o));
    c.shader = o => { o.uniforms.uDim = c.dimU; return new THREE.ShaderMaterial(o); };
    // a lit screen under glass: mostly its own light, a little of the room's
    c.screenMat = () => c.reg(rich ? new THREE.MeshPhysicalMaterial({ color: '#16161a', emissive: '#000000', roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 0.4 }) : new THREE.MeshStandardMaterial({ color: '#16161a', emissive: '#000000', roughness: 0.4 }));
    // an image that arrives later
    c.show = (m, map) => {
      const e = c.mats.find(x => x.m === m), lit = m.isMeshPhysicalMaterial || m.userData.lit; m.map = map;
      if (lit) { m.emissiveMap = map; e.c.setScalar(0.4); e.e.setScalar(0.72); } else e.c.setScalar(1);
      m.needsUpdate = true; paint(c);
    };
    const keys = s.order.slice(0, rich && !phone ? 5 : 3);
    const ready = keys.map((key, j) => {
      const w = DATA.works[key], kind = kindOf(key, w), sz = cardSize(kind, w.w / w.h2), b = BODY[kind], card = new THREE.Group(), low = kind === 'ereader' ? 0.24 : 0; cards3.add(card);
      const body = new THREE.Mesh(rbox(sz.w + b.m * 2, sz.h + b.m * 2 + low, b.d, b.r), c.std(b.col, { roughness: b.rough, metalness: b.metal })); body.position.y = -low / 2;
      const m = kind === 'print' ? c.std('#d9d6cf', { roughness: 0.62, envMapIntensity: 0.55 }) : kind === 'ereader' ? c.std('#d9d6cf', { roughness: 0.8, envMapIntensity: 0.4 }) : c.screenMat(); if (kind !== 'print' && kind !== 'ereader') m.userData.lit = true;
      const face = new THREE.Mesh(facePlane(sz.w, sz.h, b.corner), m); face.position.z = b.d / 2 + 0.004;
      body.castShadow = body.receiveShadow = face.receiveShadow = true; card.add(body, face);
      c.cards.push({ g: card, w: sz.w + b.m * 2, j, ph: j * 1.7 + i });
      return tex(key).then(t => c.show(m, t), () => { });
    });
    c.motif = makeMotifs({ stage, T, px, rand: rng(11 + i * 7), rich: rich && !phone, keep, rbox, tex, cropTex })[s.id]?.(c);
    c.ready = Promise.all([...ready, c.motif?.load?.()]).catch(e => console.warn('home', s.id, e?.message || e));
    return c;
  });
  function paint(c) { for (const { m, c: col, e } of c.mats) { m.color.copy(col).multiplyScalar(c.dim); if (e) m.emissive.copy(e).multiplyScalar(c.dim); } c.dimU.value = c.dim; }

  /* ---------- the sand ---------- */
  const NAME_N = phone ? 18000 : [0, 14000, 40000, 64000][quality.tier], DUST_N = phone ? 7000 : [0, 5000, 16000, 26000][quality.tier], PN = NAME_N + DUST_N;
  const geo = keep(new THREE.BufferGeometry()), R = rng(42);
  const pPos = new Float32Array(PN * 3), pStart = new Float32Array(PN * 3), pSeed = new Float32Array(PN * 4), pLet = new Float32Array(PN), nameArr = new Float32Array(NAME_N * 4);
  for (let i = 0; i < PN; i++) {
    const name = i < NAME_N, r = 26 + R() * 24, a = R() * 6.283, b = Math.acos(2 * R() - 1);
    pStart.set([Math.sin(b) * Math.cos(a) * r, Math.sin(b) * Math.sin(a) * r * 0.7, Math.cos(b) * r * 0.6], i * 3);
    pSeed.set([R(), R(), name ? 0.7 + R() * 0.6 : 0.5 + R() * 1.1, 0], i * 4);
    if (!name) {
      const ci = i % 9, rr = 2 + Math.pow(R(), 0.6) * 3.4, aa = R() * 6.283; // eight clusters and the open field
      pPos.set(ci < 8 ? [Math.cos(aa) * rr, (R() - 0.5) * 4.6, Math.sin(aa) * rr * 0.7] : [(R() - 0.5) * 60, (R() - 0.5) * 36, (R() - 0.5) * 40 - 6], i * 3); pSeed[i * 4 + 3] = 1 + ci;
    }
  }
  const attr = (n, a, k) => { const x = new THREE.BufferAttribute(a, k); geo.setAttribute(n, x); return x; };
  attr('position', pPos, 3); attr('aStart', pStart, 3); attr('aSeed', pSeed, 4);
  const aLet = attr('aLet', pLet, 1), aFrom = attr('aFrom', new Float32Array(PN * 4), 4), aTo = attr('aTo', new Float32Array(PN * 4), 4);
  aFrom.setUsage(THREE.DynamicDrawUsage); aTo.setUsage(THREE.DynamicDrawUsage);
  const V = (n, f) => Array.from({ length: n }, f), PU = {
    uTime: T, uAsm: { value: RM ? 2 : 0 }, uNameA: { value: RM ? 2 : 0 }, uPx: px, uThermal: { value: 0 }, uPtr: { value: new THREE.Vector2(9, 9) }, uAspect: { value: 1 },
    uCl: { value: V(9, () => new THREE.Vector4(0, 0, 0, 1)) }, uClDim: { value: new Float32Array(9).fill(1) }, uGrain: { value: 1 },
    uT: { value: 99 }, uBlow: { value: 0.36 }, uSplash: { value: 0.3 }, uHang: { value: 0.16 }, uGather: { value: 0.44 }, uLand: { value: 0.34 }, uKick: { value: 1 }, uMelt: { value: 0 }, uFar: { value: 3 }, uWind: { value: new THREE.Vector2(1, 0) }, uBoxC: { value: new THREE.Vector2() }, uBoxR: { value: 6 }, uScan: { value: new THREE.Vector2(0, 0) },
    uFaint: { value: 0.3 }, uLet: { value: V(NL, () => new THREE.Vector3(0, 0, 1)) }, uLetOn: { value: new THREE.Vector2(1, 1) },
    uHA: { value: V(HN, () => new THREE.Vector4(0, 0, -99, 0)) }, uHB: { value: V(HN, () => new THREE.Vector4(0, 0, 0.1, 0)) }, uNow: { value: 0 }, uHLive: { value: 0 }, uTanH: { value: Math.tan(FOV * Math.PI / 360) },
  };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: PU, vertexShader: sandVS(NL), fragmentShader: sandFS }));
  points.frustumCulled = false; points.renderOrder = 2; field.add(points);

  let rest = [], haveName = false;
  const spans = () => root.querySelectorAll('.rh-name .vp-l');
  /** The name's grains, read from the type the DOM has set, letter by letter. */
  function sampleName() {
    const sp = [...spans()], h1 = root.querySelector('.rh-name'); if (!h1 || !sp.length) return;
    const rr = root.getBoundingClientRect(), hr = h1.getBoundingClientRect(), fs = parseFloat(getComputedStyle(h1).fontSize), q = 1.5;
    const cv = document.createElement('canvas'); cv.width = Math.ceil(hr.width * 1.2 * q); cv.height = Math.ceil(fs * 1.5 * q);
    const g = cv.getContext('2d', { willReadFrequently: true }); g.font = `${NAME_FROM.wght} ${fs * q}px Archivo, system-ui, sans-serif`; try { g.fontStretch = 'condensed'; } catch { /* older engines */ }
    g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.fillStyle = '#fff';
    const m = g.measureText('Hg'), A = m.fontBoundingBoxAscent || fs * q * 0.88, D = m.fontBoundingBoxDescent || fs * q * 0.21, ox = hr.left - cv.width / q * 0.0833, oy = hr.top + hr.height / 2 - cv.height / q / 2;
    rest = sp.map(s => { const r = s.getBoundingClientRect(); g.fillText(s.textContent, (r.left + r.width / 2 - ox) * q, (r.top - oy + r.height / 2) * q + (A - D) / 2); return { l: r.left - rr.left, r: r.right - rr.left, w: r.width, c0: wx((r.left + r.right) / 2 - rr.left) }; });
    const d = g.getImageData(0, 0, cv.width, cv.height).data, lit = []; for (let p = 0; p < cv.width * cv.height; p++) if (d[p * 4 + 3] > 130) lit.push(p);
    if (!lit.length) return;
    for (let i = 0; i < NAME_N; i++) {
      const p = lit[(R() * lit.length) | 0], sx = (p % cv.width + R()) / q + ox - rr.left;
      nameArr[i * 4] = wx(sx); nameArr[i * 4 + 1] = wy((((p / cv.width) | 0) + R()) / q + oy - rr.top); nameArr[i * 4 + 2] = (R() - 0.5) * 0.35; nameArr[i * 4 + 3] = BONE;
      let bd = Infinity; rest.forEach((q, j) => { const e = sx < q.l ? q.l - sx : sx > q.r ? sx - q.r : 0; if (e < bd) { bd = e; pLet[i] = j; } });
    }
    aLet.needsUpdate = true; haveName = true;
  }
  /** Where every letter is now: Variable Proximity widens and narrows them under the pointer. */
  function followLetters() {
    PU.uLetOn.value.set(cloud.from === 'name' ? 1 : 0, cloud.to === 'name' ? 1 : 0);
    const sp = spans(); if (sp.length !== rest.length) return; const l = root.getBoundingClientRect().left;
    rest.forEach((q, j) => { const r = sp[j].getBoundingClientRect(); PU.uLet.value[j].set(q.c0, wx((r.left + r.right) / 2 - l), q.w > 0 ? r.width / q.w : 1); });
  }

  /* the gathering cloud: which shape it is in, which it goes to, and what waits for its turn */
  const cloud = { from: 'name', to: 'name', t: 99, P: cloudParams('swarm'), speed: 1, queued: undefined, landed: true, since: 0, wish: 'name' }, SPEED = 1.55;
  cloud.total = cloudTotal(cloud.P);
  const tones = {}, pics = {};
  const load = id => tones[id] ||= loadImage(img(SCENES.find(s => s.id === id).key)).then(im => {
    const ar = im.naturalWidth / im.naturalHeight, w = Math.round(ar >= 1 ? 300 : 300 * ar), h = Math.round(ar >= 1 ? 300 / ar : 300), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); return (tones[id].done = { ar, w, h, px: g.getImageData(0, 0, w, h).data });
  });
  function picture(id) {
    const t = tones[id]?.done; if (!t || !L) return null; if (pics[id]) return pics[id];
    const b = L.pic, w = Math.min(b.w, b.h * t.ar), h = w / t.ar, cx = wx(b.x + b.w / 2), cy = wy(b.y + b.h / 2), a = new Float32Array(NAME_N * 4), ww = w * K, hh = h * K;
    for (let i = 0; i < NAME_N; i++) {
      let p = 0, x = 0, y = 0;
      for (let k = 0; k < 3; k++) { x = R(); y = R(); p = (((y * t.h) | 0) * t.w + ((x * t.w) | 0)) * 4; if (R() < 0.35 + (t.px[p] + t.px[p + 1] + t.px[p + 2]) / 1100) break; }
      let ox = 0, oy = 0;
      if (i % 8 === 0) { // some grains stay loose round the frame, in the colour of the edge they came off
        const e = -Math.log(1 - R() * 0.97) * 0.34, side = R(); if (side < 0.3) { x = 0; ox = -e; } else if (side < 0.6) { x = 0.999; ox = e; } else if (side < 0.8) { y = 0; oy = e; } else { y = 0.999; oy = -e; }
        p = (((y * t.h) | 0) * t.w + ((x * t.w) | 0)) * 4; ox += (R() - 0.5) * 0.1; oy += (R() - 0.5) * 0.1;
      }
      const up = ox || oy ? 60 : 14, l = (t.px[p] + t.px[p + 1] + t.px[p + 2]) / 765, f = v => Math.min(255, v + up);
      a[i * 4] = cx + (x - 0.5) * ww + ox; a[i * 4 + 1] = cy + (0.5 - y) * hh + oy; a[i * 4 + 2] = (l - 0.5) * 0.9 + (R() - 0.5) * 0.3; a[i * 4 + 3] = pack(f(t.px[p]), f(t.px[p + 1]), f(t.px[p + 2]));
    }
    return (pics[id] = a);
  }
  const target = k => k === 'name' ? nameArr : picture(k);
  const up = a => { a.clearUpdateRanges(); a.addUpdateRange(0, NAME_N * 4); a.needsUpdate = true; };
  function settle(key) {
    let s = target(key); if (!s) { key = 'name'; s = nameArr; }
    aFrom.array.set(s); aTo.array.set(s); up(aFrom); up(aTo); cloud.from = cloud.to = key; cloud.queued = undefined; cloud.t = 99; cloud.landed = true;
  }
  function start(key) {
    const s = target(key); if (!s) return;
    aFrom.array.set(aTo.array.subarray(0, NAME_N * 4)); aTo.array.set(s); up(aFrom); up(aTo);
    const id = k => k === 'name' ? null : k, mode = travelOf(id(cloud.to), id(key)), P = cloud.P = cloudParams(mode, cloud.snap); cloud.total = cloudTotal(P);
    PU.uWind.value.set(...(mode === 'melt' ? [0, -1] : cloud.wind)); for (const k of ['Blow', 'Splash', 'Hang', 'Gather', 'Land', 'Kick', 'Melt']) PU['u' + k].value = P[k.toLowerCase()];
    cloud.from = cloud.to; cloud.to = key; cloud.t = 0; cloud.speed = SPEED; cloud.landed = false;
  }
  function request(key) {
    if (!haveName) return;
    if (key === cloud.to) { cloud.queued = undefined; cloud.speed = SPEED; return; }
    if (!target(key)) { load(key).then(() => { if (!dead && cloud.wish === key) { request(key); wake(3); } }, () => { }); return; }
    if (RM) { settle(key); return; }
    if (cloud.t >= cloud.total) start(key);
    else if (cloud.t < cloudSafe(cloud.P) - 0.03) { aTo.array.set(target(key)); up(aTo); cloud.to = key; } // no grain has left for it yet: just change the goal
    else { cloud.queued = key; cloud.speed = SPEED * 1.8; }
  }

  /* ---------- pointer: a trail that blows the sand, a drag that tilts the field ---------- */
  const t0 = performance.now(), ptr = { x: 0, y: 0, nx: 0, ny: 0, in: false }, pv = { x: 0, y: 0, t: 0 }, hist = { i: 0, last: -1, lx: 9, ly: 9, live: 0, mx: 0, my: 0, mt: -1, vx: 0, vy: 0 };
  const rig = { yaw: 0, pitch: 0, vy: 0, vp: 0, py: 0, pp: 0, down: null, moved: false };
  function kick(x, y, strength, radius) {
    const now = (performance.now() - t0) / 1000, j = hist.i; hist.i = (hist.i + 1) % HN; const l = Math.hypot(hist.vx, hist.vy), carry = Math.min(0.75, l * 0.18) / (l || 1);
    PU.uHA.value[j].set(x, y, now, strength); PU.uHB.value[j].set(hist.vx * carry, hist.vy * carry, radius, RM ? 7 : 5.4); hist.last = now; hist.lx = x; hist.ly = y; hist.live = now + 2.3;
  }
  const where = e => { const r = root.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.nx = ptr.x / r.width * 2 - 1; ptr.ny = 1 - ptr.y / r.height * 2; ptr.in = true; return [(ptr.x - r.width / 2) / (r.height / 2), (r.height / 2 - ptr.y) / (r.height / 2)]; };
  const onMove = e => {
    const t = performance.now(), ox = ptr.x, oy = ptr.y, [x, y] = where(e), now = (t - t0) / 1000, d = Math.max(4, t - pv.t);
    if (d < 120) { pv.x = lerp(pv.x, (ptr.x - ox) / d * 1000, 0.35); pv.y = lerp(pv.y, (ptr.y - oy) / d * 1000, 0.35); } pv.t = t;
    const dt = now - hist.mt; if (hist.mt >= 0 && dt > 0.004 && dt < 0.4) { const k = Math.min(1, dt / 0.05); hist.vx += ((x - hist.mx) / dt - hist.vx) * k; hist.vy += ((y - hist.my) / dt - hist.vy) * k; } else if (dt >= 0.4) hist.vx = hist.vy = 0;
    hist.mx = x; hist.my = y; hist.mt = now;
    const rad = phone ? 0.2 : 0.15; if (now - hist.last >= 0.045 || Math.hypot(x - hist.lx, y - hist.ly) > rad * 0.45) kick(x, y, (RM ? 0.4 : 1) * clamp(0.12 + Math.hypot(hist.vx, hist.vy) * 0.12, 0.12, 0.55), rad);
    if (rig.down) {
      const dx = e.clientX - rig.down[0], dy = e.clientY - rig.down[1]; if (!rig.moved && Math.hypot(dx, dy) > 8) rig.moved = true;
      if (rig.moved) { const k = 1.6 / Math.max(H, 500), a = resist(rig.yaw, dx * k, -0.42, 0.42), b = resist(rig.pitch, dy * k, -0.26, 0.26); rig.yaw += a; rig.pitch += b; rig.vy = a * 40; rig.vp = b * 40; rig.down = [e.clientX, e.clientY]; }
    }
    wake();
  };
  const onDown = e => { if (e.button > 0) return; const [x, y] = where(e); hist.vx = hist.vy = 0; if (!RM && !e.target.closest?.('a')) { kick(x, y, 2.5, phone ? 0.36 : 0.3); rig.down = [e.clientX, e.clientY]; rig.moved = false; rig.vy = rig.vp = 0; } wake(2.5); };
  const onUp = () => { rig.down = null; wake(2.5); }, onLeave = () => { ptr.in = false; };
  root.addEventListener('pointermove', onMove, { passive: true }); root.addEventListener('pointerdown', onDown); root.addEventListener('pointerleave', onLeave);
  addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);

  /* ---------- the frame ---------- */
  stage.onResize((w, h) => {
    W = w; H = h; K = 2 * CAM * Math.tan(FOV * Math.PI / 360) / h; px.value = stage.pixelRatio * h / 900 * (phone ? 1.15 : 1); PU.uAspect.value = w / h;
    const c = sun.shadow.camera, hw = w * K / 2 + 2, hh = h * K / 2 + 3; c.left = -hw; c.right = hw; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix();
    points.geometry.setDrawRange(0, PN);
  });
  function place(c, dt, t, born) {
    const it = L.items[c.i], a = (focus ? it.focus : it.rest).art, hidden = a.h < 8, r = hidden ? it.rest.art : a, z = DEPTH[c.i] * (L.mode === 'columns' ? 1 : 0.3), per = (CAM - z) / CAM, on = focus === c.s.id;
    const tx = wx(r.x + r.w / 2) * per, ty = wy(r.y + r.h / 2) * per, tk = hidden ? 0 : Math.min(r.w / UW, r.h / UH) * K * per, td = focus && !on ? 0.42 : 1, k = !c.placed || RM ? 1 : 1 - Math.exp(-dt * 11);
    c.placed = true; c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; c.k += (tk - c.k) * k; c.f += ((on ? 1 : 0) - c.f) * k;
    const dim = c.dim + (td - c.dim) * k; if (Math.abs(dim - c.dim) > 0.0005 || k === 1) { c.dim = dim; paint(c); }
    const ap = RM ? 1 : clamp((born - 0.05 - c.i * 0.06) / 0.5, 0, 1), s = Math.max(0.0001, c.k * (0.55 + 0.45 * easeBack(ap)));
    c.g.visible = c.k > 0.02 && ap > 0; c.g.scale.setScalar(s);
    c.g.position.set(c.x + Math.sin(t * 0.13 + c.i) * 0.05, c.y + Math.cos(t * 0.17 + c.i * 2) * 0.05, z);
    c.g.rotation.set(Math.sin(t * 0.21 + c.ph) * 0.03 - (on && ptr.in ? ptr.ny * 0.06 : 0), Math.sin(t * 0.17 + c.ph) * 0.09 - c.x * 0.012 + (on && ptr.in ? ptr.nx * 0.1 : 0), 0);
    PU.uCl.value[c.i].set(c.x, c.y, z, c.k); PU.uClDim.value[c.i] = c.dim;
    const n = c.cards.length, avg = c.cards.reduce((q, k) => q + k.w, 0) / n, room = Math.max(0, (5.7 - avg) / Math.max(1, n - 1)), f = easeOut3(c.f), step = lerp(Math.min(avg * 0.34, room), Math.min(avg * 0.78, room), f);
    c.cards.forEach((q, j) => {
      const d = j - (n - 1) / 2, e = Math.abs(d); q.g.position.set(d * step, -e * lerp(0.05, 0.1, f) + 0.02 + Math.sin(t * 0.6 + q.ph) * 0.03, -e * 0.24 + (e < 0.6 ? 0.25 * c.f : 0));
      q.g.rotation.set(Math.sin(t * 0.4 + q.ph) * 0.03, d * lerp(0.03, 0.09, f), -d * lerp(0.055, 0.075, f));
    });
    return Math.abs(tx - c.x) + Math.abs(ty - c.y) + Math.abs(tk - c.k) + Math.abs((on ? 1 : 0) - c.f) + Math.abs(td - c.dim) > 0.004;
  }
  let born = 0, live = false, hidden = false;
  stage.onFrame(dt => {
    if (!L || !live) return false;
    const now = (performance.now() - t0) / 1000, ambient = !RM && quality.tier >= 2; born += dt; if (!RM) T.value += dt; lively = Math.max(0, lively - dt);
    let busy = born < 2.4 && !RM;
    for (const c of clusters) { busy = place(c, dt, T.value, born) || busy; if (c.g.visible) c.motif?.update(T.value, RM ? 0 : dt, c.f); }
    if (!rig.down) { [rig.yaw, rig.vy] = band(rig.yaw, rig.vy, 0, 0, dt, false, 26, 7); [rig.pitch, rig.vp] = band(rig.pitch, rig.vp, 0, 0, dt, false, 26, 7); }
    const par = !RM && fine && ptr.in && !rig.down; rig.py = damp(rig.py, par ? ptr.nx * 0.03 : 0, 3, dt); rig.pp = damp(rig.pp, par ? -ptr.ny * 0.02 : 0, 3, dt);
    // the plane the picture forms in must match the DOM's, so the field comes to rest square while one shows
    const sq = cloud.to === 'name' ? 1 : 0; rig.sq = damp(rig.sq ?? 1, sq, 8, dt); field.rotation.set(rig.pitch + rig.pp * rig.sq, rig.yaw + rig.py * rig.sq, 0);

    if (!RM) { PU.uAsm.value = Math.min(2, born * 1.25); PU.uNameA.value = Math.min(2, born * 1.4); }
    pv.x *= Math.exp(-dt * 5); pv.y *= Math.exp(-dt * 5);
    followLetters();
    if (cloud.t < 99) { cloud.t += dt * cloud.speed; if (cloud.t >= cloud.total) { cloud.t = 99; cloud.landed = true; if (cloud.queued !== undefined) { const q = cloud.queued; cloud.queued = undefined; start(q); } } }
    PU.uT.value = cloud.t;
    // the crisp type stands in the sand while it rests, and makes way when the sand travels
    const named = cloud.to === 'name' && cloud.queued === undefined && (cloud.landed || cloud.t > cloud.total - cloud.P.land * 0.6);
    if (hidden === named) { hidden = !named; root.toggleAttribute('data-pic', hidden); }
    PU.uFaint.value = RM ? (named ? 0.3 : 1) : damp(PU.uFaint.value, named ? 0.3 : 1, named ? 4 : 18, dt); PU.uGrain.value = damp(PU.uGrain.value, cloud.to === 'name' ? 1 : phone ? 1.25 : 1.35, 6, dt);
    PU.uNow.value = now; PU.uHLive.value = now < hist.live ? 1 : 0; PU.uThermal.value = damp(PU.uThermal.value, fine && ptr.in && !rig.down && !focus ? 1 : 0, 6, dt); PU.uPtr.value.set(ptr.nx, ptr.ny);
    return ambient || busy || lively > 0 || cloud.t < 99 || now < hist.live || !!rig.down || Math.abs(rig.yaw) + Math.abs(rig.pitch) > 0.001;
  });

  // what each project really draws, in screen px (the overlap check reads this; drifting petals and dust don't count)
  const box = new THREE.Box3(), pt = new THREE.Vector3();
  window.__homeRects = () => clusters.filter(c => c.g.visible).map(c => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const walk = o => {
      if (o.userData.airy || !o.visible) return;
      if (o.geometry) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox); for (let i = 0; i < 8; i++) { pt.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(o.matrixWorld).project(camera); const x = (pt.x + 1) / 2 * W, y = (1 - pt.y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
      o.children.forEach(walk);
    };
    walk(c.g); return { id: c.s.id, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  });

  const relayout = () => {
    let r = L.name.max * K / 2; for (const k in pics) delete pics[k]; r = Math.max(r, L.pic.w * K / 2, L.pic.h * K / 2);
    PU.uBoxR.value = r; PU.uFar.value = r * 0.42; PU.uBoxC.value.set(wx(L.pic.x + L.pic.w / 2), wy(L.pic.y + L.pic.h / 2));
  };
  const off = onQuality(q => { if (q.tier === 0) { live = false; onLive(false); stage.setActive(false); stage.canvas.style.display = 'none'; root.removeAttribute('data-pic'); } else { points.geometry.setDrawRange(0, PN); } });
  Promise.all(clusters.map(c => c.ready)).then(async () => {
    try { await document.fonts.load(`${NAME_FROM.wght} 100px Archivo`); } catch { /* the fallback face will do */ }
    if (dead || quality.tier === 0) return;
    await stage.ready();
    if (dead || quality.tier === 0) return;
    stage.resize(); if (L) relayout(); sampleName(); settle('name'); live = true; stage.canvas.style.visibility = ''; onLive(true); if (focus) request(focus); wake(3);
    // the other pictures, one at a time, once things are calm
    let i = 0; const next = () => { if (!dead && i < SCENES.length) load(SCENES[i++].id).then(() => setTimeout(next, 220), () => setTimeout(next, 220)); }; setTimeout(next, 2500);
  });

  return {
    set(state) {
      if (dead) return;
      const moved = state.L !== L, f0 = focus; L = state.L; focus = state.focus;
      if (state.active !== active) { active = state.active; stage.setActive(active); if (!active) root.removeAttribute('data-pic'); else hidden = !hidden; }
      // the name is read again after the DOM has moved to the new layout
      if (moved) requestAnimationFrame(() => { if (dead || !live) return; stage.resize(); relayout(); sampleName(); settle(focus || 'name'); wake(); });
      if (focus !== f0) {
        cloud.wish = focus || 'name'; if (focus) clusters.find(c => c.s.id === focus)?.motif?.poke?.();
        const at = id => { const r = L.items[SCENES.findIndex(s => s.id === id)].rest.art; return [r.x + r.w / 2, r.y + r.h / 2]; }, a = f0 ? at(f0) : [W / 2, H / 2], b = focus ? at(focus) : [W / 2, H / 2];
        cloud.wind = windFrom(pv.x, pv.y, [b[0] - a[0] || 1, a[1] - b[1]]); cloud.snap = ptr.in ? clamp((Math.hypot(pv.x, pv.y) - 300) / 1200, 0, 1) : 0.3;
        if (live) request(cloud.wish);
      }
      wake(2.5);
    },
    dispose() {
      dead = true; off(); delete window.__homeRects;
      root.removeEventListener('pointermove', onMove); root.removeEventListener('pointerdown', onDown); root.removeEventListener('pointerleave', onLeave); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp);
      root.removeAttribute('data-pic'); stage.dispose();
    },
  };
}
