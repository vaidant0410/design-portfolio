// About (#about): his ID card on a lanyard, hanging in front of a getgradients-style fluted glass field;
// the text beside it, then the portrait and the typeface. A click on the card turns it to a big QR code for LinkedIn. The card (about/badge.js, on lib/stage.js) loads only once
// this route mounts and is disposed on unmount.
import { html, useRef, useEffect, useState, go, CONTACT, ensureCss, RM, useRouteCtx } from '../core.js';
import { Button } from '../ui/button.js';
import { Field, useScroller } from './about/kit.js';
import { Elastic } from './about/elastic.js';
import { More } from './about/more.js';
import { useSquircle } from './work/feel.js';

ensureCss('about.css');

// getgradients.com "Molten Glass" (Columns, 16 columns, refraction .95), stops converted to OKLCH
const MOLTEN = ['oklch(0.14 0.038 353)', 'oklch(0.34 0.124 21)', 'oklch(0.6 0.211 28)', 'oklch(0.75 0.167 51)', 'oklch(0.92 0.071 79)'];
const MOLTEN_CSS = `linear-gradient(in oklch 100deg, ${MOLTEN[0]}, ${MOLTEN[1]} 30%, ${MOLTEN[2]} 55%, ${MOLTEN[3]} 78%, ${MOLTEN[4]})`;

const nav = h => e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return; e.preventDefault(); go(h, e.currentTarget); };
const W = (id, txt) => html`<a href=${'#work-' + id} onClick=${nav('work-' + id)}>${txt}</a>`;

export default function About() {
  const root = useRef(null), stage = useRef(null), panel = useRef(null);
  useSquircle(panel, 28); // continuous corners where CSS corner-shape is missing
  const scroller = useScroller(root);
  const ctx = useRouteCtx?.() || {};
  const [state, setState] = useState('loading'), [back, setBack] = useState(false);
  const badge = useRef(null);

  useEffect(() => {
    if (!scroller) return;
    let dead = false;
    import('./about/badge.js').then(({ mountBadge }) => {
      if (dead || !stage.current) return;
      badge.current = mountBadge(stage.current, { onState: setState, onFlip: setBack, scroller });
    }).catch(() => setState('flat'));
    return () => { dead = true; badge.current?.dispose(); badge.current = null; };
  }, [scroller]);
  useEffect(() => { badge.current?.setActive?.(ctx.active !== false); }, [ctx.active]);

  return html`<div className="r-about" ref=${root}>
    <section className="ab-hero">
      <div className="ab-left">
        <div className="ab-panel" ref=${panel}>
          <${Field} colors=${MOLTEN} kind="columns" params=${{ columns: 16, refraction: 0.95 }} fallback=${MOLTEN_CSS} grain=${0.08} />
          <div className=${'ab-stage is-' + state} ref=${stage} tabIndex="0" role="button" aria-pressed=${back}
            aria-label="Vaidant Tyagi's ACM-VIT design team ID card on a lanyard. Design and product, VIT Vellore. Press Enter to show a QR code for LinkedIn.">
          </div>
        </div>
        ${back ? html`<p className="ab-hint is-back" aria-live="polite">Scan it with a phone camera, or <a href=${CONTACT.linkedin} target="_blank" rel="noopener">open LinkedIn</a>.</p>`
          : html`<p className="ab-hint" aria-hidden="true">
          <span className="ab-hf">Click the card for a QR code. Drag it and flick it sideways.</span>
          <span className="ab-ht">Tap the card for a QR code. Swipe across it to swing it.</span>
        </p>`}
      </div>
      <div className="ab-text">
        <${Elastic} text="Vaidant Tyagi designs for ACM‑VIT." base=${{ wdth: 74, wght: 820 }} />
        <p>Vaidant studies computer science at VIT Vellore and is on the design team at ACM‑VIT, the ACM student chapter there, working on websites, apps and Instagram posts.</p>
        <p>So far that includes the RSVP site, posts and stories for ${W('c2c', 'Code2Create')}, the posts, stories and reels for ${W('zod', 'z0d1ak CTF')}, and the home page, landing page and ${W('ocsd', 'Design domain')} of the ${W('ocs', 'OCS')} application site.</p>
        <p>Vaidant also designed the interface of the ${W('acm', 'ACM Connect')} app, the event site for ${W('dsp', 'DSP 2026')}, and posts for the ${W('logs', 'LOGS')} blog series.</p>
        <p>Outside design, Vaidant works on web development, machine learning and hardware, and is looking for a design or product internship.</p>
        <div className="ab-acts">
          <${Button} asChild variant="outline" size="lg"><a href="#work" onClick=${nav('work')}>See the work</a><//>
          <${Button} asChild variant="gold" size="lg"><a href="#contact" onClick=${nav('contact')}>Get in touch</a><//>
        </div>
      </div>
    </section>
    <${More} />
  </div>`;
}
