// HOME: the desk he works at. A cutting mat with his name in the middle and the eight projects' prints lying round
// it, each leading to its project. Positions come from home/layout.js; the DOM here carries the names, links, hit
// areas and a still version of the desk, and home/gl.js draws the same thing in three.js when the machine can.
import { html, useState, useEffect, useLayoutEffect, useRef, useMemo, DATA, img, go, ensureCss, useRouteCtx } from '../core.js';
import { Motes } from '../lib/motes.js';
import { layoutHome, fan, bounds, NAME_TEXT, NAME_WEIGHT } from './home/layout.js';

ensureCss('type.css');
ensureCss('home.css');

const SCENES = DATA.scenes;
const box = r => ({ transform: `translate3d(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px,0)`, width: r.w.toFixed(1) + 'px', height: r.h.toFixed(1) + 'px' });
function union(a, b) {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}
const measure = () => ({ w: innerWidth, h: innerHeight, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, f: 0 });

/** The desk without three.js: the same mat on a canvas and the same prints as pictures. */
function Still({ L, focus }) {
  const host = useRef(null);
  const { x, y, w, h } = L.mat;
  useEffect(() => {
    let dead = false;
    import('./home/mat.js').then(async m => {
      await document.fonts?.load?.('500 16px Archivo').catch(() => { });
      if (dead || !host.current) return;
      host.current.replaceChildren(m.paintMat(w, h, Math.min(devicePixelRatio || 1, 1.5)));
    }).catch(e => console.warn('home mat:', e?.message || e));
    return () => { dead = true; };
  }, [w, h]);
  return html`<div className="rh-still" aria-hidden="true">
    <div className="rh-mat" ref=${host} style=${box(L.mat)}></div>
    ${SCENES.map((s, i) => html`<div key=${s.id} className=${'rh-art' + (focus === s.id ? ' is-on' : '')}>
      ${fan(s, L.items[i].rest.art).map(c => html`<img key=${c.key} src=${img(c.key)} alt="" decoding="async" draggable="false"
          style=${{ left: c.cx - c.w / 2 + 'px', top: c.cy - c.h / 2 + 'px', width: c.w + 'px', height: c.h + 'px', padding: Math.max(3, c.w * 0.022) + 'px', rotate: c.rot + 'rad' }} />`)}
    </div>`)}
  </div>`;
}

