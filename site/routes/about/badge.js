// badge.js: the ID card on its lanyard (three.js, lib/stage.js). Loaded only by the About route, only when it mounts.
// Physics: a verlet rope (simulated here). Two strands run from the neck (above the frame) down to the swivel, and the
// card hangs from the swivel on a rigid stick, so the lanyard is a V that can go slack, the card swings as a double
// pendulum, it can be grabbed, dragged and flicked, and it turns on its strap (yaw spring, free spin on a fast flick).
// On tier 0 the same two prints make a card that turns over in CSS 3D.
// It hangs over the desk baked in about/desk.js, so the stage is clear and only catches the card's shadow.
// A click (or Enter) turns it to its back, a big QR code for LinkedIn, and the camera comes in so it is easy to scan.
// mountBadge(stage, { onState, onFlip }) returns { dispose }. Rendering runs only while something moves, on screen, tab visible.
import { RM, haptic } from '../../core.js';
import * as THREE from 'three';
import { createStage, quality } from '../../lib/stage.js';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';
import { DS, L, mk, drawFront, drawBack, drawFoil, drawStrap, drawBrass, heightToNormal } from './print.js';
import { inkPortrait } from './inks.js';
import { clamp, smooth } from './paint.js';

const TAU = Math.PI * 2;
const W3 = 5.4, H3 = W3 * DS.H / DS.W, S3 = W3 / DS.W;     // the card in world units
const DEP = 0.065;                                          // card thickness
const LS = 11;                                              // strap drop from the neck to the swivel
const N = 10;                                               // rope particles per strand (plus the shared swivel)
const ZC = -0.7;                                            // the card's resting depth (the neck plane)
const isPhone = () => matchMedia('(pointer: coarse)').matches || innerWidth <= 900;

// ---------- textures, kept across visits (the GL side is rebuilt each time) ----------
const TEX = {};
async function fontsReady() {
  if (!document.fonts) return;
  const w = Promise.all(['600 100px Archivo', '500 100px Archivo'].map(f => document.fonts.load(f).catch(() => {})));
  await Promise.race([w, new Promise(r => setTimeout(r, 1800))]);
}
const idle = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 250 }) : setTimeout(r, 0)));
export async function prints(wide) {
  const key = wide ? 'wide' : 'narrow';
  if (TEX[key]) return TEX[key];
  const [face] = await Promise.all([inkPortrait().catch(() => null), fontsReady()]);
  const f = drawFront(isPhone() || !quality.gl ? 768 : 1024, face, wide);
  await idle();
  // tier 0 shows the prints flat: no normal or foil maps to compute
  const t = quality.gl ? { color: f.color, normal: heightToNormal(f.height), foil: drawFoil(512, f.photo) } : { color: f.color };
  await idle();
  TEX.back ||= drawBack(isPhone() ? 768 : 1024);
  TEX.strap ||= drawStrap();
  TEX.brass ||= drawBrass();
  return (TEX[key] = t);
}

