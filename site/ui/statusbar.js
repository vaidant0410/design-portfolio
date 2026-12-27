// Status bar: the mark and name (links home), the project you are in, the pages in the middle (the open one is
// underlined; small screens have them at the foot instead) and Jump to (the command menu).
import { html, useRef, go } from '../core.js';
import { MarkSlot } from '../lib/rive-slot.js';
import { SwapIcon } from './symbol.js';
import { openCommand, isMac, useCommandOpen } from './command-menu.js';

const PAGES = [['work', 'Work'], ['about', 'About'], ['contact', 'Contact']];

export function StatusBar({ place, base, over, onIntent = () => {} }) {
  const cmd = useCommandOpen();
  const replay = useRef(null), hover = useRef(null);
  return html`<header className="bar" data-over=${over || undefined}>
    <a className="bar-who sq" href="#" translate="no"
        onClick=${e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go('home', e.currentTarget); }}
        onPointerEnter=${() => { replay.current?.(); hover.current?.(true); }} onPointerLeave=${() => hover.current?.(false)}
        onFocus=${() => replay.current?.()}>
      <${MarkSlot} size=${26} replayRef=${replay} hoverRef=${hover} />
      <span className="bar-name">Vaidant Tyagi</span>
    </a>
    <span className="bar-here" aria-live="polite">${place.split(' / ')[1] || html`<span className="sr-only">${place}</span>`}</span>
    <nav className="bar-nav" aria-label="Pages">
      ${PAGES.map(([hash, t]) => html`<a key=${hash} href=${'#' + hash} aria-current=${base === hash ? 'page' : undefined}
        onPointerEnter=${() => onIntent(hash)} onFocus=${() => onIntent(hash)}
        onClick=${e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(hash, e.currentTarget); }}>${t}</a>`)}
    </nav>
    <button type="button" className="bar-jump sq" onClick=${openCommand} aria-label="Jump to a page or project" aria-haspopup="dialog" aria-expanded=${cmd} aria-keyshortcuts=${isMac ? 'Meta+K' : 'Control+K'}>
      <${SwapIcon} name=${cmd ? 'close' : 'search'} size=${17} />
      <span className="bar-jump-t">Jump to</span>
      <kbd className="bar-kbd sq">${isMac ? '⌘K' : 'Ctrl K'}</kbd>
    </button>
  </header>`;
}
