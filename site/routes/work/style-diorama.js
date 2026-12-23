// OCS header as a cardboard diorama (style 3 of the "17 animation styles" reel).
// His OCS home page is a board game: five domain tiles along the top, projects and events down the
// sides, a corner for meets, cards and dice in the middle. Here it is built in card: the printed board
// glued onto a slab of corrugated cardboard (fluted edges, kraft showing round the print), every square
// of the track cut out as its own raised tile, the Photos and music cards lifted on spacers, the acm
// mark cut out and stood up, and a die folded from kraft card. Soft daylight, soft shadows.
// The board tilts toward the pointer and the tile under it lifts; tap the board (or roll the die in the
// page) and the die is tossed. three.js, drawn only while something moves; paused off screen.
import { html, useEffect, useRef, RM, img, haptic } from '../../core.js';
import { clamp, visibility, rng, hash } from './util.js';
import { makeCanvas, fibreTile, loadImage, scheduler, fitSize, markStyled, noise2, textBox } from './style-kit.js';

const IW = 1440, IH = 1024, U = 100;           // the board image, and image px per world unit
const BW = IW / U, BD = IH / U;                 // 14.4 x 10.24
const BASE_T = 0.42;                            // corrugated base
/* the track, in image px (measured from his board) */
const XS_TOP = [198, 413, 622, 827, 1034, 1242], XS_BOT = [198, 406, 614, 822, 1030, 1242];
const YS_L = [255, 398, 541, 684, 826], YS_R = [255, 369, 483, 597, 711, 826];
const CARDS = { photos: [[277, 245], [573, 262], [565, 448], [266, 435]], music: [[870, 587], [1171, 563], [1180, 742], [881, 761]] };
// figures from the corner squares that are cut out and stood up (image px: x, y, w, h)
const STANDEES = { about: { r: [42, 37, 118, 101], at: [99, 100] }, meets: { r: [55, 881, 103, 90], at: [99, 925] }, tasks: { r: [1294, 856, 96, 98], at: [1341, 925] } };
const KRAFT = '#b0875a', KRAFT_D = '#8d6a43', INK = '#2b2017';

