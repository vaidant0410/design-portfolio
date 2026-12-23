// About (#about): his ID card on a lanyard, hanging in front of a getgradients-style fluted glass field;
// the text about him beside it; the plinth footer as the finale. The card (about/badge.js, on lib/stage.js) loads only once
// this route mounts and is disposed on unmount.
import { html, useRef, useEffect, useState, useMemo, go, ensureCss, RM, useRouteCtx } from '../core.js';
import { Button } from '../ui/button.js';
import { Field, useScroller } from './about/kit.js';
import { Footer } from './about/footer.js';
import { Elastic } from './about/elastic.js';
import { More } from './about/more.js';
import { useSquircle } from './work/feel.js';

ensureCss('about.css');

// getgradients.com "Molten Glass" (Columns, 16 columns, refraction .95), stops converted to OKLCH
const MOLTEN = ['oklch(0.14 0.038 353)', 'oklch(0.34 0.124 21)', 'oklch(0.6 0.211 28)', 'oklch(0.75 0.167 51)', 'oklch(0.92 0.071 79)'];
// "Violet Sheets" (Glass Sheets), for the finale's backdrop
const VIOLET = ['oklch(0.21 0.089 290)', 'oklch(0.31 0.139 290)', 'oklch(0.44 0.19 292)', 'oklch(0.6 0.184 295)', 'oklch(0.76 0.118 298)', 'oklch(0.89 0.054 299)', 'oklch(0.97 0.019 302)'];
const MOLTEN_CSS = `linear-gradient(in oklch 100deg, ${MOLTEN[0]}, ${MOLTEN[1]} 30%, ${MOLTEN[2]} 55%, ${MOLTEN[3]} 78%, ${MOLTEN[4]})`;
const VIOLET_CSS = `linear-gradient(in oklch 160deg, ${VIOLET[0]}, ${VIOLET[2]} 45%, ${VIOLET[4]} 80%, ${VIOLET[6]})`;

const nav = h => e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return; e.preventDefault(); go(h, e.currentTarget); };
const W = (id, txt) => html`<a href=${'#work-' + id} onClick=${nav('work-' + id)}>${txt}</a>`;

export default function About() {
  const root = useRef(null), stage = useRef(null), panel = useRef(null);
  useSquircle(panel, 28); // continuous corners where CSS corner-shape is missing
  const scroller = useScroller(root);
  const ctx = useRouteCtx?.() || {};
  const [state, setState] = useState('loading');
  const badge = useRef(null);

  useEffect(() => {
    if (!scroller) return;
    let dead = false;
    import('./about/badge.js').then(({ mountBadge }) => {
      if (dead || !stage.current) return;
      badge.current = mountBadge(stage.current, { onState: setState, scroller });
    }).catch(() => setState('flat'));
    return () => { dead = true; badge.current?.dispose(); badge.current = null; };
  }, [scroller]);
  useEffect(() => { badge.current?.setActive?.(ctx.active !== false); }, [ctx.active]);

  return html`<div className="r-about" ref=${root}>
    <section className="ab-hero">
      <div className="ab-left">
        <div className="ab-panel" ref=${panel}>
          <${Field} colors=${MOLTEN} kind="columns" params=${{ columns: 16, refraction: 0.95 }} fallback=${MOLTEN_CSS} grain=${0.08} />
          <div className=${'ab-stage is-' + state} ref=${stage} tabIndex="0" role="img"
            aria-label="Vaidant Tyagi's ACM-VIT design team ID card on a lanyard. Design and product, VIT Vellore. Press Enter to turn it over.">
          </div>
        </div>
        <p className="ab-hint" aria-hidden="true">
          <span className="ab-hf">Drag the card and flick it sideways. Click it to turn it over.</span>
          <span className="ab-ht">Swipe across the card to swing it. Tap it to turn it over.</span>
        </p>
      </div>
      <div className="ab-text">
        <${Elastic} text="Hi, I’m Vaidant. I design for ACM‑VIT." base=${{ wdth: 74, wght: 820 }} />
        <p>I study computer science at VIT Vellore, and I’m on the design team at ACM‑VIT, the ACM student chapter there. For the chapter I design websites, apps and Instagram posts.</p>
        <p>So far that’s the RSVP site and every post and story for ${W('c2c', 'Code2Create')}, and every post, story and both reels for ${W('zod', 'z0d1ak CTF')}. On the ${W('ocs', 'OCS')} application site I designed the home and landing pages, and the whole ${W('ocsd', 'Design domain')}.</p>
        <p>I also designed screens and the look of the ${W('acm', 'ACM Connect')} app, the event site for ${W('dsp', 'DSP 2026')}, and every post in the ${W('logs', 'LOGS')} blog series.</p>
        <p>Outside design I work on web development, machine learning and hardware. I’m looking for a design or product internship.</p>
        <div className="ab-acts">
          <${Button} asChild variant="outline" size="lg"><a href="#work" onClick=${nav('work')}>See the work</a><//>
          <${Button} asChild variant="gold" size="lg"><a href="#contact" onClick=${nav('contact')}>Get in touch</a><//>
        </div>
      </div>
    </section>
    <${More} />
    <${Footer} grad=${{ colors: VIOLET, kind: 'silk', params: { folds: 1.5, foldAngle: 26, sheen: 0.3 }, fallback: VIOLET_CSS }} />
  </div>`;
}
