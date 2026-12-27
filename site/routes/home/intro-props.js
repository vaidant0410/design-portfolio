// What stands on the pages of the intro's book. Most of it is modelled (intro-models.js); what has to move or show one
// of his pictures is built here. Each builder gets a spec and returns { g, pose(e, t), live }, where e is how far it has
// popped up (0 folded away .. 1, a little over on the bounce) and live means it keeps moving.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';
import { fishGeometry, fishMaterial, fishMesh } from '../../lib/fish.js';
import { KIND, loadModels, readyModels, geometryOf } from './intro-models.js';
import { clamp } from './util.js';

const HALF = Math.PI / 2, TAU = Math.PI * 2, C = new THREE.Color();
const MX = new THREE.Matrix4(), QX = new THREE.Quaternion(), EX = new THREE.Euler(), PX = new THREE.Vector3(), SX = new THREE.Vector3();
/** parts: [geometry, colour, { p, r, s, rough, metal, kind, glow, ao(y) }] made into one geometry for propMaterial. Two colours paint the faces and the sides of an extrusion. */
export function fuse(parts) {
  const gs = parts.map(([g, c, o = {}]) => { const n = g.index ? g.toNonIndexed() : g.clone(); EX.set(...(o.r || [0, 0, 0])); PX.set(...(o.p || [0, 0, 0])); Array.isArray(o.s) ? SX.set(...o.s) : SX.setScalar(o.s ?? 1); n.applyMatrix4(MX.compose(PX, QX.setFromEuler(EX), SX)); return [n, c, o, g.groups]; });
  const total = gs.reduce((s, [g]) => s + g.attributes.position.count, 0), pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), mat = new Uint8Array(total * 4); let at = 0;
  for (const [g, c, o, groups] of gs) {
    const n = g.attributes.position.count; pos.set(g.attributes.position.array, at * 3); nor.set(g.attributes.normal.array, at * 3);
    const kind = (KIND[o.kind] || 0) * 16 + Math.round((o.metal || 0) * 15), rough = Math.round((o.rough ?? 0.7) * 255), glow = Math.round((o.glow || 0) * 255);
    for (const [s, k, cc] of Array.isArray(c) ? groups.map(q => [q.start, q.count, c[q.materialIndex]]) : [[0, n, c]]) { C.set(cc); for (let i = at + s; i < at + s + k; i++) { col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b; mat[i * 4] = o.ao ? clamp(o.ao(pos[i * 3 + 1]), 0, 1) * 255 : 255; mat[i * 4 + 1] = rough; mat[i * 4 + 2] = kind; mat[i * 4 + 3] = glow; } }
    at += n; g.dispose();
  }
  const out = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3]]) out.setAttribute(k, new THREE.BufferAttribute(a, n)); out.setAttribute('aMat', new THREE.BufferAttribute(mat, 4, true)); parts.forEach(p => p[0].dispose()); return out;
}
const box = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const ext = (shape, d = 0.12, b = 0.025, seg = 10) => { const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b * 0.5, bevelSegments: 2, curveSegments: seg }); g.translate(0, 0, -d / 2); return g; };
const rrect = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -HALF, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, HALF); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, HALF, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
const dark = (c, k = 0.55) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
const rise = (g, e, s = 1) => { const q = Math.max(0.001, e); g.scale.set(s * (0.5 + 0.5 * q), s * q, s * (0.5 + 0.5 * q)); g.visible = e > 0.015; };