// ---------- geometry: a rounded card with the slot cut through and a soft edge ----------
function cardGeometry() {
  const x0 = -W3 / 2, y0 = -H3, x1 = W3 / 2, r = 0.32, q = Math.PI / 2, BV = 0.012;
  const s = new THREE.Shape(); s.absarc(x1 - r, y0 + r, r, -q, 0); s.absarc(x1 - r, -r, r, 0, q); s.absarc(x0 + r, -r, r, q, 2 * q); s.absarc(x0 + r, y0 + r, r, 2 * q, 3 * q); s.closePath();
  const sw = L.slot.w * S3, sh = L.slot.h * S3, cy = -(L.slot.y + L.slot.h / 2) * S3, hr = sh / 2, h = new THREE.Path();
  h.absarc(sw / 2 - hr, cy, hr, -q, q); h.absarc(-sw / 2 + hr, cy, hr, q, 3 * q); h.closePath(); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: DEP - BV * 2, bevelEnabled: true, bevelThickness: BV, bevelSize: BV, bevelOffset: -BV, bevelSegments: 2, curveSegments: 12 });
  g.translate(0, 0, -DEP / 2 + BV);
  // front, edge and back as three materials; the prints are laid over the whole face (the back is seen from behind)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, parts = [[], [], []];
  for (let i = 0; i < p.count; i += 3) {
    const k = n.getZ(i) > 0.9 ? 0 : n.getZ(i) < -0.9 ? 2 : 1; parts[k].push(i, i + 1, i + 2);
    for (let j = i; j < i + 3; j++) { const u = (p.getX(j) - x0) / W3; uv.setXY(j, k === 2 ? 1 - u : u, (p.getY(j) - y0) / H3); }
  }
  g.setIndex(parts.flat()); g.clearGroups(); let at = 0; parts.forEach((a, k) => { g.addGroup(at, a.length, k); at += a.length; });
  return { g, sh, cy };
}

const SUB = 4, M = N * SUB;                                 // ribbon samples per strand
function build(view, T, lite) {
  const { scene } = view;
  scene.add(new THREE.HemisphereLight(0xfff1de, 0x241a12, 0.92));
  const key = new THREE.DirectionalLight(0xffe9cb, 1.8); key.position.set(-4, 7, 7); scene.add(key); // the lamp
  const rim = new THREE.DirectionalLight(0xffd9ae, 0.6); rim.position.set(5, 2, -4); scene.add(rim);
  if (view.renderer.shadowMap.enabled) { // the strap and the clip fall softly on the card
    key.castShadow = true; key.shadow.mapSize.set(384, 384); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; // a small map keeps the lamp's shadows soft
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 8, bottom: -8, near: 0.5, far: 28 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), new THREE.ShadowMaterial({ opacity: 0.34 })); // the desk under it
    ground.position.z = ZC - 1.5; ground.receiveShadow = true; scene.add(ground);
  }
  const pivot = new THREE.Group(), cardg = new THREE.Group(); pivot.add(cardg); scene.add(pivot);
  const G = cardGeometry(), tex = (cv, o) => view.texture(cv, o);
  const gloss = (o, coat) => new THREE.MeshPhysicalMaterial({ metalness: 0, envMapIntensity: 0.55, clearcoat: lite ? 0 : coat, clearcoatRoughness: 0.2, ...o });
  const front = gloss({ map: tex(T.color), normalMap: tex(T.normal, { srgb: false }), roughness: 0.62, envMapIntensity: 0.25 }, 0.2), back = gloss({ map: tex(TEX.back), roughness: 0.62, envMapIntensity: 0.25 }, 0.15);
  const edge = new THREE.MeshStandardMaterial({ color: 0xbdb19a, roughness: 0.6 });
  const card = new THREE.Mesh(G.g, [front, edge, back]); card.castShadow = card.receiveShadow = true; cardg.add(card);

  // the foil: a brass ramp that slides as the card turns, cut to the seal and the header line
  const uOff = { value: 0 };
  const foil = new THREE.Mesh(new THREE.PlaneGeometry(W3, H3), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ramp: { value: tex(TEX.brass, { repeat: true, srgb: false }) }, mask: { value: tex(T.foil, { srgb: false }) }, uOff },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelViewMatrix*vec4(position,1.); vN = normalMatrix*normal; vV = -m.xyz; gl_Position = projectionMatrix*m; }',
    fragmentShader: `uniform sampler2D ramp, mask; uniform float uOff; varying vec2 vUv; varying vec3 vN, vV;
      void main(){ float a = texture2D(mask, vUv).r * .84; if (a < .01) discard;
        float c = cos(.7), s = sin(.7); vec2 p = mat2(c, s, -s, c) * (vUv - .5) + .5;
        vec3 h = normalize(normalize(vV) + normalize(vec3(-4., 7., 7.))); float g = pow(max(0., dot(normalize(vN), h)), 40.);
        gl_FragColor = vec4(texture2D(ramp, vec2(p.x * 1.6 + uOff, p.y)).rgb + g * .5, a); }`,
  }));
  foil.position.set(0, -H3 / 2, DEP / 2 + 0.004); cardg.add(foil);

  // the clip: a split ring through the slot, a clasp with its lever, the swivel the strap is sewn round
  const metal = new THREE.MeshStandardMaterial({ color: 0xc8a25e, metalness: 1, roughness: 0.28, envMapIntensity: 1.3 });
  const ringR = 0.3, tube = 0.042, ringY = G.cy - G.sh / 2 + tube + ringR;
  const part = (geo, x, y) => { const m = new THREE.Mesh(geo, metal); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; cardg.add(m); return m; };
  part(new THREE.TorusGeometry(ringR, tube, 14, 56), 0, ringY).rotation.y = Math.PI / 2;
  const ringTop = ringY + ringR, cl = 0.46;
  part(new THREE.CapsuleGeometry(0.085, cl, 6, 20), 0, ringTop + cl / 2 + 0.05);
  part(new RoundedBoxGeometry(0.07, cl * 0.62, 0.11, 2, 0.02), 0.1, ringTop + cl / 2 + 0.02).rotation.z = -0.08;
  const swR = 0.14, swY = ringTop + cl + 0.05 + 0.085 + swR;
  part(new THREE.TorusGeometry(swR, 0.038, 14, 40), 0, swY); cardg.position.y = -swY;

  // the strap: two ribbons rebuilt from the rope each frame
  const smat = new THREE.MeshStandardMaterial({ map: tex(TEX.strap, { repeat: true }), roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.5 }), ws = 0.6;
  const ribbons = [-1, 1].map(s => {
    const g = new THREE.BufferGeometry(), ind = []; for (let i = 0; i < M; i++) { const a = i * 2; ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array((M + 1) * 2 * k), k).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(ind); const mesh = new THREE.Mesh(g, smat); mesh.frustumCulled = false; mesh.castShadow = true; scene.add(mesh); return { s, g };
  });
  const fold = new THREE.Mesh(new RoundedBoxGeometry(ws * 0.9, swR * 1.7, 0.03, 2, 0.012), smat); fold.position.y = swR * 1.2; fold.castShadow = true; pivot.add(fold);
  return { view, scene, camera: view.camera, pivot, card, fold, uOff, ribbons, swY, ws };
}

