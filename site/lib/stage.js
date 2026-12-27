// One three.js stage for every 3D scene on the site: renderer, camera, soft studio reflections, soft shadows,
// and a loop that only runs while something moves, on screen, in a visible tab. lib/quality.js decides how sharp it
// is, how big the shadow map is and how often it draws. Returns null where WebGL2 isn't there or the machine is too
// slow, and the scene then shows its still version.
import * as THREE from 'three';
import { quality, onQuality } from './quality.js';

/* ---------- a small photo studio for reflections: a dark room with soft boxes, built in code ---------- */
export function studio(renderer, { warm = 0 } = {}) {
  const room = new THREE.Scene(), made = [];
  const add = (geo, mat, p, look = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (look) m.lookAt(0, 0, 0); room.add(m); made.push(geo, mat); return m; };
  add(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; void main(){ float h = normalize(vP).y * .5 + .5; gl_FragColor = vec4(mix(vec3(.05,.048,.055), vec3(.42,.43,.47), smoothstep(.2, 1., h)), 1.); }`,
  }), [0, 0, 0], false);
  const box = (w, h, k, p, c = [1, 1, 1]) => add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k), side: THREE.DoubleSide }), p);
  box(9, 6, 9, [-7, 11, 7], [1, 0.97 - warm * 0.04, 0.93 - warm * 0.12]);   // the big key box, up left
  box(3, 11, 4.5, [13, 2, 4], [0.86, 0.92, 1]);                            // a tall strip on the right
  box(12, 2.5, 3, [0, 4, -13]);                                            // a rim behind
  box(8, 8, 0.6, [0, -13, 4], [1, 0.9, 0.8]);                              // bounce from the floor
  const gen = new THREE.PMREMGenerator(renderer), rt = gen.fromScene(room, 0.03);
  gen.dispose(); made.forEach(m => m.dispose());
  return rt;
}

const canvasOK = () => { try { return !!window.WebGL2RenderingContext; } catch { return false; } };

/**
 * createStage(host, { fov, near, far, alpha, className, toneMapping, exposure, dprMax, shadows, env, hold })
 * toneMapping: 'aces' | 'agx' | 'none'. env: strength of the studio reflections (0 = none).
 * hold: draw nothing until ready() is called.
 */
export function createStage(host, o = {}) {
  if (!quality.gl || !canvasOK()) return null;
  const canvas = document.createElement('canvas');
  canvas.className = o.className || 'stage3d'; canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.tier > 1, alpha: o.alpha !== false, powerPreference: 'high-performance' }); }
  catch (e) { console.warn('stage:', e?.message || e); return null; }
  host.prepend(canvas);
  renderer.toneMapping = { aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping }[o.toneMapping] || THREE.NoToneMapping;
  renderer.toneMappingExposure = o.exposure || 1;
  renderer.debug.checkShaderErrors = location.search.includes('check'); // reading shader logs makes the page wait for the compiler
  renderer.shadowMap.enabled = !!o.shadows && quality.shadows > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(o.fov || 40, 1, o.near || 0.1, o.far || 200);
  let envRT = null;
  if (o.env) { envRT = studio(renderer, o); scene.environment = envRT.texture; scene.environmentIntensity = o.env; }

  const frames = new Set(), sizes = new Set(), tiers = new Set(), kill = [];
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), plane = new THREE.Plane();
  let raf = 0, last = 0, acc = 0, visible = true, active = true, dead = false, lost = false, dirty = true, W = 0, H = 0;
  const can = () => !dead && !lost && visible && active && !document.hidden && quality.tier > 0;

  const stage = {
    THREE, scene, camera, canvas, host, renderer, hold: !!o.hold,
    get width() { return W; }, get height() { return H; }, get pixelRatio() { return renderer.getPixelRatio(); },
    get maxAnisotropy() { return Math.min(8, renderer.capabilities.getMaxAnisotropy()); },
    /** keep(x): disposed with the stage. */
    keep(x) { kill.push(x); return x; },
    /** A colour texture from a canvas or image. */
    texture(src, { repeat = false, srgb = true } = {}) {
      const t = stage.keep(new THREE.CanvasTexture(src));
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = stage.maxAnisotropy; return t;
    },
    /** fn(dt, t): return true to keep drawing. */
    onFrame(fn) { frames.add(fn); wake(); return () => frames.delete(fn); },
    onResize(fn) { sizes.add(fn); if (W) fn(W, H); return () => sizes.delete(fn); },
    onTier(fn) { tiers.add(fn); return () => tiers.delete(fn); },
    wake, resize,
    setActive(on) { active = on; on ? wake() : stop(); },
    /** Until the driver has finished every shader. (three's compileAsync never ends if a material is disposed meanwhile.) */
    async compiled(max = 6000) { const t0 = performance.now(); while (!dead && !lost && performance.now() - t0 < max && renderer.info.programs?.some(p => p && !p.isReady())) await new Promise(r => setTimeout(r, 10)); },
    /** Draw nothing until every shader has compiled in the background, then start. */
    async ready() { stage.hold = true; try { renderer.compile(scene, camera); await stage.compiled(); } catch { /* compiles on first draw */ } stage.hold = false; if (!dead) { dirty = true; stage.render(); wake(); } return !dead; },
    render() { if (!dead && !lost && !stage.hold && W && H) { renderer.render(scene, camera); dirty = false; } },
    ndc(e) { const r = canvas.getBoundingClientRect(); return v2.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)); },
    pick(e, objects, deep = true) { ray.setFromCamera(stage.ndc(e), camera); return ray.intersectObjects(objects, deep)[0] || null; },
    /** Where the pointer's ray meets the plane through `at` facing `n`. */
    onPlane(e, n, at, out = new THREE.Vector3()) { ray.setFromCamera(stage.ndc(e), camera); return ray.ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(n, at), out); },
    dispose() {
      if (dead) return; dead = true; stop();
      ro.disconnect(); io.disconnect(); off(); document.removeEventListener('visibilitychange', vis);
      const seen = new Set(), free = x => { if (x?.dispose && !seen.has(x)) { seen.add(x); x.dispose(); } };
      scene.traverse(n => {
        free(n.geometry); free(n.customDepthMaterial); if (n.isInstancedMesh || n.isLight) free(n);
        for (const m of [n.material].flat()) if (m) { for (const k in m) if (m[k]?.isTexture) free(m[k]); if (m.uniforms) for (const k in m.uniforms) if (m.uniforms[k].value?.isTexture) free(m.uniforms[k].value); free(m); }
      });
      kill.forEach(free); envRT?.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };

  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h || dead) return;
    W = w; H = h;
    renderer.setPixelRatio(Math.min(quality.dpr || 1, o.dprMax || 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    sizes.forEach(f => f(w, h));
    dirty = true; stage.render(); wake();
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function wake() { dirty = true; if (!raf && can()) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0; if (dead) return;
    const gap = last ? now - last : 0; last = now; acc += gap;
    if (gap && acc < 1000 / (quality.fps || 30) - 4) { raf = requestAnimationFrame(tick); return; }
    const t0 = performance.now(), dt = Math.min(0.05, acc / 1000 || 1 / 60); acc = 0;
    let more = false;
    for (const f of frames) if (f(dt, now / 1000) === true) more = true;
    if (more || dirty) stage.render();
    if (gap) quality.report(gap, performance.now() - t0);
    if (more && !raf && can()) raf = requestAnimationFrame(tick); else if (!raf) last = 0;
  }
  const ro = new ResizeObserver(resize); ro.observe(host);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? wake() : stop(); }, { rootMargin: '100px' }); io.observe(host);
  const vis = () => document.hidden ? stop() : wake(); document.addEventListener('visibilitychange', vis);
  const off = onQuality(q => {
    if (q.tier === 0) { stop(); tiers.forEach(f => f(q)); return; }
    const sh = !!o.shadows && q.shadows > 0;
    if (sh !== renderer.shadowMap.enabled) { renderer.shadowMap.enabled = sh; scene.traverse(n => { for (const m of [n.material].flat()) if (m) m.needsUpdate = true; }); }
    if (sh) scene.traverse(n => { if (n.isLight && n.castShadow && n.shadow.mapSize.x > q.shadows) { n.shadow.mapSize.set(q.shadows, q.shadows); n.shadow.map?.dispose(); n.shadow.map = null; } });
    tiers.forEach(f => f(q)); resize();
  });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; stop(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; if (o.env) { envRT = studio(renderer, o); scene.environment = envRT.texture; } wake(); });
  resize();
  return stage;
}
export { THREE, quality };