/* ---------------------------------------------------------------- textures drawn in code */
function kraftCanvas(size, seed, base = KRAFT) {
  const c = makeCanvas(size, size), g = c.getContext('2d'), n = noise2(seed);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  const id = g.getImageData(0, 0, size, size), d = id.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = n.fbm(x / 32, y / 32, 4, size / 32) * 22 + n.fbm(x / 8, y / 8, 2, size / 8) * 9, i = (y * size + x) * 4;
    d[i] += v; d[i + 1] += v * 0.85; d[i + 2] += v * 0.6;
  }
  g.putImageData(id, 0, 0);
  g.drawImage(fibreTile(size, seed + 1, { light: 0.08, dark: 0.1, fibres: 260 }), 0, 0);
  return c;
}
// the cut edge of corrugated board: two liners and the wavy flute between them, dark in the hollows
function fluteCanvas() {
  const W = 512, H = 128, c = makeCanvas(W, H), g = c.getContext('2d'), waves = 8, R = rng(3);
  g.fillStyle = '#3a2816'; g.fillRect(0, 0, W, H);
  const top = H * 0.16, bot = H * 0.84, mid = (top + bot) / 2, amp = (bot - top) / 2 - H * 0.04;
  // shade inside each hollow: lighter where the flute faces up
  for (let x = 0; x < W; x++) {
    const ph = x / W * waves * Math.PI * 2, y = mid - Math.sin(ph) * amp;
    g.fillStyle = 'rgba(120,85,50,.55)'; g.fillRect(x, top, 1, Math.max(0, y - top) * 0.55);
    g.fillStyle = 'rgba(20,12,6,.45)'; g.fillRect(x, y, 1, bot - y);
  }
  g.strokeStyle = '#b98f5e'; g.lineWidth = H * 0.075; g.beginPath();
  for (let x = -2; x <= W + 2; x += 2) { const y = mid - Math.sin(x / W * waves * Math.PI * 2) * amp; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.stroke();
  g.strokeStyle = 'rgba(255,230,190,.25)'; g.lineWidth = 1.5; g.stroke();
  // liners, each with a slightly frayed inner edge
  for (const [y0, y1] of [[0, top], [bot, H]]) {
    g.fillStyle = '#b48a5a'; g.fillRect(0, y0, W, y1 - y0);
    g.fillStyle = 'rgba(70,45,20,.5)'; for (let x = 0; x < W; x += 2) g.fillRect(x, y0 === 0 ? y1 - 1 - R() * 1.5 : y0, 2, 1 + R());
  }
  g.fillStyle = 'rgba(255,240,210,.18)'; g.fillRect(0, 0, W, 2);
  g.drawImage(fibreTile(128, 5, { light: 0.1, dark: 0.12, fibres: 40 }), 0, 0, W, H);
  return c;
}
// the board, printed on card: his image with the printed dice and the acm mark painted out (the real die
// and the stand-up mark take their places), warmed toward the card's colour, with fibres
function boardCanvas(im, scale) {
  const W = Math.round(IW * scale), H = Math.round(IH * scale), c = makeCanvas(W, H), g = c.getContext('2d');
  g.drawImage(im, 0, 0, W, H);
  const patch = (sx, sy, dx, dy, w, h) => g.drawImage(c, sx * scale, sy * scale, w * scale, h * scale, dx * scale, dy * scale, w * scale, h * scale);
  patch(905, 240, 1095, 240, 100, 175);   // the two printed dice
  patch(630, 575, 626, 474, 186, 72);     // the printed acm mark
  g.fillStyle = 'rgb(27,27,27)';           // the corner figures that stand up as cut-outs
  for (const [x, y, w, h] of Object.values(STANDEES).map(o => o.r)) g.fillRect((x - 3) * scale, (y - 3) * scale, (w + 6) * scale, (h + 6) * scale);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f1e4cc'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'soft-light'; g.globalAlpha = 0.5; g.drawImage(kraftCanvas(512, 21, '#9c7a52'), 0, 0, W, H); g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  const fib = fibreTile(256, 9, { light: 0.07, dark: 0.07, fibres: 80 }); g.fillStyle = g.createPattern(fib, 'repeat'); g.fillRect(0, 0, W, H);
  return c;
}
// the acm mark as a cut-out: white letters with a dark printed border, cut along the border
function markCanvas(im) {
  const [x0, y0, w, h] = [624, 470, 190, 78], S = 4, W = w * S, H = h * S, c = makeCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, x0, y0, w, h, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H), p = d.data, m = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) m[i] = (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3 > 150 ? 1 : 0;
  const r = 5 * S / 2, out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m[y * W + x]) continue;
    for (let dy = -r; dy <= r; dy += 2) for (let dx = -r; dx <= r; dx += 2) { if (dx * dx + dy * dy > r * r) continue; const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) out[yy * W + xx] = 1; }
  }
  for (let i = 0; i < W * H; i++) { const lit = m[i]; p[i * 4] = lit ? 246 : 34; p[i * 4 + 1] = lit ? 240 : 28; p[i * 4 + 2] = lit ? 228 : 24; p[i * 4 + 3] = out[i] ? 255 : 0; }
  g.putImageData(d, 0, 0);
  return { c, w: w / U * 1.7, h: h / U * 1.7 };
}
// a printed figure cut out with a white card border, like a die-cut stand-up
function cutoutCanvas(im, [x0, y0, w, h]) {
  const S = 3, pad = 8, W = (w + pad * 2) * S, H = (h + pad * 2) * S, c = makeCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, x0 - pad, y0 - pad, w + pad * 2, h + pad * 2, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H), p = d.data, m = new Uint8Array(W * H), out = new Uint8Array(W * H);
  const inside = (x, y) => x >= pad * S && y >= pad * S && x < (w + pad) * S && y < (h + pad) * S;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; m[i] = inside(x, y) && Math.abs(p[i * 4] - 27) + Math.abs(p[i * 4 + 1] - 27) + Math.abs(p[i * 4 + 2] - 27) > 60 ? 1 : 0; }
  const r = 5 * S;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m[y * W + x]) continue;
    for (let dy = -r; dy <= r; dy += 2) for (let dx = -r; dx <= r; dx += 2) { if (dx * dx + dy * dy > r * r) continue; const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) out[yy * W + xx] = 1; }
  }
  for (let i = 0; i < W * H; i++) {
    const dark = (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3 < 45;
    if (!m[i] && out[i] && dark) { p[i * 4] = 240; p[i * 4 + 1] = 232; p[i * 4 + 2] = 214; } // the white card round the print
    p[i * 4 + 3] = out[i] ? 255 : 0;
  }
  g.putImageData(d, 0, 0);
  return { c, w: (w + pad * 2) / U, h: (h + pad * 2) / U };
}
// a face of the die: kraft card, pips printed in dark ink, the fold darker at the edges
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
function dieFace(v, kraft) {
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d'), R = rng(40 + v);
  g.drawImage(kraft, (v * 37) % 200, (v * 53) % 200, S, S, 0, 0, S, S);
  const eg = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.75); eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(60,35,15,.35)');
  g.fillStyle = eg; g.fillRect(0, 0, S, S);
  for (const [px, py] of PIPS[v]) {
    const x = S / 2 + px * S * 0.27, y = S / 2 + py * S * 0.27, r = S * (v === 1 ? 0.12 : 0.085);
    g.fillStyle = INK; g.globalAlpha = 0.9; g.beginPath();
    for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, rr = r * (0.95 + R() * 0.1); i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + rr, y); }
    g.fill(); g.globalAlpha = 1;
  }
  return c;
}

