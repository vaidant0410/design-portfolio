// Each case keeps its own world in the header: Code2Create's night in cut paper, z0d1ak's fish and bubbles,
// ACM Connect's woodblock print, the OCS cardboard board, DSP's wireframe ground and the OCS Design tangram.
// Every loop runs only while something moves and pauses off screen.
import { html, useEffect, useRef, useState, RM, haptic, ensureCss } from '../../core.js';
import { hexToOklch, rng, hash, onVisible } from './util.js';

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

/** z0d1ak: the sea from a few metres down, with two schools of fish. */
export const ZodWorld = lazyWorld(() => import('./style-water.js'));

/* ------------------------------------------------------------------ DSP */
/** DSP: a wireframe ground in perspective; the pointer raises a hill under it. */
export const DspWorld = lazyWorld(() => import('./style-mesh.js'));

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
