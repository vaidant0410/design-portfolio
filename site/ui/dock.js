// Magic UI Dock, ported: macOS magnification driven by pointer distance (Motion springs). Main navigation.
// Desktop: icon tiles with shadcn tooltips; tiles near the pointer grow upward. Touch / reduced motion: no magnification,
// icons with short labels so a 360px phone fits all six at 44px+. Taps give a light haptic tick. Contact is gold (Von Restorff).
import { html, useRef, useMemo, motion, useMotionValue, useSpring, useTransform, go, RM, COARSE, haptic } from '../core.js';
import { Icon } from './icons.js';
import { Tip } from './tooltip.js';

export const DOCK_ITEMS = [
  { id: 'home', label: 'Home', short: 'Home', icon: 'home', hash: 'home' },
  { id: 'work', label: 'Work', short: 'Work', icon: 'work', hash: 'work' },
  { id: 'film', label: 'The film', short: 'Film', icon: 'film', href: 'film/' },
  { id: 'about', label: 'About', short: 'About', icon: 'about', hash: 'about' },
  { id: 'notes', label: 'Notes', short: 'Notes', icon: 'notes', hash: 'notes' },
  { id: 'contact', label: 'Contact', short: 'Contact', icon: 'contact', hash: 'contact', gold: true },
];

const SIZE = 44, MAG = 62, DIST = 130;
const fine = !COARSE && matchMedia('(hover: hover) and (pointer: fine)').matches;
const magnify = fine && !RM;

function DockItem({ item, mouseX, current, onIntent }) {
  const ref = useRef(null);
  const distance = useTransform(mouseX, x => { const b = ref.current?.getBoundingClientRect(); return b ? x - b.left - b.width / 2 : Infinity; });
  const target = useTransform(distance, [-DIST, 0, DIST], [SIZE, MAG, SIZE], { clamp: true });
  const size = useSpring(target, { mass: 0.1, stiffness: 170, damping: 13 });
  const iconSize = useTransform(size, s => s * 0.46);

  const href = item.href || (item.hash === 'home' ? '#' : '#' + item.hash);
  const onClick = e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if (!current) haptic('tap');
    if (item.href) return;
    e.preventDefault(); go(item.hash, e.currentTarget);
  };
  const style = magnify ? { width: size, height: size } : undefined;
  const link = html`<${motion.a} ref=${ref} href=${href} className="dk sq" data-id=${item.id} data-gold=${item.gold || undefined}
      aria-current=${current ? 'page' : undefined} aria-label=${magnify ? item.label : undefined}
      style=${style} onClick=${onClick} onPointerEnter=${() => onIntent(item)} onFocus=${() => onIntent(item)}>
    <${motion.span} className="dk-ico" style=${magnify ? { width: iconSize, height: iconSize } : undefined}><${Icon} name=${item.icon} size="100%" /><//>
    ${!magnify && html`<span className="dk-label">${item.short}</span>`}
  <//>`;
  return magnify ? html`<${Tip} label=${item.label} sideOffset=${12}>${link}<//>` : link;
}

// onIntent(item): called on hover/focus, so the shell can prefetch that route's module.
export function Dock({ base, onIntent = () => {} }) {
  const mouseX = useMotionValue(Infinity);
  const handlers = useMemo(() => magnify ? {
    onPointerMove: e => e.pointerType === 'mouse' && mouseX.set(e.clientX),
    onPointerLeave: () => mouseX.set(Infinity),
  } : {}, []);
  return html`<nav className="dock" aria-label="Main" data-mag=${magnify || undefined}>
    <div className="dock-in mat mat-regular sq" ...${handlers}>
      ${DOCK_ITEMS.map(it => html`<${DockItem} key=${it.id} item=${it} mouseX=${mouseX} current=${it.hash === base} onIntent=${onIntent} />`)}
    </div>
  </nav>`;
}
