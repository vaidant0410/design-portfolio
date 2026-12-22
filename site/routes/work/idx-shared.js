// Small pieces the Work index layouts share: the riso print hooks (riso.js, OGL) and pointer tests.
import { useEffect } from '../../core.js';
import { risoCard } from './riso.js';

export const touchish = () => matchMedia('(hover: none), (pointer: coarse)').matches;
/** fine pointer with hover (or the headless test switch window.__wkFine) */
export const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches || globalThis.__wkFine === true;

/** One card frame with its riso overlay, kept in a registry so a layout can hold or release it. */
export function useRisoFrame(frameRef, imgRef, id, registry) {
  useEffect(() => {
    const el = frameRef.current;
    const r = risoCard(el, imgRef.current, id);
    registry.current.set(el, r);
    return () => { r.stop(); registry.current.delete(el); };
  }, []);
}
export const risoHandlers = registry => ({
  onPointerEnter: e => { if (e.pointerType === 'mouse') registry.current.get(e.currentTarget)?.enter(e.nativeEvent); },
  onPointerMove: e => { if (e.pointerType === 'mouse') registry.current.get(e.currentTarget)?.move(e.nativeEvent); },
  onPointerLeave: e => { if (e.pointerType === 'mouse') registry.current.get(e.currentTarget)?.leave(e.nativeEvent); },
});
