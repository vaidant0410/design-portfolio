// Home widgets: a die that rolls to a random project (Anime.js), the colours of the project in focus
// (tap to copy), the light on the sand, and an optional Spline object (only if spline/scene.splinecode exists).
import { html, useState, useEffect, useRef, motion, AnimatePresence, DATA, RM, APP, go, fileExists, haptic } from '../../core.js';
import { LIGHTS, lightCSS } from './util.js';

// symbol replace (his rule 7): the outgoing label or symbol blurs, shrinks and fades; the new one grows in sharp
const swap = {
  initial: { opacity: 0, filter: 'blur(4px)', scale: RM ? 1 : 0.9 },
  animate: { opacity: 1, filter: 'blur(0px)', scale: 1 },
  exit: { opacity: 0, filter: 'blur(4px)', scale: RM ? 1 : 0.9 },
  transition: { duration: RM ? 0 : 0.2, ease: [0.2, 0.8, 0.2, 1] },
};
const swapIc = { ...swap, initial: { ...swap.initial, scale: RM ? 1 : 0.5 }, exit: { ...swap.exit, scale: RM ? 1 : 0.5 } };

/* ---------- die: a 3D CSS cube that Anime.js rolls onto a face, then opens that project ---------- */
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
// rotation that brings each face to the front
const FACE_ROT = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
const FACE_POS = { 1: 'rotateY(0deg)', 2: 'rotateY(90deg)', 3: 'rotateX(90deg)', 4: 'rotateX(-90deg)', 5: 'rotateY(-90deg)', 6: 'rotateY(180deg)' };

export function Die({ bus, compact }) {
  const cube = useRef(null), btn = useRef(null);
  const [label, setLabel] = useState('Roll for a project');
  const st = useRef({ rx: -18, ry: 24, busy: false });
  useEffect(() => { if (cube.current) cube.current.style.transform = `rotateX(${st.current.rx}deg) rotateY(${st.current.ry}deg)`; }, []);
  async function roll() {
    const s = st.current; if (s.busy) return;
    haptic('tap');
    const scenes = DATA.scenes, idx = (Math.random() * scenes.length) | 0, sc = scenes[idx], face = (idx % 6) + 1;
    const [fx, fy] = FACE_ROT[face];
    const turn = (cur, base, spins) => { const t = base + 360 * Math.ceil((cur - base) / 360) + 360 * spins; return t; };
    const rx = turn(s.rx, fx - 18, RM ? 0 : 1), ry = turn(s.ry, fy + 24, RM ? 0 : 2); // lands a little turned, so it reads as a cube
    s.busy = true;
    bus.eng?.rollBoardDie?.(); // the die on the OCS board rolls too
    const done = () => {
      s.rx = rx; s.ry = ry; setLabel(sc.nav);
      setTimeout(() => { s.busy = false; go('work-' + sc.id, btn.current); setTimeout(() => setLabel('Roll for a project'), 600); }, RM ? 0 : 140);
    };
    if (RM) { cube.current.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`; done(); return; }
    try {
      const { animate } = await import('../../vendor/anime.js');
      animate(cube.current, { rotateX: [s.rx, rx], rotateY: [s.ry, ry], duration: 460, ease: 'outBack(1.1)', onComplete: done });
      animate(btn.current.querySelector('.rh-die-shell'), { scale: [1, 0.9, 1.06, 1], duration: 460, ease: 'out(3)' });
    } catch { cube.current.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`; done(); }
  }
  return html`<button type="button" ref=${btn} className="rh-die rh-panel" onClick=${roll} aria-label="Roll for a random project">
    <span className="rh-die-shell" aria-hidden="true"><span className="rh-die-cube" ref=${cube}>
      ${[1, 2, 3, 4, 5, 6].map(n => html`<span key=${n} className=${'rh-die-f' + (n === 1 ? ' is-one' : '')} style=${{ transform: `${FACE_POS[n]} translateZ(var(--die-h))` }}>
        ${Array.from({ length: 9 }, (_, i) => html`<i key=${i} className=${PIPS[n].includes(i) ? 'on' : ''}></i>`)}
      </span>`)}
    </span></span>
    <span className="rh-die-t" aria-hidden=${compact ? 'true' : undefined}>
      <${AnimatePresence} initial=${false} mode="popLayout">
        <${motion.span} key=${label} className="rh-die-a" ...${swap}>${label}<//>
      <//>
    </span>
  </button>`;
}

