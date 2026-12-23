// Aceternity UI "Compare" (tool 14), ported: the z0d1ak teaser and the wrap-up in one frame,
// split by a line you drag (or move with the arrow keys). No sparkles, no glow, no autoplay.
import { html, useRef, useState, useCallback, useEffect, DATA } from '../../core.js';
import { squircle } from './feel.js';
import { Img, clamp } from './util.js';

export function Compare({ a = 'reel1-a', b = 'reel2-a', frameRef }) {
  const W = DATA.works, ref = useRef(null);
  const [x, setX] = useState(50);
  const [drag, setDrag] = useState(false);
  const p = useRef(null);
  const fromX = e => { const r = ref.current.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
  const set = useCallback(v => setX(clamp(v, 0, 100)), []);
  const setRefs = el => { ref.current = el; if (frameRef) frameRef.current = el; };
  useEffect(() => squircle(ref.current, 16), []); // continuous corners where corner-shape is missing
  const down = e => {
    if (e.button > 0) return;
    p.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: !!e.target.closest('.wk-cmp-h') || e.pointerType === 'mouse' };
    if (p.current.on) { ref.current.setPointerCapture(e.pointerId); set(fromX(e)); setDrag(true); }
  };
  const move = e => {
    const q = p.current;
    if (!q) { if (e.pointerType === 'mouse') set(fromX(e)); return; } // like Aceternity's hover mode: the line follows the mouse
    if (e.pointerId !== q.id) return;
    const dx = e.clientX - q.x, dy = e.clientY - q.y;
    if (!q.on && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) { q.on = true; ref.current.setPointerCapture(e.pointerId); setDrag(true); }
    if (q.on) set(fromX(e));
  };
  const up = () => { p.current = null; setDrag(false); };
  const key = e => {
    const k = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20 }[e.key];
    if (k) { e.preventDefault(); set(x + k); } else if (e.key === 'Home') { e.preventDefault(); set(0); } else if (e.key === 'End') { e.preventDefault(); set(100); }
  };
  const ar = (W[a].w / W[a].h2).toFixed(4);
  return html`<div className="wk-cmp">
    <div className=${'wk-cmp-f' + (drag ? ' is-drag' : '')} ref=${setRefs} data-flip-id="wk-screen" style=${{ '--x': x + '%', '--ar': ar }}
      onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>
      <${Img} k=${b} eager className="b" draggable="false" />
      <${Img} k=${a} eager className="a" draggable="false" />
      <span className="wk-cmp-tag l" aria-hidden="true">Teaser</span><span className="wk-cmp-tag r" aria-hidden="true">Wrap-up</span>
      <div className="wk-cmp-h" role="slider" tabIndex="0" aria-label="Compare the teaser and the wrap-up" aria-valuemin="0" aria-valuemax="100"
        aria-valuenow=${Math.round(x)} aria-valuetext=${x > 55 ? 'Mostly the teaser' : x < 45 ? 'Mostly the wrap-up' : 'Half teaser, half wrap-up'} onKeyDown=${key}><i></i></div>
    </div>
    <div className="wk-tool">
      <a className="wk-btn" href=${W[a].h} target="_blank" rel="noopener">Watch the teaser on Instagram</a>
      <a className="wk-btn" href=${W[b].h} target="_blank" rel="noopener">Watch the wrap-up on Instagram</a>
    </div>
  </div>`;
}
