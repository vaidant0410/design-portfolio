// Rolling numbers: when a number changes, each digit that changed rolls to its new value (up when the number
// grows, down when it shrinks), like Apple's numericText content transition. Columns are keyed from the right,
// so 9 to 10 rolls each column in place. Screen readers get the plain text. Reduced motion: a quick fade.
//   Rolling({ value, className, duration })   value: number or string ('12', '9:41 PM', '0.35')
import { html, useRef, motion, AnimatePresence, RM } from '../core.js';

const num = v => { const n = parseFloat(String(v).replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : null; };

function Digit({ ch, dir, duration }) {
  if (!/\d/.test(ch)) return html`<span className="roll-ch">${ch === ' ' ? '\u00a0' : ch}</span>`;
  const from = dir >= 0 ? '100%' : '-100%', to = dir >= 0 ? '-100%' : '100%';
  return html`<span className="roll-d">
    <${AnimatePresence} initial=${false} custom=${dir}>
      <${motion.span} key=${ch}
        initial=${RM ? { opacity: 0 } : { y: from, opacity: 0, filter: 'blur(2px)' }}
        animate=${{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
        exit=${RM ? { opacity: 0 } : { y: to, opacity: 0, filter: 'blur(2px)' }}
        transition=${{ duration: RM ? 0.12 : duration, ease: [0.2, 0.8, 0.2, 1] }}>${ch}<//>
    <//>
  </span>`;
}

export function Rolling({ value, className = '', duration = 0.3 }) {
  const s = String(value ?? '');
  const prev = useRef({ s, n: num(s), dir: 1 });
  if (prev.current.s !== s) {
    const n = num(s), p = prev.current.n;
    prev.current = { s, n, dir: n != null && p != null && n < p ? -1 : 1 };
  }
  const chars = [...s], dir = prev.current.dir;
  return html`<span className=${'roll ' + className}><span className="sr-only">${s}</span><span aria-hidden="true" className="roll-in">
    ${chars.map((c, i) => html`<${Digit} key=${chars.length - i} ch=${c} dir=${dir} duration=${duration} />`)}
  </span></span>`;
}
