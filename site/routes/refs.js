// References (#refs): everything I learned from while making the site. Reels, the twenty tools from the
// newest reel, sites, crafts and tools, each with where it shows up here. Bottle green with a vermilion accent.
import { html, useState, useEffect, useRef, motion, AnimatePresence, RM, ensureCss } from '../core.js';
import { REFS, KINDS, BY_LABEL, TOOLS } from './notes/data.js';
import { Riso, Place, Marquee, SwapIcon, useCopy, usePendingAnchor } from './notes/common.js';
import { ToggleGroupRoot, ToggleItem } from './notes/ui.js';
import { GradientField, cssFor, generatorOf } from './notes/grad.js';

ensureCss('notes.css');

const host = u => u.replace(/^https:\/\/(www\.)?/, '').replace(/\/.*$/, '');
const count = k => (k === 'all' ? REFS.length : REFS.filter(r => r.k === k).length);
const NEWEST = REFS.find(r => r.url === 'https://www.instagram.com/reel/DhLtWVNxcI8/');

/** Rolling digits: one column of 0-9 per digit, moved to the right row. */
function Roll({ n }) {
  const s = String(n);
  return html`<span className="rf-roll" aria-hidden="true">${[...s].map((d, i) => html`<span key=${s.length - i} className="rf-dg">
    <span style=${{ translate: `0 ${-Number(d) * 10}%` }}>${Array.from({ length: 10 }, (_, k) => html`<b key=${k}>${k}</b>`)}</span>
  </span>`)}</span>`;
}

function Row({ r, onSpecial }) {
  const links = [r.url, r.url2].filter(Boolean);
  return html`<li className="rf-row">
    <h3 className="rf-nm" translate=${r.k === 'lib' || r.k === 'site' ? 'no' : undefined}>
      ${r.url ? html`<a href=${r.url} target="_blank" rel="noopener">${r.n}</a>` : r.n}
    </h3>
    <dl className="rf-meta">
      <div><dt>${BY_LABEL[r.k]}</dt><dd>${r.by}</dd></div>
      ${links.length ? html`<div><dt>Link</dt><dd>${links.map((u, i) => html`<a key=${u} className="rf-ext" href=${u} target="_blank" rel="noopener">${host(u)}${i ? ', earlier copy' : ''}</a>`)}</dd></div>` : null}
    </dl>
    <p className="rf-tt">${r.t}</p>
    <div className="rf-used">
      <span className="rf-lab">${r.mood ? 'Moodboard' : 'Used here'}</span>
      ${r.use.map(([l, t]) => html`<${Place} key=${t + l} target=${t} label=${l} onSpecial=${onSpecial} />`)}
    </div>
  </li>`;
}

export default function Route() {
  const [f, setF] = useState('all');
  const list = useRef(null);
  const [done, copy] = useCopy();
  usePendingAnchor('refs');
  const n = count(f);

  const pick = v => {
    if (!v || v === f) return;
    setF(v);
    // Keep the filter bar where it is: if you were reading further down, jump back to the top of the list.
    requestAnimationFrame(() => { const el = list.current; if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' }); });
  };
  const onSpecial = t => { if (t === '@lib' || t === '@fx') { pick(t.slice(1)); requestAnimationFrame(() => list.current?.scrollIntoView({ block: 'start', behavior: RM ? 'auto' : 'smooth' })); } };
  const groups = KINDS.slice(1).filter(([k]) => f === 'all' || k === f);
  const fade = RM ? {} : { initial: { opacity: 0, filter: 'blur(4px)' }, animate: { opacity: 1, filter: 'blur(0px)' }, exit: { opacity: 0, filter: 'blur(4px)' } };

  return html`<main className="r-refs">
    <div className="nt-wrap">
      <header id="nt-top" className="rf-head">
        <${Riso} as="h1" text="References" />
        <p className="rf-lede">What I learned from while making this site: the reels I saved, the twenty tools and the ten effects from two of them, the sites they pointed to, old crafts, and the tools I work in. Each entry says where it shows up here.</p>
        <p className="rf-count"><${Roll} n=${n} /><span className="rf-cl">${n === 1 ? 'entry' : 'entries'}</span><span className="nt-vh" aria-live="polite">${n} ${n === 1 ? 'entry' : 'entries'}</span></p>
      </header>

      <div className="rf-field">
        <${GradientField} preset="refs" interactive=${true} />
      </div>
      <div className="nt-field-cap rf-field-cap">
        <p>This page\u2019s gradient field, painted live in WebGL2 with the ${generatorOf('refs')} generator after <a href="https://getgradients.com" target="_blank" rel="noopener">getgradients.com</a>. Move your pointer over it and the glass bends.</p>
        <button type="button" className="nt-tog" onClick=${() => copy(cssFor('refs'), 'hero', 'Copied the CSS for this page\u2019s gradient')}>
          <${SwapIcon} on=${done === 'hero'} weight=${550} size=${18} /><span>${done === 'hero' ? 'Copied' : 'Copy CSS'}</span>
        </button>
      </div>
    </div>

    <${Marquee} label="The twenty tools from the reel, and getgradients.com" duration=${70}>
      ${[...TOOLS.map(t => [t.n, t.url]), ['getgradients.com', 'https://getgradients.com']].map(([name, url], i) =>
        html`<a key=${name} className=${'rf-mqi rf-mqi' + (i % 3)} href=${url} target="_blank" rel="noopener" translate="no">${name}</a>`)}
    <//>

    <div className="nt-wrap">
      <div className="rf-filter"><div className="nt-rail-x">
        <${ToggleGroupRoot} type="single" value=${f} onValueChange=${pick} aria-label="Filter references" className="rf-tg">
          ${KINDS.map(([k, l]) => html`<${ToggleItem} key=${k} value=${k} className="rf-fb"><span>${l}</span><span className="rf-fc">${count(k)}</span><//>`)}
        <//>
      </div></div>
      <div ref=${list} className="rf-list">
        <${AnimatePresence} mode="wait" initial=${false}>
          <${motion.div} key=${f} ...${fade} transition=${{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}>
            ${groups.map(([k, l]) => html`<section key=${k} className="rf-grp" aria-labelledby=${'rf-g-' + k}>
              <h2 className="rf-gh" id=${'rf-g-' + k}><${Riso} as="span" text=${l} /><span className="nt-mono nt-dim">${count(k)}</span></h2>
              <ul className="rf-idx">${REFS.filter(r => r.k === k).map(r => html`<${Row} key=${r.n + (r.url || '')} r=${r} onSpecial=${onSpecial} />`)}</ul>
            </section>`)}
          <//>
        <//>
      </div>
    </div>

    <section className="rf-fin" aria-labelledby="rf-fin-h">
      <h2 id="rf-fin-h" className="rf-fin-h"><a href=${NEWEST.url} target="_blank" rel="noopener">${NEWEST.n}</a></h2>
      <div className="rf-fin-r">
        <p>This reel, by ${NEWEST.by}, is the reason this version exists. Every tool it names runs somewhere on the site, and Notes walks through each one.</p>
        <${Place} target="notes:made" label="How it\u2019s made" className="nt-go rf-fin-go" />
      </div>
      <ul className="rf-fin-l" aria-label="The twenty tools">
        ${TOOLS.map(t => html`<li key=${t.n}><a href=${t.url} target="_blank" rel="noopener" translate="no">${t.n}</a></li>`)}
      </ul>
    </section>
  </main>`;
}
