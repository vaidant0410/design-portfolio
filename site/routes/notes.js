// Notes (#notes): how the site is made. The twenty tools and where each one runs, the gradient gallery,
// colour tokens, type, the ten design rules running live, motion principles, a p5 halftone portrait
// and, to finish, my name drawn in p5 particles. Sand page with a cobalt accent.
import { html, useState, useEffect, useRef, ensureCss } from '../core.js';
import { TOOLS, EFFECTS, EFFECTS_REEL, RULES, PRINCIPLES, TOKENS, TOKEN_NOTE, SCHEMES, PLACE } from './notes/data.js';
import { Riso, Place, SwapIcon, useCopy, usePendingAnchor } from './notes/common.js';
import { Slide, TabsRoot, TabsList, TabsTrigger, TabsContent } from './notes/ui.js';
import { GradientField, cssFor, generatorOf } from './notes/grad.js';
import { Gallery } from './notes/gallery.js';
import { DEMOS } from './notes/rules.js';
import { Halftone } from './notes/halftone.js';
import { NameSketch } from './notes/namesketch.js';
import { useGrid, GridOverlay } from './notes/grid.js';
import { oklchToHex, cssVar } from './notes/color.js';

ensureCss('notes.css');

const Section = ({ id, title, children, className = '' }) => html`<section id=${'nt-' + id} className=${'nt-sec ' + className} aria-labelledby=${'nt-h-' + id}>
  <${Riso} as="h2" text=${title} id=${'nt-h-' + id} />
  <div className="nt-body">${children}</div>
</section>`;

function Hero({ grid }) {
  const [done, copy] = useCopy();
  return html`<header id="nt-top" className="nt-head">
    <${Riso} as="h1" text="Notes" />
    <div className="nt-head-r">
      <p className="nt-lede">How this site is built: the twenty tools behind it, the gradients, the colour and type, and the ten rules I hold every interface to. Everything below is running, so you can push on it instead of taking my word for it.</p>
      <div className="nt-tools">
        <button type="button" ref=${grid.btn} className="nt-tog nt-gridbtn" aria-pressed=${grid.on} onClick=${e => grid.toggle(e.currentTarget)}>
          <span>${grid.on ? 'Hide the grid' : 'Show the grid'}</span><kbd>G</kbd>
        </button>
      </div>
    </div>
    <div className="nt-field">
      <${GradientField} preset="notes" interactive=${true} />
    </div>
    <div className="nt-field-cap">
      <p>This page\u2019s gradient field, painted live in WebGL2 with the ${generatorOf('notes')} generator after getgradients.com. Move your pointer over it and the field bends.</p>
      <button type="button" className="nt-tog" onClick=${() => copy(cssFor('notes'), 'hero', 'Copied the CSS for this page\u2019s gradient')}>
        <${SwapIcon} on=${done === 'hero'} weight=${550} size=${18} /><span>${done === 'hero' ? 'Copied' : 'Copy CSS'}</span>
      </button>
    </div>
  </header>`;
}

function Made() {
  return html`<${Section} id="made" title="How it\u2019s made">
    <p className="nt-p1">A reel I saved lists twenty tools that make a website look crafted instead of generated. This site uses all twenty. Each one loads only on the page that needs it, and only once that part comes near the screen, so the first paint stays fast. Here is what each one does and where to find it.</p>
    <ol className="nt-made">
      ${TOOLS.map(x => html`<li key=${x.n} className="nt-tool">
        <h3 className="nt-tool-n" translate="no">${x.n}</h3>
        <p className="nt-tool-k">${x.kind}</p>
        <p className="nt-tool-t">${x.t}</p>
        <div className="nt-tool-u">
          ${x.use.map(([l, t]) => html`<${Place} key=${t + l} target=${t} label=${l} />`)}
          <a className="nt-ext" href=${x.url} target="_blank" rel="noopener">${x.url.replace(/^https:\/\/(www\.)?/, '').replace(/\/.*$/, '')}</a>
        </div>
      </li>`)}
    </ol>
    <p className="nt-p1">A second reel, <a href=${EFFECTS_REEL.url} target="_blank" rel="noopener">${EFFECTS_REEL.n}</a> by ${EFFECTS_REEL.by}, shows ten effects. Each one is built into the site from my own pictures, type and palettes. Here is where to find each.</p>
    <ol className="nt-made nt-fx" aria-label="The ten effects">
      ${EFFECTS.map(x => html`<li key=${x.n} className="nt-tool">
        <h3 className="nt-tool-n">${x.n}</h3>
        <p className="nt-tool-k">${x.where}</p>
        <p className="nt-tool-t">${x.t}</p>
        <div className="nt-tool-u">${x.use.map(([l, t]) => html`<${Place} key=${t + l} target=${t} label=${l} />`)}</div>
      </li>`)}
    </ol>
  <//>`;
}

