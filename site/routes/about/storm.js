// storm.js: the Contact finale, a sphere made of pixels with my project pictures floating inside it (three.js, lib/stage.js).
// The shell's pixels take their colours from the eight key images, one image per slice of the globe, so the sphere is a
// low-resolution globe of the work. Press and hold (or tap, or hold Space/Enter on it) and the pixels burst into a storm
// that swirls out from where you pressed; let go and they spiral back into the sphere. The pointer turns it a little.
// Loaded only when the section nears the screen; draws only while something moves; everything is disposed on unmount.
// Reduced motion: a still sphere, and the burst becomes a cut. Tier 0: a still drawn once on a 2D canvas.
import { DATA, img, RM, haptic } from '../../core.js';
import * as THREE from 'three';
import { createStage, quality } from '../../lib/stage.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

const rotate = (q, v) => {
  const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
};
const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const axisQ = (i, a) => { const q = [0, 0, 0, Math.cos(a / 2)]; q[i] = Math.sin(a / 2); return q; };
const R = 2.5;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); // the shell's colours stay in sRGB all the way

/* the shell: a Fibonacci sphere, one slice of the globe per project */
function shell(N) {
  const scenes = DATA.scenes;
  const pos = new Float32Array(N * 3), rnd = new Float32Array(N * 4), col = new Float32Array(N * 3), uvs = new Float32Array(N * 3);
  const GA = Math.PI * (3 - Math.sqrt(5));
  let seed = 7; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + 0.5) / N * 2, rr = Math.sqrt(1 - y * y), th = i * GA;
    const x = Math.cos(th) * rr, z = Math.sin(th) * rr, r = R * (0.985 + rand() * 0.03);
    pos.set([x * r, y * r, z * r], i * 3);
    rnd.set([rand(), rand(), rand(), rand()], i * 4);
    const lon = (Math.atan2(z, x) / (Math.PI * 2) + 1) % 1, k = Math.floor(lon * 8) % 8;
    uvs.set([k, (lon * 8) % 1, 1 - (y * 0.5 + 0.5)], i * 3);
    col.set(rgb(scenes[k % scenes.length].pal[(i * 7) % 4]), i * 3);
  }
  return { pos, rnd, col, uvs };
}

/* the shell's colours from the eight key images (small samples) */
const SAMP = 40;
async function paintShell({ col, uvs }) {
  const scenes = DATA.scenes;
  const samples = await Promise.all(scenes.slice(0, 8).map(s => new Promise(res => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = SAMP; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, SAMP, SAMP); res(x.getImageData(0, 0, SAMP, SAMP).data); } catch { res(null); } };
    im.onerror = () => res(null); im.src = img(s.key);
  })));
  for (let i = 0; i < col.length / 3; i++) {
    const k = uvs[i * 3], d = samples[k]; if (!d) continue;
    const px = Math.min(SAMP - 1, Math.floor(uvs[i * 3 + 1] * SAMP)), py = Math.min(SAMP - 1, Math.floor(uvs[i * 3 + 2] * SAMP)), o = (py * SAMP + px) * 4;
    let c = [d[o] / 255, d[o + 1] / 255, d[o + 2] / 255];
    // keep the darkest pixels off black so the ball still reads on navy
    if (c[0] * .3 + c[1] * .59 + c[2] * .11 < 0.27) { const p = rgb(scenes[k].pal[2]); c = c.map((v, j) => v + (p[j] - v) * 0.35); }
    col.set(c, i * 3);
  }
}

