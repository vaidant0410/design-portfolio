// CopyButton({ text, label, toastLabel, variant, size, children }): copies text, shows a toast, and swaps its copy icon
// for a tick (the outgoing icon blurs out, rule 7) for 1.6s. Uses APP.copy, so it works in the claude.ai iframe from a click.
import { html, useState, useRef, useEffect, motion, AnimatePresence, RM, APP } from '../core.js';
import { Button } from './button.js';
import { Icon } from './icons.js';

const swap = RM
  ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
  : { initial: { opacity: 0, scale: 0.6, filter: 'blur(4px)' }, animate: { opacity: 1, scale: 1, filter: 'blur(0px)' }, exit: { opacity: 0, scale: 0.6, filter: 'blur(4px)' } };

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
    <span className="relative grid size-[18px] place-items-center [&>*]:[grid-area:1/1]">
      <${AnimatePresence} initial=${false}>
        <${motion.span} key=${done ? 'tick' : 'copy'} className="grid place-items-center" ...${swap} transition=${{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}>
          <${Icon} name=${done ? 'tick' : 'copy'} size=${18} />
        <//>
      <//>
    </span>
    ${children ?? label}
  <//>`;
}
