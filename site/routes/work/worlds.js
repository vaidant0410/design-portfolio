// Each case keeps its own world in the header: Code2Create's night with lanterns and petals,
// z0d1ak's fish and bubbles, ACM Connect's engraving, DSP's wireframe ground and the OCS Design tangram.
// Every loop runs only while something moves and pauses off screen.
import { html, useEffect, useRef, useState, RM } from '../../core.js';
import { canvasFit, visibility, hexToOklch, rng, hash, clamp } from './util.js';

/* ------------------------------------------------------------------ Code2Create */
// Paper lanterns hang from the top edge and swing when the pointer brushes past;
// pointing at the sky or tapping it sends a gust of petals. Stars stay still.
export function C2CWorld({ s, hostRef }) {
  const cv = useRef(null);
  useEffect(() => {
    const canvas = cv.current, host = hostRef.current; if (!canvas || !host) return;
    const R = rng(hash('c2c'));
    const pink = '#E38AAB', deep = '#B44E75', plum = '#6A4359';
    const stars = Array.from({ length: 90 }, () => ({ x: R(), y: R() * 0.62, r: 0.5 + R() * R() * 1.8, a: 0.25 + R() * 0.7, pk: R() < 0.18 }));
    const L = [ // x (0..1), string length (px at 900 tall), size
      { x: 0.58, len: 0.2, sz: 1 }, { x: 0.69, len: 0.34, sz: 1.25 }, { x: 0.8, len: 0.14, sz: 0.85 }, { x: 0.9, len: 0.27, sz: 1.1 }, { x: 0.975, len: 0.1, sz: 0.75 },
    ].map(l => ({ ...l, a: 0, v: 0 }));
    const petals = [];
    let raf = 0, on = true, last = 0, px = -1, py = -1, pvx = 0, lastGust = 0;
    const C = canvasFit(canvas, () => frame(performance.now(), true)), g = C.ctx, S = C.S;
    const mobile = () => S.w < 760;
    const geo = l => {
      const sc = Math.min(1.25, Math.max(0.55, S.h / 900)) * (mobile() ? 0.62 : 1);
      const ax = (mobile() ? 0.25 + l.x * 0.75 : l.x) * S.w, len = 40 + l.len * S.h * 0.9;
      const r = 26 * l.sz * sc;
      return { ax, len, r };
    };
    function drawLantern(l) {
      const { ax, len, r } = geo(l);
      g.save(); g.translate(ax, 0); g.rotate(l.a);
      g.strokeStyle = 'rgba(20,10,14,.9)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, len); g.stroke();
      g.translate(0, len + r * 1.05);
      // body: a paper sphere, lit from inside
      const grd = g.createRadialGradient(-r * 0.2, -r * 0.15, r * 0.1, 0, 0, r * 1.15);
      grd.addColorStop(0, 'oklch(0.93 0.09 60)'); grd.addColorStop(0.35, 'oklch(0.78 0.14 15)'); grd.addColorStop(0.8, deep); grd.addColorStop(1, plum);
      g.fillStyle = grd; g.beginPath(); g.ellipse(0, 0, r, r * 1.08, 0, 0, Math.PI * 2); g.fill();
      // ribs
      g.strokeStyle = 'rgba(70,20,40,.45)'; g.lineWidth = 1;
      for (let i = -3; i <= 3; i++) { const yy = i * r * 0.27, w = Math.sqrt(Math.max(0, 1 - (yy / (r * 1.08)) ** 2)) * r; g.beginPath(); g.ellipse(0, yy, w, w * 0.16, 0, 0, Math.PI); g.stroke(); }
      // caps and tassel
      g.fillStyle = 'rgb(28,14,18)';
      g.beginPath(); g.roundRect(-r * 0.42, -r * 1.16, r * 0.84, r * 0.2, 3); g.fill();
      g.beginPath(); g.roundRect(-r * 0.42, r * 0.96, r * 0.84, r * 0.2, 3); g.fill();
      g.strokeStyle = deep; g.lineWidth = 1.5;
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 1.6, r * 1.16); g.lineTo(i * 2.4 - l.a * 18, r * 1.16 + r * 0.55); g.stroke(); }
      g.restore();
    }
    function drawPetal(p) {
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.flip));
      g.fillStyle = p.c; g.beginPath();
      g.moveTo(0, -p.s); g.bezierCurveTo(p.s * 0.9, -p.s * 0.7, p.s * 0.75, p.s * 0.6, 0, p.s); g.bezierCurveTo(-p.s * 0.75, p.s * 0.6, -p.s * 0.9, -p.s * 0.7, 0, -p.s * 0.55);
      g.fill(); g.restore();
    }
    function frame(now, still) {
      raf = 0; const { w, h } = S; if (!w) return;
      const dt = still ? 0 : Math.min(0.05, (now - (last || now)) / 1000); last = now;
      g.clearRect(0, 0, w, h);
      for (const st of stars) { g.globalAlpha = st.a; g.fillStyle = st.pk ? pink : '#fbeff4'; g.beginPath(); g.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      let moving = false;
      for (const l of L) {
        if (dt) { const { len } = geo(l); const k = 9.8 * 60 / (len + 60); l.v += (-k * Math.sin(l.a) - 1.6 * l.v) * dt; l.a += l.v * dt; l.a = clamp(l.a, -0.9, 0.9); }
        if (Math.abs(l.a) > 0.002 || Math.abs(l.v) > 0.002) moving = true;
        drawLantern(l);
      }
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        if (dt) { p.t += dt; p.vx += (p.wind - p.vx) * dt * 0.8; p.vy += (38 - p.vy) * dt * 1.2; p.x += (p.vx + Math.sin(p.t * 3 + p.ph) * 22) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += p.vf * dt; }
        if (p.y > h + 20 || p.x > w + 40 || p.t > 7) { petals.splice(i, 1); continue; }
        g.globalAlpha = Math.min(1, p.t * 4, (7 - p.t)); drawPetal(p);
      }
      g.globalAlpha = 1;
      if (petals.length) moving = true;
      if (moving && on && !still && !RM) raf = requestAnimationFrame(t => frame(t));
      else last = 0;
    }
    const kick = () => { if (!raf && on && !RM) raf = requestAnimationFrame(t => frame(t)); };
    function gust(x, y) {
      if (RM || petals.length > 80) return;
      const cols = [pink, deep, pink, 'oklch(0.9 0.05 350)'];
      for (let i = 0; i < 26; i++) petals.push({
        x: (x ?? S.w * 0.4) - 120 + Math.random() * 160, y: (y ?? S.h * 0.25) - 80 + Math.random() * 120, vx: 40 + Math.random() * 120, vy: -20 + Math.random() * 40,
        wind: 70 + Math.random() * 90, s: 4 + Math.random() * 5, rot: Math.random() * 6, vr: -2 + Math.random() * 4, flip: Math.random() * 6, vf: 2 + Math.random() * 5,
        c: cols[i % cols.length], t: -i * 0.02, ph: Math.random() * 6,
      });
      for (const l of L) l.v += 0.35 + Math.random() * 0.25;
      kick();
    }
    const brush = (x, y, vx) => {
      for (const l of L) {
        const { ax, len, r } = geo(l), lx = ax + Math.sin(l.a) * (len + r), ly = Math.cos(l.a) * (len + r);
        const d = Math.hypot(x - lx, y - ly); if (d < r * 2.6) l.v += clamp(vx, -900, 900) * 0.0018 * (1 - d / (r * 2.6));
      }
      kick();
    };
    const pos = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const onMove = e => {
      const [x, y] = pos(e); if (px >= 0) pvx = (x - px) / Math.max(1, e.timeStamp - (onMove.t || e.timeStamp)) * 1000; onMove.t = e.timeStamp;
      px = x; py = y; if (e.pointerType === 'mouse' || e.buttons & 1) brush(x, y, pvx);
    };
    const onEnter = e => { if (e.pointerType === 'mouse' && performance.now() - lastGust > 2600) { lastGust = performance.now(); const [x, y] = pos(e); gust(x, y); } };
    const onDown = e => { if (e.target.closest('a,button')) return; lastGust = performance.now(); const [x, y] = pos(e); gust(x, y); };
    const onLeave = () => { px = -1; };
    host.addEventListener('pointermove', onMove); host.addEventListener('pointerenter', onEnter);
    host.addEventListener('pointerdown', onDown); host.addEventListener('pointerleave', onLeave);
    const unvis = visibility(canvas, v => { on = v; if (v) kick(); });
    return () => {
      cancelAnimationFrame(raf); C.stop(); unvis();
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerenter', onEnter);
      host.removeEventListener('pointerdown', onDown); host.removeEventListener('pointerleave', onLeave);
    };
  }, []);
  return html`<canvas className="wk-c2c" ref=${cv} aria-hidden="true"></canvas>`;
}

