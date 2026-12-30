// About (#about): his ID card on a lanyard, hanging over the walnut desk, with the words beside it, a two-ink
// portrait and the facts. A click on the card turns it to a big QR code for LinkedIn. The card (about/badge.js, on
// lib/stage.js) loads only once this route mounts and is disposed on unmount.
import { html, useRef, useEffect, useState, go, CONTACT, ensureCss, useRouteCtx } from '../core.js';
import { Motes } from '../lib/motes.js';
import { useScroller } from './about/kit.js';

ensureCss('about.css');

const nav = h => e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return; e.preventDefault(); go(h, e.currentTarget); };
const W = (id, txt) => html`<a href=${'#work-' + id} onClick=${nav('work-' + id)}>${txt}</a>`;
const FACTS = [['Looking for', 'A design internship, summer 2027'], ['Where', 'Remote, or on-site in Delhi NCR'], ['Tools', 'Figma, Blender, DaVinci Resolve'],
  ['Team', 'Design junior core, ACM‑VIT'], ['Studies', 'Computer science, VIT Vellore, until 2029'], ['Outside design', 'Web development, machine learning, hardware']];

export default function About() {
  const root = useRef(null), stage = useRef(null);
  const scroller = useScroller(root);
  const ctx = useRouteCtx?.() || {};
  const [state, setState] = useState('loading'), [back, setBack] = useState(false);
  const badge = useRef(null), air = useRef(null);
  // turning the card over shakes some paper loose
  const flipped = v => { setBack(v); const c = air.current && stage.current?.getBoundingClientRect(); if (c) air.current.burst((c.left + c.width / 2) / innerWidth, (c.top + c.height * 0.6) / innerHeight, 34); };

  useEffect(() => {
    if (!scroller) return;
    let dead = false;
    import('./about/badge.js').then(({ mountBadge }) => {
      if (dead || !stage.current) return;
      badge.current = mountBadge(stage.current, { onState: setState, onFlip: flipped, scroller });
    }).catch(() => setState('flat'));
    return () => { dead = true; badge.current?.dispose(); badge.current = null; };
  }, [scroller]);
  useEffect(() => { badge.current?.setActive?.(ctx.active !== false); }, [ctx.active]);

  return html`<div className="r-about" ref=${root}>
    <div className="air"><${Motes} api=${air} lamp=${[0.3, 0.3]} /></div>
    <section className="ab-hero">
      <div className="ab-panel">
        <div className=${'ab-stage is-' + state} ref=${stage} tabIndex="0" role="button" aria-pressed=${back}
          aria-label="Vaidant Tyagi's ACM-VIT design team ID card on a lanyard. Design and product, VIT Vellore. Press Enter to turn it to a QR code for LinkedIn.">
        </div>
      </div>
      <div className="ab-text">
        <h1>Vaidant Tyagi designs for ACM‑VIT</h1>
        <p>Vaidant got hooked on Blender during the Covid lockdown and wanted to be an animator at a studio like Disney. Computer science came instead, but the interest in design never left, and the design domain at ACM‑VIT, the ACM student chapter at VIT Vellore, brought it back.</p>
        <p>That’s why so much of this work ends up in 3D, like the underwater scene in the ${W('screen', 'z0d1ak teaser')} and the tilting board on the ${W('ocs', 'OCS')} site. The site’s ${W('ocsd', 'Design domain')} pages are Vaidant’s work too.</p>
        <p>There’s also the site, posts and stories for ${W('c2c', 'Code2Create')}, posts and stories for ${W('zod', 'z0d1ak CTF')}, the event site for ${W('dsp', 'DSP 2026')}, posts for the ${W('logs', 'LOGS')} blog series, and a share of the ${W('acm', 'ACM Connect')} app, designed in a group.</p>
        <div className="ab-more">
          <figure className="ab-print">
            <img src="i/portrait.webp" width="900" height="1316" decoding="async" alt="Vaidant’s portrait, printed in deep green and brick red on cream" />
          </figure>
          <dl className="ab-specs">${FACTS.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
        </div>
        <div className="ab-acts">
          <a className="btn-ink" href="#contact" onClick=${nav('contact')}>Get in touch</a>
          <a className="lnk" href="#work" onClick=${nav('work')}>See the work</a>
          <a className="lnk" href=${CONTACT.resume} target="_blank" rel="noopener">Résumé (PDF)</a>
          <a className="lnk" href=${CONTACT.linkedin} target="_blank" rel="noopener">LinkedIn</a>
        </div>
      </div>
    </section>
  </div>`;
}
