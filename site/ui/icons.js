// Inline SVG icons drawn on a 24 grid. Stroke width follows the text next to them (design rule 5):
// set --icon-stroke on the parent, or pass sw. Defaults to 1.6 (text around weight 500 to 550).
import { html } from '../core.js';

const P = {
  home: html`<path d="M4 10.4 12 4l8 6.4V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>`,
  work: html`<rect x="3.5" y="7" width="13" height="13" rx="2.5"/><path d="M7.5 3.5h10.5a2.5 2.5 0 0 1 2.5 2.5v10.5"/>`,
  film: html`<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M8 4.5v15M16 4.5v15M3.5 9.5H8M3.5 14.5H8M16 9.5h4.5M16 14.5h4.5"/>`,
  about: html`<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><circle cx="9" cy="10.6" r="2"/><path d="M6.3 15.5c.6-1.2 1.5-1.8 2.7-1.8s2.1.6 2.7 1.8M14.3 10h3.4M14.3 13.5h3.4"/>`,
  notes: html`<path d="M14.6 5.2l4.2 4.2L9 19.2l-5 .8.8-5z"/><path d="M12.4 7.4l4.2 4.2"/>`,
  refs: html`<path d="M12 6.6C10 5 7 4.4 3.5 4.9v13.4c3.5-.5 6.5.1 8.5 1.7 2-1.6 5-2.2 8.5-1.7V4.9C17 4.4 14 5 12 6.6z"/><path d="M12 6.6V20"/>`,
  contact: html`<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7.5 7.5 5.6 7.5-5.6"/>`,
  search: html`<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4.5 4.5"/>`,
  close: html`<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`,
  copy: html`<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>`,
  tick: html`<path d="M5 12.6l4.4 4.4L19 7.4"/>`,
  link: html`<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>`,
  phone: html`<path d="M6.6 3.5h2.6l1.4 4-2 1.4a11 11 0 0 0 6.5 6.5l1.4-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/>`,
};

export function Icon({ name, size = 20, sw, className = '', label }) {
  return html`<svg className=${'icon ' + className} width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" style=${{ strokeWidth: sw ?? 'var(--icon-stroke, 1.6)' }}
    aria-hidden=${label ? undefined : 'true'} role=${label ? 'img' : undefined} aria-label=${label}>${P[name]}</svg>`;
}
export const ICONS = Object.keys(P);
