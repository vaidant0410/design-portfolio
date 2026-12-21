// Small React wrapper around the Lottie light player (vendor/lottie.js, SVG renderer), loaded on first use.
// LottieView({ data, autoplay, loop, onReady, className, style, label }): data is a function that returns fresh Lottie JSON
// (the player mutates what it is given). Under reduced motion it jumps to the last frame and stays there.
// Also exports oklchToRgb(l, c, h) so every Lottie colour is authored in OKLCH (design rule 3).
import { html, useRef, useEffect, RM } from '../core.js';

let player;
export const loadLottie = () => player ||= import('../vendor/lottie.js').then(m => m.default);

export function LottieView({ data, autoplay = true, loop = false, onReady, className = '', style, label }) {
  const ref = useRef(null);
  useEffect(() => {
    let anim, dead = false;
    loadLottie().then(lottie => {
      if (dead || !ref.current) return;
      anim = lottie.loadAnimation({ container: ref.current, renderer: 'svg', loop, autoplay: autoplay && !RM, animationData: data(),
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: false } });
      if (RM || !autoplay) anim.goToAndStop(RM ? anim.totalFrames - 1 : 0, true);
      onReady?.(anim);
    }).catch(() => {});
    return () => { dead = true; anim?.destroy(); };
  }, []);
  return html`<span ref=${ref} className=${'lottie ' + className} style=${style} role=${label ? 'img' : undefined} aria-label=${label} aria-hidden=${label ? undefined : 'true'} />`;
}

// OKLCH (L 0..1, C, H degrees) to sRGB 0..1, clamped. For Lottie colour arrays.
export function oklchToRgb(L, C, H) {
  const h = H * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return lin.map(x => { x = Math.min(1, Math.max(0, x)); return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055; });
}

// --- tiny Lottie authoring helpers shared by the mark and the icons ---
export const st = v => ({ a: 0, k: v });
const ez = { o: { x: [0.2], y: [0.8] }, i: { x: [0.2], y: [1] } };   // cubic-bezier(.2,.8,.2,1)
export const kf = (...pairs) => ({ a: 1, k: pairs.map(([t, v], j) => j < pairs.length - 1 ? { t, s: [].concat(v), ...ez } : { t, s: [].concat(v) }) });
export const path = (pts, closed = false) => ({ ty: 'sh', ks: st({ i: pts.map(() => [0, 0]), o: pts.map(() => [0, 0]), v: pts, c: closed }) });
export const stroke = (rgb, w) => ({ ty: 'st', c: st([...rgb, 1]), o: st(100), w: st(w), lc: 2, lj: 2, ml: 4 });
export const trim = (from, to) => ({ ty: 'tm', s: st(0), e: kf([from, 0], [to, 100]), o: st(0), m: 1 });
export const tr = () => ({ ty: 'tr', p: st([0, 0]), a: st([0, 0]), s: st([100, 100]), r: st(0), o: st(100), sk: st(0), sa: st(0) });
export const group = (nm, it) => ({ ty: 'gr', nm, it: [...it, tr()] });
export function layer(ind, nm, shapes, op, p = st([0, 0, 0])) {
  return { ddd: 0, ind, ty: 4, nm, sr: 1, ao: 0, ip: 0, op, st: 0, bm: 0, shapes,
    ks: { o: st(100), r: st(0), p, a: st([0, 0, 0]), s: st([100, 100, 100]) } };
}
export const comp = (nm, w, h, op, layers) => ({ v: '5.7.4', fr: 60, ip: 0, op, w, h, nm, ddd: 0, assets: [], layers });
