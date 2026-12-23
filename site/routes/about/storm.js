// storm.js: the Contact finale, a sphere made of pixels with my project pictures floating inside it (three.js).
// The shell's pixels take their colours from the eight key images, one image per slice of the globe, so the sphere is a
// low-resolution globe of the work. Press and hold (or tap, or hold Space/Enter on it) and the pixels burst into a storm
// that swirls out from where you pressed; let go and they spiral back into the sphere. The pointer turns it a little.
// Loaded only when the section nears the screen; draws only while something moves; everything is disposed on unmount.
// Reduced motion: a still sphere, and the burst becomes a cut.
import * as THREE from 'three';
import { DATA, img, RM, haptic } from '../../core.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function mountStorm(host, { phone = false, onPress } = {}) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const N = phone ? 5200 : 15000;
  const NIMG = phone ? 4 : 6;
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
  const dprCap = coarse || innerWidth <= 900 ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement; cv.className = 'ct-orb-gl'; cv.setAttribute('aria-hidden', 'true');
  host.appendChild(cv);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100); camera.position.set(0, 0, 11);
  const orb = new THREE.Group(); scene.add(orb);
  const R = 2.5;
  let raf = 0, visible = false, active = true, dead = false; const t0 = performance.now();

  /* ---------- the shell: a Fibonacci sphere of square pixels ---------- */
  const scenes = DATA.scenes;
  const pos = new Float32Array(N * 3), rnd = new Float32Array(N * 4), col = new Float32Array(N * 3), uvs = new Float32Array(N * 3);
  const GA = Math.PI * (3 - Math.sqrt(5));
  let seed = 7; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + 0.5) / N * 2, rr = Math.sqrt(1 - y * y), th = i * GA;
    const x = Math.cos(th) * rr, z = Math.sin(th) * rr, r = R * (0.985 + rand() * 0.03);
    pos.set([x * r, y * r, z * r], i * 3);
    rnd.set([rand(), rand(), rand(), rand()], i * 4);
    // which slice of the globe (one project each) and where in its picture
    const lon = (Math.atan2(z, x) / (Math.PI * 2) + 1) % 1, k = Math.floor(lon * 8) % 8;
    uvs.set([k, (lon * 8) % 1, 1 - (y * 0.5 + 0.5)], i * 3);
    const pal = scenes[k % scenes.length].pal, h = pal[(i * 7) % 4];
    const c = new THREE.Color(h); col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));
  const aCol = new THREE.BufferAttribute(col, 3); g.setAttribute('aCol', aCol);
  const U = {
    uS: { value: 0 }, uSwirl: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uR: { value: R },
    uHit: { value: new THREE.Vector3(0, 0, 1) }, uSpread: { value: phone ? 1.6 : 1.9 },
  };
  const pmat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `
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
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){
        // a square pixel with a hairline gap, so neighbours read as separate pixels
        vec2 q = abs(gl_PointCoord - .5);
        if (max(q.x, q.y) > .42) discard;
        gl_FragColor = vec4(vCol, vA);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(g, pmat); points.frustumCulled = false; points.renderOrder = 2; orb.add(points);

  /* ---------- pictures inside ---------- */
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const cardVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
  const cardFS = `
    uniform sampler2D map; uniform float uHas, uAspect, uOp; uniform vec3 uC; varying vec2 vUv;
    void main(){
      vec2 a = vec2(uAspect, 1.), q = abs(vUv - .5) * a, hb = a * .5 - .05;
      if (length(max(q - hb, 0.)) - .05 > 0.) discard;
      vec3 c = uHas > .5 ? texture2D(map, vUv).rgb : uC;
      gl_FragColor = vec4(c, uOp);
      #include <colorspace_fragment>
    }`;
  const cards = [];
  const picks = scenes.slice(0, NIMG);
  picks.forEach((s, i) => {
    const w = DATA.works[s.key]; const ar = w ? w.w / w.h2 : 1.3;
    const m = new THREE.ShaderMaterial({ vertexShader: cardVS, fragmentShader: cardFS, transparent: true,
      uniforms: { map: { value: null }, uHas: { value: 0 }, uAspect: { value: ar }, uOp: { value: 1 }, uC: { value: new THREE.Color(s.pal[0]) } } });
    const mesh = new THREE.Mesh(planeGeo, m);
    const h = (ar > 1.2 ? 0.95 : 1.25) * (phone ? 0.85 : 1), wdt = h * ar;
    mesh.scale.set(wdt, h, 1); mesh.renderOrder = 1; mesh.userData.w = wdt; mesh.userData.h = h;
    // spread round an inner ring at different heights and depths
    const a = i / NIMG * Math.PI * 2 + 0.4, ring = R * 0.5;
    const home = new THREE.Vector3(Math.cos(a) * ring, ((i % 3) - 1) * R * 0.38 + (i % 2 ? 0.12 : -0.1), Math.sin(a) * ring * 0.8);
    mesh.position.copy(home);
    orb.add(mesh);
    cards.push({ mesh, m, home, a, ph: i * 1.7, key: s.key, tex: null });
  });
  const loader = new THREE.TextureLoader();
  cards.forEach(c => {
    loader.loadAsync(img(c.key)).then(t => {
      if (dead) { t.dispose(); return; }
      const im = t.image, cap = phone ? 512 : 768, sc = Math.min(1, cap / Math.max(im.width, im.height));
      if (sc < 1) { const cn = document.createElement('canvas'); cn.width = Math.round(im.width * sc); cn.height = Math.round(im.height * sc); cn.getContext('2d').drawImage(im, 0, 0, cn.width, cn.height); t.dispose(); t = new THREE.CanvasTexture(cn); }
      t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
      c.tex = t; c.m.uniforms.map.value = t; c.m.uniforms.uHas.value = 1; wake();
    }).catch(() => { });
  });

  /* ---------- the shell's colours from the eight key images (small samples) ---------- */
  const SAMP = 40;
  Promise.all(scenes.slice(0, 8).map(s => new Promise(res => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = SAMP; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, SAMP, SAMP); res(x.getImageData(0, 0, SAMP, SAMP).data); } catch { res(null); } };
    im.onerror = () => res(null); im.src = img(s.key);
  }))).then(samples => {
    if (dead) return;
    const tmp = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const k = uvs[i * 3], d = samples[k]; if (!d) continue;
      const px = Math.min(SAMP - 1, Math.floor(uvs[i * 3 + 1] * SAMP)), py = Math.min(SAMP - 1, Math.floor(uvs[i * 3 + 2] * SAMP)), o = (py * SAMP + px) * 4;
      tmp.setRGB(d[o] / 255, d[o + 1] / 255, d[o + 2] / 255, THREE.SRGBColorSpace);
      // keep the darkest pixels off black so the ball still reads on navy
      const l = tmp.r * .3 + tmp.g * .59 + tmp.b * .11; if (l < 0.06) tmp.lerp(new THREE.Color(scenes[k].pal[2]), 0.35);
      col.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    aCol.needsUpdate = true; wake();
  });

  /* ---------- input ---------- */
  const st = { s: 0, v: 0, target: 0, swirl: RM ? 1.4 : 0, pressT: 0, held: false, rx: 0, ry: 0, tx: 0, ty: 0, last: performance.now(), wakeUntil: 0 };
  const hit = new THREE.Vector3(0, 0, 1), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), sph = new THREE.Sphere(new THREE.Vector3(), R), tmpV = new THREE.Vector3();
  const MIN_HOLD = 650; // a tap still gets a full storm
  function aim(cx, cy) {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    orb.updateMatrixWorld();
    if (ray.ray.intersectSphere(sph, tmpV)) { orb.worldToLocal(tmpV); hit.copy(tmpV).normalize(); }
    else hit.set(0, 0, 1).applyQuaternion(orb.quaternion.clone().invert());
  }
  function press(cx, cy) {
    if (cx != null) aim(cx, cy); else hit.set(0, 0, 1).applyQuaternion(orb.quaternion.clone().invert());
    U.uHit.value.copy(hit);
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
    aim(e.clientX, e.clientY);
    const on = ray.ray.intersectsSphere(sph);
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
    aim(e.clientX, e.clientY);
    if (!ray.ray.intersectsSphere(sph)) return;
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
  let W = 1, H = 1;
  function resize() {
    W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);
    renderer.setSize(W, H, false); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    camera.aspect = W / H;
    // fit the sphere (plus some room for the storm) into the shorter side
    const fit = (R * 1.32) / Math.tan(camera.fov * Math.PI / 360);
    camera.position.z = W >= H ? fit : fit / (W / H);
    camera.updateProjectionMatrix();
    // wide: the text sits on the left, so the sphere moves right of centre
    const halfW = Math.tan(camera.fov * Math.PI / 360) * camera.position.z * camera.aspect;
    orb.position.x = W > 820 ? Math.min(halfW * 0.3, halfW - R * 1.35) : 0;
    sph.center.copy(orb.position);
    U.uPx.value = renderer.getPixelRatio() * clamp(Math.min(W, H) / 520, 0.95, 1.6);
    wake();
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  function wake() { st.wakeUntil = performance.now() + 1600; if (!raf && visible && active && !document.hidden) { st.last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - st.last) / 1000); st.last = now;
    if (!RM) {
      // the storm's progress is a spring: quick out, a softer return
      const k = st.target > st.s ? 70 : 26, c = st.target > st.s ? 13 : 10.5;
      st.v += ((st.target - st.s) * k - st.v * c) * dt; st.s += st.v * dt;
      if (st.target === 0 && st.s < 0.0005 && Math.abs(st.v) < 0.001) { st.s = 0; st.v = 0; }
      st.swirl += dt * (0.35 + 2.4 * clamp(st.s, 0, 1.2));
      st.rx = damp(st.rx, st.ty * 0.22, 4, dt); st.ry = damp(st.ry, st.tx * 0.5, 4, dt);
    }
    U.uS.value = clamp(st.s, 0, 1.15); U.uSwirl.value = st.swirl; U.uTime.value = (now - t0) / 1000;
    orb.rotation.set(0.18 + st.rx, -0.5 + st.ry + (RM ? 0 : st.swirl * 0.05), 0);
    // the pictures drift a touch and open out while the storm is up
    const e = clamp(st.s, 0, 1);
    cards.forEach((c, i) => {
      const bob = RM ? 0 : Math.sin(U.uTime.value * 0.7 + c.ph) * 0.06;
      c.mesh.position.set(c.home.x * (1 + e * 0.5), c.home.y * (1 + e * 0.25) + bob, c.home.z * (1 + e * 0.4));
      c.mesh.quaternion.copy(orb.quaternion).invert(); // face the camera
      c.mesh.rotateZ(Math.sin(c.ph) * 0.06 * (1 - e));
      const sc = 1 + e * 0.18; c.mesh.scale.set(c.mesh.userData.w * sc, c.mesh.userData.h * sc, 1);
    });
    renderer.render(scene, camera);
    const moving = st.held || st.target !== st.s || Math.abs(st.v) > 0.0005 || now < st.wakeUntil;
    if (moving && visible && active && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) wake(); }, { rootMargin: '80px' });
  io.observe(host);
  const vis = () => { if (!document.hidden) wake(); };
  document.addEventListener('visibilitychange', vis);

  return {
    setActive(on) { active = on; if (on) wake(); },
    dispose() {
      dead = true; cancelAnimationFrame(raf); clearTimeout(dwell); clearTimeout(st.relT);
      io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', vis);
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointermove', onTouchMove); host.removeEventListener('pointerdown', onDown);
      if (touch) clearTimeout(touch.t);
      host.removeEventListener('pointerup', onUp); host.removeEventListener('pointercancel', onUp);
      host.removeEventListener('pointerleave', onLeave); host.removeEventListener('keydown', onKey); host.removeEventListener('keyup', onKey);
      host.removeEventListener('blur', onBlur);
      g.dispose(); pmat.dispose(); planeGeo.dispose();
      cards.forEach(c => { c.m.dispose(); c.tex?.dispose(); });
      renderer.dispose(); renderer.forceContextLoss?.(); cv.remove();
    },
  };
}
