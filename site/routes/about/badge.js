// badge.js: the ID card on its lanyard, in Babylon.js (tool 19). Loaded only by the About route, only when it mounts.
// Physics: a verlet rope. Two strands run from the neck (above the frame) down to the swivel, and the card hangs from the
// swivel on a rigid stick, so the lanyard is a V that can go slack, the card swings as a double pendulum, it can be grabbed,
// dragged and flicked, and it turns on its strap (yaw spring with free spin on a fast flick, a tap flips it over).
// mountBadge(stage, { onState }) returns { dispose }. Rendering runs only while something moves, on screen, tab visible.
import { loadScript, RM, haptic } from '../../core.js';
import { DS, L, mk, drawFront, drawBack, drawFoil, drawStrap, drawRainbow, heightToNormal } from './print.js';
import { clamp, smooth } from './paint.js';

const TAU = Math.PI * 2;
const W3 = 5.4, H3 = W3 * DS.H / DS.W, S3 = W3 / DS.W;     // the card in world units
const DEP = 0.065;                                          // card thickness
const LS = 11;                                              // strap drop from the neck to the swivel
const N = 10;
const ZC = -0.7;                                           // the card's resting depth (the neck plane)                                               // rope particles per strand (plus the shared swivel)
const isPhone = () => matchMedia('(pointer: coarse)').matches || innerWidth <= 900;

// ---------- textures, kept across visits (the GL side is rebuilt each time) ----------
const TEX = {};
let facesP = null;
const loadFaces = () => facesP ||= Promise.all(['a', 'c'].map(k => new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = `i/x-face-${k}.webp`; })))
  .then(([a, c]) => ({ a, c }));
async function fontsReady() {
  if (!document.fonts) return;
  const w = Promise.all(['850 100px Archivo', '800 100px Archivo', '700 100px Archivo', '600 100px Archivo', '500 100px Archivo'].map(f => document.fonts.load(f).catch(() => {})));
  await Promise.race([w, new Promise(r => setTimeout(r, 1800))]);
}
const idle = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 250 }) : setTimeout(r, 0)));
export async function prints(wide) {
  const key = wide ? 'wide' : 'narrow';
  if (TEX[key]) return TEX[key];
  const [face] = await Promise.all([loadFaces(), fontsReady()]);
  const f = drawFront(isPhone() ? 768 : 1024, face, wide);
  await idle();
  const t = { color: f.color, normal: heightToNormal(f.height), foil: drawFoil(512, f.photo) };
  await idle();
  TEX.back ||= drawBack(isPhone() ? 640 : 900, face);
  TEX.strap ||= drawStrap();
  TEX.rainbow ||= drawRainbow();
  return (TEX[key] = t);
}

