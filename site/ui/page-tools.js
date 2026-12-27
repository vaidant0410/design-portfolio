// A tool for the page you are on: its blueprint (ui/blueprint.js, loaded on first use).
import { html, useState, useEffect, useSyncExternalStore } from '../core.js';

const where = () => { const [base, ...rest] = decodeURIComponent(location.hash.slice(1)).split('-'); return { base, param: rest.join('-') }; };
// home is a canvas with no layout to measure
export const canBlueprint = () => !['', 'home'].includes(where().base);

let on = false; const subs = new Set();
const set = v => { if (v === on) return; on = v; subs.forEach(f => f()); };
export const toggleBlueprint = () => set(!on && canBlueprint());
const useBlueprintOn = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => on);

const topRoute = () => [...document.querySelectorAll('.route-layer[data-phase="in"]')].sort((a, b) => (+b.style.zIndex || 0) - (+a.style.zIndex || 0))[0]?.querySelector('.route-in');

/** Mounted once by the shell. routeKey changes with the page, which closes the sheet. */
export function BlueprintHost({ routeKey, name }) {
  const open = useBlueprintOn(), [View, setView] = useState(null);
  useEffect(() => { set(false); }, [routeKey]);
  useEffect(() => { if (open && !View) import('./blueprint.js').then(m => setView(() => m.Blueprint)).catch(() => set(false)); }, [open]);
  useEffect(() => {
    const key = e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
      if (document.querySelector('[role="dialog"][data-state="open"], dialog[open]')) return;
      // Escape closes the blueprint and stops there (the shell's Escape would walk back home)
      if (e.key === 'Escape') { if (on) { e.preventDefault(); set(false); } return; }
      if (e.key === 'g' || e.key === 'G') toggleBlueprint();
    };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, []);
  if (!open || !View || !topRoute()) return null;
  return html`<${View} getRoot=${topRoute} name=${name} onClose=${() => set(false)} />`;
}
