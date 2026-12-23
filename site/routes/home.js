// HOME: his name in the middle, the eight projects around it. Focusing one moves the others out and
// forms its picture in the middle. Positions come from home/layout.js; the DOM here carries the names,
// links, hit areas and a still version of every picture, and home/gl.js (the three.js field) draws over it
// when the machine can.
import { html, useState, useEffect, useLayoutEffect, useRef, useMemo, RM, DATA, img, go, ensureCss, useRouteActive } from '../core.js';
import { layoutHome, NAME_TEXT, NAME_FROM, NAME_TO } from './home/layout.js';
import { VariableProximity } from './home/name.js';

ensureCss('type.css');
ensureCss('home.css');

const PAGES = [['work', 'Work'], ['about', 'About'], ['contact', 'Contact']];
const SCENES = DATA.scenes;
const FALLBACK = 'radial-gradient(120% 90% at 70% 20% in oklch, oklch(0.42 0.16 292), oklch(0.2 0.08 285) 45%, oklch(0.1 0.02 285))';

/* The gradient engine (lib/gradient.js), loaded lazily; until it is there, a CSS gradient in oklch. */
function useGradientLib() {
  const [lib, setLib] = useState(null);
  useEffect(() => {
    let live = true;
    Promise.all([import('../lib/gradient.js'), import('../lib/gradients.js').catch(() => ({}))])
      .then(([g, p]) => { if (live && g.Gradient) setLib({ Gradient: g.Gradient, PRESETS: p.PRESETS || null }); })
      .catch(() => { });
    return () => { live = false; };
  }, []);
  return lib;
}

function GradientField({ lib, focus }) {
  const has = p => !lib?.PRESETS || !!lib.PRESETS[p];
  const [proj, setProj] = useState(null);
  useEffect(() => { if (focus) setProj(focus); }, [focus]);
  if (!lib) return html`<div className="rh-grad" aria-hidden="true"><div className="rh-grad-l" style=${{ background: FALLBACK }}></div></div>`;
  const G = lib.Gradient;
  return html`<div className="rh-grad" aria-hidden="true">
    <div className="rh-grad-l"><${G} preset=${has('home') ? 'home' : undefined} interactive=${true} /></div>
    ${proj && has(proj) ? html`<div className=${'rh-grad-l rh-grad-p' + (focus ? ' on' : '')}><${G} preset=${proj} interactive=${true} /></div>` : null}
  </div>`;
}

const box = r => ({ transform: `translate3d(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px,0)`, width: r.w.toFixed(1) + 'px', height: r.h.toFixed(1) + 'px' });
function union(...rs) {
  const x = Math.min(...rs.map(r => r.x)), y = Math.min(...rs.map(r => r.y));
  return { x, y, w: Math.max(...rs.map(r => r.x + r.w)) - x, h: Math.max(...rs.map(r => r.y + r.h)) - y };
}
const measure = () => ({ w: innerWidth, h: innerHeight, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, f: 0 });

