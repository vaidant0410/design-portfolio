// Contact (#contact): one cream postcard lying on the walnut desk under the lamp. The message is on the left, his
// portrait is the stamp and the addresses sit on ruled lines. The card is DOM, so every address stays sharp,
// selectable and a real link; it leans a little toward the pointer and turns over to a greeting made of his projects (contact/hello.js).
import { html, useRef, useEffect, useState, CONTACT, RM, ensureCss } from '../core.js';
import { Motes } from '../lib/motes.js';
import { Button } from '../ui/button.js';
import { CopyButton } from '../ui/copy-button.js';
import { quality } from '../lib/quality.js';
import { drawStamp } from './contact/art.js';
import { Hello } from './contact/hello.js';

ensureCss('contact.css');

const ROWS = [
  { k: 'Email', v: CONTACT.email, copy: CONTACT.email, href: 'mailto:' + CONTACT.email, label: 'Copy email address', toast: 'Email address copied' },
  { k: 'Phone', v: CONTACT.phone, copy: CONTACT.phone, href: 'tel:' + CONTACT.tel, label: 'Copy phone number', toast: 'Phone number copied' },
  { k: 'LinkedIn', v: CONTACT.linkedinName, copy: CONTACT.linkedin, href: CONTACT.linkedin, label: 'Copy LinkedIn address', toast: 'LinkedIn address copied', ext: true }
];
const FACE = 'i/portrait.webp';

export default function Contact() {
  const root = useRef(null), stamp = useRef(null), lean = useRef(null), air = useRef(null), front = useRef(null), back = useRef(null);
  const [over, setOver] = useState(false), [pics, setPics] = useState(false), [tall, setTall] = useState(() => matchMedia('(max-width: 899px)').matches);

  useEffect(() => { const m = matchMedia('(max-width: 899px)'), on = () => setTall(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);

  useEffect(() => {
    drawStamp(stamp.current, null);
    let dead = false;
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { if (!dead) drawStamp(stamp.current, im); };
    im.src = FACE;
    // the picture side waits until the page has settled, so it never holds up the card
    const t = setTimeout(() => setPics(true), 1200);
    return () => { dead = true; im.onload = null; clearTimeout(t); };
  }, []);

  // the side facing down takes no focus and isn't read
  useEffect(() => { front.current.inert = over; back.current.inert = !over; }, [over]);

  // the card leans toward a mouse; CSS eases there and then stops
  useEffect(() => {
    const el = root.current, card = lean.current;
    if (RM || quality.tier === 0 || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const set = (x, y) => { card.style.setProperty('--lx', x.toFixed(3)); card.style.setProperty('--ly', y.toFixed(3)); };
    const move = e => {
      const r = card.getBoundingClientRect(), c = v => Math.max(-1, Math.min(1, v));
      const x = c((e.clientX - r.left) / r.width * 2 - 1), y = c((e.clientY - r.top) / r.height * 2 - 1);
      // it lies flat while something on it is being used, so the text is exact
      e.target.closest?.('a,button,.pc-v') ? set(0, 0) : set(x, y);
    };
    const leave = () => set(0, 0);
    el.addEventListener('pointermove', move, { passive: true }); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, []);

  const turn = () => { setPics(true); setOver(v => !v); air.current?.burst(0.5, 0.5, 40); };

  return html`<div className="r-contact" ref=${root}>
    <div className="air"><${Motes} api=${air} lamp=${[0.35, 0.3]} /></div>
    <div className="pc-stage">
      <div className="pc-lean" ref=${lean}>
        <div className=${'pc-card' + (over ? ' is-over' : '')}>
          <div className="pc-face pc-front" ref=${front}>
            <div className="pc-msg">
              <h1>I’m looking for a design internship</h1>
              <p>Summer 2027, remote or on‑site in Delhi NCR</p>
              <a className="pc-cv" href=${CONTACT.resume} target="_blank" rel="noopener">Résumé (PDF)</a>
              <p className="pc-sign">Vaidant Tyagi</p>
            </div>
            <canvas className="pc-stamp" ref=${stamp} width="320" height="396" role="img" aria-label="A postage stamp with Vaidant’s portrait"></canvas>
            <svg className="pc-mark" viewBox="0 0 208 96" aria-hidden="true">
              <path id="pc-arc" d="M13 48a35 35 0 0 1 70 0" fill="none" stroke="none" />
              <circle cx="48" cy="48" r="45" /><circle cx="48" cy="48" r="27" />
              <text><textPath href="#pc-arc" startOffset="50%" text-anchor="middle">VIT VELLORE</textPath></text>
              ${[24, 36, 48, 60, 72].map(y => html`<path key=${y} d=${`M98 ${y}q13 -7 26 0t26 0t26 0t26 0`} />`)}
            </svg>
            <ul className="pc-rows">
              ${ROWS.map(r => html`<li key=${r.k}>
                <span className="pc-k">${r.k}</span>
                <a className="pc-v" href=${r.href} translate="no" target=${r.ext ? '_blank' : undefined} rel=${r.ext ? 'noopener' : undefined}>${r.v}</a>
                <${CopyButton} text=${r.copy} label=${r.label} toastLabel=${r.toast} variant="ghost" size="icon" className="pc-copy">${''}<//>
              </li>`)}
            </ul>
          </div>
          <div className="pc-face pc-back" ref=${back}>
            ${pics && html`<${Hello} tall=${tall} />`}
          </div>
        </div>
      </div>
      <${Button} variant="outline" size="md" className="pc-turn" aria-pressed=${over} onClick=${turn}>Turn over<//>
    </div>
  </div>`;
}
