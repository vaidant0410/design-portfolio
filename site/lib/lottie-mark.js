// His mark, authored as Lottie JSON in code: the letters V and T drawn as one stroke. The V's right arm runs straight
// into the T's bar, then the stem drops. A pink ink layer prints a beat later and slides into near-register, like a
// two-colour riso pass, ending a hair off (the same two inks the Work page uses). Draws once on load and again on hover.
// Mark({ size }) renders it; MarkStatic is the plain SVG used under reduced motion or if the player fails.
import { html, useRef, useState, useEffect, RM } from '../core.js';
import { LottieView, oklchToRgb, comp, layer, group, path, stroke, trim, kf, st } from './lottie-player.js';

const FG = oklchToRgb(0.965, 0.004, 285), PINK = oklchToRgb(0.72, 0.17, 2);
const V_BAR = [[12, 27], [31, 76], [50, 27], [88, 27]], STEM = [[69, 27], [69, 79]];
const W = 10, OP = 64;

export const markData = () => comp('VT mark', 100, 100, OP, [
  layer(1, 'ink', [
    group('V into bar', [path(V_BAR), stroke(FG, W), trim(0, 34)]),
    group('stem', [path(STEM), stroke(FG, W), trim(15, 40)]),
  ], OP),
  layer(2, 'pink pass', [
    group('V into bar', [path(V_BAR), stroke(PINK, W), trim(6, 40)]),
    group('stem', [path(STEM), stroke(PINK, W), trim(21, 46)]),
  ], OP, { a: 1, k: [
    { t: 0, s: [9, 7, 0], o: { x: 0.2, y: 0.8 }, i: { x: 0.2, y: 1 }, to: [0, 0, 0], ti: [0, 0, 0] },
    { t: 52, s: [2.6, 2.2, 0] },
  ] }),
]);

export function MarkStatic({ size = 26 }) {
  const d = pts => 'M' + pts.map(p => p.join(' ')).join('L');
  return html`<svg className="mark-svg" width=${size} height=${size} viewBox="0 0 100 100" fill="none" strokeWidth=${W} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <g stroke="var(--pink)" transform="translate(2.6 2.2)"><path d=${d(V_BAR)} /><path d=${d(STEM)} /></g>
    <g stroke="var(--fg)"><path d=${d(V_BAR)} /><path d=${d(STEM)} /></g>
  </svg>`;
}

// replayRef: the parent gets a function it can call (e.g. on hover of the name link) to draw the mark again.
export function Mark({ size = 26, replayRef }) {
  const anim = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!replayRef) return;
    replayRef.current = () => { const a = anim.current; if (!a || RM || !a.isPaused) return; a.goToAndPlay(0, true); };
  }, []);
  useEffect(() => { const t = setTimeout(() => { if (!anim.current) setFailed(true); }, 6000); return () => clearTimeout(t); }, []);
  if (RM || failed) return html`<${MarkStatic} size=${size} />`;
  return html`<${LottieView} data=${markData} className="mark-lottie" style=${{ width: size, height: size }} onReady=${a => (anim.current = a)} />`;
}
