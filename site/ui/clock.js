// Vellore clock (Asia/Kolkata). Digits roll when they change: the old digit rolls up and out, the new one rolls in.
import { html, useState, useEffect, motion, AnimatePresence, RM } from '../core.js';

const fmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const now = () => fmt.format(new Date()).replace(/\s?(am|pm)$/i, (m, p) => ' ' + p.toUpperCase());

function Roll({ ch }) {
  if (!/\d/.test(ch)) return html`<span className="clk-ch">${ch === ' ' ? '\u00a0' : ch}</span>`;
  return html`<span className="clk-d">
    <${AnimatePresence} initial=${false}>
      <${motion.span} key=${ch}
        initial=${RM ? { opacity: 0 } : { y: '100%', opacity: 0 }} animate=${{ y: '0%', opacity: 1 }} exit=${RM ? { opacity: 0 } : { y: '-100%', opacity: 0 }}
        transition=${{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}>${ch}<//>
    <//>
  </span>`;
}

export function Clock() {
  const [t, set] = useState(now);
  useEffect(() => {
    let to, iv;
    const sync = () => { set(now()); clearTimeout(to); clearInterval(iv); to = setTimeout(() => { set(now()); iv = setInterval(() => set(now()), 60000); }, 60000 - (Date.now() % 60000) + 50); };
    sync();
    const vis = () => !document.hidden && sync();
    document.addEventListener('visibilitychange', vis);
    return () => { clearTimeout(to); clearInterval(iv); document.removeEventListener('visibilitychange', vis); };
  }, []);
  // key by position from the right so "9:59" to "10:00" rolls each column in place
  const chars = [...t];
  return html`<span className="clock" title="Time in Vellore, India">
    <span className="clk-tz">Vellore</span>
    <time className="clk-t"><span className="sr-only">${t}</span><span aria-hidden="true" className="clk-roll">
      ${chars.map((c, i) => html`<${Roll} key=${chars.length - i} ch=${c} />`)}
    </span></time>
  </span>`;
}
