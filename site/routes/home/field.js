// Home: the field engine. A three.js world driven by React Three Fiber (see FieldScene at the end):
// eight project clusters (card fans + motifs), dust around each, and the sand cloud that is his name
// and gathers into each project's key image. Ported from the earlier home screen and reworked for the redo.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';
import { html, useThree, useFrame, useEffect, useMemo, DATA, img, RM, APP, go } from '../../core.js';
import {
  clamp, lerp, damp, easeOut3, easeIO, easeBack, rng, CL_R, layoutField, clampLabel, fanLayout, band, resist,
  sampleMask, hexRGB, kindOf, cardSize, oklchToSRGB, LIGHTS, travelOf, cloudParams, cloudSafe, cloudTotal,
  toneMap, samplePicture, pickTrackers, linkPairs, pictureBox, windFrom,
} from './util.js';
import { makeMotifs } from './motifs.js';
import { rollText } from '../work/feel.js';

export const NAME_TEXT = 'Vaidant Tyagi';
// The name's resting settings (React Bits Variable Proximity "from"). The sand is sampled with the same font.
export const NAME_FROM = { wght: 400, wdth: 75 };
export const NAME_TO = { wght: 900, wdth: 125 };
const nameFont = (px, w = NAME_FROM.wght) => `${w} ${px}px Archivo, system-ui, sans-serif`;
let measureCtx = null;
/** Font size (px) that makes the resting name `wpx` wide. */
export function fitName(wpx) {
  measureCtx ||= document.createElement('canvas').getContext('2d');
  measureCtx.font = nameFont(100); try { measureCtx.fontStretch = 'condensed'; } catch { }
  const tw = measureCtx.measureText(NAME_TEXT).width || 480;
  return clamp(100 * wpx / tw, 30, 168);
}

/** Where the name sits (screen px) and how big it is, for a W x H home screen. Shared by the DOM name and the sand. */
export function nameSpecFor(W, H, phone, L = layoutField(W, H, phone)) {
  const cx = W / 2 + L.nameX / L.k, cy = H / 2 - L.nameY / L.k - (L.ins.portrait ? 0 : 20), w = L.nameW / L.k * (L.ins.compact ? 0.96 : 0.9);
  // portrait: the name has a band of fixed height above the projects, so its size is capped there
  return { cx, cy, w, fs: L.ins.portrait ? Math.min(fitName(w), 76) : fitName(w), compact: L.ins.compact };
}
export const isPhone = () => matchMedia('(pointer: coarse), (max-width: 900px)').matches;