/* tier 0: the same sphere and pictures, drawn once */
function still(host, phone) {
  const cv = document.createElement('canvas'); cv.className = 'ct-orb-gl'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'width:100%;height:100%';
  host.append(cv); host.dataset.flat = '1';
  const data = shell(phone ? 3000 : 6000), pics = DATA.scenes.slice(0, phone ? 4 : 6).map(s => { const im = new Image(); im.decoding = 'async'; im.src = img(s.key); return im; });
  let dead = false;
  const draw = () => {
    const W = host.clientWidth, H = host.clientHeight; if (!W || !H || dead) return;
    const px = Math.min(devicePixelRatio || 1, 1.5); cv.width = W * px; cv.height = H * px;
    const g = cv.getContext('2d'); g.scale(px, px);
    const rr = Math.min(W, H) * 0.38, cx = W > 820 ? Math.min(W * 0.68, W - rr - 24) : W / 2, cy = H / 2, s = rr / R;
    const turn = qmul(axisQ(0, 0.18), axisQ(1, -0.5));
    const P = [];
    for (let i = 0; i < data.col.length / 3; i++) P.push([rotate(turn, [data.pos[i * 3], data.pos[i * 3 + 1], data.pos[i * 3 + 2]]), i]);
    const dots = side => { for (const [p, i] of P) { if ((p[2] >= 0) !== side) continue; const c = data.col; g.fillStyle = `rgb(${c[i * 3] * 255} ${c[i * 3 + 1] * 255} ${c[i * 3 + 2] * 255} / ${side ? 1 : 0.4})`; g.fillRect(cx + p[0] * s - 1.5, cy - p[1] * s - 1.5, 3, 3); } };
    dots(false);
    pics.forEach((im, i) => {
      if (!im.naturalWidth) return;
      const a = i / pics.length * Math.PI * 2 + 0.4, ar = im.naturalWidth / im.naturalHeight, h = rr * (ar > 1.2 ? 0.38 : 0.5);
      g.drawImage(im, cx + Math.cos(a) * rr * 0.5 - h * ar / 2, cy - ((i % 3) - 1) * rr * 0.38 - h / 2, h * ar, h);
    });
    dots(true);
  };
  const ro = new ResizeObserver(draw); ro.observe(host);
  paintShell(data).then(draw); pics.forEach(im => im.addEventListener('load', draw));
  return () => { dead = true; ro.disconnect(); cv.remove(); delete host.dataset.flat; };
}

const CARD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const CARD_FS = `
  uniform sampler2D map; uniform float uHas, uAspect, uOp; uniform vec3 uC; varying vec2 vUv;
  void main(){
    vec2 a = vec2(uAspect, 1.), q = abs(vUv - .5) * a, hb = a * .5 - .05;
    if (length(max(q - hb, 0.)) - .05 > 0.) discard;
    vec3 c = uHas > .5 ? texture2D(map, vUv).rgb : uC;
    gl_FragColor = vec4(c, uOp);
  }`;
const SHELL_VS = `
      uniform float uS, uSwirl, uTime, uPx, uR, uSpread; uniform vec3 uHit;
      attribute vec4 aRnd; attribute vec3 aCol;
      varying vec3 vCol; varying float vA;
      mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
      mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
      void main(){
        vec3 n = normalize(position);
        // the storm leaves from where you pressed: pixels near the hit go first, the far side last
        float d = (1. - dot(n, uHit)) * .5;
        float e = clamp(uS * 1.45 - d * .45 - aRnd.w * .12, 0., 1.);
        e = e * e * (3. - 2. * e);
        // out into a swirling band: wider, tilted, each pixel on its own orbit and height
        float rad = uR * (1.25 + uSpread * pow(aRnd.x, .7));
        float ang = uSwirl * (.55 + 1.6 * aRnd.y) * (aRnd.z > .5 ? 1. : -.6);
        vec3 s = rotY(ang + aRnd.y * 6.283) * vec3(rad, 0., 0.);
        s.y = (aRnd.z - .5) * uR * 1.5 + sin(uSwirl * .7 + aRnd.x * 9.) * .35;
        s = rotX(.42) * s;
        // the way out and back curls round the sphere instead of cutting straight across it
        vec3 p = mix(position, s, e) + rotY(1.5708) * n * sin(e * 3.14159) * uR * .45 * (aRnd.w - .3);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uPx * (1.1 + aRnd.w * .9) * (1. + e * .25) * 19. / -mv.z;
        vCol = aCol * (1. + e * .25);
        // the back of the sphere sits a step darker, so it reads as a ball, not a disc
        float facing = dot(normalize((modelViewMatrix * vec4(n, 0.)).xyz), vec3(0., 0., 1.));
        vA = mix(mix(.4, 1., smoothstep(-.6, .5, facing)), .95, e);
      }`;
