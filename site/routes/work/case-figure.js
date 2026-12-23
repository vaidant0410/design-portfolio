// "3D scroll character" (reel effect 2) for the OCS Design case, made as origami: the seven tangram
// pieces of his Design domain are folded sheets of paper in three.js (tool 1). Each sheet carries a
// crease pattern (case-poses.js) and is folded along it for real: the facets catch a soft key light,
// the paper has a grain, light shows through it from behind, and the sheets drop soft shadows on the
// page and on each other. Scrolling re-forms them: a runner, a cat, a bird, then the square. Between
// figures every sheet closes up along its main crease as it travels and opens out as it lands; the
// crease angle is driven by the same scroll that moves it, so nothing plays by itself.
// Desktop: sticky beside the pieces. Phones: in the flow, smaller, driven by its pass through the view.
// Reduced motion: it changes figure by step, flat-folded, with no in-between motion.
// three.js loads only when the figure nears the screen; everything is disposed on unmount.
// Until then (or without WebGL) an SVG of the same folded paper stands in.
import { html, useEffect, useRef, useState, RM } from '../../core.js';
import { DPR, clamp, onVisible, visibility, rng, coarse } from './util.js';
import { PIECES, FIGURES, solve, centreOf, creasePattern, foldPattern, FOLD_REST, FOLD_MAX } from './case-poses.js';
import { hexToOklch, oklchLinear, mixLinear } from './case-color.js';

const SOLVED = FIGURES.map(solve);
const N = SOLVED.length;
const HOLD = 0.2;              // share of each step the figure rests in its pose
const GAP = 0.05;              // paper is cut a hair inside each outline, so the pieces read apart
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const KEY = [-0.42, 0.58, 0.7];              // the key light, upper left and in front (also shades the SVG)
const PAPER_BACK = 'oklch(0.955 0.014 82)'; // the white side of the kami
const INK_DARK = 'oklch(0.2 0.05 20)';      // the case's dark, for shaded facets in the SVG