export function createField({ scene, camera, bus }) {
  const PHONE = isPhone();
  const FINE = matchMedia('(pointer: fine)').matches && !PHONE;
  const scenes = DATA.scenes;
  const field = new THREE.Group(); field.name = 'field';
  const lights = new THREE.Group();
  lights.add(new THREE.HemisphereLight(0xf2f0ff, 0x1a1820, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-6, 10, 12); lights.add(sun);
  const root = new THREE.Group(); root.add(lights, field);
  const maxAniso = 8;
  let W = 1, H = 1, L = layoutField(1440, 900, PHONE), dpr = 1;
  const disposers = [];

  /* ---------- shared shader bits ---------- */
  const FIGMA = new THREE.Color('#0d99ff');
  const T = { time: { value: 0 } };
  const faceVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
  const faceFS = `
    uniform sampler2D map; uniform float uHas, uHover, uAspect, uTime, uOn, uDim, uCorner, uCrt;
    uniform vec3 uC0, uC1, uBlue; uniform vec2 uTexel, uPtr, uPtr2; uniform vec4 uWin;
    varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
    vec3 tex(vec2 uv){ return texture2D(map, uWin.xy + uv * uWin.zw).rgb; }
    void main(){
      vec2 uv = vUv;
      vec2 a = vec2(uAspect, 1.);
      vec2 q = abs(uv - .5) * a; vec2 hb = a * .5 - uCorner;
      if (length(max(q - hb, 0.)) - uCorner > 0.) discard;
      vec3 col = uHas > .5 ? tex(uv) : mix(uC1, uC0, uv.y);
      if (uHover > .002 && uHas > .5) {
        vec2 p = (uv - uPtr) * a, p2 = (uv - uPtr2) * a;
        float ang = atan(p.y, p.x);
        float r1 = .17 * uHover * (1. + .1 * sin(ang * 3. + uTime * 2.2) + .06 * sin(ang * 5. - uTime * 3.1));
        float r2 = .11 * uHover;
        float f = r1 * r1 / (dot(p, p) + 1e-5) + r2 * r2 / (dot(p2, p2) + 1e-5);
        float inside = smoothstep(.92, 1.08, f);
        vec2 e = uTexel * 1.6;
        float tl = lum(tex(uv + e * vec2(-1., 1.))), tc = lum(tex(uv + e * vec2(0., 1.))), tr = lum(tex(uv + e * vec2(1., 1.)));
        float ml = lum(tex(uv + e * vec2(-1., 0.))), mr = lum(tex(uv + e * vec2(1., 0.)));
        float bl = lum(tex(uv + e * vec2(-1., -1.))), bc = lum(tex(uv + e * vec2(0., -1.))), br = lum(tex(uv + e * vec2(1., -1.)));
        float gx = (tr + 2. * mr + br) - (tl + 2. * ml + bl), gy = (tl + 2. * tc + tr) - (bl + 2. * bc + br);
        float edge = smoothstep(.08, .45, length(vec2(gx, gy)));
        vec3 wire = mix(vec3(.012, .02, .045), uBlue, edge);
        col = mix(col, wire, inside);
        float rim = smoothstep(.75, .95, f) - smoothstep(.98, 1.25, f);
        col = mix(col, uBlue, clamp(rim, 0., 1.) * .9 * uHover);
      }
      if (uCrt > .5 && uOn < 1.) {
        float w = smoothstep(0., .35, uOn), h = smoothstep(.3, 1., uOn);
        float vis = step(abs(uv.x - .5), w * .5) * step(abs(uv.y - .5), max(h * .5, .004));
        col = col * vis + vis * (1. - h) * vec3(.85, .9, 1.);
      }
      col *= uDim;
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`;
  function faceMat(o) {
    return new THREE.ShaderMaterial({
      vertexShader: faceVS, fragmentShader: faceFS,
      uniforms: {
        map: { value: null }, uHas: { value: 0 }, uHover: { value: 0 }, uAspect: { value: o.aspect }, uTime: T.time,
        uOn: { value: 1 }, uDim: { value: 1 }, uCorner: { value: o.corner || 0 }, uCrt: { value: o.crt ? 1 : 0 },
        uC0: { value: new THREE.Color(o.c0) }, uC1: { value: new THREE.Color(o.c1) }, uBlue: { value: FIGMA },
        uTexel: { value: new THREE.Vector2(1 / 1000, 1 / 1000) }, uPtr: { value: new THREE.Vector2(.5, .5) }, uPtr2: { value: new THREE.Vector2(.5, .5) },
        uWin: { value: new THREE.Vector4(0, 0, 1, 1) },
      },
    });
  }
  // engraved stone (ACM)
  const stoneFS = `
    uniform sampler2D map; uniform float uHas, uDim; uniform vec3 uStone, uInk; uniform vec2 uTexel; varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    void main(){
      vec3 col = uStone;
      if (uHas > .5) {
        float l0 = lum(texture2D(map, vUv).rgb), l1 = lum(texture2D(map, vUv + uTexel * vec2(1.4, -1.4)).rgb);
        float i0 = 1. - smoothstep(.28, .6, l0), i1 = 1. - smoothstep(.28, .6, l1);
        col = mix(uStone, uInk, i0 * .92) + (i1 - i0) * .16;
      }
      col *= .93 + .07 * hash(floor(vUv * 220.));
      gl_FragColor = vec4(col * uDim, 1.);
      #include <colorspace_fragment>
    }`;

  /* ---------- texture loading (lazy, per cluster) ---------- */
  const loader = new THREE.TextureLoader();
  function prepTex(t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
  const imgCache = {}, texCache = {};
  // phones: cap card textures at 1024px on the long side (a card never fills more than ~600 device px there), so ~20 textures fit mid-phone GPU memory
  const TEX_CAP = PHONE ? 1024 : 2048;
  function shrink(t) {
    const im = t.image, s = im && im.width ? Math.min(1, TEX_CAP / Math.max(im.width, im.height)) : 1;
    if (s < 1) { const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; }
    return t;
  }
  function texFor(key) { return texCache[key] || (texCache[key] = loader.loadAsync(img(key)).then(shrink).then(prepTex)); }
  function loadImage(src) {
    if (!imgCache[src]) imgCache[src] = new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
    return imgCache[src];
  }
  function cropTex(src, [x, y, w, h], scale = 2) {
    return loadImage(src).then(im => {
      const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, w * scale, h * scale);
      return prepTex(new THREE.CanvasTexture(c));
    });
  }

  /* ---------- shared geometries ---------- */
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  const geoCache = {};
  function rbox(w, h, d, r) {
    const key = [w, h, d, r].map(v => v.toFixed(3)).join();
    return geoCache[key] || (geoCache[key] = new RoundedBoxGeometry(w, h, d, 3, r));
  }

  /* ======================================================================
     CLUSTERS
     ====================================================================== */
  const clusters = [];
  const faces = [];         // pickable card faces
  const pickables = [];     // everything raycastable (faces + motifs)
  const spheres = [];       // one invisible hit sphere per cluster
  const hitGeo = new THREE.SphereGeometry(CL_R * 0.92, 16, 12), hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const maxCards = PHONE ? 3 : 5;

  function mkCard(c, key, i) {
    const w = DATA.works[key], ar = w.w / w.h2, kind = kindOf(key, w), sz = cardSize(kind, ar);
    const pal = c.scene.pal;
    const g = new THREE.Group();
    let body, bm, faceZ, corner = 0, m = { x: 0.06, y: 0.06, yb: 0.06, d: 0.03, r: 0.03, col: '#efeeea' };
    if (kind === 'phone') m = { x: 0.08, y: 0.08, yb: 0.08, d: 0.12, r: 0.26, col: '#141418' }, corner = 0.2;
    else if (kind === 'ereader') m = { x: 0.16, y: 0.16, yb: 0.42, d: 0.12, r: 0.14, col: '#2a2a2c' };
    else if (kind === 'panel') m = { x: 0.07, y: 0.07, yb: 0.07, d: 0.06, r: 0.06, col: '#1c1c21' };
    else if (kind === 'screen') m = { x: 0.08, y: 0.08, yb: 0.08, d: 0.08, r: 0.07, col: '#121216' };
    const bw = sz.w + m.x * 2, bh = sz.h + m.y + m.yb;
    bm = new THREE.MeshStandardMaterial({ color: m.col, roughness: kind === 'print' ? 0.9 : 0.45, metalness: kind === 'phone' ? 0.3 : 0.05 });
    body = new THREE.Mesh(rbox(bw, bh, m.d, m.r), bm);
    body.position.y = (m.yb - m.y) / 2;
    g.add(body);
    const fm = faceMat({ aspect: ar, corner: corner / sz.h, crt: kind === 'screen' || kind === 'panel', c0: pal[0], c1: pal[1] });
    const face = new THREE.Mesh(unitPlane, fm);
    face.scale.set(sz.w, sz.h, 1); faceZ = m.d / 2 + 0.002; face.position.z = faceZ;
    face.userData = { card: true, key, cluster: c, w: sz.w, h: sz.h };
    g.add(face);
    c.mats.push(bm); c.smats.push(fm);
    faces.push(face); pickables.push(face);
    c.root.add(g);
    return { g, face, key, kind, size: { w: bw, h: bh }, hover: 0, ptr: new THREE.Vector2(.5, .5), ptr2: new THREE.Vector2(.5, .5), seed: i * 1.7 + c.i, loaded: false };
  }

  function buildCluster(sc, i) {
    const c = { scene: sc, id: sc.id, i, root: new THREE.Group(), base: new THREE.Vector3(), mats: [], smats: [], cards: [], focus: 0, dim: 1, appear: 0, loaded: false, motif: {}, update: null, tap: null };
    c.root.userData.cluster = c;
    const keys = sc.order.slice(0, maxCards);
    c.cards = keys.map((k, j) => mkCard(c, k, j));
    c.cardsY = 0.25;
    field.add(c.root);
    const B = MOTIFS[sc.id]; if (B) B(c);
    // invisible hit sphere so the whole cluster responds to hover and taps
    const hs = new THREE.Mesh(hitGeo, hitMat); hs.userData.motif = c; c.root.add(hs); spheres.push(hs);
    return c;
  }

  function regMat(c, m) { if (m.uniforms) c.smats.push(m); else c.mats.push(m); return m; }
  function std(c, color, o = {}) { return regMat(c, new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...o })); }
  function basic(c, color, o = {}) { return regMat(c, new THREE.MeshBasicMaterial({ color, ...o })); }

  /* ---------- motifs per project ---------- */
  const K = { PHONE, regMat, std, basic, faceMat, faceVS, stoneFS, texFor, cropTex, T, pickables, rbox, unitPlane, maxAniso, camera };
  const MOTIFS = makeMotifs(K);
  scenes.forEach((s, i) => clusters.push(buildCluster(s, i)));

  /* ======================================================================
     PARTICLES: the name + dust around each cluster
     ====================================================================== */
  const NAME_N = PHONE ? 18000 : 64000, DUST_N = PHONE ? 7000 : 26000;
  const HN = 32; // pointer samples kept for the dispersion (about 1.6 s of movement)
  const PN = NAME_N + DUST_N;
  const pgeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(PN * 3), pStart = new Float32Array(PN * 3), pSeed = new Float32Array(PN * 4);
  {
    const R = rng(42);
    for (let i = 0; i < PN; i++) {
      const isName = i < NAME_N;
      const r = 26 + R() * 24, a = R() * 6.283, b = Math.acos(2 * R() - 1);
      pStart.set([Math.sin(b) * Math.cos(a) * r, Math.sin(b) * Math.sin(a) * r * 0.7, Math.cos(b) * r * 0.6], i * 3);
      pSeed.set([R(), R(), isName ? 0.7 + R() * 0.6 : 0.5 + R() * 1.1, isName ? 0 : 1], i * 4);
      if (!isName) {
        const ci = i % 9; // 8 clusters + free field
        const rr = 2.6 + Math.pow(R(), 0.6) * 3.6, aa = R() * 6.283;
        if (ci < 8) pPos.set([Math.cos(aa) * rr, (R() - .5) * 5, Math.sin(aa) * rr * 0.7], i * 3);
        else pPos.set([(R() - .5) * 60, (R() - .5) * 36, (R() - .5) * 40 - 6], i * 3);
        pSeed[i * 4 + 3] = 1 + ci; // type 1..9
      }
    }
  }
  pgeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pgeo.setAttribute('aStart', new THREE.BufferAttribute(pStart, 3));
  pgeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 4));
  // which letter of the name each grain belongs to, so the sand follows the type as Variable Proximity reshapes it
  const pLet = new Float32Array(PN); const aLet = new THREE.BufferAttribute(pLet, 1); pgeo.setAttribute('aLet', aLet);
  const NL = NAME_TEXT.length;
  // the gathering cloud: every name point has a place in the picture it comes from and the one it goes to (xyz + tone)
  const aFrom = new THREE.BufferAttribute(new Float32Array(PN * 4), 4), aTo = new THREE.BufferAttribute(new Float32Array(PN * 4), 4);
  aFrom.setUsage(THREE.DynamicDrawUsage); aTo.setUsage(THREE.DynamicDrawUsage);
  pgeo.setAttribute('aFrom', aFrom); pgeo.setAttribute('aTo', aTo);
  const PU = {
    uTime: T.time, uAsm: { value: RM ? 2 : 0 }, uNameA: { value: 0 }, uPx: { value: 1 }, uThermal: { value: 0 },
    uPtr: { value: new THREE.Vector2(9, 9) }, uAspect: { value: 1 }, uDust: { value: new THREE.Vector3() },
    uCl: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, uClDim: { value: new Float32Array(9).fill(1) },
    // cloud timeline + drift
    uT: { value: 99 }, uBlow: { value: 0.36 }, uSplash: { value: 0.3 }, uHang: { value: 0.16 }, uGather: { value: 0.44 }, uLand: { value: 0.34 },
    uKick: { value: 1 }, uMelt: { value: 0 }, uFar: { value: 3 }, uWind: { value: new THREE.Vector2(1, 0) }, uBoxC: { value: new THREE.Vector2() }, uBoxR: { value: 6 },
    uScan: { value: new THREE.Vector2(0, 0) }, uLight: { value: new THREE.Color(1, 1, 1) }, uFaint: { value: 0.32 }, uLet: { value: Array.from({ length: NL }, () => new THREE.Vector3(0, 0, 1)) }, uLetOn: { value: new THREE.Vector2(1, 1) },
    // dispersion: the pointer's recent path (see DISPERSE below)
    uHA: { value: Array.from({ length: HN }, () => new THREE.Vector4(0, 0, -99, 0)) }, uHB: { value: Array.from({ length: HN }, () => new THREE.Vector4(0, 0, 0.1, 0)) },
    uNow: { value: 0 }, uHLive: { value: 0 }, uTanH: { value: 0.38 },
  };
  /* DISPERSE: the pointer blows the sand away and a spring drifts it back. No per-particle state on the CPU or GPU:
     the pointer's path is kept as a ring of HN samples (where, when, how hard, which way it moved, how wide), and each
     grain sums the impulse response of an underdamped spring to every sample near it. So a sweep carries the grains along
     its direction, they overshoot a hair and settle home; a press is one strong, wide sample (a burst). */
  const pmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: PU,
    vertexShader: `
      uniform float uTime, uAsm, uNameA, uPx, uThermal, uAspect; uniform vec2 uPtr; uniform vec3 uCl[9]; uniform float uClDim[9];
      uniform vec3 uLet[${NL}]; uniform vec2 uLetOn;
      uniform float uFaint; uniform float uT, uBlow, uSplash, uHang, uGather, uLand, uKick, uMelt, uFar, uBoxR; uniform vec2 uWind, uBoxC, uScan;
      uniform vec4 uHA[${HN}]; uniform vec4 uHB[${HN}]; uniform float uNow, uHLive, uTanH;
      // sum of spring kicks from the pointer's recent path, in aspect-corrected screen units (1 = half the screen height)
      vec2 disperse(vec2 sp, float h1, float h2, out float energy){
        vec2 acc = vec2(0.); energy = 0.;
        vec2 q = sp * vec2(uAspect, 1.);
        for (int i = 0; i < ${HN}; i++) {
          vec4 A = uHA[i];
          float age = uNow - A.z;
          if (A.w <= 0. || age < 0. || age > 2.2) continue;
          vec4 B = uHB[i];
          vec2 d = q - A.xy; float r = B.z;
          float w = exp(-dot(d, d) / (r * r));
          if (w < .004) continue;
          vec2 dir = d / (length(d) + 1e-4);
          // blown outward, carried along the pointer's motion, and curled a little so it reads as wind, not a ring
          vec2 push = dir + B.xy + vec2(-dir.y, dir.x) * (h2 - .5) * .9;
          float om = B.w, od = om * .835; // damping ratio .55: one soft overshoot
          acc += push * (w * A.w * exp(-.55 * om * age) * sin(od * age) / od);
          energy += w * A.w * exp(-2.4 * age);
        }
        acc *= .6 + .8 * h1;
        float l = length(acc); if (l > .55) acc *= .55 / l;
        return acc;
      }
      attribute vec3 aStart; attribute vec4 aSeed; attribute vec4 aFrom; attribute vec4 aTo; attribute float aLet;
      varying float vHeat; varying float vA; varying float vT; varying float vTone; varying float vScan;
      // the drift line crosses the cloud: sand blows off the fading side, hangs, then gathers into the next picture
      vec3 cloud(out float tone, out float air, out float fade){
        vec3 A = aFrom.xyz, B = aTo.xyz;
        vec3 Lt = uLet[int(aLet + .5)];
        if (uLetOn.x > .5) A.x = Lt.y + (A.x - Lt.x) * Lt.z;
        if (uLetOn.y > .5) B.x = Lt.y + (B.x - Lt.x) * Lt.z;
        float h1 = fract(aSeed.x*7.31 + aSeed.y*3.17), h2 = fract(aSeed.x*13.7 + aSeed.y*5.3), h3 = fract(aSeed.x*3.9 + aSeed.y*11.1);
        float j = aSeed.y * .08;
        vec2 W = uWind, P = vec2(-W.y, W.x);
        float dA, dB;
        if (uMelt > .5) {
          dA = fract(sin(floor((A.x - uBoxC.x)*2.2)*12.9898)*43758.55);
          dB = fract(sin(floor((B.x - uBoxC.x)*2.2)*78.233)*43758.55);
        } else {
          dA = clamp(dot(A.xy - uBoxC, W)/uBoxR*.5 + .5, 0., 1.);
          dB = 1. - clamp(dot(B.xy - uBoxC, W)/uBoxR*.5 + .5, 0., 1.);
        }
        float t0 = dA*uBlow + j, lin = clamp((uT - t0)/uSplash, 0., 1.);
        float sOut = uMelt > .5 ? lin*lin : 1. - pow(1. - lin, 3.);
        float hang = uBlow + uSplash + .08, tIn = hang + uHang + dB*uGather + j;
        float sIn = pow(1. - clamp((uT - tIn)/uLand, 0., 1.), 3.);
        float g = smoothstep(hang, tIn, uT);
        vec3 oO, oI;
        if (uMelt > .5) {
          float yA = clamp((A.y - uBoxC.y)/uBoxR*.5 + .5, 0., 1.), yB = clamp((B.y - uBoxC.y)/uBoxR*.5 + .5, 0., 1.);
          oO = vec3((h2 - .5)*.12, -uFar*(.55 + .9*(1. - yA))*(.7 + .6*h1), (h3 - .5)*.2);
          oI = vec3((h3 - .5)*.12, uFar*(.4 + .9*yB)*(.7 + .6*h2), 0.);
        } else {
          float far = uFar*(.45 + .8*h1);
          oO = vec3(W*far*uKick + P*(h2 - .5)*uFar*.7, (h3 - .5)*uFar*.6);
          oI = vec3(W*far*1.15 + P*(h3 - .5)*uFar*.8, (h2 - .5)*uFar*.6);
        }
        air = mix(sOut, sIn, g);
        float arc = sin(g*3.14159)*(1. - uMelt);
        vec3 p = mix(A + oO*sOut, B + oI*sIn, g);
        p += vec3(P*arc*(h1 - .5)*uFar*1.2, arc*(h2 - .5)*uFar*.8);
        p += vec3(sin(uTime*1.7 + h1*40.), cos(uTime*1.3 + h2*50.), sin(uTime*1.1 + h3*30.)) * .3*air*(1. - uMelt);
        tone = mix(aFrom.w, aTo.w, g);
        fade = uMelt > .5 ? 1. - .95*air : 1. - .35*air;
        return p;
      }
      void main(){
        float isName = step(aSeed.w, .5);
        float delay = aSeed.y * .45;
        float a = clamp(((isName > .5 ? uNameA : uAsm) - delay) / .6, 0., 1.); a = 1. - pow(1. - a, 3.);
        vec3 tgt; float dim = 1., tone = 1., air = 0., fade = 1.;
        vScan = 0.;
        if (isName > .5) {
          tgt = cloud(tone, air, fade);
          tgt += vec3(sin(uTime*.6 + aSeed.x*40.), cos(uTime*.5 + aSeed.x*30.), sin(uTime*.4 + aSeed.x*20.)*2.5) * .028;
          float sd = (tgt.y - uScan.x) / .22;
          vScan = exp(-sd*sd) * uScan.y * (1. - air);
        } else {
          int ci = clamp(int(aSeed.w + .5) - 1, 0, 8);
          float ang = uTime * (.04 + aSeed.x * .1) * (fract(aSeed.x*7.)>.5 ? 1. : -1.);
          float c = cos(ang), s = sin(ang);
          vec3 o = vec3(c*position.x - s*position.z, position.y + sin(uTime*.3 + aSeed.x*9.)*.25, s*position.x + c*position.z);
          if (ci == 8) o = position + vec3(sin(uTime*.05+aSeed.x*6.)*1.5, cos(uTime*.04+aSeed.x*5.)*1.2, 0.);
          tgt = uCl[ci] + o; dim = uClDim[ci];
        }
        vec3 p = mix(aStart, tgt, a);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vec4 cp = projectionMatrix * mv;
        vec2 sp = cp.xy / cp.w; vec2 d = (sp - uPtr) * vec2(uAspect, 1.);
        float dist = length(d);
        float heat = exp(-dist*dist / .028) * uThermal;
        float energy = 0.;
        if (uHLive > .5) {
          float h1 = fract(aSeed.x*7.31 + aSeed.y*3.17), h2 = fract(aSeed.x*13.7 + aSeed.y*5.3);
          vec2 kick = disperse(sp, h1, h2, energy) * (isName > .5 ? 1. : .7);
          float dz = -mv.z;
          mv.xy += kick * dz * uTanH;          // screen units to view space at this depth
          mv.z += length(kick) * dz * .35 * (h2 - .3);
        }
        energy = clamp(energy, 0., 1.);
        vHeat = heat;
        float depth = -mv.z;
        gl_Position = projectionMatrix * mv;
        float sz = isName > .5 ? 2.1 * mix(.7, 1., tone) * (1. - .2*air) : 1.6;
        gl_PointSize = uPx * aSeed.z * sz * 30. / max(depth, .6);
        // grains that are blown off the type show at full strength while they fly, then fade back into it
        float na = isName > .5 ? (.9 * mix(.22, 1., tone) * fade + vScan*.35) * mix(uFaint, 1., energy) : .5 + .4 * energy;
        vA = smoothstep(.4, 2.5, depth) * (1. - smoothstep(45., 80., depth)) * (.25 + .75 * a) * na * dim;
        vT = isName; vTone = tone;
      }`,
    fragmentShader: `
      uniform vec3 uLight;
      varying float vHeat; varying float vA; varying float vT; varying float vTone; varying float vScan;
      vec3 thermal(float h){
        vec3 c = mix(vec3(.12,.05,.45), vec3(.75,.08,.55), smoothstep(.0,.3,h));
        c = mix(c, vec3(1.,.32,.08), smoothstep(.25,.55,h));
        c = mix(c, vec3(1.,.85,.2), smoothstep(.5,.8,h));
        return mix(c, vec3(1.,1.,.92), smoothstep(.8,1.,h));
      }
      void main(){
        float d = length(gl_PointCoord - .5); if (d > .5) discard;
        float a = smoothstep(.5, .2, d) * vA;
        vec3 lit = uLight * mix(.3, 1., vTone) + uLight * vScan * .6;
        vec3 base = mix(vec3(.62,.62,.68), lit, vT);
        vec3 col = mix(base, thermal(vHeat), smoothstep(.04, .35, vHeat));
        gl_FragColor = vec4(col, a * (1. + vHeat*.6));
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(pgeo, pmat); points.frustumCulled = false; points.renderOrder = 2; field.add(points);

  /* ======================================================================
     THE NAME IN SAND: sampled from the same font, size and place as the DOM name (Variable Proximity)
     ====================================================================== */
  let nameReady = 0, nameJob = 0, disposed = false, wakeAt = performance.now(), restLet = [];
  /** Each frame: where every letter of the DOM name is now (Variable Proximity widens and narrows them). */
  function followLetters() {
    PU.uLetOn.value.set(cloud.from === 'name' ? 1 : 0, cloud.to === 'name' ? 1 : 0);
    const spans = restLet.length ? bus.nameLetters?.() : null;
    if (!spans || spans.length !== restLet.length) return;
    const rl = homeEl.getBoundingClientRect().left;
    spans.forEach((sp, j) => {
      const r = sp.getBoundingClientRect(), q = restLet[j], u = PU.uLet.value[j];
      u.set(q.c0, ((r.left + r.right) / 2 - rl - W / 2) * L.k, q.w > 0 ? r.width / q.w : 1);
    });
  }
  function nameBox() { return nameSpecFor(W, H, PHONE, L); }
  async function buildName() {
    const job = ++nameJob;
    try { await Promise.race([document.fonts.load(nameFont(100)), new Promise(r => setTimeout(r, 1400))]); } catch { }
    if (job !== nameJob || disposed) return;
    const b = nameBox(), fs = b.fs;
    bus.onName?.(b);
    const sc = PHONE ? 1.25 : 1.5;
    const cw = Math.ceil(b.w * 1.3 * sc), ch = Math.ceil(fs * 1.6 * sc);
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.font = nameFont(fs * sc); try { g.fontStretch = 'condensed'; } catch { }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    const m = g.measureText(NAME_TEXT);
    const A = m.fontBoundingBoxAscent || fs * sc * 0.9, D = m.fontBoundingBoxDescent || fs * sc * 0.22;
    // draw each letter where the DOM put it (so the sand sits exactly in the type), or the whole line if the DOM isn't there
    const spans = bus.nameLetters?.() || [], rr = homeEl.getBoundingClientRect();
    restLet = [];
    if (spans.length && spans[0].getBoundingClientRect().width > 0) {
      for (const sp of spans) {
        const r0 = sp.getBoundingClientRect(); restLet.push({ l: r0.left - rr.left, r: r0.right - rr.left, w: r0.width });
        const r = sp.getBoundingClientRect(), x = r.left - rr.left + r.width / 2, top = r.top - rr.top;
        const lx = (x - b.cx) * sc + cw / 2, base = (top - b.cy) * sc + ch / 2 + (r.height * sc - (A + D)) / 2 + A;
        g.fillText(sp.textContent, lx, base);
      }
    } else g.fillText(NAME_TEXT, cw / 2, ch / 2 + (A - D) / 2);
    const data = g.getImageData(0, 0, cw, ch).data;
    const pts = sampleMask(data, cw, ch, NAME_N, cw * L.k / sc, rng(3), 0.35);
    const wx = (b.cx - W / 2) * L.k, wy = -(b.cy - H / 2) * L.k;
    for (let i = 0; i < NAME_N; i++) {
      const x = pts[i * 3] + wx, y = pts[i * 3 + 1] + wy, z = pts[i * 3 + 2];
      pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
      nameArr[i * 4] = x; nameArr[i * 4 + 1] = y; nameArr[i * 4 + 2] = z; nameArr[i * 4 + 3] = 1;
      let li = 0;
      if (restLet.length) { const sx = W / 2 + x / L.k; let bd = Infinity; restLet.forEach((q, j) => { const d = sx < q.l ? q.l - sx : sx > q.r ? sx - q.r : 0; if (d < bd) { bd = d; li = j; } }); }
      pLet[i] = li;
    }
    aLet.needsUpdate = true;
    restLet.forEach((q, j) => { q.c0 = ((q.l + q.r) / 2 - W / 2) * L.k; });
    pgeo.attributes.position.needsUpdate = true;
    settleCloud();
    if (!nameReady) nameReady = performance.now();
    wakeAt = performance.now();
  }
  /* ======================================================================
     THE GATHERING CLOUD: the name's points take the shape of a project's key image
     ====================================================================== */
  const nameArr = new Float32Array(NAME_N * 4);
  const toneRes = {}, toneJob = {}, picCache = {};
  const cloud = { from: 'name', to: 'name', t: 99, P: cloudParams('swarm'), speed: 1, queued: undefined, landed: true, landT: 0, want: 'name', wantSince: 0, rect: null };
  cloud.total = cloudTotal(cloud.P);
  const keyCluster = k => clusters.find(c => c.scene.key === k) || null;
  const workOf = k => DATA.works[k];
  /** Brightness of a key image on a small canvas (cached). */
  function loadTones(key) {
    if (toneJob[key]) return toneJob[key];
    return (toneJob[key] = loadImage(img(key)).then(im => {
      const w = workOf(key), ar = w.w / w.h2, long = PHONE ? 150 : 220;
      const tw = ar >= 1 ? long : Math.max(8, Math.round(long * ar)), th = ar >= 1 ? Math.max(8, Math.round(long / ar)) : long;
      const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
      const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, tw, th);
      toneRes[key] = toneMap(g.getImageData(0, 0, tw, th).data, tw, th);
      return toneRes[key];
    }).catch(() => { toneRes[key] = null; return null; }));
  }
  /** Targets for a picture in the current layout: positions, box, trackers and their links (cached until resize). */
  function picture(key) {
    if (picCache[key]) return picCache[key];
    const tm = toneRes[key]; if (!tm) return null;
    const w = workOf(key), box = pictureBox(L, w.w / w.h2);
    let hs = 7; for (const ch of key) hs = (hs * 31 + ch.charCodeAt(0)) >>> 0;
    const arr = samplePicture(tm, NAME_N, box.w, box.h, Math.min(box.w, box.h) * 0.16, rng(hs));
    const tr = PHONE ? [] : pickTrackers(arr, 18, box.w, box.h, rng(hs + 1));
    const links = linkPairs(tr.map(i => [arr[i * 4], arr[i * 4 + 1]]), box.w * 0.3);
    for (let i = 0; i < NAME_N; i++) { arr[i * 4] += box.x; arr[i * 4 + 1] += box.y; arr[i * 4 + 2] += box.z; }
    return (picCache[key] = { key, arr, box, tr, links, w });
  }
  const targetOf = k => k === 'name' ? nameArr : picture(k)?.arr;
  // only the name's part of the buffers ever changes (the dust's slots stay empty)
  function upload(at) { at.clearUpdateRanges(); at.addUpdateRange(0, NAME_N * 4); at.needsUpdate = true; }
  function uploadCloud() { upload(aFrom); upload(aTo); }
  /** Cut to a resting shape (first build, resize, reduced motion). */
  function settleCloud(key = cloud.to) {
    let src = targetOf(key); if (!src) { key = 'name'; src = nameArr; }
    aFrom.array.set(src); aTo.array.set(src); uploadCloud();
    cloud.from = cloud.to = key; cloud.queued = undefined; cloud.speed = 1; cloud.t = 99; PU.uT.value = 99;
    if (!cloud.landed) { cloud.landed = true; cloud.landT = performance.now(); }
  }
  function layoutCloud() {
    let r = L.nameW / 2;
    for (const sc of scenes) { const w = workOf(sc.key), b = pictureBox(L, w.w / w.h2); r = Math.max(r, b.w / 2, b.h / 2); }
    const gap = Math.abs(L.nameY - L.picY) / 2; r += gap;
    PU.uBoxR.value = r; PU.uFar.value = r * 0.5; PU.uBoxC.value.set(L.nameX, (L.nameY + L.picY) / 2);
    for (const k in picCache) delete picCache[k];
  }
  function startCloud(key, o) {
    const src = targetOf(key); if (!src) return false;
    aFrom.array.set(aTo.array.subarray(0, NAME_N * 4)); aTo.array.set(src); uploadCloud();
    const idOf = k => k === 'name' ? null : keyCluster(k)?.id;
    const mode = travelOf(idOf(cloud.to), idOf(key));
    const P = cloud.P = cloudParams(mode, o.snap); cloud.total = cloudTotal(P);
    const wd = mode === 'melt' ? [0, -1] : o.wind;
    PU.uWind.value.set(wd[0], wd[1]);
    PU.uBlow.value = P.blow; PU.uSplash.value = P.splash; PU.uHang.value = P.hang; PU.uGather.value = P.gather; PU.uLand.value = P.land;
    PU.uKick.value = P.kick; PU.uMelt.value = P.melt;
    cloud.from = cloud.to; cloud.to = key; cloud.t = 0; cloud.speed = 1; cloud.landed = false;
    return true;
  }
  /** Ask the cloud to become a picture (or the name). Retargets while no point has left yet, otherwise lands first (a little faster) and goes next. */
  function requestCloud(key, o) {
    if (key === cloud.to) { if (cloud.queued !== undefined) { cloud.queued = undefined; cloud.speed = 1; } return; }
    if (key === cloud.queued) return;
    const src = targetOf(key);
    if (!src) { loadTones(key); return; }
    if (RM) { cloud.landed = false; settleCloud(key); return; }
    if (cloud.t >= cloud.total) startCloud(key, o);
    else if (cloud.t < cloudSafe(cloud.P) - 0.03) { aTo.array.set(src); upload(aTo); cloud.to = key; }
    else { cloud.queued = key; cloud.speed = 1.8; }
  }
  function stepCloud(dt, now) {
    if (cloud.t < 99) {
      cloud.t = Math.min(99, cloud.t + dt * cloud.speed);
      if (cloud.t >= cloud.total) {
        cloud.t = 99;
        if (!cloud.landed) { cloud.landed = true; cloud.landT = now; }
        if (cloud.queued !== undefined) { const q = cloud.queued; cloud.queued = undefined; startCloud(q, lastWish); }
      }
    }
    PU.uT.value = cloud.t;
  }
  let lastWish = { wind: [1, 0], snap: 0.4 };
  /** What the cloud should be from what has focus. Short waits so passing over the gaps doesn't blow it around. */
  function wishCloud(focusC, now) {
    const want = focusC ? focusC.scene.key : 'name';
    if (want !== cloud.want) { cloud.want = want; cloud.wantSince = now; }
    const wait = want === 'name' ? 260 : 70;
    if (!nameReady || now - cloud.wantSince < wait) return;
    if (want === cloud.to && cloud.queued === undefined) return;
    // wind: the pointer's direction, or from the project we leave towards the one we pick
    const prev = cloud.to === 'name' ? null : keyCluster(cloud.to);
    const a = prev ? [prev.sx, prev.sy] : [W / 2, H / 2], b = focusC ? [focusC.sx, focusC.sy] : [W / 2, H / 2];
    let fb = [b[0] - a[0], -(b[1] - a[1])]; if (Math.hypot(fb[0], fb[1]) < 1) fb = [-PU.uWind.value.x || 1, -PU.uWind.value.y];
    const sp = Math.hypot(ptrV.x, ptrV.y);
    lastWish = { wind: windFrom(ptrV.x, ptrV.y, fb), snap: ptr.inside ? clamp((sp - 300) / 1200, 0, 1) : 0.3 };
    requestCloud(want, lastWish);
  }
  let preloadAt = 0;
  function preloadPictures(now) {
    if (now < preloadAt) return;
    const sc = scenes.find(s => !toneJob[s.key]); if (!sc) return;
    preloadAt = Infinity;
    loadTones(sc.key).then(() => setTimeout(() => { picture(sc.key); preloadAt = performance.now() + 250; }, 0), () => { preloadAt = performance.now() + 250; });
  }

  /* ======================================================================
     INPUT: drag tilts the field (rubber band back), the die can be grabbed and thrown, taps act
     ====================================================================== */
  const stage = bus.stage, homeEl = bus.root;
  const ptr = { x: 0, y: 0, nx: 9, ny: 9, inside: false };
  const ptrV = { x: 0, y: 0, t: 0, px: 0, py: 0 };
  const rig = { yaw: 0, pitch: 0, vy: 0, vp: 0, held: false, py: 0, pp: 0 };
  const RB = { yaw: [-0.42, 0.42], pitch: [-0.26, 0.26] };
  const ray = new THREE.Raycaster(); ray.params.Line.threshold = 0.06; ray.params.Points.threshold = 0;
  const ndc = new THREE.Vector2();
  const pointers = new Map();
  let drag = null, lastInput = performance.now(), hoverCard = null, hoverCluster = null, pickC = null, onPic = false;

  /* ---------- dispersion: the pointer's path, as springs for the sand (see DISPERSE in the shader) ---------- */
  const t0 = performance.now();
  const hist = { i: 0, last: -1, lx: 9, ly: 9, live: 0, mx: 0, my: 0, mt: -1, vx: 0, vy: 0 };
  // om: spring speed (rad/s). Reduced motion: gentler and quicker to settle, and no burst.
  const OM = RM ? 7 : 5.4;
  function kickAt(e, strength, radius) {
    const r = stage.getBoundingClientRect(); if (!r.height) return;
    const hh = r.height / 2;
    const x = (e.clientX - r.left - r.width / 2) / hh, y = -(e.clientY - r.top - hh) / hh; // aspect-corrected screen units
    const now = (performance.now() - t0) / 1000;
    const j = hist.i; hist.i = (hist.i + 1) % HN;
    const vx = hist.vx, vy = hist.vy, vl = Math.hypot(vx, vy), carry = Math.min(0.75, vl * 0.18) / (vl || 1);
    PU.uHA.value[j].set(x, y, now, strength);
    PU.uHB.value[j].set(vx * carry, vy * carry, radius, OM);
    hist.last = now; hist.lx = x; hist.ly = y; hist.live = now + 2.3;
    wake();
  }
  // a sample every 45 ms or every bit of travel while the pointer moves; strength grows with speed
  function trail(e) {
    const r = stage.getBoundingClientRect(); if (!r.height) return;
    const hh = r.height / 2, x = (e.clientX - r.left - r.width / 2) / hh, y = -(e.clientY - r.top - hh) / hh;
    const now = (performance.now() - t0) / 1000, R = (PHONE ? 0.2 : 0.15) * (e.pointerType === 'touch' ? 1.25 : 1);
    // the pointer's own velocity (half-heights per second), smoothed over the last few events
    const dt = now - hist.mt;
    if (hist.mt >= 0 && dt > 0.004 && dt < 0.4) { const k = Math.min(1, dt / 0.05); hist.vx += ((x - hist.mx) / dt - hist.vx) * k; hist.vy += ((y - hist.my) / dt - hist.vy) * k; }
    else if (dt >= 0.4) hist.vx = hist.vy = 0;
    hist.mx = x; hist.my = y; hist.mt = now;
    if (now - hist.last < 0.045 && Math.hypot(x - hist.lx, y - hist.ly) < R * 0.45) return;
    const sp = Math.hypot(hist.vx, hist.vy);
    kickAt(e, (RM ? 0.4 : 1) * clamp(0.12 + sp * 0.12, 0.12, 0.55), R);
  }
  function burst(e) {
    if (RM) return; // reduced motion: no burst, the trail stays gentle
    kickAt(e, PHONE ? 2.4 : 2.6, PHONE ? 0.36 : 0.3);
  }

  function setNDC(e) { const r = stage.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.nx = ptr.x / r.width * 2 - 1; ptr.ny = -(ptr.y / r.height) * 2 + 1; }
  function pick(list) { ndc.set(ptr.nx, ptr.ny); ray.setFromCamera(ndc, camera); return ray.intersectObjects(list, false)[0] || null; }
  function clusterOf(o) { while (o) { if (o.userData.cluster) return o.userData.cluster; o = o.parent; } return null; }
  const wake = () => { wakeAt = performance.now(); bus.invalidate?.(); };

  function onDown(e) {
    if (e.button > 0) return;
    lastInput = performance.now(); wake();
    try { stage.setPointerCapture(e.pointerId); } catch { }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setNDC(e); ptr.inside = true;
    hist.vx = hist.vy = 0; burst(e);
    if (pointers.size >= 2) { drag = null; return; }
    const h = pick(pickables);
    const dieSt = clusters.find(c => c.id === 'ocs')?.motif.die;
    if (h && h.object.userData.die && dieSt) {
      dieSt.held = true; drag = { die: dieSt, hist: [] }; stage.classList.add('is-grab');
      return;
    }
    drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, hit: h || pick(spheres), hist: [], pt: e.pointerType };
    rig.held = true; rig.vy = rig.vp = 0;
  }
  const plane = new THREE.Plane(), hitP = new THREE.Vector3(), tmpV = new THREE.Vector3();
  function onMove(e) {
    lastInput = performance.now(); wake();
    const inStage = e.target === stage || stage.contains(e.target);
    if (!drag && !inStage) { ptr.inside = false; return; }
    setNDC(e); ptr.inside = true;
    {
      const t = performance.now(), d = Math.max(4, t - ptrV.t);
      if (t - ptrV.t < 120) { ptrV.x = lerp(ptrV.x, (ptr.x - ptrV.px) / d * 1000, 0.35); ptrV.y = lerp(ptrV.y, (ptr.y - ptrV.py) / d * 1000, 0.35); }
      ptrV.t = t; ptrV.px = ptr.x; ptrV.py = ptr.y;
    }
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    trail(e);
    if (!drag) return;
    const now = performance.now();
    if (drag.die) {
      const dieSt = drag.die, board = dieSt.board;
      ndc.set(ptr.nx, ptr.ny); ray.setFromCamera(ndc, camera);
      board.updateMatrixWorld(); const n = new THREE.Vector3(0, 1, 0).transformDirection(board.matrixWorld);
      const o = board.localToWorld(new THREE.Vector3(0, 1.1, 0));
      plane.setFromNormalAndCoplanarPoint(n, o);
      if (ray.ray.intersectPlane(plane, hitP)) { board.worldToLocal(hitP); dieSt.s.x = clamp(hitP.x, -1.45, 1.45); dieSt.s.z = clamp(hitP.z, -1.45, 1.45); dieSt.s.y = 1.1; }
      drag.hist.push({ t: now, x: dieSt.s.x, z: dieSt.s.z }); if (drag.hist.length > 6) drag.hist.shift();
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > (e.pointerType === 'touch' ? 10 : 6)) { drag.moved = true; stage.classList.add('is-drag'); }
    if (drag.moved) {
      const k = 1.6 / Math.max(H, 500);
      rig.yaw += resist(rig.yaw, dx * k, ...RB.yaw);
      rig.pitch += resist(rig.pitch, dy * k, ...RB.pitch);
      drag.hist.push({ t: now, dx: dx * k, dy: dy * k }); if (drag.hist.length > 6) drag.hist.shift();
    }
  }
  function onUp(e) {
    pointers.delete(e.pointerId);
    if (e.pointerType !== 'mouse') ptr.inside = false;
    if (!drag) return;
    stage.classList.remove('is-drag', 'is-grab');
    const now = performance.now();
    if (drag.die) {
      const h = drag.hist.filter(p => now - p.t < 120), dieSt = drag.die;
      if (h.length >= 2) { const a = h[0], b = h[h.length - 1], dt = Math.max(0.016, (b.t - a.t) / 1000); dieSt.throw((b.x - a.x) / dt, 4 + Math.random() * 2, (b.z - a.z) / dt); }
      else dieSt.throw((Math.random() - .5) * 4, 5, (Math.random() - .5) * 4);
      drag = null; return;
    }
    rig.held = false;
    if (drag.moved) {
      const h = drag.hist.filter(p => now - p.t < 100);
      if (h.length) { const dt = Math.max(0.016, (now - h[0].t) / 1000); rig.vy = h.reduce((a, p) => a + p.dx, 0) / dt; rig.vp = h.reduce((a, p) => a + p.dy, 0) / dt; }
    } else if (e.type === 'pointerup') click(drag.hit, drag.pt);
    drag = null;
  }
  const onLeave = () => { ptr.inside = false; };
  const onTouchMove = e => { if (e.target === stage || stage.contains(e.target)) e.preventDefault(); };
  stage.addEventListener('pointerdown', onDown);
  homeEl.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);
  homeEl.addEventListener('pointerleave', onLeave);
  homeEl.addEventListener('touchmove', onTouchMove, { passive: false });
  disposers.push(() => {
    stage.removeEventListener('pointerdown', onDown); homeEl.removeEventListener('pointermove', onMove);
    stage.removeEventListener('pointerup', onUp); stage.removeEventListener('pointercancel', onUp);
    homeEl.removeEventListener('pointerleave', onLeave); homeEl.removeEventListener('touchmove', onTouchMove);
  });

  const rectProxy = r => ({ getBoundingClientRect: () => { const b = stage.getBoundingClientRect(); return new DOMRect(b.left + r.x0, b.top + r.y0, r.x1 - r.x0, r.y1 - r.y0); } });
  function openPicture() {
    const c = keyCluster(cloud.to), r = cloud.rect;
    if (c && r) go('work-' + c.id, rectProxy(r));
  }
  function click(h, pt) {
    if (h && !h.object.userData.card && L.ins.compact && inPicture()) h = null; // on small screens the picture stands in front of the dimmed clusters
    if (!h) {
      if (inPicture()) openPicture();
      else if (pt !== 'mouse') pickC = null;
      return;
    }
    const o = h.object;
    if (o.userData.card) {
      const sc = o.userData.cluster.scene, i = sc.order.indexOf(o.userData.key);
      const proxy = { getBoundingClientRect: () => bus.sel?.classList.contains('on') ? bus.sel.getBoundingClientRect() : new DOMRect(ptr.x - 20, ptr.y - 20, 40, 40) };
      APP.lightbox(sc.order, Math.max(0, i), proxy);
      return;
    }
    const c = o.userData.motif || clusterOf(o);
    if (!c) return;
    if (pt && pt !== 'mouse') pickC = c; // touch has no hover: a tap on a project picks it for the cloud
    if (c.tap) { const lp = c.root.worldToLocal(h.point.clone()); c.tap(lp); }
  }

  /* ======================================================================
     THE VAIDANT CURSOR (ambient; never takes input)
     ====================================================================== */
  const cursorS = { on: false, next: 7 + Math.random() * 4, x: -60, y: -60, steps: null };
  function projectWorld(v, out = {}) { tmpV.copy(v).project(camera); out.x = (tmpV.x + 1) / 2 * W; out.y = (1 - tmpV.y) / 2 * H; out.behind = tmpV.z > 1; return out; }
  function startCursorAct() {
    const cur = bus.cur, chip = bus.chip; if (!cur || !chip) return;
    const ocs = clusters.find(c => c.id === 'ocs'), dieSt = ocs?.motif.die;
    const acts = ['drop']; if (dieSt && !dieSt.held) acts.push('die');
    const act = acts[(Math.random() * acts.length) | 0];
    const start = { x: W * (Math.random() < .5 ? -0.05 : 1.05), y: H * (0.25 + Math.random() * 0.5) };
    cursorS.x = start.x; cursorS.y = start.y;
    cur.classList.remove('is-drop'); cur.classList.add('on');
    if (act === 'die') {
      const wp = () => dieSt.mesh.getWorldPosition(new THREE.Vector3());
      cursorS.steps = [
        { dur: 900, to: () => projectWorld(wp()) },
        { dur: 160, to: () => projectWorld(wp()), press: true, run: () => { dieSt.held = true; dieSt.s.y = 1.1; } },
        { dur: 260, to: () => projectWorld(wp()), run: () => dieSt.throw((Math.random() - .5) * 7, 6, (Math.random() - .5) * 7) },
        { dur: 700, to: () => ({ x: start.x, y: start.y }), out: true },
      ];
    } else {
      const cand = clusters.filter(c => (c.scene.sw || []).length);
      const c = cand[(Math.random() * cand.length) | 0];
      const card = c.cards[0];
      const hexes = c.scene.sw.map(h => h.toUpperCase()); const hex = hexes[(Math.random() * hexes.length) | 0];
      const wp = () => card.face.getWorldPosition(new THREE.Vector3());
      cursorS.steps = [
        { dur: 900, to: () => projectWorld(wp()), run: () => cur.classList.add('is-drop') },
        { dur: 200, to: () => projectWorld(wp()), press: true, run: () => { chip.style.setProperty('--c', hex); chip.querySelector('span').textContent = hex; chip.classList.add('on'); if (!bus.focusLabel && !hoverCluster) bus.onEyedrop?.(c.id, hex); } },
        { dur: 900, to: () => projectWorld(wp()) },
        { dur: 700, to: () => ({ x: start.x, y: start.y }), out: true, run: () => { chip.classList.remove('on'); cur.classList.remove('is-drop'); } },
      ];
    }
    cursorS.on = true; cursorS.i = 0; cursorS.st = performance.now(); cursorS.from = { x: cursorS.x, y: cursorS.y };
  }
  function stopCursor() { cursorS.on = false; bus.cur?.classList.remove('on', 'is-drop', 'is-press'); bus.chip?.classList.remove('on'); }
  function updateCursor(now) {
    if (!cursorS.on) return;
    const cur = bus.cur, chip = bus.chip; if (!cur) return;
    const s = cursorS.steps[cursorS.i];
    const t = clamp((now - cursorS.st) / s.dur, 0, 1), e = easeIO(t), to = s.to();
    cursorS.x = lerp(cursorS.from.x, to.x, e); cursorS.y = lerp(cursorS.from.y, to.y, e);
    const arc = Math.sin(t * Math.PI) * 24 * (s.dur > 500 ? 1 : 0);
    cur.style.transform = `translate3d(${cursorS.x.toFixed(1)}px, ${(cursorS.y - arc).toFixed(1)}px, 0)`;
    cur.classList.toggle('is-press', !!s.press && t < 1);
    chip.style.transform = `translate3d(${(cursorS.x + 14).toFixed(1)}px, ${(cursorS.y + 22).toFixed(1)}px, 0)`;
    if (t >= 1) {
      s.run?.(); cursorS.i++; cursorS.st = now; cursorS.from = { x: cursorS.x, y: cursorS.y };
      if (cursorS.i >= cursorS.steps.length) { stopCursor(); cursorS.next = 14 + Math.random() * 8; }
    }
  }

  /* ======================================================================
     LOOP (called from R3F's useFrame)
     ====================================================================== */
  const born = performance.now();
  let tAmb = 0, appearT = RM ? 9 : 0, lastFocusId = undefined, lightI = -1, nameShown = true, picShown = false;
  const ctx = { tilt: null, flyV: 0 };
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpP = {};
  const lightTarget = new THREE.Color(1, 1, 1);
  const REST = PHONE ? 0.16 : 0.26; // how much of the sand shows through his name while it rests in the type

  function update(now, dtIn) {
    if (disposed) return false;
    const dt = Math.min(0.05, dtIn || 0.016);
    const motion = !RM;
    if (motion) tAmb += dt;
    T.time.value = tAmb;
    if (!RM) appearT = (now - born) / 1000; // wall clock, so a slow device never waits longer for the field
    PU.uAsm.value = motion ? Math.min(2, appearT * 1.25) : 2;
    if (nameReady) PU.uNameA.value = motion ? Math.min(2, (now - nameReady) / 1000 * 1.4) : 2;

    // the field: dragged tilt (rubber band home), a breath, and a little parallax from the pointer
    if (!rig.held) {
      [rig.yaw, rig.vy] = band(rig.yaw, rig.vy, 0, 0, dt, false, 26, 7);
      [rig.pitch, rig.vp] = band(rig.pitch, rig.vp, 0, 0, dt, false, 26, 7);
    }
    const px = motion && FINE && ptr.inside && !drag ? ptr.nx : 0, py = motion && FINE && ptr.inside && !drag ? ptr.ny : 0;
    rig.py = damp(rig.py, px * 0.035, 3, dt); rig.pp = damp(rig.pp, -py * 0.025, 3, dt);
    field.rotation.set(rig.pitch + rig.pp, rig.yaw + rig.py + (motion ? Math.sin(tAmb * 0.05) * 0.02 : 0), 0);
    field.updateMatrixWorld(); camera.updateMatrixWorld();

    // hover (only when the pointer is over the field and not dragging)
    let hc = null, hcl = null, hpt = null;
    if (ptr.inside && !(drag && drag.moved)) {
      const h = pick(pickables) || pick(spheres);
      if (h) { hcl = h.object.userData.cluster || h.object.userData.motif || clusterOf(h.object); if (h.object.userData.card) { hc = h.object; hpt = h.uv; } }
    }
    onPic = (!hcl || (L.ins.compact && !hc)) && ptr.inside && !(drag && drag.moved) && inPicture();
    if (onPic) hcl = keyCluster(cloud.to);
    hoverCard = hc; hoverCluster = hcl;
    const cs = drag?.moved || drag?.die ? 'grabbing' : hc ? 'zoom-in' : onPic ? 'pointer' : (hcl && hcl.tap) ? 'pointer' : 'grab';
    if (stage._cs !== cs) { stage.style.cursor = cs; stage._cs = cs; }

    const focusLabel = bus.focusLabel ? clusters.find(c => c.id === bus.focusLabel) : null;
    const focusC = focusLabel || hoverCluster || pickC;
    const fid = focusC ? focusC.id : null;
    if (fid !== lastFocusId) { lastFocusId = fid; bus.onFocus?.(fid); }
    ptrV.x *= Math.exp(-dt * 5); ptrV.y *= Math.exp(-dt * 5);
    wishCloud(focusC, now);
    followLetters();
    stepCloud(dt * (window.__homeTS || 1), now); // __homeTS: test hook to fast-forward the sand in a slow headless browser
    if (appearT > 2.5) preloadPictures(now);

    // the light on the sand
    if (bus.light !== lightI) { lightI = bus.light | 0; const l = LIGHTS[lightI] || LIGHTS[0]; lightTarget.setRGB(...oklchToSRGB(l.l, l.c, l.h), THREE.SRGBColorSpace); }
    PU.uLight.value.lerp(lightTarget, motion ? 1 - Math.exp(-dt * 6) : 1);

    // the name: crisp type (DOM) while the sand rests in it, sand when it travels
    const showName = cloud.to === 'name' && cloud.queued === undefined && (cloud.landed || cloud.t > cloud.total - cloud.P.land * 0.6);
    if (showName !== nameShown) { nameShown = showName; homeEl.classList.toggle('is-pic', !showName); }
    PU.uFaint.value = motion ? damp(PU.uFaint.value, showName ? REST : 1, showName ? 4 : 18, dt) : (showName ? REST : 1);

    ctx.tilt = hoverCluster?.id === 'ocs' ? { x: ptr.nx, y: ptr.ny } : null;
    ctx.flyV = (Math.abs(rig.vy) + Math.abs(rig.vp)) * 30;

    const clDim = PU.uClDim.value;
    clusters.forEach((c, i) => {
      const isF = focusC === c;
      c.focus = damp(c.focus, isF ? 1 : 0, 9, dt);
      c.dim = damp(c.dim, focusC && !isF ? 0.32 : 1, 8, dt);
      const ap = motion ? clamp((appearT - 0.12 - i * 0.06) / 0.5, 0, 1) : 1;
      c.root.scale.setScalar(L.s * (0.55 + 0.45 * easeBack(ap)));
      c.root.position.set(
        c.base.x + (motion ? Math.sin(tAmb * .13 + i) * 0.22 : 0),
        c.base.y + (motion ? Math.cos(tAmb * .17 + i * 2) * 0.26 : 0),
        c.base.z + (motion ? Math.sin(tAmb * .11 + i * 3) * 0.3 : 0));
      c.root.rotation.y = (motion ? Math.sin(tAmb * .07 + i) * 0.12 : 0) - c.root.position.x * 0.012;
      c.root.visible = ap > 0;
      const fan = fanLayout(c.cards.map(k => k.size), easeOut3(c.focus));
      c.cards.forEach((k, j) => {
        const f = fan[j];
        k.g.position.set(f.x, f.y + c.cardsY + (motion ? Math.sin(tAmb * .6 + k.seed) * 0.05 : 0), f.z + c.focus * 0.4 * (j === Math.floor(c.cards.length / 2) ? 1 : 0.3));
        k.g.rotation.set(motion ? Math.sin(tAmb * .4 + k.seed) * 0.03 : 0, f.ry, f.rz);
        const u = k.face.material.uniforms, isH = hc === k.face;
        k.hover = damp(k.hover, isH ? 1 : 0, isH ? 10 : 6, dt);
        if (isH && hpt) { k.ptr.lerp(hpt, 1 - Math.exp(-dt * 22)); k.ptr2.lerp(hpt, 1 - Math.exp(-dt * 6)); }
        u.uHover.value = k.hover; u.uPtr.value.copy(k.ptr); u.uPtr2.value.copy(k.ptr2);
        u.uOn.value = motion ? clamp((appearT - 0.3 - i * 0.06 - j * 0.05) / 0.55, 0, 1) : 1;
      });
      const d = c.dim;
      for (const m of c.mats) { if (!m.userData.base) m.userData.base = { c: m.color.clone(), e: m.emissive ? m.emissive.clone() : null }; m.color.copy(m.userData.base.c).multiplyScalar(d); if (m.emissive) m.emissive.copy(m.userData.base.e).multiplyScalar(d); }
      for (const m of c.smats) if (m.uniforms.uDim) m.uniforms.uDim.value = d;
      clDim[i] = d;
      PU.uCl.value[i].copy(c.root.position);
      if (motion || !c.updatedOnce || c.id === 'ocs') { c.update?.(tAmb, motion || c.id === 'ocs' ? dt : 0, ctx); c.updatedOnce = true; }
      if (!c.loaded && appearT > 0.1 && loadingNow < 2) loadCluster(c);
    });

    // zod: the lead fish looks at the pointer
    const zod = clusters.find(c => c.id === 'zod');
    if (zod?.motif.eye) {
      const { lead, pupil, eyeW } = zod.motif.eye;
      ndc.set(ptr.inside ? ptr.nx : 0, ptr.inside ? ptr.ny : 0); ray.setFromCamera(ndc, camera);
      const ep = eyeW.getWorldPosition(tmpA);
      const along = tmpB.copy(ep).sub(ray.ray.origin).dot(ray.ray.direction);
      const tgtW = ray.ray.at(Math.max(1, along), tmpB);
      const loc = lead.worldToLocal(tgtW.clone());
      const dx = loc.x - eyeW.position.x, dy = loc.y - eyeW.position.y, dl = Math.hypot(dx, dy) || 1, m = Math.min(1, dl / 0.6) * 0.036;
      pupil.position.x = damp(pupil.position.x, eyeW.position.x + dx / dl * m, 14, dt);
      pupil.position.y = damp(pupil.position.y, eyeW.position.y + dy / dl * m, 14, dt);
    }

    // dispersion clock (wall time, so it runs under reduced motion too) and the camera's half-angle
    const nowS = (now - t0) / 1000;
    PU.uNow.value = nowS; PU.uHLive.value = nowS < hist.live ? 1 : 0;
    if (window.__dispAt != null) { PU.uNow.value = window.__dispAt; PU.uHLive.value = 1; } // test hook: freeze the springs at a clock time (s)
    PU.uTanH.value = Math.tan(camera.fov * Math.PI / 360);
    // thermal under the pointer (desktop)
    PU.uThermal.value = damp(PU.uThermal.value, FINE && ptr.inside && !drag?.moved ? 1 : 0, 6, dt);
    PU.uPtr.value.set(ptr.nx, ptr.ny);

    field.updateMatrixWorld();
    placeLabels();
    placeSelection();
    drawFx(now, dt, motion);
    if (motion && !PHONE) {
      if (!cursorS.on && now - lastInput > 4500) { cursorS.next -= dt; if (cursorS.next <= 0) startCursorAct(); }
      else if (cursorS.on && now - lastInput < 200 && ptr.inside) stopCursor();
      updateCursor(now);
    }
    // reduced motion: keep drawing only while something still changes
    return !RM || drag || loadingNow > 0 || now - wakeAt < 2000 || nowS < hist.live;
  }

  let loadingNow = 0;
  function loadCluster(c) {
    c.loaded = true; loadingNow++;
    const jobs = c.cards.map(k => texFor(k.key).then(t => {
      if (disposed) return;
      const u = k.face.material.uniforms; u.map.value = t; u.uHas.value = 1; u.uTexel.value.set(1 / t.image.width, 1 / t.image.height);
    }).catch(() => { }));
    if (c.load) jobs.push(c.load().catch(() => { }));
    Promise.all(jobs).finally(() => { loadingNow--; wake(); });
  }

  /* ---------- the cloud's overlays: registration marks, frame name, trackers, links, one scan (2D canvas) ---------- */
  let fxDirty = true, ovA = 0, fxDpr = 1;
  const fxP = new THREE.Vector3();
  function fieldToScreen(x, y, z, out) { fxP.set(x, y, z).applyMatrix4(field.matrixWorld).project(camera); out[0] = (fxP.x + 1) / 2 * W; out[1] = (1 - fxP.y) / 2 * H; return out; }
  const fxC = [[0, 0], [0, 0], [0, 0], [0, 0]];
  function inPicture() { const r = cloud.rect; return !!r && ptr.x >= r.x0 && ptr.x <= r.x1 && ptr.y >= r.y0 && ptr.y <= r.y1; }
  const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  function drawFx(now, dt, motion) {
    const fx = bus.fx, fxg = fx?.getContext('2d');
    const pic = cloud.to !== 'name' ? picture(cloud.to) : null;
    cloud.rect = null;
    if (pic) {
      const b = pic.box;
      [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sy], i) => fieldToScreen(b.x + sx * b.w / 2, b.y + sy * b.h / 2, b.z, fxC[i]));
      cloud.rect = { x0: Math.min(...fxC.map(p => p[0])), x1: Math.max(...fxC.map(p => p[0])), y0: Math.min(...fxC.map(p => p[1])), y1: Math.max(...fxC.map(p => p[1])) };
    }
    const show = !!pic && cloud.landed;
    if (show !== picShown) { picShown = show; bus.onPicture?.(show ? keyCluster(pic.key)?.id : null); }
    ovA = motion ? damp(ovA, show ? 1 : 0, show ? 9 : 20, dt) : (show ? 1 : 0);
    PU.uScan.value.y = 0;
    if (!fxg) return;
    if (ovA < 0.01 || !pic) { if (fxDirty) { fxg.setTransform(1, 0, 0, 1, 0, 0); fxg.clearRect(0, 0, fx.width, fx.height); fxDirty = false; } return; }
    fxg.setTransform(fxDpr, 0, 0, fxDpr, 0, 0); fxg.clearRect(0, 0, W, H); fxDirty = true;
    const [r, g, bb] = hexRGB(keyCluster(pic.key)?.scene.pal[2] || '#ffffff').map(v => Math.round(lerp(v, 1, 0.6) * 255)); // the project's light colour, lifted so it reads on its gradient
    const ink = a => `rgb(${r} ${g} ${bb} / ${(a * ovA).toFixed(3)})`;
    const since = (now - cloud.landT) / 1000;
    fxg.lineWidth = 1; fxg.lineCap = 'square';
    const mk = motion ? easeOut3(clamp(since / 0.22, 0, 1)) : 1;
    fxC.forEach(([x, y], i) => {
      const ox = (i === 0 || i === 3) ? -12 : 12, oy = i < 2 ? -12 : 12, cx = x + ox, cy = y + oy, R = 4.5 * mk, A = 10 * mk;
      fxg.strokeStyle = ink(0.85);
      fxg.beginPath(); fxg.moveTo(cx - A, cy); fxg.lineTo(cx + A, cy); fxg.moveTo(cx, cy - A); fxg.lineTo(cx, cy + A); fxg.stroke();
      fxg.beginPath(); fxg.arc(cx, cy, R, 0, Math.PI * 2); fxg.stroke();
    });
    // frame name and size, Figma style
    fxg.font = `500 11px ${MONO}`; fxg.textBaseline = 'bottom';
    fxg.fillStyle = ink(0.9); fxg.textAlign = 'left'; fxg.fillText(pic.w.t, fxC[0][0] + 14, fxC[0][1] - 8);
    if (PHONE) return; // phones: marks and the frame name only
    const dims = `${pic.w.w} \u00d7 ${pic.w.h2}`, roomTop = fxC[1][0] - fxC[0][0] - 28 - fxg.measureText(pic.w.t).width - fxg.measureText(dims).width;
    fxg.fillStyle = ink(0.62); fxg.textAlign = 'right';
    if (roomTop > 12) fxg.fillText(dims, fxC[1][0] - 14, fxC[1][1] - 8);
    else { fxg.textBaseline = 'top'; fxg.fillText(dims, fxC[2][0] - 14, fxC[2][1] + 8); }
    const arr = pic.arr, n = pic.tr.length, pos = [];
    fxg.textAlign = 'left'; fxg.textBaseline = 'top'; fxg.font = `500 10px ${MONO}`;
    pic.tr.forEach((i, k) => {
      const p = fieldToScreen(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2], [0, 0]); pos.push(p);
      const tk = motion ? clamp((since - 0.1 - k * 0.035) / 0.18, 0, 1) : 1; if (tk <= 0) return;
      const sz = lerp(22, 9, easeOut3(tk)) / 2, arm = 3.2;
      fxg.strokeStyle = ink(0.9 * tk);
      fxg.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = p[0] + sx * sz, y = p[1] + sy * sz; fxg.moveTo(x - sx * arm, y); fxg.lineTo(x, y); fxg.lineTo(x, y - sy * arm); }
      fxg.stroke();
      if (k < 3) {
        const px = Math.round(((arr[i * 4] - pic.box.x) / pic.box.w + 0.5) * pic.w.w), py = Math.round((0.5 - (arr[i * 4 + 1] - pic.box.y) / pic.box.h) * pic.w.h2);
        fxg.fillStyle = ink(0.64 * tk); fxg.fillText(`${px}, ${py}`, p[0] + 9, p[1] + 7);
      }
    });
    const lk = motion ? clamp((since - 0.15 - n * 0.035) / 0.3, 0, 1) : 1;
    if (lk > 0) {
      fxg.strokeStyle = ink(0.32); fxg.beginPath();
      for (const [a, b] of pic.links) { const p = pos[a], q = pos[b]; fxg.moveTo(p[0], p[1]); fxg.lineTo(lerp(p[0], q[0], easeOut3(lk)), lerp(p[1], q[1], easeOut3(lk))); }
      fxg.stroke();
    }
    const sk = since / 0.75;
    if (motion && sk > 0 && sk < 1) {
      const e = easeIO(sk), b = pic.box;
      const lx = [lerp(fxC[0][0], fxC[3][0], e), lerp(fxC[0][1], fxC[3][1], e)], rx = [lerp(fxC[1][0], fxC[2][0], e), lerp(fxC[1][1], fxC[2][1], e)];
      const fadeIn = Math.min(1, sk * 6) * Math.min(1, (1 - sk) * 5);
      const gr = fxg.createLinearGradient(0, lx[1] - 34, 0, lx[1]); gr.addColorStop(0, ink(0)); gr.addColorStop(1, ink(0.14 * fadeIn));
      fxg.fillStyle = gr; fxg.beginPath(); fxg.moveTo(lx[0], lx[1] - 34); fxg.lineTo(rx[0], rx[1] - 34); fxg.lineTo(rx[0], rx[1]); fxg.lineTo(lx[0], lx[1]); fxg.fill();
      fxg.strokeStyle = ink(0.85 * fadeIn); fxg.beginPath(); fxg.moveTo(lx[0] - 12, lx[1]); fxg.lineTo(rx[0] + 12, rx[1]); fxg.stroke();
      PU.uScan.value.set(b.y + b.h / 2 - b.h * e, fadeIn);
    }
  }

  /* ---------- labels (real links) follow their clusters; Figma selection box on the card in focus ---------- */
  function measureLabels() { for (const c of clusters) { const el = bus.labels?.[c.id]; c.lw = el?.offsetWidth || 120; c.lh = el?.offsetHeight || 44; } }
  function placeLabels() {
    for (const c of clusters) {
      const el = bus.labels?.[c.id]; if (!el) continue;
      if (!c.lw || c.lw === 120) { c.lw = el.offsetWidth || 120; c.lh = el.offsetHeight || 44; }
      tmpA.copy(c.root.position); tmpA.y -= L.labelDrop * (c.root.scale.x / L.s);
      tmpA.applyMatrix4(field.matrixWorld);
      tmpA.project(camera);
      const x = (tmpA.x + 1) / 2 * W, y = (1 - tmpA.y) / 2 * H;
      const cl = clampLabel(x, y, c.lw, c.lh, W, H, L.ins);
      c.sx = cl.x; c.sy = cl.y;
      if (bus.pos) bus.pos[c.id] = { x: cl.x, y: cl.y };
      const tr = `translate3d(${(cl.x - c.lw / 2).toFixed(1)}px, ${cl.y.toFixed(1)}px, 0)`;
      if (c._tr !== tr) { el.style.transform = tr; c._tr = tr; }
      const dim = c.dim < 0.6;
      if (c._dim !== dim) { el.classList.toggle('is-dim', dim); c._dim = dim; }
      const on = c.focus > 0.5;
      if (c._on !== on) { el.classList.toggle('is-on', on); c._on = on; }
    }
  }
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function placeSelection() {
    const sel = bus.sel; if (!sel) return;
    let face = hoverCard;
    const fl = bus.focusLabel && clusters.find(c => c.id === bus.focusLabel);
    if (!face && fl) face = fl.cards[Math.floor(fl.cards.length / 2)]?.face;
    if (!face) { if (sel._on) { sel.classList.remove('on'); sel._on = false; } return; }
    face.updateMatrixWorld();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].forEach(([u, v], i) => { corners[i].set(u, v, 0).applyMatrix4(face.matrixWorld).project(camera); const x = (corners[i].x + 1) / 2 * W, y = (1 - corners[i].y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    const key = face.userData.key, w = DATA.works[key];
    if (sel._key !== key) { bus.selN.textContent = w.t; rollText(bus.selD, `${w.w} \u00d7 ${w.h2}`); /* the size readout rolls to the new frame's size */ sel._key = key; }
    sel.style.transform = `translate3d(${x0.toFixed(1)}px, ${y0.toFixed(1)}px, 0)`;
    sel.style.width = (x1 - x0).toFixed(1) + 'px'; sel.style.height = (y1 - y0).toFixed(1) + 'px';
    if (!sel._on) { sel.classList.add('on'); sel._on = true; }
  }

  /* ---------- size ---------- */
  function resize(w, h, pr) {
    W = Math.max(1, w); H = Math.max(1, h); dpr = pr || 1;
    L = layoutField(W, H, PHONE);
    camera.fov = L.fov; camera.aspect = W / H; camera.position.set(0, 0, L.camZ); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    clusters.forEach((c, i) => { const p = L.centres[i]; c.base.set(p.x, p.y, p.z); c.root.scale.setScalar(L.s); });
    PU.uPx.value = dpr * (H / 900) * (PHONE ? 1.15 : 1); PU.uAspect.value = W / H;
    clusters.forEach(c => { if (c.starMat) c.starMat.uniforms.uPx.value = dpr * H / 900; });
    for (let i = 0; i < 8; i++) PU.uCl.value[i].copy(clusters[i].base); PU.uCl.value[8].set(0, 0, 0);
    layoutCloud();
    if (bus.fx) { fxDpr = dpr; bus.fx.width = Math.round(W * fxDpr); bus.fx.height = Math.round(H * fxDpr); fxDirty = true; }
    measureLabels();
    buildName();
    wake();
  }

  /* ---------- api ---------- */
  function sleep() { ptr.inside = false; drag = null; pickC = null; rig.held = false; stopCursor(); stage.classList.remove('is-drag', 'is-grab'); }
  function rollBoardDie() { clusters.find(x => x.id === 'ocs')?.motif.die?.roll(); wake(); }
  function dispose() {
    disposed = true; nameJob++;
    disposers.forEach(f => f());
    const seen = new Set();
    const free = o => { if (o && !seen.has(o) && typeof o.dispose === 'function') { seen.add(o); o.dispose(); } };
    root.traverse(o => {
      free(o.geometry);
      for (const m of [].concat(o.material || [])) {
        if (!m) continue;
        free(m.map);
        if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture) free(v); }
        free(m);
      }
    });
    Object.values(texCache).forEach(p => p.then(free, () => { }));
    Object.values(geoCache).forEach(free);
    free(unitPlane); free(hitGeo); free(hitMat);
  }

  return { root, update, resize, dispose, rollBoardDie, wake, sleep, openPicture, get W() { return W; } };
}

/* ======================================================================
   R3F: <FieldScene bus=${bus} /> lives inside <Canvas>. useFrame drives the engine.
   ====================================================================== */
export function FieldScene({ bus }) {
  const { scene, camera, size, viewport, invalidate } = useThree();
  const eng = useMemo(() => createField({ scene, camera, bus }), []);
  useEffect(() => { bus.eng = eng; bus.invalidate = invalidate; return () => { bus.eng = null; eng.dispose(); }; }, [eng]);
  useEffect(() => { eng.resize(size.width, size.height, viewport.dpr); invalidate(); }, [size.width, size.height, viewport.dpr]);
  useFrame((state, dt) => { const awake = eng.update(performance.now(), dt); if (awake && RM) invalidate(); });
  return html`<primitive object=${eng.root} dispose=${null} />`;
}