export default function DioramaWorld({ s, hostRef }) {
  const cv = useRef(null);
  useEffect(() => {
    const canvas = cv.current, host = hostRef.current; if (!canvas || !host) return;
    let dead = false, cleanup = () => {};
    (async () => {
      const [THREE, { RoundedBoxGeometry }, im] = await Promise.all([import('three'), import('../../vendor/RoundedBoxGeometry.js'), loadImage(img('ocs-l-board'))]);
      if (dead) return;
      cleanup = build(THREE, RoundedBoxGeometry, im);
    })().catch(e => console.warn('diorama', e));

    function build(THREE, RoundedBoxGeometry, im) {
      const mob = () => canvas.getBoundingClientRect().width < 760;
      const lite = mob();
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: 'high-performance' }); } catch { return () => {}; }
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.5, 120);
      const disposables = [];
      const keep = o => (disposables.push(o), o);
      const tex = (canvasEl, { repeat = false, srgb = true } = {}) => {
        const t = keep(new THREE.CanvasTexture(canvasEl)); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
      };

      /* materials */
      const kraftC = kraftCanvas(512, 11);
      const kraftT = tex(kraftC, { repeat: true }); kraftT.repeat.set(3, 3);
      const fluteT = tex(fluteCanvas(), { repeat: true });
      const boardT = tex(boardCanvas(im, lite ? 1 : 1.4));
      const mat = (o) => keep(new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...o }));
      const mKraft = mat({ map: kraftT, color: 0xffffff });
      const mFlute = mat({ map: fluteT });
      const mPrint = mat({ map: boardT, roughness: 0.85 });

      /* a slab of corrugated card: fluted sides (u scaled to its length), printed or kraft top */
      function slab(w, t, d, topMat = mKraft) {
        const g = keep(new THREE.BoxGeometry(w, t, d));
        const uv = g.attributes.uv, P = t * 7.2;
        for (let i = 0; i < 8; i++) uv.setX(i, uv.getX(i) * d / P);      // +x, -x faces: u runs along z
        for (let i = 16; i < 24; i++) uv.setX(i, uv.getX(i) * w / P);    // +z, -z faces: u runs along x
        uv.needsUpdate = true;
        const m = new THREE.Mesh(g, [mFlute, mFlute, topMat, mKraft, mFlute, mFlute]);
        m.castShadow = true; m.receiveShadow = true; return m;
      }
      /* top face (vertices 8..11) shows the printed board: map each corner through f(x, z) -> image px */
      function printTop(m, f) {
        const g = m.geometry, pos = g.attributes.position, uv = g.attributes.uv;
        for (let i = 8; i < 12; i++) { const [px, py] = f(pos.getX(i), pos.getZ(i)); uv.setXY(i, px / IW, 1 - py / IH); }
        uv.needsUpdate = true;
      }

      /* the board */
      const board = new THREE.Group(); scene.add(board);
      const lift = new THREE.Group(); board.add(lift);
      const base = slab(BW + 0.5, BASE_T, BD + 0.5); base.position.y = BASE_T / 2; lift.add(base);
      // the printed sheet, glued on with a kraft margin round it
      const sheetG = keep(new THREE.PlaneGeometry(BW, BD)); sheetG.rotateX(-Math.PI / 2);
      const sheet = new THREE.Mesh(sheetG, mPrint); sheet.position.y = BASE_T + 0.002; sheet.receiveShadow = true; lift.add(sheet);
      const toW = (px, py) => [px / U - BW / 2, py / U - BD / 2];
      const R = rng(hash('ocs-card')), tiles = [];
      function tile(x0, y0, x1, y1, layers = 1, t = 0.17) {
        const ins = 5, w = (x1 - x0 - ins * 2) / U, d = (y1 - y0 - ins * 2) / U, [cx, cz] = toW((x0 + x1) / 2, (y0 + y1) / 2);
        const grp = new THREE.Group(); grp.position.set(cx, BASE_T, cz); grp.rotation.y = (R() - 0.5) * 0.035;
        let y = 0;
        for (let k = 0; k < layers; k++) {
          const top = k === layers - 1, m = slab(w, t, d, top ? mPrint : mKraft); m.position.y = y + t / 2; y += t;
          if (top) printTop(m, (x, z) => [(x0 + x1) / 2 + x * U, (y0 + y1) / 2 + z * U]);
          grp.add(m);
        }
        grp.userData = { y: 0, want: 0 }; lift.add(grp); tiles.push(grp); return grp;
      }
      for (let i = 0; i < 5; i++) { tile(XS_TOP[i], 0, XS_TOP[i + 1], 200); tile(XS_BOT[i], 826, XS_BOT[i + 1], IH); }
      const cornerTiles = {};
      for (const [k, x0, y0, x1, y1] of [['about', 0, 0, 198, 200], ['me', 1242, 0, IW, 200], ['meets', 0, 826, 198, IH], ['tasks', 1242, 826, IW, IH]]) cornerTiles[k] = tile(x0, y0, x1, y1, 2);
      tile(0, 200, 198, YS_L[0], 2, 0.12); tile(1242, 200, IW, YS_R[0], 2, 0.12);
      for (let i = 0; i < 4; i++) tile(0, YS_L[i], 198, YS_L[i + 1]);
      for (let i = 0; i < 5; i++) tile(1242, YS_R[i], IW, YS_R[i + 1]);
      // the two cards, lifted on a smaller spacer, turned as they are printed
      for (const q of Object.values(CARDS)) {
        const [a, b, c2, d2] = q, cx = (a[0] + b[0] + c2[0] + d2[0]) / 4, cy = (a[1] + b[1] + c2[1] + d2[1]) / 4;
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), w = Math.hypot(b[0] - a[0], b[1] - a[1]) / U, d = Math.hypot(d2[0] - a[0], d2[1] - a[1]) / U;
        const grp = new THREE.Group(), [wx, wz] = toW(cx, cy); grp.position.set(wx, BASE_T, wz); grp.rotation.y = -ang;
        const sp = slab(w * 0.7, 0.24, d * 0.6); sp.position.y = 0.12; grp.add(sp);
        const cd = slab(w, 0.1, d, mPrint); cd.position.y = 0.24 + 0.05; grp.add(cd);
        printTop(cd, (x, z) => [cx + (x * Math.cos(ang) - z * Math.sin(ang)) * U, cy + (x * Math.sin(ang) + z * Math.cos(ang)) * U]);
        grp.userData = { y: 0, want: 0 }; lift.add(grp); tiles.push(grp);
      }
      // stand-ups: a printed front, a kraft back a card's thickness behind, a little kraft foot; shadows follow the cut
      function standee(cvs, w, h, k = 1) {
        const T = tex(cvs), G = keep(new THREE.PlaneGeometry(w * k, h * k));
        const front = new THREE.Mesh(G, mat({ map: T, alphaTest: 0.5 }));
        const back = new THREE.Mesh(G, mat({ map: kraftT, alphaMap: T, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xd9b88c }));
        const dm = keep(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: T, alphaTest: 0.5 }));
        for (const m of [front, back]) { m.castShadow = true; m.customDepthMaterial = dm; }
        const grp = new THREE.Group();
        front.position.set(0, h * k / 2 + 0.04, 0.014); back.position.set(0, h * k / 2 + 0.04, -0.014);
        const foot = slab(Math.min(w * k * 0.5, 0.9), 0.08, 0.42); foot.position.set(0, 0.04, 0.08);
        grp.add(front, back, foot); return grp;
      }
      const faceCam = (grp, x, z) => { grp.rotation.y = Math.atan2(20 - x, 38 - z) * 0.85; };
      const mk = markCanvas(im), mark = standee(mk.c, mk.w, mk.h, 1.15); const [mx, mz] = toW(719, 510);
      mark.position.set(mx, BASE_T, mz); faceCam(mark, mx, mz); lift.add(mark);
      for (const [name, o] of Object.entries(STANDEES)) {
        const cut = cutoutCanvas(im, o.r), sd = standee(cut.c, cut.w, cut.h, 1.6), t = cornerTiles[name];
        const [sx, sz] = toW(...o.at); sd.position.set(sx - t.position.x, 0.34, sz - t.position.z + 0.15); faceCam(sd, sx, sz); sd.rotation.y -= t.rotation.y; t.add(sd);
      }

      // the die, folded from kraft card
      const faces = [3, 4, 1, 6, 2, 5].map(v => mat({ map: tex(dieFace(v, kraftC)), roughness: 0.88 }));
      const dieG = keep(new RoundedBoxGeometry(1, 1, 1, 3, 0.11));
      const die = new THREE.Mesh(dieG, faces); die.castShadow = true; die.receiveShadow = true;
      const [dx, dz] = toW(1140, 330); const dieHome = new THREE.Vector3(dx, BASE_T + 0.5, dz);
      die.position.copy(dieHome); die.rotation.set(0, 0.5, 0); lift.add(die);

      // the table: a big sheet of kraft card under it all, lit only where the lamp falls
      const tableT = tex(kraftC, { repeat: true }); tableT.repeat.set(10, 10);
      const groundG = keep(new THREE.PlaneGeometry(90, 90)); groundG.rotateX(-Math.PI / 2);
      const ground = new THREE.Mesh(groundG, mat({ map: tableT, color: 0x917862, roughness: 1 })); ground.receiveShadow = true; ground.position.y = -0.002; scene.add(ground);

      /* soft daylight through a window, up and to the left: bright on the board, falling off across the table */
      const hemi = new THREE.HemisphereLight(0xfff4e6, 0x3b2a18, 0.5); scene.add(hemi);
      const sun = new THREE.SpotLight(0xfff3e2, 3.4, 0, 0.5, 0.95, 0); sun.position.set(-10, 26, 13); sun.target.position.set(1, 0, 0);
      sun.castShadow = true; sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
      sun.shadow.camera.near = 8; sun.shadow.camera.far = 70; scene.add(sun, sun.target);
      const fill = new THREE.DirectionalLight(0xffe3c4, 0.3); fill.position.set(8, 6, 10); scene.add(fill);

      /* camera: a three-quarter view from the front, the board framed to the right of the title */
      const st = { w: 0, h: 0, tx: 0, ty: 0, rx: 0, rz: 0, hover: null, roll: null };
      // fit the board into the free part of the header: right of the title on wide screens, above it on phones
      const corners = [];
      for (const x of [-BW / 2 - 0.3, BW / 2 + 0.3]) for (const z of [-BD / 2 - 0.3, BD / 2 + 0.3]) for (const y of [0, 1.2]) corners.push(new THREE.Vector3(x, y, z));
      function bounds() {
        cam.updateMatrixWorld(); cam.updateProjectionMatrix(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const c of corners) { const p = c.clone().project(cam), x = (p.x + 1) / 2 * st.w, y = (1 - p.y) / 2 * st.h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        return [x0, y0, x1, y1];
      }
      function frame() {
        const f = fitSize(canvas, lite ? 1.5 : 2); if (!f.w) return false;
        st.w = f.w; st.h = f.h; renderer.setPixelRatio(f.d); renderer.setSize(f.w, f.h, false);
        const tall = f.w < 760, tb = textBox(host), textTop = tb.top ?? f.h * 0.5, bar = 56;
        // target box (CSS px): above the text on phones; right of the title's last letter on wider screens
        const left = clamp((tb.right ?? f.w * 0.55) + 28, f.w * 0.42, f.w * 0.6);
        const T = tall ? [12, bar + 4, f.w - 12, Math.max(bar + 140, textTop - 8)] : [left, bar + 16, f.w + 24, f.h * 0.9];
        cam.aspect = f.w / f.h; cam.fov = tall ? 30 : 22; cam.clearViewOffset();
        const dir = new THREE.Vector3(tall ? 0.12 : 0.3, 0.66, 0.74).normalize();
        let dist = 40;
        for (let i = 0; i < 3; i++) {
          cam.position.copy(dir).multiplyScalar(dist); cam.lookAt(0, 0, 0.8);
          const [x0, y0, x1, y1] = bounds(), k = Math.max((x1 - x0) / (T[2] - T[0]), (y1 - y0) / (T[3] - T[1]));
          dist *= k;
        }
        cam.position.copy(dir).multiplyScalar(dist); cam.lookAt(0, 0, 0.8);
        const [x0, y0, x1, y1] = bounds();
        cam.setViewOffset(f.w, f.h, (x0 + x1) / 2 - (T[0] + T[2]) / 2, (y0 + y1) / 2 - (T[1] + T[3]) / 2, f.w, f.h);
        cam.updateProjectionMatrix();
        return true;
      }

      /* motion */
      const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
      const pick = (x, y) => { ndc.set(x / st.w * 2 - 1, -(y / st.h) * 2 + 1); ray.setFromCamera(ndc, cam); return ray.intersectObjects(tiles, true)[0]; };
      const boardHit = (x, y) => { ndc.set(x / st.w * 2 - 1, -(y / st.h) * 2 + 1); ray.setFromCamera(ndc, cam); return ray.intersectObject(lift, true)[0]; };
      const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qs = new THREE.Quaternion(), ax = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      const FACE_Q = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0] };
      function roll(v) {
        v = v || 1 + Math.floor(Math.random() * 6);
        const e = FACE_Q[v], qf = new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)), qy = new THREE.Quaternion().setFromAxisAngle(up, Math.random() * Math.PI * 2);
        // it lands somewhere free in the middle of the board (clear of the cards and the stand-up mark)
        const [tx, tz] = toW(870 + Math.random() * 300, 250 + Math.random() * 230), to = new THREE.Vector3(tx, dieHome.y, tz);
        if (RM) { die.quaternion.copy(qy.multiply(qf)); die.position.copy(to); kick(); return; }
        st.roll = { t0: performance.now(), from: die.position.clone(), to, q0: die.quaternion.clone(), q1: qy.multiply(qf), axis: new THREE.Vector3(to.z - die.position.z + 0.01, 0, -(to.x - die.position.x)).normalize(), spins: 2 };
        kick();
      }
      function step(now) {
        let moving = false;
        const k = RM ? 1 : 0.14;
        st.rx += (st.ty * 0.1 - st.rx) * k; st.rz += (-st.tx * 0.1 - st.rz) * k;
        if (Math.abs(st.ty * 0.1 - st.rx) + Math.abs(-st.tx * 0.1 - st.rz) > 0.0005) moving = true;
        board.rotation.set(st.rx, 0, st.rz);
        for (const t of tiles) {
          const want = t === st.hover ? 0.32 : 0; t.userData.y += (want - t.userData.y) * (RM ? 1 : 0.22);
          if (Math.abs(want - t.userData.y) > 0.002) moving = true; t.position.y = BASE_T + t.userData.y;
        }
        if (st.roll) {
          const r = st.roll, u = Math.min(1, (now - r.t0) / 900), e = 1 - (1 - u) ** 3;
          die.position.lerpVectors(r.from, r.to, e);
          die.position.y = r.from.y + Math.sin(Math.PI * Math.min(1, u * 1.15)) * 2.4 * (1 - u * 0.5) + Math.max(0, Math.sin((u - 0.87) / 0.13 * Math.PI)) * 0.18;
          qa.copy(r.q0).slerp(r.q1, e); qs.setFromAxisAngle(r.axis, (1 - e) * r.spins * Math.PI * 2); die.quaternion.copy(qs.multiply(qa));
          if (u >= 1) { die.position.copy(r.to); die.quaternion.copy(r.q1); st.roll = null; haptic('snap'); } else moving = true;
        }
        renderer.render(scene, cam);
        if (moving && on) kick();
      }
      let on = true;
      const kick = scheduler(step);

      const pos = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      const onMove = e => {
        if (e.pointerType !== 'mouse' || RM) return;
        const [x, y] = pos(e);
        // tilt toward the pointer: the corner you point at dips toward you
        const c = new THREE.Vector3(0, 0, 0).project(cam), cx = (c.x + 1) / 2 * st.w, cy = (1 - c.y) / 2 * st.h;
        st.tx = clamp((x - cx) / (st.w * 0.35), -1, 1); st.ty = clamp((y - cy) / (st.h * 0.4), -1, 1);
        const hit = pick(x, y); let g = hit?.object; while (g && !tiles.includes(g)) g = g.parent; st.hover = g || null;
        kick();
      };
      const onLeave = () => { st.tx = 0; st.ty = 0; st.hover = null; kick(); };
      // a click, not a pointerdown: a finger that scrolls the page across the board doesn't throw the die
      const onDown = e => { if (e.target.closest('a,button')) return; const [x, y] = pos(e); if (boardHit(x, y)) { haptic('tap'); roll(); } };
      const onRoll = e => roll(e.detail);
      host.addEventListener('pointermove', onMove); host.addEventListener('pointerleave', onLeave); host.addEventListener('click', onDown);
      addEventListener('wk-ocs-roll', onRoll);
      let rz = 0;
      const ro = new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (frame()) { renderer.render(scene, cam); markStyled(host); } }); });
      ro.observe(canvas);
      const unvis = visibility(canvas, v => { on = v; if (v) kick(); });
      return () => {
        kick.stop(); cancelAnimationFrame(rz); ro.disconnect(); unvis(); markStyled(host, false);
        host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave); host.removeEventListener('click', onDown);
        removeEventListener('wk-ocs-roll', onRoll);
        scene.traverse(o => { if (o.isMesh) { o.geometry?.dispose?.(); } });
        disposables.forEach(d => d.dispose?.());
        renderer.dispose(); renderer.forceContextLoss();
      };
    }
    return () => { dead = true; cleanup(); };
  }, []);
  return html`<canvas className="wk-diorama" ref=${cv} aria-hidden="true"></canvas>`;
}