function Gradients() {
  return html`<${Section} id="gradients" title="Gradients">
    <p className="nt-p1">Every page has a bold gradient field. They come from my own engine in raw WebGL2: one shared context paints every gradient on screen, colours mix in OKLab, and a gradient rests once it leaves the screen. The generators follow <a href="https://getgradients.com" target="_blank" rel="noopener">getgradients.com</a> by Gr8r Studio: silk, domain warping, mesh, soft bezier, fluted columns, aurora, dither and nebula. Tap one to copy a CSS version of it, blended in oklch.</p>
    <${Gallery} />
  <//>`;
}

function Colour() {
  const [done, copy] = useCopy();
  const [vals, setVals] = useState([]);
  useEffect(() => { setVals(TOKENS.map(t => [t, cssVar(t)])); }, []);
  return html`<${Section} id="colour" title="Colour">
    <p className="nt-p1">Every colour on the site is a token written in OKLCH. This list reads the site-wide ones straight from the stylesheet, so it can\u2019t drift from what you see on the dark pages. Tap one to copy it.</p>
    <ul className="nt-sws">
      ${vals.map(([t, v]) => html`<li key=${t}>
        <button type="button" className="nt-sw" onClick=${() => copy(v, t, `Copied ${t}`)} aria-label=${`Copy ${t}, ${v}`}>
          <span className="nt-chip" style=${{ background: v || `var(${t})` }}></span>
          <span className="nt-swn"><span>${TOKEN_NOTE[t]}</span><${SwapIcon} on=${done === t} weight=${600} size=${14} /></span>
          <code className="nt-mono">${t}</code>
          <code className="nt-mono nt-dim">${v || 'not set'}</code>
          <code className="nt-mono nt-dim">${oklchToHex(v)}</code>
        </button>
      </li>`)}
    </ul>
    <div className="nt-wc">
      <h3>Warm page, cool accent</h3>
      <p className="nt-p1">I took this rule from a <a href="https://www.instagram.com/reel/DfzqwB3y0vS/" target="_blank" rel="noopener">reel by @charles.unemployed</a>: a warm page takes a cool accent, and a cool page takes a warm one. Notes and References are painted with it. Each band is that page\u2019s ground, type and accent.</p>
      <ul className="nt-wcs">
        ${SCHEMES.map(c => html`<li key=${c.id} className="nt-wcb" style=${{ '--wbg': c.bg, '--wfg': c.fg, '--wacc': c.acc }}>
          <div><p className="nt-wcn" translate="no">${c.n}</p><p className="nt-wcd"><span className="nt-wck" aria-hidden="true"></span><span>${c.d}</span></p></div>
          <dl className="nt-wcv">
            ${[['Page', c.bg], ['Type', c.fg], ['Accent', c.acc]].map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd className=${k === 'Accent' ? 'is-acc' : ''}>${v} ${oklchToHex(v)}</dd></div>`)}
          </dl>
          ${c.id === 'notes' ? null : html`<${Place} target=${c.id} label=${'See it on ' + PLACE[c.id]} className="nt-go nt-wcgo" />`}
        </li>`)}
      </ul>
    </div>
  <//>`;
}

