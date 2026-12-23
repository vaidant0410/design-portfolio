// Symbol replace (Apple's SF Symbols "replace" transition): when an icon changes, the outgoing one blurs by 4px,
// shrinks and fades while the incoming one grows in sharp (his rule 7). Under 300ms. Reduced motion: a plain fade.
//   SymbolSwap({ id, children, size })  any content keyed by id, swapped in place
//   SwapIcon({ name, size, sw })         an Icon from ui/icons.js, swapped when name changes
import { html, motion, AnimatePresence, RM } from '../core.js';
import { Icon } from './icons.js';

export const SWAP_T = { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] };
export const swapProps = RM
  ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
  : { initial: { opacity: 0, scale: 0.5, filter: 'blur(4px)' }, animate: { opacity: 1, scale: 1, filter: 'blur(0px)' }, exit: { opacity: 0, scale: 0.5, filter: 'blur(4px)' } };

export function SymbolSwap({ id, children, size = 18, className = '' }) {
  const box = typeof size === 'number' ? size + 'px' : size;
  return html`<span className=${'sym ' + className} style=${{ width: box, height: box }} aria-hidden="true">
    <${AnimatePresence} initial=${false}>
      <${motion.span} key=${id} className="sym-i" ...${swapProps} transition=${SWAP_T}>${children}<//>
    <//>
  </span>`;
}

export function SwapIcon({ name, size = 18, sw, className }) {
  return html`<${SymbolSwap} id=${name} size=${size} className=${className}><${Icon} name=${name} size=${size} sw=${sw} /><//>`;
}