export default function Route() {
  const root = useRef(null), host = useRef(null), gl = useRef(null), labels = useRef({});
  const [size, setSize] = useState(measure);
  const [focus, setFocus] = useState(null);
  const [live, setLive] = useState(false);  // the three.js desk is drawing
  const { active, intro = false, near = false, wait = false } = useRouteCtx();
  const L = useMemo(() => layoutHome(size.w, size.h, size.rem), [size.w, size.h, size.rem, size.f]);
  const ref = useRef({}); ref.current = { L, focus, active, intro, near };
  const timer = useRef(0);

  const hold = id => { clearTimeout(timer.current); setFocus(id); };
  const release = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFocus(document.activeElement?.matches?.('.rh-lab:focus-visible') ? document.activeElement.dataset.id : null), 80);
  };
  useEffect(() => { gl.current?.set(ref.current); }, [focus, active, L, intro, near]);
  useEffect(() => { if (!active) hold(null); }, [active]);

  useLayoutEffect(() => {
    const el = root.current;
    const ro = new ResizeObserver(() => setSize(s => {
      const n = { ...measure(), w: el.clientWidth, h: el.clientHeight, f: s.f };
      return n.w && n.h && (n.w !== s.w || n.h !== s.h || n.rem !== s.rem) ? n : s;
    }));
    ro.observe(el);
    document.fonts?.load?.(`${NAME_WEIGHT} 100px Archivo`).then(() => setSize(s => ({ ...s, f: s.f + 1 })), () => { });
    return () => { ro.disconnect(); clearTimeout(timer.current); };
  }, []);

  // the three.js desk; without it (tier 0, no WebGL2) the still version below stays
  useEffect(() => {
    if (wait) return; // the intro is still loading: one 3D scene at a time
    let dead = false;
    import('./home/gl.js').then(m => m.mountField(host.current, { root: root.current, onLive: v => !dead && setLive(v) }))
      .then(f => { if (dead) f?.dispose(); else if (f) { gl.current = f; f.set(ref.current); } })
      .catch(e => console.warn('home field:', e?.message || e));
    // if the graphics driver resets, the still version stands in until the desk is back
    const el = host.current, gone = () => setLive(false), back = () => { if (gl.current) setLive(true); };
    el.addEventListener('webglcontextlost', gone, true); el.addEventListener('webglcontextrestored', back, true);
    return () => { dead = true; el.removeEventListener('webglcontextlost', gone, true); el.removeEventListener('webglcontextrestored', back, true); gl.current?.dispose(); gl.current = null; };
  }, [wait]);

  // keyboard: Space goes to the next project, arrows move by position, Escape lets go
  useEffect(() => {
    const onKey = e => {
      const { L, active, focus, intro } = ref.current;
      const t = e.target;
      if (!active || intro || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '') || t.closest?.('[role="dialog"],dialog'))) return;
      const go1 = i => labels.current[SCENES[i].id]?.focus({ preventScroll: true, focusVisible: true });
      const cur = document.activeElement?.closest?.('.rh-lab')?.dataset.id;
      const i = SCENES.findIndex(s => s.id === (cur || focus));
      if (e.key === 'Escape' && focus) { document.activeElement?.blur?.(); hold(null); return; }
      if (e.key === ' ') {
        if (e.repeat || /^(BUTTON|SUMMARY)$/.test(t?.tagName || '')) return;
        e.preventDefault(); go1((i + 1) % SCENES.length); return;
      }
      if (!/^Arrow/.test(e.key)) return;
      if (!cur) { if (document.activeElement === document.body) { e.preventDefault(); go1(0); } return; }
      e.preventDefault();
      const at = j => { const r = L.items[j].rest.art; return [r.x + r.w / 2, r.y + r.h / 2]; };
      const p0 = at(i), dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
      let best = -1, bs = Infinity;
      SCENES.forEach((s, j) => {
        if (j === i) return;
        const [x, y] = at(j), dx = x - p0[0], dy = y - p0[1], along = dx * dir[0] + dy * dir[1];
        if (along <= 24) return;
        const score = along + Math.abs(dx * dir[1] - dy * dir[0]) * 2.2;
        if (score < bs) { bs = score; best = j; }
      });
      go1(best >= 0 ? best : (i + (dir[0] + dir[1] > 0 ? 1 : SCENES.length - 1)) % SCENES.length);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const nav = (e, hash) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); go(hash, e.currentTarget);
  };
  const enter = id => e => { if (e.pointerType === 'mouse') hold(id); };
  const leave = e => { if (e.pointerType === 'mouse') release(); };

  const nm = L.name;
  return html`<section ref=${root} className=${'r-home tone-dark is-' + L.mode + (focus ? ' has-focus' : '') + (live ? ' is-live' : '')} aria-labelledby="rh-name">
    <div className="rh-stage" ref=${host} aria-hidden="true"></div>
    ${!live && html`<${Still} L=${L} focus=${focus} />`}

    <${Motes} className="rh-air" kind=${focus || 'chips'} amount=${0.7} on=${!intro || near} />

    <h1 id="rh-name" className="rh-name" style=${{ left: nm.cx + 'px', top: nm.cy + 'px', fontSize: nm.fs.toFixed(1) + 'px' }}>${NAME_TEXT}</h1>
    <p className="rh-sub" style=${{ left: nm.cx + 'px', top: nm.cy + nm.fs * 0.6 + 4 + 'px', maxWidth: nm.max + 'px' }}>Currently designing sites, apps and posts for ACM‑VIT at VIT Vellore</p>

    <div className="rh-hits" aria-hidden="true">
      ${SCENES.map((s, i) => { const it = L.items[i].rest;
        return html`<div key=${s.id} className="rh-hit" data-id=${s.id} style=${box(union(bounds(fan(s, it.art)), it.label))} onPointerEnter=${enter(s.id)} onPointerLeave=${leave}
            onClick=${e => go('work-' + s.id, e.currentTarget)}></div>`; })}
    </div>

    <nav className="rh-nav" aria-label="Projects">
      <ul className="rh-projects">
        ${SCENES.map((s, i) => html`<li key=${s.id}><a className=${'rh-lab' + (focus === s.id ? ' is-on' : '')} data-id=${s.id} href=${'#work-' + s.id}
            ref=${el => { labels.current[s.id] = el; }} style=${box(L.items[i].rest.label)}
            onClick=${e => nav(e, 'work-' + s.id)} onPointerEnter=${enter(s.id)} onPointerLeave=${leave}
            onFocus=${e => { if (e.currentTarget.matches(':focus-visible')) hold(s.id); }} onBlur=${release}>
          <span>${s.nav}</span>
        </a></li>`)}
      </ul>
    </nav>
  </section>`;
}
