// useLenis(ref, opts): smooth wheel scrolling on one scroll container (ref = the element with overflow: auto).
// - Lenis loads on first use (vendor/lenis.js) and is destroyed on unmount.
// - Off under reduced motion and on touch/coarse pointers: native scroll there.
// - Keyboard scrolling (arrows, space, page keys) stays native; Lenis follows the native scroll position.
// - opts.content: ref to the inner content element (defaults to the container's first child).
// - opts.active: false pauses the rAF loop and stops Lenis (e.g. while the route is covered).
// - Inside it, add data-lenis-prevent to anything that must keep its own wheel (a canvas you pan, a nested scroller).
// Returns the Lenis instance (or null). For GSAP ScrollTrigger use { scroller: containerEl } and call
// lenis.on('scroll', ScrollTrigger.update); Lenis scrolls the element natively, so no scrollerProxy is needed.
import { useRef, useState, useEffect, RM, COARSE } from '../core.js';

let Lib;
const load = () => Lib ||= import('../vendor/lenis.js').then(m => m.default);

export function useLenis(ref, { content, active = true, enabled = true, ...opts } = {}) {
  const [lenis, setLenis] = useState(null);
  const loop = useRef({ raf: 0, on: false });

  useEffect(() => {
    const wrapper = ref.current;
    if (!wrapper || !enabled || RM || COARSE) return;
    let inst, dead = false;
    load().then(Lenis => {
      if (dead) return;
      inst = new Lenis({
        wrapper, content: content?.current || wrapper.firstElementChild || wrapper,
        eventsTarget: wrapper, lerp: 0.13, smoothWheel: true, syncTouch: false, autoRaf: false,
        prevent: node => node.closest?.('[data-lenis-prevent],[role="dialog"]') != null, ...opts,
      });
      setLenis(inst);
    }).catch(() => {});
    return () => { dead = true; cancelAnimationFrame(loop.current.raf); loop.current.on = false; inst?.destroy(); setLenis(null); };
  }, [ref, enabled]);

  // run the loop only while active and the tab is visible
  useEffect(() => {
    if (!lenis) return;
    const L = loop.current;
    const tick = t => { lenis.raf(t); L.raf = requestAnimationFrame(tick); };
    const start = () => { if (L.on || !active || document.hidden) return; L.on = true; lenis.start(); L.raf = requestAnimationFrame(tick); };
    const stop = () => { if (!L.on) return; L.on = false; cancelAnimationFrame(L.raf); lenis.stop(); };
    const vis = () => (document.hidden ? stop() : start());
    if (active) start(); else stop();
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); stop(); };
  }, [lenis, active]);

  return lenis;
}