// ---------- the rope: verlet points with distance limits ----------
function rig(swY) {
  // the neck is a little behind the card (z), so the strap leans back into the frame; the card hangs in the anchors' plane
  const z0 = ZC, ys = H3 / 2 + swY, ay = ys + LS + 0.6, A = [[-3.2, ay, z0], [3.2, ay, z0]];
  const S = { p: [0, ys, z0], q: [0, ys, z0], w: 0.25 };
  const strands = A.map(a => {
    const pts = [];
    for (let i = 1; i < N; i++) { const t = i / N, p = [a[0] * (1 - t), a[1] + (ys - a[1]) * t, z0]; pts.push({ p: p.slice(), q: p.slice(), w: 1 }); }
    const len = Math.hypot(a[0], a[1] - ys) * 0.99 / N;
    return { a: { p: a.slice(), q: a.slice(), w: 0 }, pts, len };
  });
  const C = { p: [0, 0, z0], q: [0, 0, z0], w: 0.06 };
  return { S, C, strands, stick: ys, ys, yaw: 0, yv: 0, flip: 0, grab: null, t0: 0 };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function constrain(a, b, len, rope) {
  const d = sub(b.p, a.p), l = Math.hypot(d[0], d[1], d[2]) || 1e-6;
  if (rope && l <= len) return;
  const w = a.w + b.w; if (!w) return;
  const k = (l - len) / l / w;
  for (let i = 0; i < 3; i++) { a.p[i] += d[i] * k * a.w; b.p[i] -= d[i] * k * b.w; }
}
function stepRope(R, dt, ext) {
  const g = -110, damp = 0.994, all = [R.S, R.C];
  R.strands.forEach(s => all.push(...s.pts));
  for (const P of all) {
    if (!P.w) continue;
    const ax = (ext && P === R.C ? ext[0] : 0), az = (ext && P === R.C ? ext[2] : 0), ay = g + (ext && P === R.C ? ext[1] : 0);
    const heavy = P === R.C || P === R.S;
    for (let i = 0; i < 3; i++) { const v = (P.p[i] - P.q[i]) * (heavy ? (i === 2 ? 0.985 : 0.997) : damp); P.q[i] = P.p[i]; P.p[i] += v + [ax, ay, az][i] * dt * dt; }
  }
  if (R.grab) { const t = R.grab.target; for (let i = 0; i < 3; i++) R.C.p[i] += (t[i] - R.C.p[i]) * 0.55; }
  for (let it = 0; it < 16; it++) {
    for (const s of R.strands) {
      const chain = [s.a, ...s.pts, R.S];
      for (let i = 0; i < chain.length - 1; i++) constrain(chain[i], chain[i + 1], s.len, true);
    }
    constrain(R.S, R.C, R.stick, false);
    if (R.grab) { const t = R.grab.target; for (let i = 0; i < 3; i++) R.C.p[i] += (t[i] - R.C.p[i]) * 0.3; }
  }
  // keep the card in front of the neck plane (no passing through the body)
  for (const P of [R.C, R.S]) if (P.p[2] < ZC - 1.1) { P.p[2] = ZC - 1.1; P.q[2] = P.p[2]; }
}
const energy = R => { let e = 0; for (const P of [R.S, R.C, ...R.strands.flatMap(s => s.pts)]) e += Math.abs(P.p[0] - P.q[0]) + Math.abs(P.p[1] - P.q[1]) + Math.abs(P.p[2] - P.q[2]); return e; };

// catmull-rom through the strand's points, SUB samples per span
function curve(pts, SUB) {
  const out = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < SUB; k++) {
      const t = k / SUB, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map(j => 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[n - 1].slice());
  return out;
}

// ---------- tier 0: the same two prints, turned over in CSS ----------
function flatCard(stage, T, onState, onFlip) {
  const f = document.createElement('div'); f.className = 'ab-flat'; f.setAttribute('aria-hidden', 'true');
  const strap = document.createElement('i'); strap.className = 'ab-flat-strap'; strap.style.backgroundImage = `url(${TEX.strap.toDataURL()})`;
  const card = document.createElement('div'); card.className = 'ab-card3d';
  for (const [src, cls] of [[T.color, 'f'], [TEX.back, 'b']]) {
    const c = mk(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); c.className = cls; card.append(c);
  }
  f.append(strap, card); stage.prepend(f);
  let turn = 0, x0 = null;
  const set = (deg, drag) => { card.style.transition = drag || RM ? 'none' : ''; card.style.transform = `rotateY(${deg}deg) scale(${turn % 2 ? 1.1 : 1})`; if (!drag) onFlip?.(!!(turn % 2)); };
  const lean = () => turn * 180 - (turn % 2 ? 0 : 10); // the QR side faces straight out
  const flip = () => { turn++; set(lean()); haptic('tap'); };
  const down = e => { x0 = e.clientX; try { stage.setPointerCapture(e.pointerId); } catch { /* fine */ } };
  const move = e => { if (x0 != null) set(lean() + (e.clientX - x0) * 0.5, true); };
  const up = e => {
    if (x0 == null) return; const dx = e.clientX - x0; x0 = null;
    if (e.type === 'pointercancel') { set(lean()); return; }
    if (Math.abs(dx) < 6) flip(); else { turn += Math.round(dx * 0.5 / 180); set(lean()); }
  };
  const key = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } };
  const evs = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['keydown', key]];
  evs.forEach(([n, h]) => stage.addEventListener(n, h));
  set(-10); onState?.('flat');
  return () => { evs.forEach(([n, h]) => stage.removeEventListener(n, h)); f.remove(); };
}