/* ------------------------------------------------------------------ z0d1ak header */
// Fish drift in the water; a tap scatters them and lets out a burst of bubbles.
export function ZodWorld({ s, hostRef }) {
  const box = useRef(null), bubs = useRef(null);
  const [fish] = useState(() => {
    const R = rng(hash('zod')), cols = ['#87C9E7', '#2395C7', '#D6D1C6'];
    return Array.from({ length: 12 }, (_, i) => ({ l: 34 + R() * 62, t: 16 + R() * 72, s: 0.55 + R() * 0.8, f: R() < 0.5 ? -1 : 1, dl: R() * 4, c: hexToOklch(cols[i % 3]) }));
  });
  useEffect(() => {
    const head = hostRef.current, layer = bubs.current; if (!head) return;
    const fishEls = [...box.current.querySelectorAll('.wk-fish')];
    function burst(px, py) {
      if (RM) return; const R = Math.random;
      for (let i = 0; i < 16; i++) {
        const b = document.createElement('i'); b.className = 'wk-bub';
        const z = 4 + R() * 13; b.style.setProperty('--z', z + 'px'); layer.append(b);
        const x0 = px + (R() - 0.5) * 30, y0 = py + (R() - 0.5) * 14, rise = 70 + R() * 140, drift = (R() - 0.5) * 50;
        b.animate([
          { transform: `translate(${x0}px,${y0}px) scale(.4)`, opacity: 0.9 },
          { transform: `translate(${x0 + drift * 0.5}px,${y0 - rise * 0.6}px) scale(1)`, opacity: 1, offset: 0.7 },
          { transform: `translate(${x0 + drift}px,${y0 - rise}px) scale(1.5)`, opacity: 0 },
        ], { duration: 600 + R() * 400, delay: R() * 90, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' }).finished.then(() => b.remove()).catch(() => {});
      }
      const hr = head.getBoundingClientRect();
      fishEls.forEach(f => {
        const r = f.getBoundingClientRect(), cx = r.left - hr.left + r.width / 2, cy = r.top - hr.top + r.height / 2;
        const vx = cx - px, vy = cy - py, d = Math.hypot(vx, vy); if (d > 320) return;
        const k = (320 - d) * 0.55 + 60, dx = vx / (d || 1) * k, dy = vy / (d || 1) * k * 0.6;
        const base = Number(f.dataset.f) || 1, face = Math.sign(dx || 1) === base ? 1 : -1;
        f.getAnimations().forEach(a => a.cancel());
        f.animate([
          { transform: 'translate(0px,0px) scaleX(1)' },
          { transform: `translate(${dx}px,${dy}px) scaleX(${face})`, offset: 0.18, easing: 'ease-in-out' },
          { transform: `translate(${dx}px,${dy}px) scaleX(${-face})`, offset: 0.3, easing: 'ease-in-out' },
          { transform: 'translate(0px,0px) scaleX(1)' },
        ], { duration: 2200, easing: 'linear' });
      });
    }
    const down = e => { if (e.target.closest('a,button')) return; const r = head.getBoundingClientRect(); burst(e.clientX - r.left, e.clientY - r.top); };
    head.addEventListener('pointerdown', down);
    return () => head.removeEventListener('pointerdown', down);
  }, []);
  return html`<div className="wk-zod" ref=${box} aria-hidden="true">
    ${fish.map((f, i) => html`<span key=${i} className="wk-fish" data-f=${f.f} style=${{ left: f.l + '%', top: f.t + '%', '--s': f.s, '--f': f.f, '--dl': -f.dl + 's', '--c': f.c }}>
      <svg viewBox="0 0 40 20"><path d="M36 10C30 2 14 2 8 10c6 8 22 8 28 0zM8 10 0 3l2 7-2 7z"/><circle cx="30.5" cy="8.6" r="1.3"/></svg></span>`)}
    <div className="wk-bubs" ref=${bubs}></div>
  </div>`;
}

/* ------------------------------------------------------------------ ACM Connect */
// An engraved sphere: lines bow with its surface and thicken in shadow; the light follows the pointer.
export function AcmWorld({ s, hostRef }) {
  const cv = useRef(null);
  useEffect(() => {
    const head = hostRef.current, canvas = cv.current; if (!head || !canvas) return;
    const ink = s.pal[2], L = { x: -0.55, y: -0.6 }; let raf = 0;
    const C2 = canvasFit(canvas, draw), g = C2.ctx, S = C2.S;
    const sphere = () => { const mob = S.w < 760; const R = Math.min(S.h * (mob ? 0.26 : 0.36), S.w * (mob ? 0.3 : 0.2)); return { R, cx: S.w - R * (mob ? 1.15 : 1.5), cy: mob ? R * 1.5 + 40 : S.h * 0.46 }; };
    function draw() {
      raf = 0; const { w, h } = S; if (!w) return;
      g.clearRect(0, 0, w, h);
      const { R, cx, cy } = sphere();
      const lx = L.x, ly = L.y, ll = Math.hypot(lx, ly), lz = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, ll) ** 2));
      const NB = 7, ball = Array.from({ length: NB }, () => new Path2D()), ground = Array.from({ length: NB }, () => new Path2D()), cross = new Path2D();
      const sx = cx - lx * R * 0.9, sy = cy + R * 0.98, srx = R * 1.15, sry = R * 0.22;
      const step = 5, seg = 4;
      for (let y = 2; y < h; y += step) for (let x = 0; x < w; x += seg) {
        const dx = (x - cx) / R, dy = (y - cy) / R, d2 = dx * dx + dy * dy;
        let th, into, yy = y, yy2 = y;
        if (d2 < 1) {
          const nz = Math.sqrt(1 - d2);
          const shade = 1 - Math.min(1, Math.max(0, (dx * lx + dy * ly) * 0.9 + nz * lz * 0.9 + 0.08));
          yy = y + dy * nz * 6; const dx2 = (x + seg - cx) / R, nz2 = Math.sqrt(Math.max(0, 1 - dx2 * dx2 - dy * dy)); yy2 = y + dy * nz2 * 6;
          th = 0.25 + 2.1 * shade; into = ball;
          if (shade > 0.62 && (Math.floor(x / seg) + Math.floor(y / step)) % 2 === 0) { cross.moveTo(x, y - 2); cross.lineTo(x + 3, y + 2); }
        } else {
          const ex = (x - sx) / srx, ey = (y - sy) / sry, inShadow = ex * ex + ey * ey < 1;
          const band = 0.5 + 0.5 * Math.sin(x * 0.012 + y * 0.03);
          th = inShadow ? 1.2 : 0.18 + 0.35 * band * (y / h); into = ground;
        }
        const b = Math.min(NB - 1, Math.floor(th / 0.35));
        into[b].moveTo(x, yy); into[b].lineTo(x + seg, yy2);
      }
      g.strokeStyle = ink; g.lineCap = 'butt';
      for (let b = 0; b < NB; b++) { g.lineWidth = 0.2 + b * 0.35; g.globalAlpha = 0.66; g.stroke(ball[b]); g.globalAlpha = 0.2; g.stroke(ground[b]); }
      g.globalAlpha = 0.5; g.lineWidth = 0.6; g.stroke(cross);
      g.beginPath(); g.globalAlpha = 0.75; g.lineWidth = 0.8; g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
    }
    const lightAt = (px, py) => {
      const { R, cx, cy } = sphere(); let x = (px - cx) / (R * 2.2), y = (py - cy) / (R * 2.2);
      const m = Math.hypot(x, y); if (m > 0.92) { x *= 0.92 / m; y *= 0.92 / m; }
      L.x = x; L.y = y; if (!raf) raf = requestAnimationFrame(draw);
    };
    const onMove = e => {
      if (e.type === 'pointermove' && e.pointerType !== 'mouse' && !(e.buttons & 1)) return;
      if (e.type === 'pointerdown' && e.target.closest('a,button')) return;
      const r = head.getBoundingClientRect(); lightAt(e.clientX - r.left, e.clientY - r.top);
    };
    head.addEventListener('pointermove', onMove); head.addEventListener('pointerdown', onMove);
    return () => { C2.stop(); cancelAnimationFrame(raf); head.removeEventListener('pointermove', onMove); head.removeEventListener('pointerdown', onMove); };
  }, []);
  return html`<canvas className="wk-engrave" ref=${cv} aria-hidden="true"></canvas>`;
}