export function makeProps(K) {
  const { M, M2, MG, rich, R, mine } = K, group = (...c) => { const g = new THREE.Group(); g.add(...c); return g; }, D3 = new THREE.Object3D(), shapes = {};
  const mesh = (parts, m = M, cast = true) => { const x = new THREE.Mesh(mine(fuse(parts)), m); x.castShadow = cast; x.receiveShadow = true; return x; };
  const many = (geo, m, n) => { const x = new THREE.InstancedMesh(geo, m, n); x.frustumCulled = false; mine({ dispose: () => x.dispose() }); return x; };

  /** The soft dark where a thing touches the paper: its own low outline, blurred. Drawn once, when the model arrives. */
  function contact(parts) {
    const n = 40, a = new Float32Array(n * n), lo = [9, 9], hi = [-9, -9]; for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) if (p.pos[i + 1] + p.at[1] < 0.5) for (const k of [0, 1]) { const v = p.pos[i + k * 2] + p.at[k * 2]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    if (hi[0] < lo[0]) return null; const pad = 0.35, w = hi[0] - lo[0] + pad * 2, d = hi[1] - lo[1] + pad * 2, cell = (x, z) => ((z - lo[1] + pad) / d * n | 0) * n + ((x - lo[0] + pad) / w * n | 0);
    for (const p of parts) for (let i = 0; i < p.ix.length; i += 3) { const v = [0, 1, 2].map(j => p.ix[i + j] * 3), y = Math.min(...v.map(j => p.pos[j + 1])) + p.at[1]; if (y > 0.5) continue; const f = 1 - y * 1.6; for (const [b, c] of [[0.34, 0.33], [0.8, 0.1], [0.1, 0.8], [0.1, 0.1], [0.5, 0.5], [0, 0.5], [0.5, 0]]) { const q = k => p.pos[v[0] + k] * (1 - b - c) + p.pos[v[1] + k] * b + p.pos[v[2] + k] * c + p.at[k], at = cell(q(0), q(2)); if (a[at] < f) a[at] = f; } }
    for (let k = 0; k < 3; k++) for (const [s, t] of [[1, n], [n, 1]]) for (let r = 0; r < n; r++) { const o = Array.from({ length: n }, (_, i) => a[r * t + i * s]); for (let i = 0; i < n; i++) a[r * t + i * s] = ((o[i - 1] || 0) + o[i] + (o[i + 1] || 0)) / 3; }
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n); for (let i = 0; i < n * n; i++) im.data[i * 4 + 3] = Math.min(1, a[i]) * (K.shadows ? 150 : 205); g.putImageData(im, 0, 0);
    const t = mine(new THREE.CanvasTexture(c)), geo = mine(new THREE.PlaneGeometry(w, d)), m = mine(new THREE.MeshBasicMaterial({ map: t, color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); geo.rotateX(-HALF);
    return { geo, m, x: (lo[0] + hi[0]) / 2, z: (lo[1] + hi[1]) / 2 };
  }
  /** One modelled object, put into g now or as soon as its page's file is here. Returns its parts by name once they exist. */
  function put(g, page, name, then) {
    const add = pack => {
      if (K.gone()) return; const s = shapes[page + name] ||= (() => { const src = pack[name]; if (!src) throw new Error('no model ' + name); const o = { parts: {}, meta: src.meta, shade: contact(Object.values(src.parts)) }; for (const k in src.parts) o.parts[k] = [mine(geometryOf(src.parts[k])), src.parts[k].at]; return o; })(), out = {};
      for (const k in s.parts) { const see = k.startsWith('glass'), m = new THREE.Mesh(s.parts[k][0], see ? MG : M); m.position.set(...s.parts[k][1]); m.castShadow = !see; m.receiveShadow = !see; g.add(m); out[k] = m; }
      if (s.shade) { const m = new THREE.Mesh(s.shade.geo, s.shade.m); m.position.set(s.shade.x, 0.012, s.shade.z); m.userData.soft = true; g.add(m); }
      then?.(out, s.meta || {}); K.wake();
    };
    readyModels[page] ? add(readyModels[page]) : loadModels(page).then(add, () => { });
  }
  /** What a few of them do besides standing there. */
  const LIFE = {
    clap: q => (e, t) => { const o = clamp((t - (q.t0 ??= t)) / 0.9 - 0.5, 0, 1); q.arm.rotation.z = 0.42 * (1 - o * o * o); return o < 1; },
    watch: q => { const ax = new THREE.Vector3(0, Math.sin(0.62), Math.cos(0.62)); return () => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; q.minute.quaternion.setFromAxisAngle(ax, -m / 60 * TAU); q.hour.quaternion.setFromAxisAngle(ax, -(d.getHours() % 12 + m / 60) / 12 * TAU); }; },
    flag: q => (e, t) => { q.cloth.rotation.y = Math.sin(t * 0.7) * 0.1 - 0.1; return true; },
    token: q => (e, t) => { const k = clamp(1.6 - (t - (q.t0 ??= t)) * 0.55, 0, 1); q.prop.rotation.z += k * k * 0.34; return k > 0; }, // the propeller runs down
  };
  const model = (name, page, o) => {
    const body = new THREE.Group(), g = group(body); let life = null, bits = null; body.rotation.y = o.r || 0; if (o.flip) body.scale.x = -1;
    put(body, o.p || page, name, b => { bits = b; if (LIFE[name]) life = LIFE[name](b); });
    return { g, live: !!LIFE[name], pose: (e, t) => { rise(g, e, o.s); if (e < 0.02 && bits) bits.t0 = undefined; else if (life && e > 0.5) life(e, t); } };
  };

  const P = {
    /** A cut-paper layer standing at the back of a page: a swell, or hills. */
    wave(o) {
      const w = (o.w || 8) * (o.narrow ? 0.5 : 1), n = rich ? 90 : 50, s = new THREE.Shape(), f = o.f || 1, v = o.swell ?? 1, y = x => o.h * (1 - 0.34 * v + v * (0.2 * Math.sin(x * 0.9 * f + f * 3) + 0.14 * Math.sin(x * 2.1 + f))); s.moveTo(-w / 2, 0); for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * w; s.lineTo(x, y(x)); } s.lineTo(w / 2, 0);
      const g = group(mesh([[ext(s, 0.06, 0.008, 2), [o.c, dark(o.c, 2.2)], { kind: 'paper', rough: 0.92, ao: y => 0.35 + y / o.h * 0.75 }]])); return { g, pose: e => { g.rotation.x = (1 - e) * HALF; g.visible = e > 0.015; } };
    },
    fish(o) {
      const n = rich ? o.n : 6, pal = [['#0b3a63', '#59c6ee', '#eafcff', '#2b9fd6'], ['#7a2a12', '#ff9a4d', '#fff0d8', '#ff7a2d']], kinds = pal.map(([back, side, belly, fin], i) => { const H = i ? 0.2 : 0.15, geo = mine(fishGeometry({ H, W: i ? 0.085 : 0.075, rings: rich ? 22 : 14, seg: rich ? 16 : 10 })), mat = mine(fishMaterial(H, { back, side, belly, fin, band: i ? 0.8 : 0, plain: !rich })), m = fishMesh(geo, mat, i ? n - (n * 0.7 | 0) : n * 0.7 | 0); mine({ dispose: () => m.dispose() }); m.castShadow = false; return m; });
      // one school, going back and forth in the clear water above the pictures
      const W = K.tall ? 2.4 : 5.2, g = group(...kinds), all = kinds.flatMap(m => Array.from({ length: m.count }, (_, i) => ({ m, i, x: (R() - 0.5) * 3.4, y: (R() - 0.5) * 0.7, z: (R() - 0.5) * 0.5, ph: R() * TAU, s: 0.6 + R() * 0.35 })));
      return { g, live: true, pose: (e, t) => { g.visible = e > 0.02; if (!g.visible) return; for (const f of all) { const a = t * 0.16 + f.x * 0.07 + o.ph, x = Math.sin(a) * W + f.x, d = Math.cos(a); D3.position.set(x, o.y + f.y + Math.sin(t * 0.6 + f.ph) * 0.08, f.z); D3.rotation.set(0, HALF - Math.atan(d * 5), 0); D3.scale.setScalar(f.s * clamp(e, 0.001, 1.1)); D3.updateMatrix(); f.m.setMatrixAt(f.i, D3.matrix); f.m.geometry.attributes.aSwim.setXY(f.i, -t * 5 + f.ph * 3, 0.5); } for (const m of kinds) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aSwim.needsUpdate = true; } } };
    },
    kelp(o) { // ribbons with a midrib and a ruffled edge
      const blade = (h, c, ph) => { const n = 34, m = 6, pos = [], ix = [], g = new THREE.BufferGeometry(); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m * 2 - 1, w = 0.19 * Math.pow(Math.sin(Math.min(1, u * 1.05 + 0.08) * Math.PI * 0.95), 0.6) + 0.015; pos.push(v * w + Math.sin(u * h * 1.7 + ph) * 0.17, u * h, Math.abs(v) ** 2 * Math.sin(u * h * 7 + ph * 3 + (v > 0 ? 1.6 : 0)) * 0.07 + Math.cos(u * h * 1.3 + ph) * 0.12); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; ix.push(a, a + 1, a + m + 2, a, a + m + 2, a + m + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return [g, c, { rough: 0.45, kind: 'leather', ao: y => 0.4 + y * 0.35 }]; };
      const all = [[-0.3, 0], [0.05, -0.14], [0.34, 0.06], [-0.08, 0.16]].map(([x, z], i) => { const m = mesh([blade(2 + R() * 1.3, ['#3f6b3a', '#2f5a3c', '#54763a', '#355f34'][i], R() * 6)], M2); m.position.set(x, 0, z); m.rotation.y = (R() - 0.5) * 1.2; return m; }), g = group(...all), ph = R() * 6;
      return { g, live: true, pose: (e, t) => { rise(g, e, o.s); all.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.6 + ph + i) * 0.06; }); } };
    },
    /** Air from the helmet, one string of it. */
    bubbles(o) { return drift(new THREE.SphereGeometry(0.1, 14, 10), MG, rich ? 12 : 6, { up: 1, h: 4.4, v: 0.55, size: [0.35, 1], W: 0.22, L: 0.16, c: '#dff3ff', rough: 0.05, y: o.y }); },
    petals() { const s = new THREE.Shape(); s.moveTo(0, -0.1); s.bezierCurveTo(0.12, -0.04, 0.1, 0.1, 0.02, 0.12); s.lineTo(0, 0.09); s.lineTo(-0.02, 0.12); s.bezierCurveTo(-0.1, 0.1, -0.12, -0.04, 0, -0.1); return drift(new THREE.ShapeGeometry(s, 5), M2, rich ? 22 : 9, { up: -1, h: 5.2, v: 0.34, size: [0.7, 1.15], tumble: true, W: K.tall ? 2.1 : 2.6, L: K.tall ? 3 : 2.2, c: '#eaa3bd', rough: 0.8 }); },
    /** The cherry tree, with every blossom a small folded flower at the end of a twig. */
    cherry(o) {
      const body = new THREE.Group(), g = group(body); body.rotation.y = o.r || 0;
      put(body, 'c2c', 'tree', (_, meta) => {
        const pos = [], ix = [], N5 = 5; // five cupped petals round a middle
        for (let k = 0; k < N5; k++) { const a = k / N5 * TAU, c = Math.cos(a), s = Math.sin(a), at = (r, w, y) => pos.push(c * r - s * w, y, s * r + c * w), b = pos.length / 3; at(0.01, 0, 0); at(0.07, -0.055, 0.035); at(0.125, -0.03, 0.06); at(0.125, 0.03, 0.06); at(0.07, 0.055, 0.035); ix.push(b, b + 2, b + 1, b, b + 3, b + 2, b, b + 4, b + 3); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix); geo.computeVertexNormals();
        const tips = meta.tips, per = rich ? 9 : 5, m = many(mine(fuse([[geo, '#ffffff', { rough: 0.85 }]])), M2, tips.length * per), pal = ['#e78fb0', '#f0b1c8', '#d9769c', '#f6cbdb', '#c9628a']; m.castShadow = rich; m.receiveShadow = true; m.userData.drift = true; let i = 0;
        for (const p of tips) for (let k = 0; k < per; k++) { const r = 0.34 * Math.cbrt(R()), a = R() * TAU, b = Math.acos(R() * 2 - 1); D3.position.set(p[0] + Math.sin(b) * Math.cos(a) * r, p[1] + Math.cos(b) * r * 0.8, p[2] + Math.sin(b) * Math.sin(a) * r); D3.rotation.set((R() - 0.5) * 1.9, R() * 6, (R() - 0.5) * 1.9); D3.scale.setScalar(0.85 + R() * 0.75); D3.updateMatrix(); m.setMatrixAt(i, D3.matrix); m.setColorAt(i++, C.set(pal[R() * 5 | 0]).multiplyScalar(0.55 + 0.5 * clamp((D3.position.y - p[1]) / 0.6 + 0.6, 0, 1))); }
        body.add(m);
      });
      return { g, pose: e => rise(g, e, o.s) };
    },
    /** A sky lantern: the one thing here that really does float. */
    skylantern(o) {
      const b = new THREE.Group(), g = group(b), ph = R() * 6; put(b, 'c2c', 'skylantern', () => b.children.forEach(m => { if (m.userData.soft) m.visible = false; m.castShadow = false; }));
      return { g, live: true, pose: (e, t) => { b.scale.setScalar(Math.max(0.001, e) * o.s); b.visible = e > 0.015; b.position.y = o.y * (0.5 + 0.5 * e) + Math.sin(t * 0.45 + ph) * 0.1; b.rotation.set(Math.sin(t * 0.4 + ph) * 0.05, ph, Math.sin(t * 0.33 + ph * 2) * 0.05); } };
    },
    /** An e-reader with one of the real posts on it. */
    ereader(o) {
      const crop = [[96, 131, 402, 526], [1271, 141, 397, 517]][o.from], h = 3.5, w = 2.62, b = mesh([[ext(rrect(w, h, 0.17), 0.13, 0.04, 8), ['#1b1c1e', '#2b2d30'], { p: [0, h / 2 + 0.03, 0], rough: 0.42, kind: 'leather' }], ...[-1, 1].map(s => [box(0.03, 0.85, 0.02, 0.005), '#050506', { p: [s * (w / 2 - 0.13), h * 0.47, 0.11] }])]), sw = 2.06, sh = sw * crop[3] / crop[2];
      const sc = K.std('#101112', { roughness: 0.5, emissive: '#3a3f3c' }), face = new THREE.Mesh(mine(new THREE.PlaneGeometry(sw, sh)), sc); face.position.set(0, h - 0.42 - sh / 2, 0.112); face.receiveShadow = true;
      K.shot('pub-logs', crop, g => { if (o.from === 0) { g.drawImage(g.canvas, 17, 425, 16, 101, 0, 425, 16, 101); /* the cable crosses this corner in the photo */ } }).then(x => { sc.map = sc.emissiveMap = x; sc.color.set('#8a8a8a'); sc.emissive.set('#b4bab6'); sc.needsUpdate = true; }, () => { });
      const g = group(b, face); g.scale.setScalar(o.s || 1); return { g, pose: e => { g.rotation.x = (1 - e) * (HALF + 0.09) - 0.09; g.visible = e > 0.012; } };
    },
  };
  /** Many small ones falling or rising through the light. */
  function drift(shape, m, n, { up, h, v, size, tumble, W, L, c, rough, y: base = 0 }) {
    const x = many(mine(fuse([[shape, c, { rough }]])), m, n), g = group(x), q = Array.from({ length: n }, (_, i) => ({ x: (R() * 2 - 1) * W, z: (R() * 2 - 1) * L, o: i / n * h, v: v * (0.7 + R() * 0.6), s: size[0] + R() * (size[1] - size[0]), p: R() * TAU })); x.userData.drift = true;
    return { g, live: true, pose: (e, t) => { g.visible = e > 0.02; if (!g.visible) return; q.forEach((b, i) => { const k = (b.o + t * b.v) % h, y = up > 0 ? k : h - k, a = Math.min(1, k * 1.4, (h - k) * 1.4); D3.position.set(b.x + Math.sin(t * 0.7 + b.p) * W * 0.12, base + y * Math.min(1, e), b.z); tumble ? D3.rotation.set(t * b.v * 3 + b.p, b.p + t * 0.6, b.p * 2) : D3.rotation.set(0, 0, 0); D3.scale.setScalar(Math.max(0.001, b.s * a * clamp(e, 0, 1))); D3.updateMatrix(); x.setMatrixAt(i, D3.matrix); }); x.instanceMatrix.needsUpdate = true; } };
  }
  return (type, page, o) => P[type] ? P[type](o) : model(type, page, o);
}
