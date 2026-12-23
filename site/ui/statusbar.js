// Status bar (44px + safe area): mark + his name (links home), where you are, Jump to (command menu), Vellore clock.
// The Jump to icon swaps to a close icon while the menu is open (symbol replace); the clock's digits roll.
// tone='dark' pins the dark tokens when the page under it is a dark world.
import { html, useRef, go } from '../core.js';
import { MarkSlot } from '../lib/rive-slot.js';
import { Clock } from './clock.js';
import { SwapIcon } from './symbol.js';
import { openCommand, isMac, useCommandOpen } from './command-menu.js';

export function StatusBar({ place, over, tone }) {
  const cmd = useCommandOpen();
  const replay = useRef(null), hover = useRef(null);
  return html`<header className="bar" data-over=${over || undefined} data-tone=${tone}>
    <a className="bar-who sq" href="#" translate="no"
        onClick=${e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go('home', e.currentTarget); }}
        onPointerEnter=${() => { replay.current?.(); hover.current?.(true); }} onPointerLeave=${() => hover.current?.(false)}
        onFocus=${() => replay.current?.()}>
      <${MarkSlot} size=${26} replayRef=${replay} hoverRef=${hover} />
      <span className="bar-name">Vaidant Tyagi</span>
    </a>
    <span className="bar-here" aria-live="polite">${place}</span>
    <button type="button" className="bar-jump sq" onClick=${openCommand} aria-label="Jump to a page or project" aria-expanded=${cmd} aria-keyshortcuts=${isMac ? 'Meta+K' : 'Control+K'}>
      <${SwapIcon} name=${cmd ? 'close' : 'search'} size=${17} />
      <span className="bar-jump-t">Jump to</span>
      <kbd className="bar-kbd sq">${isMac ? '⌘K' : 'Ctrl K'}</kbd>
    </button>
    <${Clock} />
  </header>`;
}