/** Inset a convex counter-clockwise polygon by d. */
function inset(pts, d) {
  const n = pts.length, lines = pts.map((p, i) => {
    const q = pts[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
    return [p[0] + nx * d, p[1] + ny * d, dx, dy];
  });
  return lines.map((a, i) => {
    const b = lines[(i - 1 + n) % n], den = b[2] * a[3] - b[3] * a[2];
    const t = ((a[0] - b[0]) * a[3] - (a[1] - b[1]) * a[2]) / den;
    return [b[0] + b[2] * t, b[1] + b[3] * t];
  });
}

// Each sheet's crease pattern, which half of it swings when it folds, and how proud its centre stands.
const PAT = PIECES.map((P, i) => { const lc = centreOf(i); return creasePattern(i, inset(P.v.map(([x, y]) => [x - lc[0], y - lc[1]]), GAP)); });
const SIDE = [1, -1, 1, -1, 1, -1, 1];
const area = pts => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const RISE = PIECES.map(P => 0.075 * Math.sqrt(area(P.v)));
// the parallelogram can be turned over between figures, so it shuts all the way (see foldPattern)
const foldAt = (i, f) => FOLD_REST + (FOLD_MAX - FOLD_REST) * (f ** 0.8) * (i === 6 ? 1 : 0.8 + 0.07 * (i % 3));
// the coloured side faces out: the fold goes away from the viewer, K comes towards them
const outward = f => (f ? 1 : -1);

/** Which figure the scroll is on, and how far into the change to the next one. */
function phase(p) {
  const u = clamp(p, 0, 1) * (N - 1), k = Math.min(N - 2, Math.floor(u)), f = u - k;
  let t = smooth(HOLD, 1 - HOLD, f);
  if (RM) t = f < 0.5 ? 0 : 1;
  return { k, t, near: Math.round(u) };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crossV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };

/** The folded paper as SVG: each facet shaded by the same key light, creases and cut edges drawn, grain and a soft shadow from a filter. */
function Flat({ n }) {
  const s = SOLVED[n], sc = 7.4 / Math.max(s.w, s.h, 5.2), L = norm(KEY);
  return html`<svg className="wk-f3-flat" viewBox="-5 -5 10 10" aria-hidden="true">
    <defs>
      <filter id="wk-f3-paper" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="7.5 5.5" numOctaves="3" seed="11" result="noise" />
        <feColorMatrix in="noise" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="grey" />
        <feComposite in="SourceGraphic" in2="grey" operator="arithmetic" k1="0" k2="1" k3="0.22" k4="-0.11" result="grain" />
        <feComposite in="grain" in2="SourceGraphic" operator="in" result="sheet" />
        <feGaussianBlur in="SourceAlpha" stdDeviation="0.13" result="blur" />
        <feOffset in="blur" dx="0.1" dy="0.16" result="drop" />
        <feFlood flood-color="oklch(0.1 0.03 20)" flood-opacity="0.55" />
        <feComposite in2="drop" operator="in" result="shadow" />
        <feMerge><feMergeNode in="shadow" /><feMergeNode in="sheet" /></feMerge>
      </filter>
    </defs>
    <g filter="url(#wk-f3-paper)">
      ${s.poses.map((p, i) => {
        const cp = PAT[i], c = Math.cos(p.a), sn = Math.sin(p.a);
        const o = outward(p.f), P3 = foldPattern(cp, FOLD_REST, o, -o * RISE[i], SIDE[i]).map(([x, y, z]) => { if (p.f) { x = -x; z = -z; } return [(p.x + x * c - y * sn) * sc, (p.y + x * sn + y * c) * sc, z * sc]; });
        const face = hexToOklch(PIECES[i].c);
        return html`<g key=${i}>
          ${cp.facets.map(([a, b, d], j) => {
            let nv = norm(crossV(sub(P3[b], P3[a]), sub(P3[d], P3[a]))); if (nv[2] < 0) nv = nv.map(x => -x);
            const lit = nv[0] * L[0] + nv[1] * L[1] + nv[2] * L[2];
            const fill = lit > 0.9 ? `color-mix(in oklch, ${face}, oklch(0.99 0.01 85) ${Math.round((lit - 0.9) * 260)}%)`
              : `color-mix(in oklch, ${face}, ${INK_DARK} ${Math.round((0.9 - lit) * 58)}%)`;
            return html`<polygon key=${j} points=${[a, b, d].map(k => `${P3[k][0].toFixed(3)},${(-P3[k][1]).toFixed(3)}`).join(' ')} style=${{ fill }} />`;
          })}
          ${cp.facets.flatMap((f, j) => [[1, 2], [2, 0], [0, 1]].map(([u, w], e) => {
            const a = P3[f[u]], b = P3[f[w]], kind = cp.kinds[j][(e + 0) % 3];
            return html`<line key=${j + '-' + e} className=${kind === 2 ? 'is-cut' : 'is-crease'} x1=${a[0].toFixed(3)} y1=${(-a[1]).toFixed(3)} x2=${b[0].toFixed(3)} y2=${(-b[1]).toFixed(3)} />`;
          }))}
        </g>`;
      })}
    </g>
  </svg>`;
}

/** A small tiling paper texture: soft cloudy formation, then fibres laid in every direction. */
function paperTexture(T) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), r = rng(20241), id = g.createImageData(S, S);
  // formation: a few octaves of tiling value noise, the cloudiness you see holding paper to the light
  const oct = [8, 16, 32].map(f => ({ f, v: Array.from({ length: f * f }, () => r()) }));
  const val = (o, x, y) => {
    const fx = x / S * o.f, fy = y / S * o.f, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const at = (i, j) => o.v[((j % o.f + o.f) % o.f) * o.f + ((i % o.f + o.f) % o.f)];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = 0.5 * val(oct[0], x, y) + 0.3 * val(oct[1], x, y) + 0.2 * val(oct[2], x, y);
    const k = Math.round(236 + (v - 0.5) * 22 + (r() - 0.5) * 7), o = (y * S + x) * 4;
    id.data[o] = k; id.data[o + 1] = k - 1; id.data[o + 2] = k - 3; id.data[o + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  // fibres: short curved strokes, drawn three times over so they wrap across the tile edges
  g.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = r() * S, y = r() * S, a = r() * Math.PI * 2, l = 3 + r() * 14, bend = (r() - 0.5) * 6;
    const light = r() < 0.55;
    g.strokeStyle = light ? `rgb(255 253 248 / ${0.12 + r() * 0.2})` : `rgb(120 110 100 / ${0.05 + r() * 0.08})`;
    g.lineWidth = 0.4 + r() * 0.7;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (Math.abs(x + ox - S / 2) > S * 0.75 || Math.abs(y + oy - S / 2) > S * 0.75) continue;
      g.beginPath(); g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 - Math.sin(a) * bend, y + oy + Math.sin(a) * l / 2 + Math.cos(a) * bend, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
      g.stroke();
    }
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Paper: matte, two-sided (coloured front, white back), crease and cut-edge hairlines, light through it from behind. */
function paperMaterial(T, front, back, grain, shared) {
  const m = new T.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: T.DoubleSide, map: grain, bumpMap: grain, bumpScale: 1.6 });
  m.shadowSide = T.DoubleSide;
  m.color.setRGB(...front, T.LinearSRGBColorSpace);
  const u = { uBack: { value: new T.Color().setRGB(...back, T.LinearSRGBColorSpace) }, uFlip: { value: 0 } };
  m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u, shared);
    sh.vertexShader = 'attribute vec3 aBary;\nattribute vec3 aKind;\nvarying vec3 vBary;\nvarying vec3 vKind;\n'
      + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBary = aBary; vKind = aKind;');
    sh.fragmentShader = 'uniform vec3 uBack;\nuniform float uFlip;\nuniform vec3 uThruDir;\nuniform vec3 uThruCol;\nvarying vec3 vBary;\nvarying vec3 vKind;\n'
      + sh.fragmentShader
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
  bool frontSide = gl_FrontFacing != (uFlip > 0.5);
  vec4 diffuseColor = vec4( frontSide ? diffuse : uBack, opacity );
  // hairlines: creases a touch darker (the broken fibres), cut edges show the paper's white core
  vec3 fw = fwidth( vBary );
  vec3 ln = 1.0 - smoothstep( fw * 0.5, fw * 1.5, vBary );
  vec3 isCut = step( 1.5, vKind );
  float crease = min( 1.0, dot( ln, 1.0 - isCut ) ), cutEdge = min( 1.0, dot( ln, isCut ) );
  diffuseColor.rgb *= 1.0 - 0.2 * crease;
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.93, 0.9, 0.85 ), 0.5 * cutEdge );`)
        .replace('#include <opaque_fragment>', `
  // thin paper lets the light behind it through, tinted by the paper itself
  float thru = max( 0.0, dot( -normal, uThruDir ) );
  outgoingLight += diffuseColor.rgb * diffuseColor.rgb * uThruCol * thru;
  #include <opaque_fragment>`);
  };
  return m;
}

