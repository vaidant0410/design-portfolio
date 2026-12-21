// Gradient gallery: every preset in lib/gradients.js, rendered live by lib/gradient.js, in tabs by where it
// came from. Tap a gradient to copy its CSS (gradientCss, blended in oklch).
import { html } from '../../core.js';
import { LIST, GradientField, cssFor, HAS_ENGINE } from './grad.js';
import { SwapIcon, useCopy } from './common.js';
import { TabsRoot, TabsList, TabsTrigger, TabsContent } from './ui.js';

const GROUPS = [
  ['getgradients.com', 'From getgradients.com'],
  ['Original', 'Mine'],
  ['Project', 'Projects'],
  ['Route', 'Pages'],
];

function Tile({ g, big, done, copy }) {
  return html`<li className=${'nt-gt' + (big ? ' is-big' : '')}>
    <button type="button" className="nt-gt-b" onClick=${() => copy(cssFor(g.id), g.id, `Copied the CSS for ${g.name}`)} aria-label=${`${g.name}, ${g.generator}. Copy its CSS`}>
      <span className="nt-gt-f"><${GradientField} preset=${g.id} /></span>
      <span className="nt-gt-cap">
        <span className="nt-gt-t"><span className="nt-gt-n">${g.name}</span><span className="nt-gt-k">${g.generator}</span></span>
        <span className="nt-gt-c"><${SwapIcon} on=${done === g.id} weight=${550} size=${18} /><span>${done === g.id ? 'Copied' : 'Copy CSS'}</span></span>
      </span>
    </button>
  </li>`;
}

export function Gallery() {
  const [done, copy] = useCopy();
  const groups = GROUPS.map(([id, label]) => [id, label, LIST.filter(g => (g.group || 'Original') === id)]).filter(x => x[2].length);
  const rest = LIST.filter(g => !GROUPS.some(([id]) => id === (g.group || 'Original')));
  if (rest.length) groups.push(['other', 'Others', rest]);
  return html`<div className="nt-gal">
    <${TabsRoot} defaultValue=${groups[0]?.[0]}>
      <div className="nt-gal-tabs nt-rail-x">
        <${TabsList} aria-label="Gradient groups">
          ${groups.map(([id, label, list]) => html`<${TabsTrigger} key=${id} value=${id} className="nt-ttrig">${label}<span className="nt-tcount">${list.length}</span><//>`)}
        <//>
      </div>
      ${groups.map(([id, , list]) => html`<${TabsContent} key=${id} value=${id}>
        <ul className="nt-gal-grid">${list.map((g, i) => html`<${Tile} key=${g.id} g=${g} big=${i === 0} done=${done} copy=${copy} />`)}</ul>
      <//>`)}
    <//>
    ${HAS_ENGINE ? null : html`<p className="nt-small nt-dim">The live engine didn\u2019t load here, so these are the same colours as plain CSS gradients in oklch.</p>`}
  </div>`;
}