/* ------------------------------------------------------------------ DSP */
// A wireframe ground in perspective; the pointer raises a hill under it.
export function DspWorld({ s, hostRef }) {
  const cv = useRef(null);
  useEffect(() => {
    const head = hostRef.current, canvas = cv.current; if (!head || !canvas) return;
    const ink = s.pal[2], ink2 = s.pal[3];
    const bump = { x: 0, z: 4, a: 0 }, want = { x: 0, z: 4, a: 0 }; let raf = 0;
    const C2 = canvasFit(canvas, draw), g = C2.ctx, S = C2.S;
    const NX = 46, NZ = 26, X = 3.4, Z0 = 1.25, Z1 = 9.5, CAM = 1.3;
    const geo = () => ({ f: Math.max(S.w, 520) * 0.42, hor: S.h * 0.34 });
    const H = (x, z) => 0.3 * Math.sin(x * 1.7 + z * 0.9) + 0.2 * Math.sin(x * 3.1 - z * 1.7 + 1.3) + 0.1 * Math.sin(x * 5.3 + z * 2.9)
      + bump.a * Math.exp(-((x - bump.x) ** 2 + (z - bump.z) ** 2) / 0.8);
    function draw() {
      const { w, h } = S; if (!w) return; const { f, hor } = geo();
      g.clearRect(0, 0, w, h);
      const P = (x, z) => [w / 2 + x * f / z, hor + (CAM - H(x, z)) * f / z];
      const zs = Array.from({ length: NZ }, (_, j) => Z0 + (Z1 - Z0) * (j / (NZ - 1)) ** 1.35);
      const xs = Array.from({ length: NX }, (_, i) => -X + 2 * X * i / (NX - 1));
      const pts = zs.map(z => xs.map(x => P(x, z)));
      g.lineWidth = 1;
      zs.forEach((z, j) => { g.strokeStyle = j < 6 ? ink : ink2; g.globalAlpha = 0.12 + 0.5 * (1 - j / (NZ - 1)); g.beginPath(); pts[j].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); });
      g.strokeStyle = ink2; g.globalAlpha = 0.3;
      g.beginPath(); xs.forEach((_, i) => pts.forEach((row, j) => j ? g.lineTo(row[i][0], row[i][1]) : g.moveTo(row[i][0], row[i][1]))); g.stroke();
      g.globalAlpha = 1;
    }
    function loop() {
      raf = 0; const k = RM ? 1 : 0.16;
      bump.x += (want.x - bump.x) * k; bump.z += (want.z - bump.z) * k; bump.a += (want.a - bump.a) * (RM ? 1 : 0.12);
      draw();
      if (Math.abs(want.a - bump.a) > 0.004 || Math.abs(want.x - bump.x) > 0.004 || Math.abs(want.z - bump.z) > 0.004) raf = requestAnimationFrame(loop);
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const aim = (px, py) => {
      const { f, hor } = geo(); if (py < hor + 8) return;
      const z = clamp(f * CAM / (py - hor), Z0 + 0.2, Z1 - 1), x = clamp((px - S.w / 2) * z / f, -X, X);
      want.x = x; want.z = z; want.a = 0.95; kick();
    };
    const fromEvt = e => { const r = canvas.getBoundingClientRect(); aim(e.clientX - r.left, e.clientY - r.top); };
    const mv = e => { if (e.pointerType === 'mouse' || (e.buttons & 1)) fromEvt(e); };
    const dn = e => { if (!e.target.closest('a,button')) fromEvt(e); };
    const release = () => { want.a = 0; kick(); };
    const upT = e => { if (e.pointerType !== 'mouse') release(); };
    head.addEventListener('pointermove', mv); head.addEventListener('pointerdown', dn);
    head.addEventListener('pointerleave', release); head.addEventListener('pointerup', upT); head.addEventListener('pointercancel', release);
    return () => {
      C2.stop(); cancelAnimationFrame(raf);
      head.removeEventListener('pointermove', mv); head.removeEventListener('pointerdown', dn);
      head.removeEventListener('pointerleave', release); head.removeEventListener('pointerup', upT); head.removeEventListener('pointercancel', release);
    };
  }, []);
  return html`<canvas className="wk-terrain" ref=${cv} aria-hidden="true"></canvas>`;
}

