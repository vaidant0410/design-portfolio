// kit.js: finds the scroll container for About.
import { useState, useLayoutEffect } from '../../core.js';

/** The scroll container the shell gives this route; if there is none (the skeleton shell), the root scrolls itself. */
export function useScroller(ref) {
  const [el, setEl] = useState(null);
  useLayoutEffect(() => {
    const r = ref.current; if (!r) return;
    let s = r.parentElement;
    while (s && s !== document.body) { const o = getComputedStyle(s).overflowY; if ((o === 'auto' || o === 'scroll') && s.clientHeight > 0) break; s = s.parentElement; }
    if (!s || s === document.body) { r.classList.add('ab-solo'); s = r; }
    setEl(s);
  }, []);
  return el;
}
