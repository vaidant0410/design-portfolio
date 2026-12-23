// Toasts: APP.toast(text, { tone: 'ok' | 'info', ms }) and APP.copy(text, label).
// They stack and fold away behind each other (newest in front); hovering or focusing the stack opens it out.
// Each leaves after a few seconds, paused while the stack is open. The tick is a Lottie (lib/lottie-tick.js).
// A thick material; a successful copy gives a 'success' haptic.
import { html, useState, useSyncExternalStore, useEffect, motion, AnimatePresence, RM, APP, haptic } from '../core.js';
import { Tick } from '../lib/lottie-tick.js';

let list = [], seq = 0, hovered = false;
const subs = new Set();
const emit = () => subs.forEach(f => f());
const timers = new Map();

function arm(t) {
  clearTimeout(timers.get(t.id));
  timers.set(t.id, setTimeout(() => { if (hovered) return arm(t); dismiss(t.id); }, t.ms));
}
export function toast(text, { tone = 'info', ms = 2800 } = {}) {
  const t = { id: ++seq, text: String(text), tone, ms };
  list = [t, ...list].slice(0, 5); emit(); arm(t); return t.id;
}
export function dismiss(id) { clearTimeout(timers.get(id)); timers.delete(id); list = list.filter(t => t.id !== id); emit(); }

// Clipboard: needs a click or key press (iframe rules). Falls back to a hidden textarea + execCommand.
export async function copy(text, label = 'Copied') {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    try {
      const ta = Object.assign(document.createElement('textarea'), { value: text });
      ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;inset:0 auto auto 0';
      const back = document.activeElement; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); back?.focus?.({ preventScroll: true });
    } catch { ok = false; }
  }
  if (ok) haptic('success');
  toast(ok ? label : 'Copying didn’t work here, so select the text and copy it yourself.', { tone: ok ? 'ok' : 'info', ms: ok ? 2400 : 4200 });
  return ok;
}

APP.toast = toast;
APP.copy = copy;

const ROW = 52;   // folded rows peek 8px; open rows sit ROW apart
export function Toaster() {
  const items = useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => list);
  const [open, setOpen] = useState(false);
  useEffect(() => { hovered = open; }, [open]);
  useEffect(() => { if (!items.length) setOpen(false); }, [items.length]);
  return html`<section className="toasts" aria-label="Notifications" data-open=${open || undefined}
      onPointerEnter=${() => setOpen(true)} onPointerLeave=${() => setOpen(false)}
      onFocus=${() => setOpen(true)} onBlur=${e => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
    <ol aria-live="polite" aria-relevant="additions">
      <${AnimatePresence} initial=${false}>
        ${items.map((t, i) => html`<${motion.li} key=${t.id} className="toast mat mat-thick sq" data-tone=${t.tone}
            style=${{ zIndex: 10 - i }}
            initial=${RM ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
            animate=${RM ? { opacity: i > 2 ? 0 : 1 } : { opacity: i > 2 ? 0 : 1, y: open ? -i * ROW : -i * 8, scale: open ? 1 : 1 - i * 0.05, filter: 'blur(0px)' }}
            exit=${RM ? { opacity: 0 } : { opacity: 0, scale: 0.92, filter: 'blur(4px)' }}
            transition=${{ type: 'spring', stiffness: 520, damping: 40, mass: 0.8, opacity: { duration: 0.18 } }}>
          ${t.tone === 'ok' && html`<${Tick} size=${16} weight=${2.2} />`}
          <span>${t.text}</span>
        <//>`)}
      <//>
    </ol>
  </section>`;
}
