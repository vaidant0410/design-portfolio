// Each case keeps its own world in the header: Code2Create's night in cut paper, z0d1ak's fish and bubbles,
// ACM Connect's woodblock print, the OCS cardboard board, DSP's wireframe ground and the OCS Design tangram.
// Every loop runs only while something moves and pauses off screen.
import { html, useEffect, useRef, useState, RM, haptic, ensureCss } from '../../core.js';
import { canvasFit, hexToOklch, rng, hash, clamp, onVisible } from './util.js';

/* ------------------------------------------------------------------ hand-made styles (lazy) */
// Three headers are drawn in styles from the "17 animation styles" reel, each in its own module that is
// fetched only when the case opens: Code2Create as a paper cutout (style-paper.js), ACM Connect as a
// wood block print (style-woodcut.js), OCS as a cardboard diorama (style-diorama.js). Until a style has
// drawn its first frame, the project's gradient field shows underneath.
function lazyWorld(load) {
  return function StyledWorld(props) {
    const box = useRef(null); const [W, setW] = useState(null);
    useEffect(() => {
      ensureCss('work-styles.css');
      let dead = false;
      const stop = onVisible(box.current, () => load().then(m => { if (!dead) setW(() => m.default); }).catch(() => {}), '400px');
      return () => { dead = true; stop(); };
    }, []);
    return html`<div className="wk-style" ref=${box}>${W && html`<${W} ...${props} />`}</div>`;
  };
}
/** Code2Create: the night under the cherry tree, in layered cut paper. */
export const C2CWorld = lazyWorld(() => import('./style-paper.js'));
/** ACM Connect: the app's engravings cut and printed as a woodblock on stone paper. */
export const AcmWorld = lazyWorld(() => import('./style-woodcut.js'));
/** OCS: the board game as a cardboard diorama that tilts toward the pointer, with a cardboard die. */
export const OcsWorld = lazyWorld(() => import('./style-diorama.js'));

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
      animate(S.polys, { x: 0, y: 0, rotate: 0, duration: RM ? 0 : 420, delay: RM ? 0 : stagger(26), ease: eases?.outBack ? eases.outBack(1.5) : 'outBack',
        onComplete: () => { if (st.current.A && btn.current?.classList.contains('is-on')) haptic('snap'); } }); // the square is whole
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
