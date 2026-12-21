// GSAP (tool 2): the shared-element Flip between an index card and a case header,
// and SplitText on titles when a route opens (never on scroll).
import { gsap, Flip, SplitText } from '../../vendor/gsap.js';
import { RM } from '../../core.js';

/** Hand-off between the index and a case (both live in this route module). */
export const bus = { pending: null, indexScroll: 0, lastCase: null, mode: 'rail' };

/** Remember the clicked frame so the next view can grow out of it. */
export function capture(el, id, back = false) {
  if (!el || RM) { bus.pending = null; return; }
  try { bus.pending = { id, back, state: Flip.getState(el, { props: 'borderRadius' }), t: performance.now() }; }
  catch { bus.pending = null; }
}

/** Grow target out of the captured state, if it belongs to this id and is fresh. */
export function flipInto(target, id, back = false) {
  const p = bus.pending; bus.pending = null;
  if (!p || !target || p.id !== id || p.back !== back || performance.now() - p.t > 2500 || RM) return null;
  try {
    return Flip.from(p.state, {
      targets: target, duration: 0.42, ease: 'power3.inOut', absolute: true, zIndex: 60, props: 'borderRadius',
      onComplete: () => gsap.set(target, { clearProps: 'zIndex' }),
    });
  } catch { return null; }
}

/**
 * Split a title into characters and set them in place, each one landing with its second ink
 * settling into register. Fast: the whole line is in within ~0.45s, and it never blocks input.
 */
export function splitIn(el, delay = 0) {
  if (!el) return () => {};
  let split = null, tw = null;
  try {
    split = SplitText.create(el, { type: 'words,chars', wordsClass: 'wk-w', charsClass: 'wk-c', aria: 'auto' });
    if (!RM) {
      const n = split.chars.length, each = Math.min(0.022, 0.16 / Math.max(1, n));
      tw = gsap.fromTo(split.chars,
        { yPercent: 62, rotate: (i) => (i % 2 ? 7 : -5), opacity: 0, '--mx': '0.09em', '--my': '-0.06em' },
        { yPercent: 0, rotate: 0, opacity: 1, '--mx': '0.035em', '--my': '0.025em', duration: 0.3, ease: 'power3.out', stagger: each, delay });
    }
  } catch { /* SplitText unavailable: the plain title stays */ }
  return () => { tw?.kill(); try { split?.revert(); } catch { /* gone */ } };
}

export { gsap, Flip };