function Type() {
  const [w, setW] = useState(88), [g, setG] = useState(650);
  const spec = useRef(null);
  const [m, setM] = useState({});
  useEffect(() => {
    const el = spec.current; if (!el) return;
    const read = () => { const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight), ls = parseFloat(cs.letterSpacing) || 0;
      setM({ size: Math.round(fs) + 'px', lh: isFinite(lh) ? `${Math.round(lh)}px, ${(lh / fs).toFixed(2)}` : 'normal', ls: `${(ls / fs * 100).toFixed(1)}%, ${ls.toFixed(1)}px` }); };
    read();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : null; ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  return html`<${Section} id="type" title="Type">
    <p className="nt-p1">One family, Archivo by Omnibus-Type, with two axes. Width runs from 62 to 125 and weight from 100 to 900. Condensed for headings, wide for small labels.</p>
    <p ref=${spec} className="nt-spec" translate="no" style=${{ '--w': w, '--g': g }}>Vaidant Tyagi</p>
    <div className="nt-ctl2">
      <${Slide} label="Width" value=${w} min=${62} max=${125} step=${1} onValueChange=${setW} />
      <${Slide} label="Weight" value=${g} min=${100} max=${900} step=${1} onValueChange=${setG} />
    </div>
    <${TabsRoot} defaultValue="widths" className="nt-tabsw">
      <${TabsList} aria-label="Type views">
        <${TabsTrigger} value="widths">Widths<//>
        <${TabsTrigger} value="weights">Weights<//>
        <${TabsTrigger} value="inspect">Inspect<//>
      <//>
      <${TabsContent} value="widths">
        <ul className="nt-wf">${[62, 75, 88, 100, 112, 125].map(x => html`<li key=${x}><span className="nt-wft" style=${{ '--w': x, '--g': g }} translate="no">Vaidant</span><code className="nt-mono nt-dim">wdth ${x}</code></li>`)}</ul>
      <//>
      <${TabsContent} value="weights">
        <ul className="nt-wf">${[100, 300, 500, 700, 900].map(x => html`<li key=${x}><span className="nt-wft" style=${{ '--w': w, '--g': x }} translate="no">Vaidant</span><code className="nt-mono nt-dim">wght ${x}</code></li>`)}</ul>
      <//>
      <${TabsContent} value="inspect">
        <dl className="nt-insp" aria-label="Inspect">
          <div><dt>Font</dt><dd className="nt-mono">Archivo</dd></div>
          <div><dt>Weight</dt><dd className="nt-mono">${g}</dd></div>
          <div><dt>Width</dt><dd className="nt-mono">${w}</dd></div>
          <div><dt>Size</dt><dd className="nt-mono">${m.size || ''}</dd></div>
          <div><dt>Line height</dt><dd className="nt-mono">${m.lh || ''}</dd></div>
          <div><dt>Letter spacing</dt><dd className="nt-mono">${m.ls || ''}</dd></div>
        </dl>
      <//>
    <//>
  <//>`;
}

function Rules() {
  return html`<${Section} id="rules" title="Rules">
    <p className="nt-p1">Ten rules I follow in every interface I build. Each comes with a small working copy.</p>
    <ul className="nt-rules">
      ${RULES.map(r => { const D = DEMOS[r.id]; return html`<li key=${r.id} className="nt-rule">
        <div className="nt-rt"><h3>${r.n}</h3><p>${r.t}</p></div>
        <${D} />
      </li>`; })}
    </ul>
  <//>`;
}

function Motion() {
  return html`<${Section} id="motion" title="Motion">
    <p className="nt-p1">Principles from two reels I keep going back to, and where each one happens on the site.</p>
    <ul className="nt-prs">
      ${PRINCIPLES.map(x => html`<li key=${x.n}><h3>${x.n}</h3><p>${x.t}</p><${Place} target=${x.go} label=${'See it on ' + (PLACE[x.go.split(':')[0]] || 'this page')} /></li>`)}
    </ul>
  <//>`;
}

function HalftoneSec() {
  return html`<${Section} id="halftone" title="Halftone">
    <p className="nt-p1">My portrait, printed again as two screens of ink on sand paper, the way a risograph lays down one colour per pass. Pink takes the midtones and blue only the highlights, so where both land you get violet. Drag the sliders to change the dots, turn the screens and slip the blue pass out of line. Move over the print and the dots swell where you point.</p>
    <${Halftone} />
  <//>`;
}

function Finale() {
  return html`<section id="nt-name" className="nt-fin" aria-labelledby="nt-h-name">
    <div className="nt-fin-t">
      <${Riso} as="h2" text="My name, in particles" id="nt-h-name" />
      <p className="nt-p1">Every particle sits on a point inside the letters of my name, set in Archivo underneath. Change the weight or the width and they travel to the new letterforms. Push through them with your pointer and they spring back.</p>
    </div>
    <${NameSketch} />
  </section>`;
}

export default function Route() {
  const grid = useGrid();
  usePendingAnchor('notes');
  // The page is light: tell the shell, so the status bar can switch its ink while Notes is open.
  useEffect(() => { const d = document.documentElement; d.dataset.routeTone = 'light'; return () => { if (d.dataset.routeTone === 'light') delete d.dataset.routeTone; }; }, []);
  return html`<main className="r-notes">
    <${GridOverlay} on=${grid.on} />
    <div className="nt-wrap">
      <${Hero} grid=${grid} />
      <${Made} />
      <${Gradients} />
      <${Colour} />
      <${Type} />
      <${Rules} />
      <${Motion} />
      <${HalftoneSec} />
    </div>
    <${Finale} />
  </main>`;
}
