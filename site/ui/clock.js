// Vellore clock (Asia/Kolkata). Digits roll when they change (ui/rolling.js).
import { html, useState, useEffect } from '../core.js';
import { Rolling } from './rolling.js';

const fmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const now = () => fmt.format(new Date()).replace(/\s?(am|pm)$/i, (m, p) => ' ' + p.toUpperCase());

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
  return html`<span className="clock" title="Time in Vellore, India">
    <span className="clk-tz">Vellore</span>
    <time className="clk-t"><${Rolling} value=${t} duration=${0.32} /></time>
  </span>`;
}
