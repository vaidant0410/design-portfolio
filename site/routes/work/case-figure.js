// "3D scroll character" (reel effect 2) for the OCS Design case: the seven tangram pieces of his
// Design domain, extruded and bevelled in three.js (tool 1), stand beside the case and re-form as
// you scroll: a runner, a cat, a bird, then the square. Scroll drives every frame (nothing plays by
// itself); the figure turns through each change and the pieces lift and tumble into place.
// Desktop: sticky beside the pieces. Phones: in the flow, smaller, driven by its pass through the view.
// Reduced motion: it changes figure by step, with no in-between motion.
// three.js loads only when the figure nears the screen; everything is disposed on unmount.
import { html, useEffect, useRef, useState, RM } from '../../core.js';
import { DPR, clamp, onVisible, visibility } from './util.js';
import { PIECES, FIGURES, EDGE, solve, centreOf } from './case-poses.js';
import { hexToOklch, oklchLinear, mixLinear } from './case-color.js';

const SOLVED = FIGURES.map(solve);
const N = SOLVED.length;
const HOLD = 0.2;              // share of each step the figure rests in its pose
const DEPTH = 0.42, BEV = 0.09, GAP = 0.035;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Inset a convex counter-clockwise polygon by d (so the bevel lands on the true outline). */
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

/** Which figure the scroll is on, and how far into the change to the next one. */
function phase(p) {
  const u = clamp(p, 0, 1) * (N - 1), k = Math.min(N - 2, Math.floor(u)), f = u - k;
  let t = smooth(HOLD, 1 - HOLD, f);
  if (RM) t = f < 0.5 ? 0 : 1;
  return { k, t, near: Math.round(u) };
}

/** The 2D figure as SVG: shown until three.js is up, and kept if WebGL is unavailable. */
function Flat({ n }) {
  const s = SOLVED[n], sc = 7.4 / Math.max(s.w, s.h, 5.2);
  return html`<svg className="wk-f3-flat" viewBox="-5 -5 10 10" aria-hidden="true">
    ${s.poses.map((p, i) => {
      const lc = centreOf(i), c = Math.cos(p.a), sn = Math.sin(p.a);
      const pts = PIECES[i].v.map(([x, y]) => { const q = [x - lc[0], y - lc[1]]; if (p.f) q[0] = -q[0]; return [(p.x + q[0] * c - q[1] * sn) * sc, -(p.y + q[0] * sn + q[1] * c) * sc]; });
      return html`<polygon key=${i} points=${pts.map(q => q.map(v => v.toFixed(3)).join(',')).join(' ')} style=${{ fill: hexToOklch(PIECES[i].c) }} />`;
    })}
  </svg>`;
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
        const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 100);
        cam.position.set(0, 0.6, 22); cam.lookAt(0, 0, 0);
        const lin = (o, s) => o.setRGB(...s, T.LinearSRGBColorSpace);
        const hemi = new T.HemisphereLight(0xffffff, 0x000000, 1.7);
        lin(hemi.color, oklchLinear('oklch(0.97 0.02 70)')); lin(hemi.groundColor, oklchLinear('oklch(0.3 0.06 20)'));
        const key = new T.DirectionalLight(0xffffff, 2.3); key.position.set(-5, 7, 9); lin(key.color, oklchLinear('oklch(0.98 0.015 80)'));
        const rim = new T.DirectionalLight(0xffffff, 1.4); rim.position.set(7, -2, -6); lin(rim.color, oklchLinear('oklch(0.8 0.12 350)'));
        scene.add(hemi, key, rim);
        const group = new T.Group(); scene.add(group);
        const geos = [], mats = [];
        const meshes = PIECES.map((P, i) => {
          const lc = centreOf(i), pts = inset(P.v.map(([x, y]) => [x - lc[0], y - lc[1]]), BEV + GAP);
          const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
          const g = new T.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelSegments: 3, curveSegments: 1 });
          g.translate(0, 0, -DEPTH / 2); g.computeVertexNormals();
          const face = hexToOklch(P.c);
          const mf = new T.MeshStandardMaterial({ roughness: 0.36, metalness: 0 }); lin(mf.color, oklchLinear(face));
          const ms = new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0 }); lin(ms.color, mixLinear(face, hexToOklch(EDGE), 0.62));
          geos.push(g); mats.push(mf, ms);
          const m = new T.Mesh(g, [mf, ms]); group.add(m); return m;
        });
        // per-piece quaternions for every figure, and a wobble axis for the change
        const Z = new T.Vector3(0, 0, 1), Y = new T.Vector3(0, 1, 0);
        const quats = SOLVED.map(s => s.poses.map(p => new T.Quaternion().setFromAxisAngle(Z, p.a).multiply(new T.Quaternion().setFromAxisAngle(Y, p.f ? Math.PI : 0))));
        const axes = PIECES.map((_, i) => new T.Vector3(Math.cos(i * 2.4), Math.sin(i * 2.4), 0.3).normalize());
        const fit = SOLVED.map(s => 7.6 / Math.max(s.w, s.h * 1.05, 5.4));
        const qa = new T.Quaternion(), qw = new T.Quaternion();
        three = { T, renderer, scene, cam, group, meshes, geos, mats, quats, axes, fit, qa, qw };
        size(); setLive(true); kick();
      } catch { three = null; } // the flat figure stays
    }

    function size() {
      if (!three) return; const r = st.getBoundingClientRect(); if (!r.width) return;
      S.w = r.width; S.h = r.height;
      three.renderer.setPixelRatio(DPR()); three.renderer.setSize(r.width, r.height, false);
      three.cam.aspect = r.width / r.height;
      three.cam.fov = r.width / r.height < 0.8 ? 34 : 26; three.cam.updateProjectionMatrix();
    }

    function draw() {
      const { T, group, meshes, quats, axes, fit, qa, qw, renderer, scene, cam } = three;
      const { k, t } = phase(S.q), A = SOLVED[k].poses, B = SOLVED[k + 1].poses;
      meshes.forEach((m, i) => {
        const d = (meshes.length - 1) * 0.055, ti = RM ? t : ease(clamp((t - i * 0.055) / (1 - d), 0, 1));
        const lift = Math.sin(Math.PI * ti);
        m.position.set(A[i].x + (B[i].x - A[i].x) * ti, A[i].y + (B[i].y - A[i].y) * ti, lift * (1.4 + (i % 3) * 0.55));
        qa.slerpQuaternions(quats[k][i], quats[k + 1][i], ti);
        qw.setFromAxisAngle(axes[i], lift * (i % 2 ? 0.9 : -0.9));
        m.quaternion.copy(qa).multiply(qw);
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
        three.geos.forEach(g => g.dispose()); three.mats.forEach(m => m.dispose());
        three.renderer.dispose(); three.renderer.forceContextLoss?.(); three = null;
      }
    };
  }, [scroller]);

  return html`<div className="wk-f3" ref=${box}>
    <figure className=${'wk-f3-stage' + (live ? ' is-live' : '')} ref=${stage} data-n=${n}
      role="img" aria-label="The seven tangram pieces in 3D. Scrolling turns them into a runner, a cat, a bird and then the square.">
      <canvas ref=${cv} aria-hidden="true"></canvas>
      ${!live && html`<${Flat} n=${n} />`}
      <figcaption className="wk-f3-cap" aria-hidden="true">
        <span className="wk-f3-tag">${SOLVED.map((s, i) => html`<span key=${s.name} data-on=${i === n ? '1' : '0'}>${s.name}</span>`)}</span>
      </figcaption>
    </figure>
  </div>`;
}
