// CopyButton({ text, label, toastLabel, variant, size, children }): copies text, shows a toast, and swaps its copy icon
// for a tick with the symbol-replace morph (the outgoing icon blurs out, rule 7) for 1.6s. Uses APP.copy, so it works in
// the claude.ai iframe from a click, and gives a 'success' haptic where the device has one.
import { html, useState, useRef, useEffect, APP } from '../core.js';
import { Button } from './button.js';
import { SwapIcon } from './symbol.js';

export function CopyButton({ text, label = 'Copy', toastLabel = 'Copied', variant = 'outline', size = 'sm', className, children }) {
  const [done, setDone] = useState(false);
  const t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  const onClick = async () => {
    const ok = await APP.copy(text, toastLabel);
    if (!ok) return;
    setDone(true); clearTimeout(t.current); t.current = setTimeout(() => setDone(false), 1600);
  };
  return html`<${Button} variant=${variant} size=${size} className=${className} onClick=${onClick} aria-label=${children ? undefined : label}>
    <${SwapIcon} name=${done ? 'tick' : 'copy'} size=${18} />
    ${children ?? label}
  <//>`;
}