export function mountBadge(stage, { onState, onFlip, scroller: sc } = {}) {
  let dead = false, view = null, W = null, R = null, unflat = null;
  const off = [], on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); off.push(() => el.removeEventListener(ev, fn, o)); };
  const scroller = sc || stage.closest('.route') || document.scrollingElement;
  const input = { x: 0, on: false, vx: 0, t: -9, lx: null, lt: 0 }, scr = { top: 0, v: 0, lt: -9 };
  let spin = 0, frameH = 1, near = 0; // near: 0 the whole lanyard, 1 close up on the QR side
  const cam = { far: [0, 1], close: [0, 1] };
  const wide = !isPhone();
  const wake = () => view?.wake();

  const flat = T => { view?.dispose(); view = null; W = null; off.splice(0).forEach(f => f()); if (!dead) unflat ||= flatCard(stage, T, onState, onFlip); };
  (async () => {
    const T = await prints(wide); if (dead) return;
    view = createStage(stage, { fov: 26, near: 0.5, far: 200, className: 'ab-gl', env: 0.8, shadows: true, hold: true });
    if (!view) return flat(T);
    W = build(view, T, isPhone() || quality.tier < 2);
    R = rig(W.swY);
    view.onResize(fit);
    if (!RM) {
      // the entrance: dropped in from above the frame with a turn; the strap catches it (input is never blocked)
      for (const P of [R.S, R.C, ...R.strands.flatMap(s => s.pts)]) { P.p[1] += frameH * 0.9; P.q[1] += frameH * 0.9; }
      R.yaw = -TAU; R.yv = 2;
    }
    pose(); view.onTier(q => { if (q.tier === 0) setTimeout(() => flat(T)); });
    if (!await view.ready() || !W) return;
    R.t0 = performance.now() / 1000; view.onFrame(frame); bind(); onState?.('on'); wake();
  })().catch(e => console.warn('badge', e));

  function fit(w, h) {
    const top = H3 / 2 + W.swY + (w > 700 ? 2.7 : 2.1), bot = -H3 / 2 - 0.6, needW = W3 + 3.4;
    const Hn = Math.max(top - bot, needW / (w / h)), cy = (top + bot) / 2 + (Hn - (top - bot)) * 0.12;
    const D = Hn / 2 / Math.tan(W.camera.fov * Math.PI / 360);
    const Hc = Math.max(H3 * 1.08, W3 * 1.1 / (w / h));
    cam.far = [cy, D]; cam.close = [0, Hc / 2 / Math.tan(W.camera.fov * Math.PI / 360)];
    look(); frameH = Hn;
  }
  function look() {
    const k = smooth(0, 1, near), y = cam.far[0] + (cam.close[0] - cam.far[0]) * k, D = cam.far[1] + (cam.close[1] - cam.far[1]) * k;
    W.camera.position.set(0, y, D + ZC); W.camera.lookAt(0, y, ZC);
  }

  const down = new THREE.Vector3(0, -1, 0), v1 = new THREE.Vector3(), qy = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), nz = new THREE.Vector3(), nx = new THREE.Vector3();
  function pose() {
    const S = R.S.p, C = R.C.p;
    // swing: the rotation that takes straight down onto the stick, then the turn on the strap
    W.pivot.position.set(...S); W.pivot.quaternion.setFromUnitVectors(down, v1.set(C[0] - S[0], C[1] - S[1], C[2] - S[2]).normalize()).multiply(qy.setFromAxisAngle(UP, R.yaw));
    W.uOff.value = R.yaw * 0.45 + (C[0] - S[0]) * 0.12;
    // the clip swivels: the strap gives a little with the card's turn but never winds up with it
    const give = 0.3 * Math.sin(2 * R.yaw); W.fold.rotation.y = give - R.yaw;
    nz.set(Math.sin(give), 0, Math.cos(give)); nx.set(Math.cos(give), 0, -Math.sin(give));
    for (const rb of W.ribbons) {
      const st = R.strands[rb.s < 0 ? 0 : 1], c = curve([st.a.p, ...st.pts.map(p => p.p), [S[0] + nx.x * rb.s * 0.11, S[1] + nx.y * rb.s * 0.11 + 0.06, S[2] + nx.z * rb.s * 0.11]], SUB);
      const { position: P, normal: Nn, uv: Uv } = rb.g.attributes; let len = 0, pw = null;
      for (let i = 0; i <= M; i++) {
        const a = c[Math.max(0, i - 1)], b = c[Math.min(M, i + 1)], p = c[i], m = smooth(0.55, 1, i / M); let t = sub(b, a); const l = Math.hypot(...t) || 1; t = t.map(x => x / l);
        const n = [nz.x * m, nz.y * m, 1 - m + nz.z * m]; let w = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]]; const wl = Math.hypot(...w) || 1; w = w.map(x => x / wl * W.ws / 2);
        if (pw && w[0] * pw[0] + w[1] * pw[1] + w[2] * pw[2] < 0) w = w.map(x => -x); pw = w; // a strap that folds back keeps its edges
        const k = W.ws / 2, f = [(w[1] * t[2] - w[2] * t[1]) / k, (w[2] * t[0] - w[0] * t[2]) / k, (w[0] * t[1] - w[1] * t[0]) / k];
        if (i) len += Math.hypot(...sub(p, c[i - 1]));
        P.setXYZ(i * 2, p[0] - w[0], p[1] - w[1], p[2] - w[2]); P.setXYZ(i * 2 + 1, p[0] + w[0], p[1] + w[1], p[2] + w[2]);
        Nn.setXYZ(i * 2, ...f); Nn.setXYZ(i * 2 + 1, ...f); Uv.setXY(i * 2, len / (W.ws * 8), 0); Uv.setXY(i * 2 + 1, len / (W.ws * 8), 1);
      }
      P.needsUpdate = Nn.needsUpdate = Uv.needsUpdate = true;
    }
  }

  function frame(dt, t) {
    if (dead) return false;
    if (RM) { R.yaw = R.flip * Math.PI + spin; near = R.flip; look(); pose(); return false; }
    if (near !== R.flip) { const d = Math.sign(R.flip - near) * dt * 2.6; near = Math.abs(R.flip - near) <= Math.abs(d) ? R.flip : near + d; look(); }
    // pointer and scroll speed push the card a little
    const now = performance.now() / 1000;
    const pv = now - input.t < 0.1 ? input.vx : 0, sv = now - scr.lt < 0.12 ? scr.v : 0;
    const ex = Math.tanh(pv * 0.6) * 40, ez = -Math.tanh(sv * 0.9) * 30;
    let yawT = R.flip * Math.PI + spin;
    if (input.on && !R.grab) yawT += clamp(input.x * 0.45, -0.34, 0.34) * (R.flip ? 0.3 : 1);
    const n = 3, h = dt / n;
    for (let i = 0; i < n; i++) {
      stepRope(R, h, [ex, 0, ez]);
      const to = yawT + TAU * Math.round((R.yaw - yawT) / TAU), fast = smooth(2.5, 7, Math.abs(R.yv));
      const swingV = (R.C.p[0] - R.C.q[0]) / h;
      R.yv += ((to - R.yaw) * 26 * (1 - fast) - R.yv * (4.6 - 3.4 * fast) + swingV * 0.05) * h; R.yaw += R.yv * h;
    }
    pose();
    const rest = yawT + TAU * Math.round((R.yaw - yawT) / TAU);
    const calm = now - Math.max(input.t, scr.lt, R.t0) > 6; // after a while a trace of sway counts as still, whatever the frame rate
    const moving = energy(R) > (calm ? 0.04 : 0.0025); R.still = moving ? 0 : (R.still || 0) + 1;
    return !!R.grab || R.still < 12 || Math.abs(R.yv) > (calm ? 0.02 : 0.002) || Math.abs(rest - R.yaw) > (calm ? 0.01 : 0.002) || near !== R.flip || now - input.t < 0.3 || now - scr.lt < 0.3 || now - R.t0 < 1.8;
  }

  // ---------- input ----------
  const FWD = new THREE.Vector3(0, 0, 1);
  const hit = e => view.pick(e, [W.card])?.point || null;
  const turnOver = () => { R.flip = R.flip ? 0 : 1; R.yv += 3; onFlip?.(!!R.flip); wake(); };
  function bind() {
    const host = stage.parentElement || stage;
    on(host, 'pointermove', e => {
      if (e.pointerType === 'touch' && !R.grab) return;
      const t = performance.now() / 1000;
      if (input.lx != null && t > input.lt) input.vx = clamp(((e.clientX - input.lx) / innerWidth) / (t - input.lt), -20, 20);
      input.lx = e.clientX; input.lt = t; input.t = t; input.on = e.pointerType !== 'touch';
      input.x = view.ndc(e).x;
      if (input.on && !R.grab) stage.classList.toggle('is-hover', !!hit(e));
      wake();
    }, { passive: true });
    on(host, 'pointerleave', () => { input.on = false; wake(); });
    on(stage, 'pointerdown', e => {
      if (e.button > 0) return;
      const p = hit(e); if (!p) return;
      const C = R.C.p.slice();
      R.grab = { id: e.pointerId, off: [C[0] - p.x, C[1] - p.y], z: C[2], target: C, x0: e.clientX, y0: e.clientY, moved: false, vx: 0, lx: e.clientX, lt: performance.now() / 1000, t0: performance.now() };
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      stage.classList.add('is-grab'); wake();
    });
    on(stage, 'pointermove', e => {
      const g = R.grab; if (!g || e.pointerId !== g.id) return;
      if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 6) g.moved = true;
      const p = view.onPlane(e, FWD, v1.set(0, 0, g.z), nx);
      if (p) g.target = [p.x + g.off[0], p.y + g.off[1], g.z];
      const t = performance.now() / 1000; if (t > g.lt) g.vx = (e.clientX - g.lx) / innerWidth / (t - g.lt); g.lx = e.clientX; g.lt = t;
      wake();
    });
    const drop = e => {
      const g = R.grab; if (!g || e.pointerId !== g.id) return;
      R.grab = null; stage.classList.remove('is-grab');
      if (!g.moved && performance.now() - g.t0 < 350) { turnOver(); haptic('tap'); }     // a tap turns it over
      else R.yv += clamp(g.vx, -12, 12) * 2.4;                                          // a sideways flick spins it on the clip
      wake();
    };
    on(stage, 'pointerup', drop); on(stage, 'pointercancel', drop);
    on(stage, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turnOver(); haptic('tap'); } });
    if (scroller) on(scroller === document.scrollingElement ? window : scroller, 'scroll', () => {
      const t = performance.now() / 1000, top = scroller.scrollTop;
      if (t > scr.lt) scr.v = clamp((top - scr.top) / innerHeight / Math.max(0.008, t - scr.lt), -6, 6);
      scr.top = top; scr.lt = t;
      spin = TAU * smooth(0, 1, top / Math.max(260, stage.offsetHeight * 0.9));
      wake();
    }, { passive: true });
  }

  return {
    setActive(a) { view?.setActive(a); },
    flip() { if (R) turnOver(); },
    dispose() {
      dead = true;
      off.forEach(f => f()); unflat?.();
      view?.dispose();
      view = null; W = null; R = null;
    }
  };
}
