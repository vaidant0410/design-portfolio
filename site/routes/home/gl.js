// Home: the desk, in three.js. It only draws: names, links and hit areas are the DOM's (routes/home.js), and every
// position comes from home/layout.js. The camera looks straight down at the plane z = 0, where one world unit is one
// CSS px, so a rect from the layout lands exactly where the DOM puts things. It draws only when something changes.
import * as THREE from 'three';
import { createStage } from '../../lib/stage.js';
import { quality, onQuality } from '../../lib/quality.js';
import { DATA, img, RM } from '../../core.js';
import { loadImage } from '../work/style-kit.js';
import { propMaterial } from './intro-models.js';
import { fuse } from './intro-props.js';
import { fan, bounds, NAME_TEXT, NAME_WEIGHT } from './layout.js';
import { paintMat } from './mat.js';
import { makeChips } from './chips.js';

const FOV = 20, SCENES = DATA.scenes, WOOD = 46; // css px to one unit of the desk's grain
const PAPER = '#d8cfbd', EDGE = '#8d8472';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/** plate(mx, my): a picture of the empty desk and mat, with mx and my CSS px more on each side than the screen shows.
    The intro prints it on its last page, so the way from the book to this page has no cut. */
export const field = { plate: null };

export async function mountField(host, { root, onLive }) {
  if (quality.tier < 1) return null;
  const stage = createStage(host, { fov: FOV, shadows: false, hold: true });
  if (!stage) return null;
  const { scene, camera, keep } = stage, rich = quality.tier > 1;
  let dead = false, live = false, L = null, focus = null, active = true, W = 1, H = 1;
  stage.canvas.style.visibility = 'hidden';

  scene.add(new THREE.HemisphereLight(0xd5dbe8, 0x1c1713, 1.2));
  const lamp = new THREE.DirectionalLight(0xffecd2, 1.5); lamp.position.set(-1, 1, 1.4); scene.add(lamp);

  const unit = keep(new THREE.PlaneGeometry(1, 1));
  const flat = o => keep(new THREE.MeshBasicMaterial(o));
  const sheet = (m, order) => { const x = new THREE.Mesh(unit, m); x.renderOrder = order; scene.add(x); return x; };

  /* walnut, the intro's own desk; drawn after the mat so only what shows round it is shaded */
  const desk = new THREE.Mesh(keep(fuse([[new THREE.PlaneGeometry(90, 60), '#3b2619', { kind: 'wood', rough: 0.62 }]])), keep(propMaterial({ fine: rich })));
  desk.scale.setScalar(WOOD); desk.position.z = -8; desk.renderOrder = 1; scene.add(desk);

  /* the soft dark under a sheet of card: one small picture, stretched */
  const soft = (() => { const c = canvas(128, 128), g = c.getContext('2d'); g.shadowColor = 'rgba(0,0,0,.62)'; g.shadowBlur = 14; g.shadowOffsetX = 256; g.fillRect(16 - 256, 16, 96, 96); return stage.texture(c); })();
  const SOFT = 128 / 96;
  const shade = opacity => flat({ map: soft, transparent: true, depthWrite: false, opacity });
  const matShade = sheet(shade(0.9), 2), mat = sheet(flat({ transparent: true }), 0);
  mat.position.z = -1;

  /* ---------- the prints: card, its edge and its shadow are one draw each; every picture is its own ---------- */
  const cards = SCENES.flatMap((s, i) => s.order.slice(0, 3).map(key => ({ i, key, face: sheet(flat({ color: '#2b2926' }), 0), px: 0 })));
  const stack = (m, order) => { const x = new THREE.InstancedMesh(unit, m, cards.length); x.renderOrder = order; x.frustumCulled = false; keep({ dispose: () => x.dispose() }); scene.add(x); return x; };
  const body = stack(flat({ color: PAPER }), 0), edge = stack(flat({ color: EDGE }), 0), shadow = stack(shade(0.85), 3);
  const lift = SCENES.map(() => 0);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const put = (inst, n, x, y, z, rot, w, h) => inst.setMatrixAt(n, M.compose(P.set(x - W / 2, H / 2 - y, z), Q.setFromAxisAngle(Z, -rot), S.set(w, h, 1)));
  let fans = [];
  function place() {
    if (!L) return;
    cards.forEach((c, n) => {
      const i = c.i, d = fans[i].find(q => q.key === c.key), at = fans[i].indexOf(d), l = lift[i];
      const k = 1 + 0.03 * l, w = d.w * k, h = d.h * k, y = d.cy - 6 * l, z = 2 + at * 4 + 16 * l, b = Math.max(3, d.w * 0.022);
      put(body, n, d.cx, y, z, d.rot, w, h); put(edge, n, d.cx + 0.6, y + 2, z - 1.5, d.rot, w, h);
      put(shadow, n, d.cx + 3 + 4 * l, y + 6 + 10 * l, z - 2, d.rot, w * SOFT * (1 + 0.05 * l), h * SOFT * (1 + 0.05 * l));
      c.face.position.set(d.cx - W / 2, H / 2 - y, z + 0.4); c.face.rotation.z = -d.rot; c.face.scale.set(w - 2 * b * k, h - 2 * b * k, 1);
    });
    body.instanceMatrix.needsUpdate = edge.instanceMatrix.needsUpdate = shadow.instanceMatrix.needsUpdate = true;
  }
  /** Each picture at the size it is shown, so nothing larger goes to the graphics card. */
  function pictures() {
    const dpr = Math.min(stage.pixelRatio * 1.05, 2);
    return Promise.all(cards.map(c => {
      const d = fans[c.i].find(q => q.key === c.key), want = Math.min(quality.textureMax, Math.ceil(d.w * dpr));
      if (c.px && want <= c.px * 1.15 && want >= c.px * 0.6) return null;
      c.px = want;
      return loadImage(img(c.key)).then(im => {
        if (dead || c.px !== want) return;
        const ar = d.w / d.h, cv = canvas(want, want / ar), g = cv.getContext('2d'), s = Math.max(cv.width / im.naturalWidth, cv.height / im.naturalHeight);
        g.imageSmoothingQuality = 'high'; g.drawImage(im, (cv.width - im.naturalWidth * s) / 2, (cv.height - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
        const t = new THREE.CanvasTexture(cv), m = c.face.material; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = stage.maxAnisotropy;
        m.map?.dispose(); m.map = t; m.color.set('#ffffff'); m.needsUpdate = true; if (live) stage.wake();
      }, () => { });
    }));
  }

  /* ---------- his name: thousands of paper chips that gather into a project's picture (home/chips.js) ---------- */
  const chips = makeChips(stage);
  let intro = false;
  function drawName() {
    if (!L) return; const n = L.name;
    chips.layout({ W, H, cx: n.cx, cy: n.cy, fs: n.fs, text: NAME_TEXT, weight: NAME_WEIGHT, boxes: fans.flatMap((f, i) => [bounds(f), L.items[i].rest.label]),
      from: Object.fromEntries(SCENES.map((s, i) => { const a = L.items[i].rest.art; return [s.order[0], [a.x + a.w / 2, a.y + a.h / 2]]; })) });
  }
  const gather = () => { if (live && !intro) chips.gather(); };
  const onMove = e => { if (active && !intro) chips.pointer(e.clientX, e.clientY); };
  root.addEventListener('pointermove', onMove, { passive: true });

  let matFor = '';
  function drawMat() {
    const r = L.mat, dpr = Math.min(stage.pixelRatio, 1.5, quality.textureMax / Math.max(r.w, r.h) * (rich ? 1 : 1.5)), k = [r.w, r.h, dpr].join();
    mat.scale.set(r.w, r.h, 1); mat.position.set(r.x + r.w / 2 - W / 2, H / 2 - r.y - r.h / 2, -1);
    matShade.scale.set(r.w + 28, r.h + 28, 1); matShade.position.set(mat.position.x + 4, mat.position.y - 7, -3);
    if (k === matFor) return; matFor = k;
    const t = new THREE.CanvasTexture(paintMat(r.w, r.h, dpr)), m = mat.material; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = stage.maxAnisotropy;
    m.map?.dispose(); m.map = t; m.needsUpdate = true;
  }

  function relayout() {
    if (!L) return Promise.resolve();
    W = L.W; H = L.H;
    camera.position.set(0, 0, H / 2 / Math.tan(FOV * Math.PI / 360)); camera.near = camera.position.z - 200; camera.far = camera.position.z + 100; camera.updateProjectionMatrix();
    fans = SCENES.map((s, i) => fan(s, L.items[i].rest.art));
    drawMat(); drawName(); place();
    return pictures();
  }
  stage.onResize((w, h) => { camera.aspect = w / h; camera.updateProjectionMatrix(); });
  // a print rises when it is pointed at or focused, and the frames stop once every one is where it should be
  stage.onFrame(dt => {
    let more = false, moved = false;
    SCENES.forEach((s, i) => {
      const to = focus === s.id ? 1 : 0; if (lift[i] === to) return;
      lift[i] = RM ? to : lift[i] + (to - lift[i]) * (1 - Math.exp(-dt * 20)); moved = true;
      if (Math.abs(to - lift[i]) < 0.01) lift[i] = to; else more = true;
    });
    if (moved) place();
    return chips.frame(dt) || more;
  });

  // for the overlap check: what each project's prints cover, in screen px
  window.__homeRects = () => fans.map((f, i) => ({ id: SCENES[i].id, ...bounds(f) }));

  const off = onQuality(q => { if (q.tier === 0) { live = false; onLive(false); stage.setActive(false); stage.canvas.style.display = 'none'; } });
  async function start() {
    try { await document.fonts.load(`${NAME_WEIGHT} 100px Archivo`); } catch { /* the fallback face will do */ }
    const done = relayout();
    await done; if (dead || quality.tier === 0) return;
    await stage.ready(); if (dead || quality.tier === 0) return;
    live = true; stage.canvas.style.visibility = ''; onLive(true); chips.show(pic(focus)); gather();
  }
  field.plate = (mx, my) => {
    if (dead || !live || !matFor) return null; const { canvas: from, renderer } = stage, hid = scene.children.filter(o => (o.isMesh || o.isPoints) && o.visible && o !== desk && o !== mat && o !== matShade);
    hid.forEach(o => { o.visible = false; }); camera.setViewOffset(W, H, -mx, -my, W + 2 * mx, H + 2 * my); renderer.render(scene, camera);
    const k = Math.min(1, 2048 / Math.max(from.width, from.height)), c = canvas(from.width * k, from.height * k), g = c.getContext('2d'); g.fillStyle = '#33221a'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, c.width, c.height);
    camera.clearViewOffset(); hid.forEach(o => { o.visible = true; }); renderer.render(scene, camera); stage.wake(); return c;
  };
  let started = false;
  const pic = id => id ? SCENES.find(s => s.id === id).order[0] : '';

  return {
    set(state) {
      if (dead) return;
      const moved = state.L !== L; L = state.L; focus = state.focus; intro = state.intro && !state.near; chips.show(pic(focus)); gather();
      if (state.active !== active) { active = state.active; stage.setActive(active); active ? chips.idle() : chips.stop(); }
      if (!started) { started = true; start(); return; }
      // the heading is measured again once the DOM has moved to the new layout
      if (moved) requestAnimationFrame(() => { if (dead) return; stage.resize(); relayout(); stage.wake(); });
      else stage.wake();
    },
    dispose() {
      dead = true; field.plate = null; off(); chips.stop(); root.removeEventListener('pointermove', onMove); delete window.__homeRects;
      stage.dispose();
    },
  };
}