/* ------------------------------------------------------------------ OCS Design: tangram (Anime.js, tool 20) */
// The seven pieces of the classic square, in his Design-domain colours. They lie scattered;
// point at them (or tap) and Anime.js springs them together into one square, piece by piece.
export const TANGRAM = [
  { p: '0,0 100,0 50,50', c: '#FF793E', s: [-24, -34, -28] },
  { p: '0,0 50,50 0,100', c: '#F0A3C2', s: [-62, 8, 26] },
  { p: '100,50 100,100 50,100', c: '#F0A3C2', s: [58, 34, -42] },
  { p: '50,50 75,75 25,75', c: '#FFD82E', s: [-6, 46, 64] },
  { p: '50,50 75,25 100,50 75,75', c: '#5AA635', s: [64, -22, 45] },
  { p: '75,25 100,0 100,50', c: '#FFD82E', s: [44, -40, -70] },
  { p: '0,100 25,75 75,75 50,100', c: '#FF793E', s: [-52, 52, -22] },
];
export function Tangram() {
  const btn = useRef(null);
  const [on, setOn] = useState(false);
  const st = useRef({ sticky: false, hover: false, A: null, polys: [], seed: 0 });
  useEffect(() => {
    let dead = false; const S = st.current;
    S.polys = [...btn.current.querySelectorAll('polygon')];
    import('../../vendor/anime.js').then(A => {
      if (dead) return; S.A = A;
      A.utils.set(S.polys, { x: (_, i) => TANGRAM[i].s[0], y: (_, i) => TANGRAM[i].s[1], rotate: (_, i) => TANGRAM[i].s[2] });
      btn.current?.classList.add('is-anime');
    }).catch(() => {});
    return () => { dead = true; S.A && A_remove(S); };
  }, []);
  const A_remove = S => { try { S.A.utils.remove(S.polys); } catch { /* ignore */ } };
  function go(want) {
    const S = st.current; setOn(want); if (!S.A) return;
    const { animate, stagger, eases } = S.A;
    if (want) {
      animate(S.polys, { x: 0, y: 0, rotate: 0, duration: RM ? 0 : 420, delay: RM ? 0 : stagger(26), ease: eases?.outBack ? eases.outBack(1.5) : 'outBack' });
    } else {
      S.seed++; const R = rng(hash('tg' + S.seed));
      animate(S.polys, {
        x: (_, i) => TANGRAM[i].s[0] * (0.8 + R() * 0.5), y: (_, i) => TANGRAM[i].s[1] * (0.8 + R() * 0.5), rotate: (_, i) => TANGRAM[i].s[2] * (0.6 + R() * 0.9),
        duration: RM ? 0 : 340, delay: RM ? 0 : stagger(18, { from: 'center' }), ease: 'out(3)',
      });
    }
  }
  const S = st.current;
  return html`<button type="button" ref=${btn} className=${'wk-tg' + (on ? ' is-on' : '')} aria-pressed=${on} aria-label="Fit the seven tangram pieces into a square"
    onPointerEnter=${e => { if (e.pointerType === 'mouse') { S.hover = true; go(true); } }}
    onPointerLeave=${e => { if (e.pointerType === 'mouse') { S.hover = false; if (!S.sticky) go(false); } }}
    onClick=${() => { S.sticky = !S.sticky; go(S.sticky || S.hover); }}>
    <svg viewBox="-70 -45 240 190" aria-hidden="true">
      ${TANGRAM.map((t, i) => html`<polygon key=${i} points=${t.p} style=${{ fill: hexToOklch(t.c), transform: `translate(${t.s[0]}px, ${t.s[1]}px) rotate(${t.s[2]}deg)` }} />`)}
    </svg>
  </button>`;
}