// ---------- geometry: a rounded card with the slot cut through (ear clipping, the hole bridged to the outline) ----------
function outline() {
  const x0 = -W3 / 2, y0 = -H3, x1 = W3 / 2, y1 = 0, r = 0.32, seg = 8, out = [];
  const edge = (ax, ay, bx, by, n) => { for (let i = 0; i < n; i++) out.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n]); };
  const arc = (cx, cy, a0) => { for (let i = 0; i < seg; i++) { const a = a0 + (i / seg) * Math.PI / 2; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  // counter-clockwise, starting bottom-left
  edge(x0 + r, y0, x1 - r, y0, 6); arc(x1 - r, y0 + r, -Math.PI / 2);
  edge(x1, y0 + r, x1, y1 - r, 10); arc(x1 - r, y1 - r, 0);
  edge(x1 - r, y1, x0 + r, y1, 12); arc(x0 + r, y1 - r, Math.PI / 2);
  edge(x0, y1 - r, x0, y0 + r, 10); arc(x0 + r, y0 + r, Math.PI);
  return out;
}
function slot() {
  const sw = L.slot.w * S3, sh = L.slot.h * S3, cy = -(L.slot.y + L.slot.h / 2) * S3, r = sh / 2, seg = 8, h = [];
  // clockwise (a hole): right cap going down, left cap going up
  for (let i = 0; i <= seg; i++) { const a = Math.PI / 2 - (i / seg) * Math.PI; h.push([sw / 2 - r + r * Math.cos(a), cy + r * Math.sin(a)]); }
  for (let i = 0; i <= seg; i++) { const a = -Math.PI / 2 - (i / seg) * Math.PI; h.push([-sw / 2 + r + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return { pts: h, sw, sh, cy };
}
function earclip(P) {
  const idx = P.map((_, i) => i), tris = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => cross(a, b, p) >= -1e-9 && cross(b, c, p) >= -1e-9 && cross(c, a, p) >= -1e-9;
  let guard = 0;
  while (idx.length > 3 && guard++ < 20000) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length], a = P[ia], b = P[ib], c = P[ic];
      if (cross(a, b, c) <= 1e-9) continue;
      let ok = true;
      for (const j of idx) { if (j === ia || j === ib || j === ic) continue; const p = P[j]; if ((p[0] === a[0] && p[1] === a[1]) || (p[0] === b[0] && p[1] === b[1]) || (p[0] === c[0] && p[1] === c[1])) continue; if (inside(p, a, b, c)) { ok = false; break; } }
      if (!ok) continue;
      tris.push(ia, ib, ic); idx.splice(i, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) tris.push(idx[0], idx[1], idx[2]);
  return tris;
}
function cardGeometry(B) {
  const out = outline(), S = slot(), hole = S.pts;
  // bridge: the hole's top point (index seg/2 of the right cap's end is the top-right; take the top-most) to the nearest top-edge outline point
  let hi = 0; hole.forEach((p, i) => { if (p[1] > hole[hi][1] || (p[1] === hole[hi][1] && Math.abs(p[0]) < Math.abs(hole[hi][0]))) hi = i; });
  let oi = 0, best = 1e9; out.forEach((p, i) => { if (p[1] > -1e-6) { const d = Math.abs(p[0] - hole[hi][0]); if (d < best) { best = d; oi = i; } } });
  const poly = [...out.slice(0, oi + 1), ...hole.slice(hi), ...hole.slice(0, hi + 1), ...out.slice(oi)];
  const tris = earclip(poly);
  const pos = [], nor = [], uv = [], ind = [], x0 = -W3 / 2, y0 = -H3, z = DEP / 2;
  const U = x => (x - x0) / W3, V = y => (y - y0) / H3;
  // front (z+) and back (z-), each its own vertices
  const fBase = 0; poly.forEach(p => { pos.push(p[0], p[1], z); nor.push(0, 0, 1); uv.push(U(p[0]), V(p[1])); });
  const bBase = poly.length; poly.forEach(p => { pos.push(p[0], p[1], -z); nor.push(0, 0, -1); uv.push(1 - U(p[0]), V(p[1])); });
  const front = [], back = [];
  for (let i = 0; i < tris.length; i += 3) { front.push(fBase + tris[i], fBase + tris[i + 1], fBase + tris[i + 2]); back.push(bBase + tris[i], bBase + tris[i + 2], bBase + tris[i + 1]); }
  // the edges: outline and slot walls, smooth normals
  const side = [];
  const wall = (ring, sign) => {
    const n = ring.length, base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const p = ring[i], a = ring[(i + n - 1) % n], b = ring[(i + 1) % n];
      let nx = (b[1] - a[1]), ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx = nx / l * sign; ny = ny / l * sign;
      pos.push(p[0], p[1], z, p[0], p[1], -z); nor.push(nx, ny, 0, nx, ny, 0); uv.push(0, 0, 0, 0);
    }
    for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; side.push(a, b, a + 1, b, b + 1, a + 1); }
  };
  wall(out, 1); wall(hole, 1);
  ind.push(...front, ...side, ...back);
  const vd = new B.VertexData(); vd.positions = pos; vd.normals = nor; vd.uvs = uv; vd.indices = ind;
  return { vd, counts: [front.length, side.length, back.length], slot: S };
}

// ---------- a small studio for reflections, made in code (no files to fetch) ----------
function studioCube(B, scene) {
  const n = 64, faces = [];
  const lamps = [[-0.45, 0.75, 0.48, 0.42, 3.2], [0.85, 0.08, 0.25, 0.3, 1.6], [0.0, -0.9, 0.35, 0.5, 0.5], [0.0, 0.2, -0.95, 0.35, 1.0]];
  const dirs = [(a, b) => [1, -b, -a], (a, b) => [-1, -b, a], (a, b) => [a, 1, b], (a, b) => [a, -1, -b], (a, b) => [a, -b, 1], (a, b) => [-a, -b, -1]];
  for (let f = 0; f < 6; f++) {
    const d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const a = (x + 0.5) / n * 2 - 1, b = (y + 0.5) / n * 2 - 1; let [vx, vy, vz] = dirs[f](a, b); const l = Math.hypot(vx, vy, vz); vx /= l; vy /= l; vz /= l;
      let k = 0.035 + 0.03 * Math.max(0, vy);
      for (const [lx, ly, lz, sz, it] of lamps) { const ll = Math.hypot(lx, ly, lz), dot = (vx * lx + vy * ly + vz * lz) / ll; k += it * smooth(Math.cos(sz), Math.cos(sz * 0.55), dot); }
      const v = Math.round(255 * Math.min(1, k)), i = (y * n + x) * 4;
      d[i] = v; d[i + 1] = v; d[i + 2] = Math.min(255, Math.round(v * 1.04)); d[i + 3] = 255;
    }
    faces.push(d);
  }
  const t = new B.RawCubeTexture(scene, faces, n, B.Constants.TEXTUREFORMAT_RGBA, B.Constants.TEXTURETYPE_UNSIGNED_BYTE, true, false, B.Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
  t.gammaSpace = true;
  return t;
}

function dynTex(B, scene, cv, name, srgb = true) {
  const t = new B.DynamicTexture(name, { width: cv.width, height: cv.height }, scene, true, B.Texture.TRILINEAR_SAMPLINGMODE);
  t.getContext().drawImage(cv, 0, 0); t.update(true); t.anisotropicFilteringLevel = 8; t.gammaSpace = srgb;
  return t;
}

function build(B, engine, T, lite) {
  const V3 = B.Vector3, C3 = B.Color3;
  const scene = new B.Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new B.Color4(0, 0, 0, 0);
  scene.detachControl();                                   // our own pointer handling; Babylon's input manager stays off
  scene.skipPointerMovePicking = true; scene.autoClearDepthAndStencil = true;
  scene.environmentTexture = studioCube(B, scene); scene.environmentIntensity = 0.75;
  const camera = new B.FreeCamera('cam', new V3(0, 0, 30), scene); camera.fov = 26 * Math.PI / 180; camera.minZ = 0.5; camera.maxZ = 200; camera.setTarget(V3.Zero());
  const hemi = new B.HemisphericLight('hemi', new V3(0, 1, 0.3), scene); hemi.intensity = 0.55; hemi.groundColor = new C3(0.12, 0.12, 0.16);
  const key = new B.DirectionalLight('key', new V3(4, -7, -6).normalize(), scene); key.intensity = 2.2;
  const rim = new B.DirectionalLight('rim', new V3(-5, -2, 4).normalize(), scene); rim.intensity = 0.9; rim.diffuse = new C3(0.86, 0.9, 1);

  const pivot = new B.TransformNode('pivot', scene); pivot.rotationQuaternion = B.Quaternion.Identity();
  const cardg = new B.TransformNode('cardg', scene); cardg.parent = pivot;

  // the card
  const G = cardGeometry(B);
  const card = new B.Mesh('card', scene); G.vd.applyToMesh(card); card.parent = cardg;
  const front = new B.PBRMaterial('front', scene);
  front.albedoTexture = dynTex(B, scene, T.color, 'fc'); front.bumpTexture = dynTex(B, scene, T.normal, 'fn', false); front.bumpTexture.level = 1;
  front.metallic = 0; front.roughness = 0.52; front.backFaceCulling = false;
  if (!lite) { front.clearCoat.isEnabled = true; front.clearCoat.intensity = 0.55; front.clearCoat.roughness = 0.28; }
  const edge = new B.PBRMaterial('edge', scene); edge.albedoColor = new C3(0.26, 0.26, 0.3); edge.metallic = 0; edge.roughness = 0.4; edge.backFaceCulling = false;
  const back = new B.PBRMaterial('back', scene); back.albedoTexture = dynTex(B, scene, TEX.back, 'bc'); back.metallic = 0; back.roughness = 0.5; back.backFaceCulling = false;
  if (!lite) { back.clearCoat.isEnabled = true; back.clearCoat.intensity = 0.4; back.clearCoat.roughness = 0.3; }
  const multi = new B.MultiMaterial('cardm', scene); multi.subMaterials.push(front, edge, back); card.material = multi;
  card.subMeshes = [];
  const total = card.getTotalVertices(); let start = 0;
  G.counts.forEach((c, i) => { new B.SubMesh(i, 0, total, start, c, card); start += c; });

  // the foil: a spectral ramp that slides as the card turns, cut to the seal and the header line
  const foilM = new B.StandardMaterial('foil', scene);
  const rb = dynTex(B, scene, TEX.rainbow, 'rb'); rb.wrapU = B.Texture.WRAP_ADDRESSMODE; rb.uScale = 1.6; rb.wAng = 0.7;
  foilM.emissiveTexture = rb; foilM.disableLighting = true; foilM.opacityTexture = dynTex(B, scene, T.foil, 'fm', false); foilM.opacityTexture.getAlphaFromRGB = true; foilM.alpha = 0.82; foilM.backFaceCulling = true;
  const foil = B.MeshBuilder.CreatePlane('foilp', { width: W3, height: H3, sideOrientation: B.Mesh.DOUBLESIDE }, scene); foil.material = foilM; foil.parent = cardg; foil.position.set(0, -H3 / 2, DEP / 2 + 0.004);
  foil.isPickable = false;

  // the clip: a split ring through the slot, a clasp with its lever, the swivel the strap is sewn round
  const metal = new B.PBRMaterial('metal', scene); metal.albedoColor = new C3(0.9, 0.9, 0.93); metal.metallic = 0.95; metal.roughness = 0.24;
  const sh = G.slot.sh, ringR = 0.3, tube = 0.042, ringY = G.slot.cy - sh / 2 + tube + ringR;
  const ring = B.MeshBuilder.CreateTorus('ring', { diameter: ringR * 2, thickness: tube * 2, tessellation: 40 }, scene); ring.material = metal; ring.parent = cardg;
  ring.rotation.set(0, 0, Math.PI / 2); ring.rotation.y = Math.PI / 2; ring.position.y = ringY;
  const ringTop = ringY + ringR, cl = 0.46;
  const clasp = B.MeshBuilder.CreateCapsule('clasp', { radius: 0.085, height: cl + 0.17, tessellation: 16, subdivisions: 4 }, scene); clasp.material = metal; clasp.parent = cardg; clasp.position.y = ringTop + cl / 2 + 0.05;
  const lever = B.MeshBuilder.CreateBox('lever', { width: 0.07, height: cl * 0.62, depth: 0.11 }, scene); lever.material = metal; lever.parent = cardg; lever.position.set(0.1, ringTop + cl / 2 + 0.02, 0); lever.rotation.z = -0.08;
  const swR = 0.14, swY = ringTop + cl + 0.05 + 0.085 + swR;
  const swivel = B.MeshBuilder.CreateTorus('swivel', { diameter: swR * 2, thickness: 0.076, tessellation: 32 }, scene); swivel.material = metal; swivel.parent = cardg; swivel.rotation.x = Math.PI / 2; swivel.position.y = swY;
  cardg.position.y = -swY;
  [ring, clasp, lever, swivel].forEach(m => (m.isPickable = false));

  // the strap: two ribbons rebuilt from the rope each frame
  const stex = dynTex(B, scene, TEX.strap, 'st'); stex.wrapU = B.Texture.WRAP_ADDRESSMODE;
  const smat = new B.PBRMaterial('strap', scene); smat.albedoTexture = stex; smat.metallic = 0; smat.roughness = 0.82; smat.backFaceCulling = false;
  const SUB = 4, M = N * SUB, ws = 0.6;
  const ribbons = [-1, 1].map(s => {
    const mesh = new B.Mesh('strap' + s, scene), pos = new Float32Array((M + 1) * 6), uv = new Float32Array((M + 1) * 4), ind = [];
    for (let i = 0; i < M; i++) { const a = i * 2; ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const vd = new B.VertexData(); vd.positions = pos; vd.uvs = uv; vd.indices = ind; vd.normals = new Float32Array(pos.length);
    vd.applyToMesh(mesh, true); mesh.material = smat; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true;
    return { mesh, pos, uv, ind, nor: new Float32Array(pos.length), s };
  });
  const fold = B.MeshBuilder.CreateBox('fold', { width: ws * 0.9, height: swR * 1.7, depth: 0.03 }, scene); fold.material = smat; fold.parent = pivot; fold.position.y = swR * 1.2; fold.isPickable = false;

  return { scene, camera, pivot, card, rb, ribbons, swY, ws, SUB, M, lights: [key, rim, hemi] };
}

// ---------- the rope ----------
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

export function mountBadge(stage, { onState, scroller: sc } = {}) {
  let dead = false, engine = null, W = null, R = null, raf = 0, last = 0, visible = true, active = true, ro = null, io = null;
  const off = [], on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); off.push(() => el.removeEventListener(ev, fn, o)); };
  const scroller = sc || stage.closest('.route') || document.scrollingElement;
  const input = { x: 0, on: false, vx: 0, t: -9, lx: null, lt: 0 }, scr = { top: 0, v: 0, lt: -9 };
  let spin = 0, wide = !isPhone(), canvas = null, frameH = 1;

  const fallback = async () => {
    const T = await prints(wide); if (dead) return;
    const f = document.createElement('div'); f.className = 'ab-flat'; f.setAttribute('aria-hidden', 'true');
    const c = mk(T.color.width, T.color.height); c.getContext('2d').drawImage(T.color, 0, 0); f.append(c); stage.prepend(f);
    onState?.('flat');
  };

  (async () => {
    try { await loadScript('vendor/babylon.js'); } catch (e) { fallback(); return; }
    const B = window.BABYLON; if (dead) return;
    if (!B) { fallback(); return; }
    const T = await prints(wide); if (dead) return;
    canvas = document.createElement('canvas'); canvas.className = 'ab-gl'; canvas.setAttribute('aria-hidden', 'true');
    stage.prepend(canvas);
    try { engine = new B.Engine(canvas, true, { alpha: true, premultipliedAlpha: true, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance', disableWebGL2Support: false }, false); }
    catch (e) { canvas.remove(); canvas = null; fallback(); return; }
    if (!engine || !engine._gl) { canvas.remove(); fallback(); return; }
    const dpr = Math.min(devicePixelRatio || 1, isPhone() ? 1.5 : 2); engine.setHardwareScalingLevel(1 / dpr);
    W = build(B, engine, T, isPhone());
    R = rig(W.swY);
    fit();
    if (!RM) {
      // the entrance: dropped in from above the frame with a turn; the strap catches it (input is never blocked)
      const lift = frameH * 0.9;
      for (const P of [R.S, R.C, ...R.strands.flatMap(s => s.pts)]) { P.p[1] += lift; P.q[1] += lift; }
      R.yaw = -TAU; R.yv = 2;
    }
    W.scene.executeWhenReady(() => { if (dead) return; R.t0 = performance.now() / 1000; onState?.('on'); draw(); wake(); });
    bind();
  })();

  function fit() {
    if (!engine || !W) return;
    engine.resize();
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    const top = H3 / 2 + W.swY + (w > 700 ? 1.7 : 1.2), bot = -H3 / 2 - 0.6, needW = W3 + 3.4;
    const Hn = Math.max(top - bot, needW / (w / h)), cy = (top + bot) / 2 + (Hn - (top - bot)) * 0.12;
    const D = Hn / 2 / Math.tan(W.camera.fov / 2);
    W.camera.position.set(0, cy, D + ZC); W.camera.setTarget(new window.BABYLON.Vector3(0, cy, ZC));
    frameH = Hn; W.tanH = Math.tan(W.camera.fov / 2); W.cy = cy; W.D = D;
    if (wide !== !isPhone()) { /* the QR only on wide layouts; keep the built card, it's fine either way */ }
    draw();
  }

  function pose(t) {
    const B = window.BABYLON, V3 = B.Vector3;
    const S = R.S.p, C = R.C.p;
    const dir = new V3(C[0] - S[0], C[1] - S[1], C[2] - S[2]).normalize(), down = new V3(0, -1, 0);
    const axis = V3.Cross(down, dir), s = axis.length(), ang = Math.atan2(s, V3.Dot(down, dir));
    const qa = s > 1e-6 ? B.Quaternion.RotationAxis(axis.scale(1 / s), ang) : B.Quaternion.Identity();
    const qy = B.Quaternion.RotationAxis(V3.Up(), R.yaw);
    W.pivot.position.set(S[0], S[1], S[2]);
    W.pivot.rotationQuaternion = qa.multiply(qy);
    W.rb.uOffset = R.yaw * 0.45 + (C[0] - S[0]) * 0.12;
    // ribbons: from each anchor to the swivel, the face turning from the camera at the neck to the card's turn at the bottom
    const yawN = new V3(Math.sin(R.yaw), 0, Math.cos(R.yaw)), m = new B.Matrix(); W.pivot.rotationQuaternion.toRotationMatrix(m);
    const cardN = V3.TransformNormal(new V3(0, 0, 1), m), cardX = V3.TransformNormal(new V3(1, 0, 0), m);
    for (const rbn of W.ribbons) {
      const st = R.strands[rbn.s < 0 ? 0 : 1];
      const end = [S[0] + cardX.x * rbn.s * 0.11, S[1] + cardX.y * rbn.s * 0.11 + 0.06, S[2] + cardX.z * rbn.s * 0.11];
      const pts = curve([st.a.p, ...st.pts.map(p => p.p), end], W.SUB), n = pts.length;
      let u = 0;
      for (let i = 0; i < n; i++) {
        const p = pts[i], pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(n - 1, i + 1)];
        const tg = new V3(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]).normalize();
        const k = smooth(0.55, 1, i / (n - 1)), nn = new V3(0, 0, 1).scale(1 - k).add(cardN.scale(k)).normalize();
        const wv = V3.Cross(tg, nn).normalize(), w2 = W.ws / 2 * (i > n - 3 ? 0.8 : 1);
        rbn.pos.set([p[0] - wv.x * w2, p[1] - wv.y * w2, p[2] - wv.z * w2, p[0] + wv.x * w2, p[1] + wv.y * w2, p[2] + wv.z * w2], i * 6);
        if (i) u += Math.hypot(p[0] - pa[0], p[1] - pa[1], p[2] - pa[2]);
        const uu = u / (W.ws * 8); rbn.uv.set([uu, 0, uu, 1], i * 4);
      }
      B.VertexData.ComputeNormals(rbn.pos, rbn.ind, rbn.nor);
      rbn.mesh.updateVerticesData(B.VertexBuffer.PositionKind, rbn.pos, false, false);
      rbn.mesh.updateVerticesData(B.VertexBuffer.NormalKind, rbn.nor, false, false);
      rbn.mesh.updateVerticesData(B.VertexBuffer.UVKind, rbn.uv, false, false);
    }
    void yawN; void t;
  }
  function draw() { if (!W || dead) return; pose(performance.now() / 1000); W.scene.render(); }

  function wake() { if (!raf && W && !dead && visible && active && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0; if (dead || !W) return;
    const dt = clamp((now - last) / 1000, 1 / 240, 1 / 20); last = now;
    const t = now / 1000;
    if (RM) { R.yaw = R.flip * Math.PI + spin; draw(); return; }
    // pointer and scroll speed push the card a little
    const pv = t - input.t < 0.1 ? input.vx : 0, sv = t - scr.lt < 0.12 ? scr.v : 0;
    const ext = [Math.tanh(pv * 0.6) * 40, 0, -Math.tanh(sv * 0.9) * 30];
    let yawT = R.flip * Math.PI + spin;
    if (input.on && !R.grab) yawT += clamp(input.x * 0.45, -0.34, 0.34);
    const n = 3, h = dt / n;
    for (let i = 0; i < n; i++) {
      stepRope(R, h, ext);
      const near = yawT + TAU * Math.round((R.yaw - yawT) / TAU), fast = smooth(2.5, 7, Math.abs(R.yv));
      const swingV = (R.C.p[0] - R.C.q[0]) / h;
      R.yv += ((near - R.yaw) * 26 * (1 - fast) - R.yv * (4.6 - 3.4 * fast) + swingV * 0.05) * h; R.yaw += R.yv * h;
    }
    draw();
    const near = yawT + TAU * Math.round((R.yaw - yawT) / TAU);
    const moving = energy(R) > 0.0025; R.still = moving ? 0 : (R.still || 0) + 1;
    const busy = !!R.grab || R.still < 12 || Math.abs(R.yv) > 0.002 || Math.abs(near - R.yaw) > 0.002 || t - input.t < 0.3 || t - scr.lt < 0.3 || t - R.t0 < 1.8;
    if (busy) wake();
  }

  // ---------- input ----------
  function ray(e) {
    const r = canvas.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width * 2 - 1, ny = -((e.clientY - r.top) / r.height * 2 - 1);
    const B = window.BABYLON, o = W.camera.position.clone(), d = new B.Vector3(nx * W.tanH * (r.width / r.height), ny * W.tanH, -1).normalize();
    return { B, o, d, nx, ny };
  }
  function hit(e) {
    const { B, o, d } = ray(e); const pi = new B.Ray(o, d, 200).intersectsMesh(W.card, false);
    return pi && pi.hit ? pi.pickedPoint : null;
  }
  function planeAt(e, z) { const { o, d } = ray(e); const k = (z - o.z) / d.z; return [o.x + d.x * k, o.y + d.y * k, z]; }
  function bind() {
    const host = stage.parentElement || stage;
    on(host, 'pointermove', e => {
      if (!W || (e.pointerType === 'touch' && !R.grab)) return;
      const t = performance.now() / 1000;
      if (input.lx != null && t > input.lt) input.vx = clamp(((e.clientX - input.lx) / innerWidth) / (t - input.lt), -20, 20);
      input.lx = e.clientX; input.lt = t; input.t = t; input.on = e.pointerType !== 'touch';
      const r = canvas.getBoundingClientRect(); input.x = (e.clientX - r.left) / r.width * 2 - 1;
      if (input.on && !R.grab) stage.classList.toggle('is-hover', !!hit(e));
      wake();
    }, { passive: true });
    on(host, 'pointerleave', () => { input.on = false; wake(); });
    on(stage, 'pointerdown', e => {
      if (!W || e.button > 0) return;
      const p = hit(e); if (!p) return;
      const C = R.C.p, z = C[2];
      R.grab = { id: e.pointerId, off: [C[0] - p.x, C[1] - p.y], z, target: C.slice(), x0: e.clientX, y0: e.clientY, moved: false, vx: 0, lx: e.clientX, lt: performance.now() / 1000, t0: performance.now() };
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      stage.classList.add('is-grab'); wake();
    });
    on(stage, 'pointermove', e => {
      const g = R && R.grab; if (!g || e.pointerId !== g.id) return;
      if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 6) g.moved = true;
      const p = planeAt(e, g.z);
      // the further it is pulled from where it hangs, the more the strap resists
      g.target = [p[0] + g.off[0], p[1] + g.off[1], g.z];
      const t = performance.now() / 1000; if (t > g.lt) g.vx = (e.clientX - g.lx) / innerWidth / (t - g.lt); g.lx = e.clientX; g.lt = t;
      wake();
    });
    const drop = e => {
      const g = R && R.grab; if (!g || e.pointerId !== g.id) return;
      R.grab = null; stage.classList.remove('is-grab');
      if (!g.moved && performance.now() - g.t0 < 350) { R.flip = R.flip ? 0 : 1; R.yv += 3; haptic('tap'); }     // a tap turns it over
      else R.yv += clamp(g.vx, -12, 12) * 2.4;                                                   // a sideways flick spins it on the clip
      wake();
    };
    on(stage, 'pointerup', drop); on(stage, 'pointercancel', drop);
    on(stage, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); R.flip = R.flip ? 0 : 1; R.yv += 3; haptic('tap'); wake(); } });
    if (scroller) on(scroller === document.scrollingElement ? window : scroller, 'scroll', () => {
      const t = performance.now() / 1000, top = scroller.scrollTop;
      if (t > scr.lt) scr.v = clamp((top - scr.top) / innerHeight / Math.max(0.008, t - scr.lt), -6, 6);
      scr.top = top; scr.lt = t;
      spin = TAU * smooth(0, 1, top / Math.max(260, stage.offsetHeight * 0.9));
      wake();
    }, { passive: true });
    on(document, 'visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); });
    ro = new ResizeObserver(() => fit()); ro.observe(stage);
    io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (!visible) { cancelAnimationFrame(raf); raf = 0; } else wake(); }); io.observe(stage);
  }

  stage.__ab = () => /* test hook for the headless checks */ ({ raf, visible, active, dead, hidden: document.hidden, still: R?.still, t0: R?.t0, now: performance.now() / 1000 });
  return {
    setActive(a) { active = a; if (!a) { cancelAnimationFrame(raf); raf = 0; } else wake(); },
    flip() { if (R) { R.flip = R.flip ? 0 : 1; R.yv += 3; wake(); } },
    dispose() {
      dead = true; cancelAnimationFrame(raf); raf = 0;
      off.forEach(f => f()); ro?.disconnect(); io?.disconnect();
      try { W?.scene.dispose(); } catch (e) { /* already gone */ }
      try { engine?.dispose(); } catch (e) { /* already gone */ }
      canvas?.remove(); stage.querySelector('.ab-flat')?.remove();
      W = null; engine = null; R = null;
    }
  };
}
