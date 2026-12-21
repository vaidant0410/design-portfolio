// The status bar's mark slot. If he exports a Rive file to rive/mark.riv, it plays here (Rive runtime, loaded only then);
// otherwise the hand-authored Lottie mark shows. The HEAD check runs once, after first paint.
// Rive file contract: artboard of any size, 1:1 works best; a state machine named "mark" is used if present
// (an input "hover" (boolean) is set while the pointer is over his name); otherwise the first animation autoplays.
import { html, useRef, useState, useEffect, fileExists, RM } from '../core.js';
import { Mark } from './lottie-mark.js';

let check;  // one HEAD request per page load
const hasRive = () => check ||= new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 1500 })).then(() => fileExists('rive/mark.riv'));

export function MarkSlot({ size = 26, hoverRef, replayRef }) {
  const [mode, setMode] = useState('lottie');
  const canvas = useRef(null);
  useEffect(() => { let live = true; hasRive().then(ok => live && ok && setMode('rive')); return () => { live = false; }; }, []);

  useEffect(() => {
    if (mode !== 'rive') return;
    let r, dead = false;
    import('../vendor/rive.js').then(m => {
      const Rive = m.Rive || m.default?.Rive || window.rive?.Rive;
      if (dead || !canvas.current) return;
      if (!Rive) throw new Error('Rive runtime has no Rive export');
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.current.width = size * dpr; canvas.current.height = size * dpr;
      r = new Rive({
        src: 'rive/mark.riv', canvas: canvas.current, autoplay: !RM, stateMachines: undefined,
        onLoad: () => {
          if (dead) return;
          r.resizeDrawingSurfaceToCanvas?.();
          const sm = r.stateMachineNames?.includes('mark') ? 'mark' : null;
          if (sm) { r.play(sm); const hover = r.stateMachineInputs(sm)?.find(i => i.name === 'hover'); if (hoverRef) hoverRef.current = v => hover && (hover.value = v); }
          else if (!RM) r.play();
        },
        onLoadError: () => !dead && setMode('lottie'),
      });
    }).catch(() => !dead && setMode('lottie'));
    return () => { dead = true; try { r?.cleanup(); } catch {} };
  }, [mode]);

  if (mode === 'rive') return html`<canvas ref=${canvas} className="mark-rive" style=${{ width: size, height: size }} aria-hidden="true" />`;
  return html`<${Mark} size=${size} replayRef=${replayRef} />`;
}
