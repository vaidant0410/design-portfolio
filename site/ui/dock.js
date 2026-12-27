// The pages, at the foot of small screens where the bar at the top has no room for them: icons with labels, 44px and up.
import { html, go, haptic } from '../core.js';
import { Icon } from './icons.js';

export const DOCK_ITEMS = [
  { id: 'home', label: 'Home', icon: 'home', hash: 'home' },
  { id: 'work', label: 'Work', icon: 'work', hash: 'work' },
  { id: 'about', label: 'About', icon: 'about', hash: 'about' },
  { id: 'contact', label: 'Contact', icon: 'contact', hash: 'contact' },
];

// onIntent(item): called on hover and focus, so the shell can fetch that page's code early.
export function Dock({ base, onIntent = () => {} }) {
  const open = it => e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if (it.hash !== base) haptic('tap');
    e.preventDefault(); go(it.hash, e.currentTarget);
  };
  return html`<nav className="dock" aria-label="Main"><div className="dock-in">
    ${DOCK_ITEMS.map(it => html`<a key=${it.id} className="dk" data-id=${it.id} href=${it.hash === 'home' ? '#' : '#' + it.hash} aria-current=${it.hash === base ? 'page' : undefined}
      onClick=${open(it)} onPointerEnter=${() => onIntent(it)} onFocus=${() => onIntent(it)}><span className="dk-ico"><${Icon} name=${it.icon} size="100%" /></span><span className="dk-label">${it.label}</span></a>`)}
  </div></nav>`;
}
