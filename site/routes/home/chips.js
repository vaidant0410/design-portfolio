// His name on the mat, made of thousands of small paper chips. They scatter from the pointer and settle back, and when
// a project is pointed at they blow off and gather into its picture. The springs run here on the CPU (a few additions
// per chip) and stop as soon as every chip lies still; between times a slow draught lifts a band of them.
// Units are the field's: CSS px, x to the right and y up from the middle of the screen, z up from the mat.
import * as THREE from 'three';
import { quality } from '../../lib/quality.js';
import { img, RM } from '../../core.js';
import { loadImage } from '../work/style-kit.js';
import { rng } from './util.js';

const CREAM = [239, 232, 216];
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

const VERT = `
attribute vec4 aAt; attribute vec3 aCol; attribute float aSeed;
uniform float uPx, uCam, uWave, uShade; varying vec3 vC; varying vec4 vR; varying float vA;
void main(){
  vec3 p = aAt.xyz; float s2 = fract(aSeed * 91.7), s3 = fract(aSeed * 37.3);
  float w = (p.x * .9 - p.y * .35 - uWave) / 46.; w = exp(-w * w) * s2;           // the draught
  p.z += w * 13.; p.xy += vec2(w * 5., w * (s3 - .3) * 5.);
  float up = smoothstep(.5, 14., p.z), a = (aSeed - .5) * .5 + p.z * .045 * (s2 > .5 ? 1. : -1.);
  float tilt = mix(1., .28 + .72 * abs(cos(p.z * .07 + s3 * 6.283)), up);         // tumbling, once it is off the mat
  vR = vec4(cos(a), sin(a), tilt, up);
  if (uShade > .5) { p.xy += vec2(1.2 + p.z * .3, -1.8 - p.z * .5); vA = .5 / (1. + p.z * .05); } else vA = 1.;
  vC = aCol * mix(.93 + .07 * s3, .72 + .36 * tilt, up);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  gl_PointSize = max(1.5, aAt.w * 1.5 * uPx * uCam / max(1., uCam - p.z));
}`;
const FRAG = `
uniform float uShade, uPx; varying vec3 vC; varying vec4 vR; varying float vA;
void main(){
  vec2 q = (gl_PointCoord - .5) * 1.5; q = vec2(q.x * vR.x + q.y * vR.y, (q.y * vR.x - q.x * vR.y) / vR.z);
  float d = max(abs(q.x), abs(q.y)), f = max(fwidth(d), .001), a = 1. - smoothstep(.5 - f * .5, .5 + f * .5, d);
  if (a < .02) discard;
  gl_FragColor = uShade > .5 ? vec4(0., 0., 0., a * vA) : vec4(vC, a);
}`;

