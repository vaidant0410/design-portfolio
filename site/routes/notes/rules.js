// The ten design rules, each running live with its own controls.
import { html, useState, useEffect, useRef, DATA, img } from '../../core.js';
import { Slide } from './ui.js';
import { Icon, SwapIcon, strokeFor, useCopy } from './common.js';

const Toggle = ({ on, set, children }) =>
  html`<button type="button" className="nt-tog" aria-pressed=${on} onClick=${() => set(!on)}>${children}</button>`;
const Code = ({ children }) => html`<code className="nt-mono nt-dim nt-code">${children}</code>`;

function Nest() {
  const [p, setP] = useState(8), [r, setR] = useState(24);
  const inner = Math.max(0, r - p);
  return html`<div className="nt-d nt-nest" style=${{ '--p': p + 'px', '--ro': r + 'px' }}>
    <div className="nt-pair">
      <figure><div className="nt-no"><div className="nt-ni"></div></div><figcaption>inner = outer − padding</figcaption></figure>
      <figure><div className="nt-no nt-bad"><div className="nt-ni"></div></div><figcaption>inner = outer</figcaption></figure>
    </div>
    <div className="nt-ctl2">
      <${Slide} label="Outer radius" value=${r} min=${8} max=${40} step=${1} onValueChange=${setR} format=${v => v + 'px'} />
      <${Slide} label="Padding" value=${p} min=${2} max=${22} step=${1} onValueChange=${setP} format=${v => v + 'px'} />
    </div>
    <${Code}>outer ${r}, padding ${p}, inner ${inner}<//>
  </div>`;
}

function Alpha() {
  return html`<div className="nt-d nt-alpha nt-darkdemo">
    ${['nt-ab1', 'nt-ab2'].map((c, i) => html`<div key=${c} className=${'nt-ab ' + c} style=${i ? { backgroundImage: `url('${img('c2c-post')}')` } : null}>
      <span className="nt-bd nt-bd-a">oklch(1 0 0 / 0.2)</span><span className="nt-bd nt-bd-h">#3A3A40</span>
    </div>`)}
  </div>`;
}

function Ramp() {
  const [h, setH] = useState(262);
  return html`<div className="nt-d nt-ramp">
    <div className="nt-rr"><span className="nt-mono nt-dim">OKLCH</span><div className="nt-row9">${Array.from({ length: 9 }, (_, i) => html`<i key=${i} style=${{ background: `oklch(${(0.3 + i * 0.08).toFixed(2)} 0.11 ${h})` }}></i>`)}</div></div>
    <div className="nt-rr"><span className="nt-mono nt-dim">HSL</span><div className="nt-row9">${Array.from({ length: 9 }, (_, i) => html`<i key=${i} style=${{ background: `hsl(${h} 70% ${12 + i * 10}%)` }}></i>`)}</div></div>
    <${Slide} label="Hue" value=${h} min=${0} max=${359} step=${1} onValueChange=${setH} />
  </div>`;
}

function Grad() {
  const [h, setH] = useState(95);
  const b = `oklch(0.82 0.15 ${h})`, a = 'oklch(0.55 0.2 262)';
  return html`<div className="nt-d nt-gh2">
    <div className="nt-strip" style=${{ backgroundImage: `linear-gradient(90deg, ${a}, ${b})` }}><span className="nt-mono">sRGB</span></div>
    <div className="nt-strip" style=${{ backgroundImage: `linear-gradient(90deg in oklch, ${a}, ${b})` }}><span className="nt-mono">in oklch</span></div>
    <${Slide} label="Second hue" value=${h} min=${0} max=${359} step=${1} onValueChange=${setH} />
  </div>`;
}

function Stroke() {
  const [w, setW] = useState(500);
  return html`<div className="nt-d nt-stroke" style=${{ '--wg': w }}>
    <p className="nt-ln"><${Icon} name="copy" weight=${w} size=${24} /><span>Copy email</span><code className="nt-mono nt-dim">stroke ${strokeFor(w)}</code></p>
    <p className="nt-ln"><svg className="nt-ico" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z"/><path d="M4 15V5a2 2 0 0 1 2-2h10"/></svg><span>Copy email</span><code className="nt-mono nt-dim">stroke 1.5</code></p>
    <${Slide} label="Weight" value=${w} min=${200} max=${850} step=${10} onValueChange=${setW} />
  </div>`;
}