/* ---------- colours of the project in focus: tap a swatch to copy its hex ---------- */
const swatchesOf = sc => (sc.sw && sc.sw.length ? sc.sw : sc.pal).map(h => h.toUpperCase());
export function Colours({ id, pulse }) {
  const sc = DATA.scenes.find(s => s.id === id) || DATA.scenes[1];
  const [hit, setHit] = useState(null);
  useEffect(() => { if (pulse) { setHit(pulse.hex + pulse.n); } }, [pulse]);
  async function copy(hex, e) {
    const ok = await APP.copy(hex);
    if (ok) haptic('success');
    APP.toast(ok ? `Copied ${hex}` : `${hex} (copy blocked here)`);
    setHit(hex + Date.now());
  }
  return html`<div className="rh-col rh-panel" role="group" aria-label=${'Colours of ' + sc.nav}>
    <div className="rh-col-n" aria-hidden="true">
      <${AnimatePresence} initial=${false} mode="popLayout"><${motion.span} key=${sc.id} ...${swap}>${sc.nav}<//><//>
    </div>
    <div className="rh-col-sw">
      <${AnimatePresence} initial=${false} mode="popLayout">
        <${motion.div} key=${sc.id} className="rh-sw-set" ...${swap}>
          ${swatchesOf(sc).map(hex => html`<button key=${hex} type="button" className=${'rh-sw' + (hit && hit.startsWith(hex) ? ' is-hit' : '')}
              style=${{ '--c': hex }} aria-label=${'Copy ' + hex} title=${hex} onClick=${e => copy(hex, e)}>
            <span key=${hit && hit.startsWith(hex) ? hit : 'x'} aria-hidden="true"></span>
          </button>`)}
        <//>
      <//>
    </div>
  </div>`;
}

/* ---------- light: the colour of the light on the sand ---------- */
export function Light({ value, onChange }) {
  const l = LIGHTS[value] || LIGHTS[0], nx = LIGHTS[(value + 1) % LIGHTS.length];
  return html`<div className="rh-lt rh-panel" role="group" aria-label="Light on the sand">
    <span className="rh-lt-n" aria-hidden="true"><span className="rh-lt-k">Light</span>
      <span className="rh-lt-v"><${AnimatePresence} initial=${false} mode="popLayout"><${motion.span} key=${l.n} ...${swap}>${l.n}<//><//></span>
    </span>
    <div className="rh-lt-sw">
      ${LIGHTS.map((x, i) => html`<button key=${x.n} type="button" className="rh-lt-b" aria-pressed=${String(i === value)} aria-label=${x.n + ' light'}
        style=${{ '--c': lightCSS(x) }} onClick=${() => onChange(i)}><span aria-hidden="true"></span></button>`)}
    </div>
    <button type="button" className="rh-lt-cy" aria-label=${`Light: ${l.n}. Change to ${nx.n}`} onClick=${() => onChange((value + 1) % LIGHTS.length)}>
      <${AnimatePresence} initial=${false}>
        <${motion.span} key=${l.n} className="rh-lt-d" style=${{ '--c': lightCSS(l) }} ...${swapIc}><//>
      <//>
    </button>
  </div>`;
}

/* ---------- Spline: only when he has exported spline/scene.splinecode; otherwise nothing at all ---------- */
export function SplineSlot() {
  const [has, setHas] = useState(false);
  const cv = useRef(null);
  useEffect(() => { let live = true; fileExists('spline/scene.splinecode').then(ok => live && setHas(ok)); return () => { live = false; }; }, []);
  useEffect(() => {
    if (!has || !cv.current) return;
    let app = null, gone = false;
    (async () => {
      try {
        const { Application } = await import('../../vendor/spline.js');
        if (gone) return;
        app = new Application(cv.current);
        await app.load('spline/scene.splinecode');
        if (gone) app.dispose?.();
      } catch { setHas(false); }
    })();
    const vis = () => { if (!app) return; document.hidden ? app.stop?.() : app.play?.(); };
    document.addEventListener('visibilitychange', vis);
    return () => { gone = true; document.removeEventListener('visibilitychange', vis); try { app?.dispose?.(); } catch { } };
  }, [has]);
  if (!has) return null;
  return html`<div className="rh-spline rh-panel"><canvas ref=${cv} aria-label="A 3D object made in Spline. Drag to turn it."></canvas></div>`;
}