export default function Route() {
  const root = useRef(null), host = useRef(null), gl = useRef(null), labels = useRef({}), pic = useRef(null);
  const [size, setSize] = useState(measure);
  const [focus, setFocus] = useState(null);
  const [shown, setShown] = useState(null); // the last focused project, kept while its picture fades out
  const [live, setLive] = useState(false);  // the three.js field is drawing
  const lib = useGradientLib();
  const active = useRouteActive();
  const L = useMemo(() => layoutHome(size.w, size.h, size.rem), [size.w, size.h, size.rem, size.f]);
  const ref = useRef({}); ref.current = { L, focus, active };
  const timer = useRef(0), ptype = useRef('mouse'), down = useRef(null);

  const hold = id => { clearTimeout(timer.current); if (id !== undefined) setFocus(id); };
  const release = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { if (!document.activeElement?.matches?.('.rh-lab:focus-visible')) setFocus(null); }, 280);
  };
  useEffect(() => { if (focus) setShown(focus); gl.current?.set(ref.current); }, [focus, active, L]);
  useEffect(() => { if (!active) hold(null); }, [active]);

  useLayoutEffect(() => {
    const el = root.current;
    const ro = new ResizeObserver(() => setSize(s => {
      const n = { ...measure(), w: el.clientWidth, h: el.clientHeight, f: s.f };
      return n.w && n.h && (n.w !== s.w || n.h !== s.h || n.rem !== s.rem) ? n : s;
    }));
    ro.observe(el);
    document.fonts?.load?.(`${NAME_FROM.wght} 100px Archivo`).then(() => setSize(s => ({ ...s, f: s.f + 1 })), () => { });
    return () => { ro.disconnect(); clearTimeout(timer.current); };
  }, []);

  // the three.js field; without it (no engine yet, tier 0, no WebGL2) the still version below stays
  useEffect(() => {
    let dead = false;
    import('./home/gl.js').then(m => m.mountField(host.current, { root: root.current, onLive: v => !dead && setLive(v) }))
      .then(f => { if (dead) f?.dispose(); else if (f) { gl.current = f; f.set(ref.current); } })
      .catch(e => console.warn('home field:', e?.message || e));
    return () => { dead = true; gl.current?.dispose(); gl.current = null; };
  }, []);

  // keyboard: Space goes to the next project, arrows move by position, Escape puts the picture away
  useEffect(() => {
    const onKey = e => {
      const { L, active, focus } = ref.current;
      const t = e.target;
      if (!active || e.metaKey || e.ctrlKey || e.altKey) return;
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
      const at = j => { const r = L.items[j].rest.label; return [r.x + r.w / 2, r.y]; };
      const p0 = at(i), dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
      let best = -1, bs = Infinity;
      SCENES.forEach((s, j) => {
        if (j === i) return;
        const [x, y] = at(j), dx = x - p0[0], dy = y - p0[1], along = dx * dir[0] + dy * dir[1];
        if (along <= 4) return;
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
  // hover focuses with a mouse on wide screens; on narrow ones the names move when focused, so it waits for a tap
  const enter = id => e => { if (e.pointerType === 'mouse' && L.mode === 'columns') hold(id); };
  const leave = e => { if (e.pointerType === 'mouse' && L.mode === 'columns') release(); };
  const dragged = e => down.current && Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) > 8;
  const onHit = id => e => {
    if (dragged(e)) return;
    if (ptype.current !== 'mouse' && ref.current.focus !== id) { hold(id); return; }
    go('work-' + id, e.currentTarget);
  };
  const onDown = e => {
    ptype.current = e.pointerType || 'mouse'; down.current = [e.clientX, e.clientY];
    if (focus && !e.target.closest?.('.rh-hit,.rh-pic,a')) hold(null);
  };

  const at = i => focus ? L.items[i].focus : L.items[i].rest;
  const nm = L.name, subTop = nm.cy + nm.fs * 0.5 + (L.mode === 'stack' ? 4 : 12);
  const shownScene = SCENES.find(s => s.id === shown);
  const picKey = shownScene?.key, picW = picKey && DATA.works[picKey];
  const picBox = picW && (() => { const ar = picW.w / picW.h2, w = Math.min(L.pic.w, L.pic.h * ar), h = w / ar; return { x: L.pic.x + (L.pic.w - w) / 2, y: L.pic.y + (L.pic.h - h) / 2, w, h }; })();

  return html`<section ref=${root} className=${'r-home tone-dark is-' + L.mode + (focus ? ' has-focus' : '') + (live ? ' is-live' : focus ? ' is-pic' : '')}
      aria-labelledby="rh-name" onPointerDown=${onDown} style=${{ '--lab': L.labelPx.toFixed(1) + 'px' }}>
    ${active ? html`<${GradientField} lib=${lib} focus=${focus} />` : null}
    <div className="rh-stage" ref=${host} aria-hidden="true"></div>

    ${!live && html`<div className="rh-still" aria-hidden="true">
      ${SCENES.map((s, i) => { const a = at(i).art; return html`<div key=${s.id} className=${'rh-art' + (focus === s.id ? ' is-on' : '')} style=${a.h ? box(a) : { ...box(L.items[i].rest.art), opacity: 0 }}>
        ${s.order.slice(0, 3).map((k, j, all) => html`<img key=${k} src=${img(k)} alt="" decoding="async" draggable="false" style=${{ '--n': j - (all.length - 1) / 2 }} />`)}
      </div>`; })}
    </div>`}

    <h1 className="rh-name" style=${{ left: nm.cx + 'px', top: nm.cy + 'px', fontSize: nm.fs.toFixed(1) + 'px' }}>
      <${VariableProximity} id="rh-name" text=${NAME_TEXT} from=${NAME_FROM} to=${NAME_TO} radius=${L.mode === 'stack' ? 110 : 170} falloff="gaussian" />
    </h1>
    <p className="rh-sub" style=${{ left: nm.cx + 'px', top: subTop + 'px', maxWidth: Math.min(nm.max, 640) + 'px' }}>I design sites, apps and posts for ACM‑VIT at VIT Vellore.</p>

    <div className="rh-hits" aria-hidden="true">
      ${SCENES.map((s, i) => { const it = L.items[i], r = L.mode === 'columns' ? union(it.rest.art, it.rest.label, it.focus.art, it.focus.label) : union(it.rest.art, it.rest.label);
        return html`<div key=${s.id} className="rh-hit" data-id=${s.id} style=${box(r)} onPointerEnter=${enter(s.id)} onPointerLeave=${leave} onClick=${onHit(s.id)}></div>`; })}
    </div>
    ${picBox && html`<div ref=${pic} className=${'rh-pic' + (focus ? ' on' : '')} style=${box(picBox)} aria-hidden="true"
        onPointerEnter=${e => { if (e.pointerType === 'mouse') hold(); }} onPointerLeave=${leave}
        onClick=${e => { if (focus && !dragged(e)) go('work-' + focus, e.currentTarget); }}>
      <img key=${picKey} src=${img(picKey)} alt="" decoding="async" draggable="false" />
    </div>`}

    <nav className="rh-nav" aria-label="Home">
      <ul className="rh-pages" style=${box(L.nav)}>
        ${PAGES.map(([hash, t]) => html`<li key=${hash}><a className=${'rh-pg' + (hash === 'contact' ? ' is-gold' : '')} href=${'#' + hash} onClick=${e => nav(e, hash)}>${t}</a></li>`)}
      </ul>
      <ul className="rh-projects" aria-label="Projects">
        ${SCENES.map((s, i) => { const r = at(i).label;
          return html`<li key=${s.id}><a className=${'rh-lab' + (focus === s.id ? ' is-on' : focus ? ' is-dim' : '')} data-id=${s.id} href=${'#work-' + s.id}
              ref=${el => { labels.current[s.id] = el; }} style=${{ '--c': s.pal[2], transform: `translate3d(${(r.x + r.w / 2).toFixed(1)}px,${r.y.toFixed(1)}px,0) translateX(-50%)`, height: r.h + 'px' }}
              onClick=${e => nav(e, 'work-' + s.id)} onPointerEnter=${enter(s.id)} onPointerLeave=${leave}
              onFocus=${e => { if (e.currentTarget.matches(':focus-visible')) hold(s.id); }} onBlur=${release}>
            <span>${s.nav}</span>
          </a></li>`; })}
      </ul>
    </nav>
    ${L.hint ? html`<p className="rh-hint" style=${box(L.hint)}>Space goes to the next project.${live && !RM ? ' Drag to tilt.' : ''}</p>` : null}
  </section>`;
}