export function makeChips(stage, { order = 5 } = {}) {
  const N = [0, 11000, 16000, 20000][quality.tier] || 11000, R = rng(23), { keep, scene } = stage;
  const at = new Float32Array(N * 4), vel = new Float32Array(N * 3), to = new Float32Array(N * 3), col = new Float32Array(N * 3), colTo = new Float32Array(N * 3), rel = new Float32Array(N), seed = new Float32Array(N), bytes = new Uint8Array(N * 3);
  for (let i = 0; i < N; i++) { seed[i] = R(); col.set(CREAM, i * 3); }
  const g = keep(new THREE.BufferGeometry()), aAt = new THREE.BufferAttribute(at, 4).setUsage(THREE.DynamicDrawUsage), aCol = new THREE.BufferAttribute(bytes, 3, true).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aAt', aAt); g.setAttribute('aCol', aCol); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); g.setDrawRange(0, N);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const uni = { uPx: { value: 1 }, uCam: { value: 1000 }, uWave: { value: -1e5 } };
  const pts = (shade, o) => { const m = keep(new THREE.ShaderMaterial({ uniforms: { ...uni, uShade: { value: shade } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false })), p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = o; scene.add(p); return p; };
  if (quality.tier > 1) pts(1, order); pts(0, order + 1);

  let clock = 0, awake = true, painting = true, name = null, W = 1, H = 1, boxes = [], shown = '', want = '', wave = 0, waveOn = false, timer = 0, ready = false;
  const mouse = { x: 1e5, y: 1e5, vx: 0, vy: 0, t: -9 }, shapes = new Map();

  /* ---------- the shapes: x, y, colour for every chip, sorted across so a chip has a short way to go ---------- */
  function shape(list, size) {
    list.forEach(p => { p.k = p.x + (R() - 0.5) * 70; }); list.sort((a, b) => a.k - b.k);
    const s = { p: new Float32Array(N * 2), c: new Float32Array(N * 3), size };
    for (let i = 0; i < N; i++) { const q = list[i]; s.p[i * 2] = q.x; s.p[i * 2 + 1] = q.y; s.c.set(q.c || CREAM, i * 3); } return s;
  }
  function nameShape(text, weight, fs, cx, cy) {
    const k = 3, w = fs * 8, h = fs * 1.6, c = canvas(w * k, h * k), x = c.getContext('2d', { willReadFrequently: true }); x.scale(k, k);
    x.font = `${weight} ${fs}px Archivo, system-ui, sans-serif`; try { x.fontStretch = 'condensed'; } catch { /* older engines */ }
    x.textAlign = 'center'; const m = x.measureText('Hg'), A = m.fontBoundingBoxAscent || fs * 0.88, D = m.fontBoundingBoxDescent || fs * 0.21; x.fillText(text, w / 2, h / 2 + (A - D) / 2);
    const d = x.getImageData(0, 0, c.width, c.height).data, ink = [], cw = c.width;
    for (let y = 1; y < c.height - 1; y++) for (let i = 1; i < cw - 1; i++) { const o = (y * cw + i) * 4 + 3; if (d[o] > 250 && d[o - 4] > 200 && d[o + 4] > 200 && d[o - cw * 4] > 200 && d[o + cw * 4] > 200) ink.push(y * cw + i); }
    const list = []; if (!ink.length) ink.push(0);
    for (let i = 0; i < N; i++) { const q = ink[Math.min(ink.length - 1, (i + R()) * ink.length / N | 0)]; list.push({ x: cx + ((q % cw) + R()) / k - w / 2, y: cy - ((q / cw | 0) + R()) / k + h / 2 }); }
    return shape(list, Math.min(4, Math.max(1.35, Math.sqrt(ink.length / k / k / N) * 1.7)));
  }
  /** The largest picture of this shape that fits between the prints, as a bordered print of chips. */
  function pictureShape(im) {
    const ar = im.naturalWidth / im.naturalHeight, cx = name.cx, cy = name.cy - 4;
    let lo = 0, hi = H; for (let n = 0; n < 24; n++) { const h = (lo + hi) / 2, w = h * ar, ok = w < W - 40 && boxes.every(b => cx + w / 2 + 22 < b.x || cx - w / 2 - 22 > b.x + b.w || cy + h / 2 + 18 < b.y || cy - h / 2 - 18 > b.y + b.h); ok ? lo = h : hi = h; }
    if (lo < 120) return null; // no room for it, as on a phone: the name stays
    const h = lo, w = h * ar, cols = Math.max(2, Math.floor(Math.sqrt(N * ar))), rows = Math.max(2, Math.floor(N / cols)), cell = w / cols, ch = h / rows, b = Math.max(1, Math.round(5 / cell));
    const c = canvas(cols, rows), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = `rgb(${CREAM})`; x.fillRect(0, 0, cols, rows); x.imageSmoothingQuality = 'high'; x.drawImage(im, b, b, cols - 2 * b, rows - 2 * b);
    const d = x.getImageData(0, 0, cols, rows).data, list = [];
    for (let i = 0; i < N; i++) { const q = i < cols * rows ? i : R() * cols * rows | 0, u = q % cols, v = q / cols | 0; list.push({ x: cx - W / 2 - w / 2 + (u + 0.5 + (R() - 0.5) * 0.3) * cell, y: H / 2 - cy + h / 2 - (v + 0.5 + (R() - 0.5) * 0.3) * ch, c: [d[q * 4], d[q * 4 + 1], d[q * 4 + 2]] }); }
    return shape(list, Math.max(cell, ch) * 1.22);
  }

  /* ---------- moving from one to the next ---------- */
  function aim(s, wind, snap) {
    const span = Math.max(300, W * 0.5), [wx, wy] = wind;
    for (let i = 0; i < N; i++) {
      to[i * 3] = s.p[i * 2]; to[i * 3 + 1] = s.p[i * 2 + 1]; to[i * 3 + 2] = s.size; colTo[i * 3] = s.c[i * 3]; colTo[i * 3 + 1] = s.c[i * 3 + 1]; colTo[i * 3 + 2] = s.c[i * 3 + 2];
      if (snap) { at[i * 4] = to[i * 3]; at[i * 4 + 1] = to[i * 3 + 1]; at[i * 4 + 2] = 0; at[i * 4 + 3] = s.size; vel[i * 3] = vel[i * 3 + 1] = vel[i * 3 + 2] = 0; rel[i] = -9; col[i * 3] = colTo[i * 3]; col[i * 3 + 1] = colTo[i * 3 + 1]; col[i * 3 + 2] = colTo[i * 3 + 2]; }
      else rel[i] = clock + Math.max(0, 0.5 + (at[i * 4] * wx + at[i * 4 + 1] * wy) / span) * 0.2 + R() * 0.1; // the side the wind comes from goes first
    }
    gust = wind; painting = true; awake = true; if (snap) upload();
  }
  let gust = [1, 0];
  const FLY = 0.24;
  function step(dt) {
    clock += dt; let most = 0, busy = false; const K = 78, C = 12.5, t = clock, near = clock - mouse.t < 0.12, mv = Math.min(1600, Math.hypot(mouse.vx, mouse.vy)), RR = 74, drag = Math.exp(-2.2 * dt), damp = Math.exp(-C * dt), hue = 1 - Math.exp(-dt * 9);
    for (let i = 0, a = 0, v = 0; i < N; i++, a += 4, v += 3) {
      const age = t - rel[i], s = seed[i];
      if (age < 0) { busy = true; }
      else if (age < FLY) {
        if (age < dt) { const b = Math.min(1, 0.3 + W / 2000), f = (220 + 520 * s) * b; vel[v] += gust[0] * f + (R() - 0.5) * 340 * b; vel[v + 1] += gust[1] * f + (R() - 0.5) * 340 * b; vel[v + 2] += 160 + 330 * R(); }
        vel[v] = (vel[v] + Math.sin(at[a + 1] * 0.021 + t * 2.1 + s * 3) * 900 * dt) * drag; vel[v + 1] = (vel[v + 1] + Math.cos(at[a] * 0.019 - t * 1.7 + s * 3) * 900 * dt) * drag; vel[v + 2] *= drag; busy = true;
      } else {
        const x = to[v] - at[a], y = to[v + 1] - at[a + 1], j = 0.8 + 0.4 * s;
        vel[v] = (vel[v] + x * K * j * dt) * damp; vel[v + 1] = (vel[v + 1] + y * K * j * dt) * damp; vel[v + 2] = (vel[v + 2] - at[a + 2] * K * 0.8 * dt) * damp;
        at[a + 3] += (to[v + 2] - at[a + 3]) * hue;
      }
      if (painting && age > 0) { col[v] += (colTo[v] - col[v]) * hue; col[v + 1] += (colTo[v + 1] - col[v + 1]) * hue; col[v + 2] += (colTo[v + 2] - col[v + 2]) * hue; }
      if (near && mv > 20) {
        const dx = at[a] - mouse.x, dy = at[a + 1] - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < RR * RR) { const d = Math.sqrt(d2) + 1, f = 1 - d / RR, q = f * f * dt * (0.4 + s); vel[v] += (mouse.vx * 9 + dx / d * mv * 11) * q; vel[v + 1] += (mouse.vy * 9 + dy / d * mv * 11) * q; vel[v + 2] += mv * 9 * q; }
      }
      at[a] += vel[v] * dt; at[a + 1] += vel[v + 1] * dt; at[a + 2] += vel[v + 2] * dt;
      if (at[a + 2] < 0) { at[a + 2] = 0; vel[v + 2] *= -0.2; } else if (at[a + 2] > 150) at[a + 2] = 150;
      const e = Math.abs(vel[v]) + Math.abs(vel[v + 1]) + Math.abs(to[v] - at[a]); if (e > most) most = e;
    }
    if (!busy && most < 1.2) { awake = false; }
  }
  function upload() {
    aAt.needsUpdate = true; if (!painting) return;
    for (let i = 0; i < N * 3; i++) bytes[i] = col[i]; aCol.needsUpdate = true;
  }

  /** A band of chips lifts as a draught crosses the mat, every few seconds. */
  const breathe = () => { clearTimeout(timer); if (RM || quality.tier < 2) return; timer = setTimeout(() => { wave = -W * 0.42; waveOn = true; stage.wake(); }, 5200); };

  const goTo = snap => {
    if (!name || !ready) return; const id = want;
    if (id === shown && !snap) return;
    const set = (s, w) => { shown = id; aim(s, w, snap || RM); stage.wake(); };
    if (!id) { set(name.shape, gust.map(v => -v)); return; }
    const hit = shapes.get(id); if (hit) { set(hit, wind(id)); return; }
    loadImage(img(id)).then(im => { if (want !== id || !name) return; const s = pictureShape(im); if (!s) { want = ''; goTo(false); return; } shapes.set(id, s); set(s, wind(id)); }, () => { });
  };
  const from = {}; const wind = id => { const f = from[id]; if (!f) return [1, 0]; const x = name.cx - f[0], y = f[1] - name.cy, l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

  return {
    /** o: { W, H, cx, cy, fs, text, weight, boxes (what the picture must not touch), from: { key: [x, y] } } */
    layout(o) {
      W = o.W; H = o.H; boxes = o.boxes; Object.assign(from, o.from); shapes.clear();
      uni.uPx.value = stage.pixelRatio; uni.uCam.value = stage.camera.position.z;
      const first = !name; name = { cx: o.cx, cy: o.cy, shape: null }; name.shape = nameShape(o.text, o.weight, o.fs, o.cx - W / 2, H / 2 - o.cy);
      if (first && !RM) { // a loose pile in the middle until gather() is called
        for (let i = 0; i < N; i++) { const a = R() * 6.283, r = Math.sqrt(-2 * Math.log(1 - R() * 0.98)); at.set([o.cx - W / 2 + Math.cos(a) * r * Math.min(W * 0.2, o.fs * 3), H / 2 - o.cy + Math.sin(a) * r * o.fs * 0.55, 0, name.shape.size], i * 4); }
        upload(); awake = false; if (ready) { shown = '-'; goTo(false); }
      } else { shown = '-'; goTo(true); }
    },
    /** The pile becomes the name. */
    gather() { if (ready) return; ready = true; shown = '-'; goTo(false); breathe(); },
    show(key) { if (key === want) return; want = key || ''; goTo(false); },
    pointer(x, y) { // css px on the screen
      if (!name || RM) return; const now = performance.now() / 1000, dt = now - (mouse.now || 0), px = x - W / 2, py = H / 2 - y;
      if (dt < 0.1 && dt > 0) { mouse.vx = (px - mouse.x) / Math.max(dt, 0.008); mouse.vy = (py - mouse.y) / Math.max(dt, 0.008); } else mouse.vx = mouse.vy = 0;
      mouse.now = now; mouse.x = px; mouse.y = py; mouse.t = clock; if (ready) { const r = W * 0.5; if (Math.abs(px) < r) { awake = true; stage.wake(); } }
    },
    frame(dt) {
      let more = false;
      if (awake && ready) { const n = dt > 0.021 ? 2 : 1; for (let k = 0; k < n; k++) step(dt / n); upload(); if (!awake) { painting = false; breathe(); } more = true; }
      if (waveOn) { wave += dt * W * 0.34; uni.uWave.value = wave; more = true; if (wave > W * 0.42) { waveOn = false; uni.uWave.value = -1e5; breathe(); } }
      return more;
    },
    stop() { clearTimeout(timer); waveOn = false; uni.uWave.value = -1e5; },
    idle: breathe
  };
}
