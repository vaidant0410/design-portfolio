// Status bar (44px + safe area): mark + his name (links home), where you are, Jump to (command menu), Vellore clock.
import { html, useRef, go } from '../core.js';
import { MarkSlot } from '../lib/rive-slot.js';
import { Clock } from './clock.js';
import { Icon } from './icons.js';
import { openCommand, isMac } from './command-menu.js';

export function StatusBar({ place, over }) {
  const replay = useRef(null), hover = useRef(null);
  return html`<header className="bar" data-over=${over || undefined}>
    <a className="bar-who" href="#" translate="no"
        onClick=${e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go('home', e.currentTarget); }}
        onPointerEnter=${() => { replay.current?.(); hover.current?.(true); }} onPointerLeave=${() => hover.current?.(false)}
        onFocus=${() => replay.current?.()}>
      <${MarkSlot} size=${26} replayRef=${replay} hoverRef=${hover} />
      <span className="bar-name">Vaidant Tyagi</span>
    </a>
    <span className="bar-here" aria-live="polite">${place}</span>
    <button type="button" className="bar-jump" onClick=${openCommand} aria-label="Jump to a page or project" aria-keyshortcuts=${isMac ? 'Meta+K' : 'Control+K'}>
      <${Icon} name="search" size=${17} />
      <span className="bar-jump-t">Jump to</span>
      <kbd className="bar-kbd">${isMac ? '⌘K' : 'Ctrl K'}</kbd>
    </button>
    <${Clock} />
  </header>`;
}