export function TangramFigure({ scroller }) {
  const box = useRef(null), stage = useRef(null), cv = useRef(null);
  const [n, setN] = useState(0);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const el = box.current, st = stage.current, canvas = cv.current; if (!el || !st || !canvas) return;
    let dead = false, raf = 0, on = true, three = null, lastT = 0;
    const S = { p: 0, q: 0, enter: 0, qe: 0, w: 0, h: 0, near: 0 };
    const sc = () => scroller || el.closest('.route') || document.scrollingElement;

    // where the scroll is: sticky travel on desktop, the figure's own pass through the view on phones
    function measure() {
      const s = sc(); if (!s) return;
      const vh = s === document.scrollingElement ? innerHeight : s.clientHeight;
      const top0 = s === document.scrollingElement ? 0 : s.getBoundingClientRect().top;
      const r = st.getBoundingClientRect(), y = r.top - top0;
      if (getComputedStyle(st).position === 'sticky') {
        const tr = el.getBoundingClientRect();
        const stickTop = parseFloat(getComputedStyle(st).top) || 0, from = Math.max(stickTop, vh * 0.55);
        // starts while the figure is still coming up the screen, ends as it unsticks
        S.p = clamp((from - (tr.top - top0)) / Math.max(1, tr.height - r.height + from - stickTop), 0, 1);
        S.enter = clamp((vh - y) / Math.max(1, vh - stickTop), 0, 1);
      } else {
        S.p = clamp((vh * 0.92 - (y + r.height)) / Math.max(1, vh * 0.92 - r.height - vh * 0.1), 0, 1);
        S.enter = clamp((vh - y) / Math.max(1, r.height), 0, 1);
      }
      const near = phase(S.p).near; if (near !== S.near) { S.near = near; setN(near); }
    }

    async function boot() {
      try {
        const T = await import('../../vendor/three.module.min.js'); if (dead) return;
        const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
        renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.NeutralToneMapping || T.NoToneMapping;
        renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.VSMShadowMap;
        const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 100);
        cam.position.set(0, 0.6, 22); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
        const lin = (o, s) => o.setRGB(...s, T.LinearSRGBColorSpace);
        // soft daylight on paper: a warm sky fill, one soft key from the upper left, a pink rim from behind
        const hemi = new T.HemisphereLight(0xffffff, 0x000000, 1.5);
        lin(hemi.color, oklchLinear('oklch(0.97 0.02 75)')); lin(hemi.groundColor, oklchLinear('oklch(0.34 0.06 25)'));
        const key = new T.DirectionalLight(0xffffff, 2.5); key.position.set(KEY[0] * 14, KEY[1] * 14, KEY[2] * 14); lin(key.color, oklchLinear('oklch(0.985 0.018 82)'));
        key.castShadow = true;
        const small = coarse();
        key.shadow.mapSize.set(small ? 512 : 1024, small ? 512 : 1024);
        Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 2, far: 34 });
        key.shadow.radius = small ? 6 : 10; key.shadow.blurSamples = small ? 8 : 14; key.shadow.bias = -0.0004;
        const rim = new T.DirectionalLight(0xffffff, 1.1); rim.position.set(6, -1.5, -7); lin(rim.color, oklchLinear('oklch(0.82 0.11 350)'));
        scene.add(hemi, key, rim);
        // the page behind the paper only shows the shadows that fall on it
        const backMat = new T.ShadowMaterial({ opacity: 0.42, depthWrite: false }); lin(backMat.color, oklchLinear('oklch(0.08 0.03 20)'));
        const backGeo = new T.PlaneGeometry(60, 60), back = new T.Mesh(backGeo, backMat);
        back.position.z = -1.5; back.receiveShadow = true; back.renderOrder = -1; scene.add(back);

        const grain = paperTexture(T);
        // light through the paper comes from the rim; its direction is fixed in view space (the camera never moves)
        const thruDir = new T.Vector3().copy(rim.position).normalize().transformDirection(cam.matrixWorldInverse);
        const shared = { uThruDir: { value: thruDir }, uThruCol: { value: new T.Color().setRGB(...oklchLinear('oklch(0.9 0.07 20)'), T.LinearSRGBColorSpace).multiplyScalar(0.75) } };
        const group = new T.Group(); scene.add(group);
        const geos = [backGeo], mats = [backMat];
        const sheets = PIECES.map((P, i) => {
          const cp = PAT[i], F = cp.facets.length, g = new T.BufferGeometry();
          const uv = [], bary = [], kind = [], ox = (i * 0.37) % 1, oy = (i * 0.61) % 1;
          cp.facets.forEach((f, j) => f.forEach((k, v) => {
            uv.push(cp.p[k][0] * 0.42 + ox, cp.p[k][1] * 0.42 + oy);
            bary.push(v === 0 ? 1 : 0, v === 1 ? 1 : 0, v === 2 ? 1 : 0);
            kind.push(...cp.kinds[j]);
          }));
          g.setAttribute('position', new T.BufferAttribute(new Float32Array(F * 9), 3).setUsage(T.DynamicDrawUsage));
          g.setAttribute('normal', new T.BufferAttribute(new Float32Array(F * 9), 3).setUsage(T.DynamicDrawUsage));
          g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
          g.setAttribute('aBary', new T.Float32BufferAttribute(bary, 3));
          g.setAttribute('aKind', new T.Float32BufferAttribute(kind, 3));
          const face = hexToOklch(P.c);
          const mat = paperMaterial(T, oklchLinear(face), mixLinear(face, PAPER_BACK, 0.74), grain, shared);
          geos.push(g); mats.push(mat);
          const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; group.add(m);
          return { m, g, cp, mat, key: '' };
        });
        // per-piece quaternions for every figure, and a wobble axis for the change
        const Z = new T.Vector3(0, 0, 1), Y = new T.Vector3(0, 1, 0);
        const quats = SOLVED.map(s => s.poses.map(p => new T.Quaternion().setFromAxisAngle(Z, p.a).multiply(new T.Quaternion().setFromAxisAngle(Y, p.f ? Math.PI : 0))));
        const axes = PIECES.map((_, i) => new T.Vector3(Math.cos(i * 2.4), Math.sin(i * 2.4), 0.3).normalize());
        const fit = SOLVED.map(s => 7.6 / Math.max(s.w, s.h * 1.05, 5.4));
        const qa = new T.Quaternion(), qw = new T.Quaternion();
        three = { T, renderer, scene, cam, group, sheets, geos, mats, grain, key, quats, axes, fit, qa, qw };
        size(); setLive(true); kick();
      } catch { three = null; } // the paper SVG stays
    }

    /** Fold one sheet to a crease angle: rebuild its facet positions; normals follow (flat per facet). */
    function fold(sh, i, theta, out, kz) {
      const key = theta.toFixed(4) + out + kz.toFixed(4);
      if (key === sh.key) return;
      sh.key = key;
      const P = foldPattern(sh.cp, theta, out, kz, SIDE[i]), pos = sh.g.attributes.position.array;
      let o = 0;
      for (const f of sh.cp.facets) for (const k of f) { pos[o++] = P[k][0]; pos[o++] = P[k][1]; pos[o++] = P[k][2]; }
      sh.g.attributes.position.needsUpdate = true;
      sh.g.computeVertexNormals();
      sh.g.computeBoundingSphere();
    }

    function size() {
      if (!three) return; const r = st.getBoundingClientRect(); if (!r.width) return;
      S.w = r.width; S.h = r.height;
      three.renderer.setPixelRatio(DPR()); three.renderer.setSize(r.width, r.height, false);
      three.cam.aspect = r.width / r.height;
      three.cam.fov = r.width / r.height < 0.8 ? 34 : 26; three.cam.updateProjectionMatrix();
    }

    function draw() {
      const { sheets, quats, axes, fit, qa, qw, group, renderer, scene, cam } = three;
      const { k, t } = phase(S.q), A = SOLVED[k].poses, B = SOLVED[k + 1].poses;
      sheets.forEach((sh, i) => {
        const d = (sheets.length - 1) * 0.055, ti = RM ? t : ease(clamp((t - i * 0.055) / (1 - d), 0, 1));
        const lift = Math.sin(Math.PI * ti);
        // in flight the sheet closes up along its main crease, and opens out as it lands
        const o = outward(ti < 0.5 ? A[i].f : B[i].f);
        fold(sh, i, foldAt(i, lift), o, -o * RISE[i] * (1 - lift));
        sh.mat.userData.u.uFlip.value = o > 0 ? 1 : 0;
        sh.m.position.set(A[i].x + (B[i].x - A[i].x) * ti, A[i].y + (B[i].y - A[i].y) * ti, lift * (1.4 + (i % 3) * 0.55));
        qa.slerpQuaternions(quats[k][i], quats[k + 1][i], ti);
        qw.setFromAxisAngle(axes[i], lift * (i % 2 ? 0.7 : -0.7));
        sh.m.quaternion.copy(qa).multiply(qw);
      });
      const s = fit[k] + (fit[k + 1] - fit[k]) * (RM ? t : ease(t));
      group.scale.setScalar(s);
      // the turn: a full revolution through each change, and a lean as it comes into view
      const spin = RM ? 0 : ease(t) * Math.PI * 2;
      group.rotation.set(RM ? -0.12 : -0.12 - (1 - S.qe) * 0.25, spin + (RM ? 0.32 : 0.32 + (1 - S.qe) * 0.9), 0);
      renderer.render(scene, cam);
    }

    function frame(now) {
      raf = 0; if (!three || !on) return;
      const dt = Math.min(0.05, (now - (lastT || now)) / 1000); lastT = now;
      const k = RM ? 1 : 1 - Math.exp(-dt * 9);
      S.q += (S.p - S.q) * k; S.qe += (S.enter - S.qe) * k;
      if (Math.abs(S.p - S.q) < 1e-4) S.q = S.p; if (Math.abs(S.enter - S.qe) < 1e-4) S.qe = S.enter;
      draw();
      if (S.q !== S.p || S.qe !== S.enter) raf = requestAnimationFrame(frame); else lastT = 0;
    }
    const kick = () => { if (!raf && on && three) raf = requestAnimationFrame(frame); };
    const onScroll = () => { measure(); kick(); };

    measure(); S.q = S.p; S.qe = S.enter;
    const s = sc(), tgt = s === document.scrollingElement ? window : s;
    tgt.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(() => { measure(); size(); if (three) { S.q = S.p; S.qe = S.enter; draw(); } });
    ro.observe(st);
    const unvis = visibility(st, v => { on = v; if (v) { measure(); kick(); } });
    const unboot = onVisible(el, boot, '600px');
    return () => {
      dead = true; cancelAnimationFrame(raf); unboot(); unvis(); ro.disconnect();
      tgt.removeEventListener('scroll', onScroll);
      if (three) {
        three.geos.forEach(g => g.dispose()); three.mats.forEach(m => m.dispose()); three.grain.dispose();
        three.key.shadow.dispose?.();
        three.renderer.dispose(); three.renderer.forceContextLoss?.(); three = null;
      }
    };
  }, [scroller]);

  return html`<div className="wk-f3" ref=${box}>
    <figure className=${'wk-f3-stage' + (live ? ' is-live' : '')} ref=${stage} data-n=${n}
      role="img" aria-label="The seven tangram pieces folded from paper. Scrolling folds them into a runner, a cat, a bird and then the square.">
      <canvas ref=${cv} aria-hidden="true"></canvas>
      ${!live && html`<${Flat} n=${n} />`}
      <figcaption className="wk-f3-cap" aria-hidden="true">
        <span className="wk-f3-tag">${SOLVED.map((s, i) => html`<span key=${s.name} data-on=${i === n ? '1' : '0'}>${s.name}</span>`)}</span>
      </figcaption>
    </figure>
  </div>`;
}
