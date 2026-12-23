// HOME: his design desk, alive. A full-bleed gradient field (lib/gradient.js), a React Three Fiber world of
// eight project clusters with the sand cloud that is his name (routes/home/field.js), his name in type that
// leans toward the pointer (React Bits Variable Proximity, routes/home/name.js), widgets, and links to everything.
import {
  html, useState, useEffect, useLayoutEffect, useRef, useMemo, Canvas, RM, DATA, go, ensureCss, useRouteActive,
} from '../core.js';
import { FieldScene, NAME_TEXT, NAME_FROM, NAME_TO, isPhone, nameSpecFor } from './home/field.js';
import { VariableProximity } from './home/name.js';
import { Die, Colours, Light, SplineSlot } from './home/widgets.js';
import { LIGHTS } from './home/util.js';

ensureCss('home.css');

const PAGES = [
  { hash: 'work', t: 'Work' },
  { href: 'film/', t: 'Film' },
  { hash: 'about', t: 'About' },
  { hash: 'notes', t: 'Notes' },
  { hash: 'contact', t: 'Contact', gold: true },
];
const SCENES = DATA.scenes;

function readLight() { try { const v = +localStorage.getItem('vt-light'); return v >= 0 && v < LIGHTS.length ? v | 0 : 0; } catch { return 0; } }

/* The gradient engine is written in parallel (lib/gradient.js). Load it lazily; until it is there, a CSS gradient in oklch. */
function useGradientLib() {
  const [lib, setLib] = useState(null);
  useEffect(() => {
    let live = true;
    Promise.all([import('../lib/gradient.js'), import('../lib/gradients.js').catch(() => ({}))])
      .then(([g, p]) => { if (live && g.Gradient) setLib({ Gradient: g.Gradient, gradientCss: g.gradientCss, PRESETS: p.PRESETS || null }); })
      .catch(() => { });
    return () => { live = false; };
  }, []);
  return lib;
}
const FALLBACK = 'radial-gradient(120% 90% at 70% 20% in oklch, oklch(0.42 0.16 292), oklch(0.2 0.08 285) 45%, oklch(0.1 0.02 285))';

function GradientField({ lib, focus }) {
  const has = p => !lib?.PRESETS || !!lib.PRESETS[p];
  const base = has('home') ? 'home' : undefined;
  const [proj, setProj] = useState(null);
  useEffect(() => { if (focus) setProj(focus); }, [focus]);
  if (!lib) return html`<div className="rh-grad" aria-hidden="true"><div className="rh-grad-l" style=${{ background: FALLBACK }}></div></div>`;
  const G = lib.Gradient;
  return html`<div className="rh-grad" aria-hidden="true">
    <div className="rh-grad-l"><${G} preset=${base} interactive=${true} /></div>
    ${proj && has(proj) ? html`<div className=${'rh-grad-l rh-grad-p' + (focus ? ' on' : '')}><${G} preset=${proj} interactive=${true} /></div>` : null}
  </div>`;
}