const SHELL_FS = `
      varying vec3 vCol; varying float vA;
      void main(){
        // a square pixel with a hairline gap, so neighbours read as separate pixels
        vec2 q = abs(gl_PointCoord - .5);
        if (max(q.x, q.y) > .42) discard;
        gl_FragColor = vec4(vCol, vA);
      }`;

export function mountStorm(host, { phone = false, onPress } = {}) {
  const NIMG = phone ? 4 : 6;
  let api = null, unstill = null, active = true;
  const flat = () => { api?.dispose(); api = null; unstill ||= still(host, phone); };
  const view = createStage(host, { fov: 32, near: 0.1, far: 100, className: 'ct-orb-gl', hold: true });
  if (!view) flat();
  else { api = live(view, host, { phone, onPress, NIMG }); view.onTier(q => { if (q.tier === 0) setTimeout(flat); }); }
  return {
    setActive(on) { active = on; api?.setActive(on); },
    dispose() { unstill?.(); api?.dispose(); api = null; },
  };
}

function live(view, host, { phone, onPress, NIMG }) {
  const { scene, camera, canvas: cv } = view;
  const N = Math.round((phone ? 5200 : 15000) * Math.max(0.35, quality.particles));
  const orb = new THREE.Group(); scene.add(orb);
  let dead = false; const t0 = performance.now();
  const data = shell(N);

  const g = new THREE.BufferGeometry(), aCol = new THREE.BufferAttribute(data.col, 3);
  g.setAttribute('position', new THREE.BufferAttribute(data.pos, 3)); g.setAttribute('aRnd', new THREE.BufferAttribute(data.rnd, 4)); g.setAttribute('aCol', aCol);
  const U = { uS: { value: 0 }, uSwirl: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uR: { value: R }, uHit: { value: new THREE.Vector3(0, 0, 1) }, uSpread: { value: phone ? 1.6 : 1.9 } };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: SHELL_VS, fragmentShader: SHELL_FS }));
  points.frustumCulled = false; points.renderOrder = 2; orb.add(points);

  /* ---------- pictures inside ---------- */
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const cards = DATA.scenes.slice(0, NIMG).map((s, i) => {
    const w = DATA.works[s.key]; const ar = w ? w.w / w.h2 : 1.3;
    const uniforms = { map: { value: null }, uHas: { value: 0 }, uAspect: { value: ar }, uOp: { value: 1 }, uC: { value: new THREE.Vector3(...rgb(s.pal[0])) } };
    const mesh = new THREE.Mesh(planeGeo, new THREE.ShaderMaterial({ vertexShader: CARD_VS, fragmentShader: CARD_FS, transparent: true, side: THREE.DoubleSide, uniforms }));
    const h = (ar > 1.2 ? 0.95 : 1.25) * (phone ? 0.85 : 1), wdt = h * ar;
    mesh.renderOrder = 1;
    // spread round an inner ring at different heights and depths
    const a = i / NIMG * Math.PI * 2 + 0.4, ring = R * 0.5;
    const home = [Math.cos(a) * ring, ((i % 3) - 1) * R * 0.38 + (i % 2 ? 0.12 : -0.1), Math.sin(a) * ring * 0.8];
    mesh.position.set(...home);
    orb.add(mesh);
    const im = new Image(); im.decoding = 'async'; im.src = img(s.key);
    im.decode().then(() => {
      if (dead) return; const k = Math.min(1, (phone ? 512 : 768) / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); uniforms.map.value = view.texture(c, { srgb: false }); uniforms.uHas.value = 1; wake();
    }).catch(() => { });
    return { mesh, home, w: wdt, h, ph: i * 1.7 };
  });

  paintShell(data).then(() => { if (dead) return; aCol.needsUpdate = true; wake(); });

  /* ---------- input ---------- */
  const st = { s: 0, v: 0, target: 0, swirl: RM ? 1.4 : 0, pressT: 0, held: false, rx: 0, ry: 0, tx: 0, ty: 0, last: performance.now(), wakeUntil: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hit = [0, 0, 1], centre = [0, 0, 0], quat = [0, 0, 0, 1];
  const MIN_HOLD = 650; // a tap still gets a full storm
  // where the ray from the pointer meets the sphere, in the sphere's own turned frame; false if it misses
  function aim(cx, cy) {
    const r = cv.getBoundingClientRect(); if (!r.width) return false;
    ray.setFromCamera(ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    const o = ray.ray.origin.toArray(), d = ray.ray.direction.toArray();
    const oc = [o[0] - centre[0], o[1] - centre[1], o[2] - centre[2]];
    const b = oc[0] * d[0] + oc[1] * d[1] + oc[2] * d[2], c = oc[0] ** 2 + oc[1] ** 2 + oc[2] ** 2 - R * R, q = b * b - c;
    if (q < 0) { front(); return false; }
    const t = -b - Math.sqrt(q);
    hit = unturn([oc[0] + d[0] * t, oc[1] + d[1] * t, oc[2] + d[2] * t].map(v => v / R));
    return true;
  }
  const front = () => (hit = unturn([0, 0, 1]));
  const unturn = v => rotate([-quat[0], -quat[1], -quat[2], quat[3]], v);
  function press(cx, cy) {
    if (cx != null) aim(cx, cy); else front();
    U.uHit.value.set(...hit);
    st.held = true; st.target = 1; st.pressT = performance.now();
    if (RM) { st.s = 1; st.v = 0; }
    onPress?.(true); wake();
  }
  function release() {
    if (!st.held) return;
    st.held = false;
    const wait = Math.max(0, MIN_HOLD - (performance.now() - st.pressT));
    clearTimeout(st.relT);
    st.relT = setTimeout(() => { if (st.held) return; st.target = 0; if (RM) { st.s = 0; st.v = 0; } onPress?.(false); wake(); }, RM ? 0 : wait);
  }
  // hover-hold on desktop: rest the pointer on the sphere and it bursts
  let dwell = 0, overSphere = false;
  function onMove(e) {
    const r = host.getBoundingClientRect(); if (!r.width) return;
    if (e.pointerType === 'mouse') { st.tx = ((e.clientX - r.left) / r.width - 0.5) * 2; st.ty = ((e.clientY - r.top) / r.height - 0.5) * 2; }
    const on = aim(e.clientX, e.clientY);
    if (e.pointerType === 'mouse' && !RM) {
      if (on !== overSphere) { overSphere = on; clearTimeout(dwell); if (on && !st.held) dwell = setTimeout(() => { if (overSphere && !st.held) { press(e.clientX, e.clientY); st.hover = true; } }, 900); else if (!on && st.hover) { st.hover = false; release(); } }
    }
    host.style.cursor = on ? 'pointer' : '';
    wake();
  }
  // mouse and pen press at once; a finger waits a moment, so a scroll that starts on the sphere doesn't set it off.
  // A tap (finger up before then) still bursts it, and the storm holds long enough to be seen.
  let touch = null;
  function onDown(e) {
    if (e.button > 0) return;
    if (!aim(e.clientX, e.clientY)) return;
    clearTimeout(dwell); st.hover = false;
    if (e.pointerType === 'touch') {
      const x = e.clientX, y = e.clientY;
      touch = { x, y, t: setTimeout(() => { if (touch) { touch.held = true; press(x, y); haptic('heavy'); } }, 200) };
      return;
    }
    try { host.setPointerCapture(e.pointerId); } catch { }
    press(e.clientX, e.clientY); haptic('heavy');
  }
  function onUp(e) {
    if (touch) {
      clearTimeout(touch.t);
      const t = touch; touch = null;
      if (e?.type === 'pointerup' && !t.held) { press(t.x, t.y); haptic('heavy'); release(); return; }
      if (e?.type === 'pointercancel' && !t.held) return;
    }
    if (!st.hover) release();
  }
  function onTouchMove(e) { if (touch && !touch.held && Math.hypot(e.clientX - touch.x, e.clientY - touch.y) > 10) { clearTimeout(touch.t); touch = null; } }
  function onLeave(e) { if (e.pointerType === 'mouse') { st.tx = st.ty = 0; overSphere = false; clearTimeout(dwell); if (st.hover) { st.hover = false; release(); } wake(); } }
  function onKey(e) {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); if (e.type === 'keydown') { press(); haptic('heavy'); } else { st.hover = false; release(); } }
    else if ((e.key === ' ' || e.key === 'Enter') && e.type === 'keydown') e.preventDefault();
  }
  host.addEventListener('pointermove', onMove, { passive: true });
  host.addEventListener('pointermove', onTouchMove, { passive: true });
  host.addEventListener('pointerdown', onDown);
  host.addEventListener('pointerup', onUp); host.addEventListener('pointercancel', onUp);
  host.addEventListener('pointerleave', onLeave);
  host.addEventListener('keydown', onKey); host.addEventListener('keyup', onKey);
  const onBlur = () => onUp();
  host.addEventListener('blur', onBlur);

  /* ---------- size, loop ---------- */
  view.onResize((W, H) => {
    // fit the sphere (plus some room for the storm) into the shorter side
    const tan = Math.tan(camera.fov * Math.PI / 360), fit = (R * 1.32) / tan;
    camera.position.set(0, 0, W >= H ? fit : fit / (W / H));
    // wide: the text sits on the left, so the sphere moves right of centre
    const halfW = tan * camera.position.z * camera.aspect;
    orb.position.x = W > 820 ? Math.min(halfW * 0.3, halfW - R * 1.35) : 0;
    centre = [orb.position.x, 0, 0];
    U.uPx.value = view.pixelRatio * clamp(Math.min(W, H) / 520, 0.95, 1.6) * Math.sqrt((phone ? 5200 : 15000) / N) ** 0.5;
  });

  function wake() { st.wakeUntil = performance.now() + 1600; view.wake(); }
  view.onFrame(dt => {
    const now = performance.now();
    if (!RM) {
      // the storm's progress is a spring: quick out, a softer return
      const k = st.target > st.s ? 70 : 26, c = st.target > st.s ? 13 : 10.5;
      st.v += ((st.target - st.s) * k - st.v * c) * dt; st.s += st.v * dt;
      if (st.target === 0 && st.s < 0.0005 && Math.abs(st.v) < 0.001) { st.s = 0; st.v = 0; }
      st.swirl += dt * (0.35 + 2.4 * clamp(st.s, 0, 1.2));
      st.rx = damp(st.rx, st.ty * 0.22, 4, dt); st.ry = damp(st.ry, st.tx * 0.5, 4, dt);
    }
    U.uS.value = clamp(st.s, 0, 1.15); U.uSwirl.value = st.swirl; U.uTime.value = (now - t0) / 1000;
    quat = qmul(axisQ(0, 0.18 + st.rx), axisQ(1, -0.5 + st.ry + (RM ? 0 : st.swirl * 0.05)));
    orb.quaternion.set(...quat);
    // the pictures drift a touch and open out while the storm is up
    const e = clamp(st.s, 0, 1), inv = [-quat[0], -quat[1], -quat[2], quat[3]];
    cards.forEach(c => {
      const bob = RM ? 0 : Math.sin(U.uTime.value * 0.7 + c.ph) * 0.06;
      c.mesh.position.set(c.home[0] * (1 + e * 0.5), c.home[1] * (1 + e * 0.25) + bob, c.home[2] * (1 + e * 0.4));
      c.mesh.quaternion.set(...qmul(inv, axisQ(2, Math.sin(c.ph) * 0.06 * (1 - e)))); // face the camera
      const sc = 1 + e * 0.18; c.mesh.scale.set(c.w * sc, c.h * sc, 1);
    });
    return !RM && (st.held || st.target !== st.s || Math.abs(st.v) > 0.0005 || now < st.wakeUntil);
  });
  view.ready().then(ok => { if (ok) { host.classList.add('is-ready'); wake(); } });

  return {
    setActive(on) { view.setActive(on); if (on) wake(); },
    dispose() {
      dead = true; clearTimeout(dwell); clearTimeout(st.relT);
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointermove', onTouchMove); host.removeEventListener('pointerdown', onDown);
      if (touch) clearTimeout(touch.t);
      host.removeEventListener('pointerup', onUp); host.removeEventListener('pointercancel', onUp);
      host.removeEventListener('pointerleave', onLeave); host.removeEventListener('keydown', onKey); host.removeEventListener('keyup', onKey);
      host.removeEventListener('blur', onBlur);
      view.dispose();
    },
  };
}