function Rail() {
  const [mask, setMask] = useState(true);
  const keys = DATA.scenes.map(s => s.key).filter(k => DATA.works[k]);
  return html`<div className="nt-d">
    <div className=${'nt-rail' + (mask ? ' is-mask' : '')} tabIndex="0" role="region" aria-label="Rail of project covers">
      <ul>${keys.map(k => { const w = DATA.works[k]; return html`<li key=${k}><img src=${img(k)} alt=${w.a || w.t} width=${w.w} height=${w.h2} loading="lazy" decoding="async" /></li>`; })}</ul>
    </div>
    <div className="nt-row2"><${Toggle} on=${mask} set=${setMask}>Edge mask<//><${Code}>mask-image: linear-gradient(90deg, transparent, black 15% 85%, transparent)<//></div>
  </div>`;
}

function Swap() {
  const [slow, setSlow] = useState(false);
  const [done, copy] = useCopy(slow ? 4000 : 1600);
  const pink = 'oklch(0.72 0.17 2)';
  return html`<div className="nt-d">
    <div className="nt-row2">
      <button type="button" className="nt-tog nt-swapbtn" onClick=${() => copy(pink, 'pink', 'Copied the riso pink')}>
        <${SwapIcon} on=${done === 'pink'} slow=${slow ? 5 : 1} weight=${550} size=${20} /><span>${done === 'pink' ? 'Copied' : 'Copy the pink'}</span>
      </button>
      <${Toggle} on=${slow} set=${setSlow}>Slow motion<//>
    </div>
    <${Code}>outgoing: opacity 0, filter blur(4px), scale .6, 200ms<//>
  </div>`;
}

function Depth() {
  return html`<div className="nt-d nt-depth nt-darkdemo">
    <figure><div className="nt-dp nt-dp-l"><div><div><div><code className="nt-mono">--s3</code></div></div></div></div><figcaption>Lighter surfaces</figcaption></figure>
    <figure><div className="nt-dp nt-dp-s"><div><div><div><code className="nt-mono">--bg</code></div></div></div></div><figcaption>Shadows on dark</figcaption></figure>
  </div>`;
}

function Dvh() {
  const vh = useRef(null), dvh = useRef(null);
  const [m, setM] = useState({ vh: 0, dvh: 0, win: 0 });
  useEffect(() => {
    let raf = 0;
    const measure = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setM({
      vh: Math.round(vh.current?.getBoundingClientRect().height || 0), dvh: Math.round(dvh.current?.getBoundingClientRect().height || 0), win: Math.round(innerHeight) })); };
    measure();
    addEventListener('resize', measure); visualViewport?.addEventListener('resize', measure);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', measure); visualViewport?.removeEventListener('resize', measure); };
  }, []);
  const say = m.vh === m.dvh
    ? 'Measured live on this screen, where both match. On a phone, scroll so the address bar moves and they split.'
    : `Measured live: a 100vh screen here would hide ${Math.abs(m.vh - m.dvh)}px under the browser bar.`;
  return html`<div className="nt-d nt-dvh">
    <dl className="nt-insp nt-insp3">
      <div><dt>100vh</dt><dd className="nt-mono">${m.vh}px</dd></div>
      <div><dt>100dvh</dt><dd className="nt-mono">${m.dvh}px</dd></div>
      <div><dt>Window now</dt><dd className="nt-mono">${m.win}px</dd></div>
    </dl>
    <p className="nt-dim nt-small">${say}</p>
    <i ref=${vh} className="nt-probe" style=${{ height: '100vh' }}></i><i ref=${dvh} className="nt-probe" style=${{ height: '100dvh' }}></i>
  </div>`;
}

function Mul() {
  const [on, setOn] = useState(true);
  return html`<div className=${'nt-d nt-mul' + (on ? ' is-mul' : '')}>
    <div className="nt-pair">
      <figure><div className="nt-mt nt-mt-g"><img src="i/x-engravings.webp" alt="Sheet of engravings from my ACM Connect file: a violin, a pocket watch, a key, an hourglass and more" width="1024" height="821" loading="lazy" decoding="async" /></div><figcaption>Light grey tile</figcaption></figure>
      <figure><div className="nt-mt nt-mt-p"><img src="i/x-engravings.webp" alt="" width="1024" height="821" loading="lazy" decoding="async" /></div><figcaption>Riso pink tile</figcaption></figure>
    </div>
    <div className="nt-row2"><${Toggle} on=${on} set=${setOn}>Multiply<//><${Code}>mix-blend-mode: multiply<//></div>
  </div>`;
}

export const DEMOS = { nest: Nest, alpha: Alpha, ramp: Ramp, grad: Grad, stroke: Stroke, rail: Rail, swap: Swap, depth: Depth, dvh: Dvh, mul: Mul };