export default function Route() {
  const root = useRef(null), stage = useRef(null), fx = useRef(null), sub = useRef(null);
  const [subH, setSubH] = useState(20); // the line under the name wraps when the reader's text is large (Dynamic Type)
  const bus = useMemo(() => ({ labels: {}, pos: {}, light: readLight(), focusLabel: null }), []);
  const phone = useMemo(isPhone, []);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight, f: 0 });
  const [focus, setFocus] = useState(null);
  const [colId, setColId] = useState('c2c');
  const [pulse, setPulse] = useState(null);
  const [light, setLight] = useState(bus.light);
  const [hidden, setHidden] = useState(document.hidden);
  const lib = useGradientLib();

  // what the engine tells us
  bus.onFocus = id => { setFocus(id); if (id) setColId(id); };
  bus.onEyedrop = (id, hex) => { setColId(id); setPulse({ hex, n: Date.now() }); };
  bus.onName = () => { };
  bus.light = light;
  bus.nameLetters = () => [...(root.current?.querySelectorAll('.rh-name .vp-l') || [])];
  const active = useRouteActive();
  const activeRef = useRef(active); activeRef.current = active;
  bus.active = active;

  useLayoutEffect(() => {
    bus.root = root.current; bus.stage = stage.current; bus.fx = fx.current;
    root.current.__bus = bus; // for tests and debugging in devtools
    setReady(true);
    const ro = new ResizeObserver(() => { const r = root.current; if (r) setSize(s => ({ w: r.clientWidth, h: r.clientHeight, f: s.f })); if (sub.current) setSubH(sub.current.offsetHeight); });
    ro.observe(root.current); if (sub.current) ro.observe(sub.current);
    document.fonts?.load?.(`${NAME_FROM.wght} 100px Archivo`).then(() => setSize(s => ({ ...s, f: s.f + 1 })), () => { });
    const vis = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', vis);
    return () => { ro.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, []);
  const spec = useMemo(() => nameSpecFor(size.w || innerWidth, size.h || innerHeight, phone), [size.w, size.h, size.f]);

  function changeLight(i) { setLight(i); bus.light = i; bus.eng?.wake(); try { localStorage.setItem('vt-light', String(i)); } catch { } }

  // keyboard: Space goes to the next project; arrows move between projects by where they are on screen
  useEffect(() => {
    const labels = () => SCENES.map(s => bus.labels[s.id]).filter(Boolean);
    const onKey = e => {
      if (!activeRef.current) return;
      const t = e.target;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '') || t.closest?.('[role="dialog"],dialog'));
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ' || e.code === 'Space') {
        if (e.repeat || /^(BUTTON|SUMMARY)$/.test(t?.tagName || '') || t?.closest?.('[role="button"]')) return;
        e.preventDefault();
        const cur = bus.focusLabel || focusRef.current;
        const i = SCENES.findIndex(s => s.id === cur);
        labels()[(i + 1) % SCENES.length]?.focus({ preventScroll: true });
        return;
      }
      if (!/^Arrow/.test(e.key)) return;
      const curA = document.activeElement?.closest?.('.rh-lab');
      if (!curA) { if (document.activeElement === document.body) { e.preventDefault(); labels()[0]?.focus({ preventScroll: true }); } return; }
      e.preventDefault();
      const from = curA.dataset.id, p0 = bus.pos[from]; if (!p0) return;
      const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
      let best = null, bs = Infinity;
      for (const s of SCENES) {
        if (s.id === from || !bus.pos[s.id]) continue;
        const dx = bus.pos[s.id].x - p0.x, dy = bus.pos[s.id].y - p0.y, along = dx * dir[0] + dy * dir[1];
        if (along <= 4) continue;
        const score = along + Math.abs(dx * dir[1] - dy * dir[0]) * 2.2;
        if (score < bs) { bs = score; best = s.id; }
      }
      if (!best) { const i = SCENES.findIndex(s => s.id === from), n = SCENES.length; best = SCENES[(i + (dir[0] + dir[1] > 0 ? 1 : n - 1)) % n].id; }
      bus.labels[best]?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const focusRef = useRef(null); focusRef.current = focus;
  useEffect(() => { if (active) bus.eng?.wake(); else { bus.focusLabel = null; bus.eng?.sleep(); } }, [active]);

  const nav = (e, hash) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); go(hash, e.currentTarget);
  };
  const labelOn = id => () => { bus.focusLabel = id; bus.eng?.wake(); };
  const labelOff = id => e => { if (bus.focusLabel === id && document.activeElement !== e.currentTarget) bus.focusLabel = null; };
  const labelBlur = id => () => { if (bus.focusLabel === id) bus.focusLabel = null; };

  const dprCap = phone ? 1.5 : 2;
  const nameStyle = { left: spec.cx + 'px', top: spec.cy + 'px', fontSize: spec.fs.toFixed(1) + 'px' };
  const subTop = spec.cy + spec.fs * 0.5 + (phone ? 8 : 12);

  return html`<section ref=${root} className=${'r-home tone-dark' + (phone ? ' is-phone' : '') + (spec.compact ? ' is-compact' : '')} aria-labelledby="rh-name">
    ${active ? html`<${GradientField} lib=${lib} focus=${focus} />` : null}
    <div className="rh-stage" ref=${stage}>
      ${ready ? html`<${Canvas} className="rh-canvas" flat=${true} dpr=${[1, dprCap]}
          frameloop=${hidden || !active ? 'never' : RM ? 'demand' : 'always'}
          gl=${{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          camera=${{ fov: 42, near: 0.1, far: 200, position: [0, 0, 30] }}
          onCreated=${({ gl }) => { gl.setClearColor(0x000000, 0); gl.domElement.setAttribute('aria-hidden', 'true'); }}>
        <${FieldScene} bus=${bus} />
      <//>` : null}
    </div>
    <canvas className="rh-fx" ref=${fx} aria-hidden="true"></canvas>

    <h1 className="rh-name" style=${nameStyle}>
      <${VariableProximity} id="rh-name" text=${NAME_TEXT} from=${NAME_FROM} to=${NAME_TO} radius=${phone ? 110 : 170} falloff="gaussian" />
    </h1>
    <p className="rh-sub" ref=${sub} style=${{ left: spec.cx + 'px', top: subTop + 'px' }}>I design sites, apps and posts for ACM‑VIT at VIT Vellore.</p>

    <div className="rh-sel" ref=${el => { bus.sel = el; }} aria-hidden="true">
      <span className="rh-sel-n" ref=${el => { bus.selN = el; }}></span><span className="rh-sel-d" ref=${el => { bus.selD = el; }}></span><i></i><i></i><i></i><i></i>
    </div>

    <nav className="rh-nav" aria-label="Home">
      <ul className="rh-pages" style=${spec.compact ? { top: (subTop + subH + 10) + 'px' } : null}>
        ${PAGES.map(p => html`<li key=${p.t}>${p.href
          ? html`<a className="rh-pg" href=${p.href}>${p.t}</a>`
          : html`<a className=${'rh-pg' + (p.gold ? ' is-gold' : '')} href=${'#' + p.hash} onClick=${e => nav(e, p.hash)}>${p.t}</a>`}</li>`)}
      </ul>
      <ul className="rh-projects" aria-label="Projects">
        ${SCENES.map(s => html`<li key=${s.id}><a className="rh-lab" data-id=${s.id} href=${'#work-' + s.id}
            ref=${el => { bus.labels[s.id] = el; }} style=${{ '--c': s.pal[2] }}
            onClick=${e => nav(e, 'work-' + s.id)} onPointerEnter=${labelOn(s.id)} onPointerLeave=${labelOff(s.id)}
            onFocus=${labelOn(s.id)} onBlur=${labelBlur(s.id)}>
          <span className="rh-lab-sw" aria-hidden="true"></span><span>${s.nav}</span>
        </a></li>`)}
      </ul>
    </nav>

    <div className="rh-wid" role="group" aria-label="Widgets">
      <${Die} bus=${bus} compact=${spec.compact} />
      <div className="rh-wid-row">
        <${Colours} id=${colId} pulse=${pulse} />
        <${Light} value=${light} onChange=${changeLight} />
      </div>
      <${SplineSlot} />
    </div>
    ${!phone ? html`<p className="rh-hint">Space goes to the next project. Drag the field to tilt it.</p>` : null}

    <div className="rh-cur" ref=${el => { bus.cur = el; }} aria-hidden="true">
      <svg className="rh-cur-a" viewBox="0 0 20 22"><path d="M2 1.5l15 8.2-6.6 1.6-3.2 6.2z" /></svg>
      <svg className="rh-cur-e" viewBox="0 0 24 24"><path d="M15.5 3.5a2.8 2.8 0 014 4l-2 2 1 1-1.6 1.6-1-1-7.2 7.2-3.4.9.9-3.4 7.2-7.2-1-1 1.6-1.6 1 1z" /></svg>
      <span className="rh-cur-n">Vaidant</span>
    </div>
    <div className="rh-chip" ref=${el => { bus.chip = el; }} aria-hidden="true"><i></i><span></span></div>
  </section>`;
}
