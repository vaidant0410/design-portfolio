// shadcn/ui parts for Notes and References. Uses the shell's ui/*.js when they exist, and falls back
// to the same Radix primitives (from core.js) when one is missing or fails to load.
import { html, Slider, Tabs, ToggleGroup, clsx } from '../../core.js';

const [sl, tb, tg, bt] = await Promise.allSettled([
  import('../../ui/slider.js'), import('../../ui/tabs.js'), import('../../ui/toggle-group.js'), import('../../ui/button.js'),
]);
const mod = r => (r.status === 'fulfilled' ? r.value : {});
const S = mod(sl), T = mod(tb), G = mod(tg), B = mod(bt);

/* ---------- Slider: SliderControl({ label, value, min, max, step, onValueChange, format }) ---------- */
function LocalSlider({ label, value, min, max, step = 1, onValueChange, format }) {
  return html`<label className="nt-sl">
    <span className="nt-sl-h"><span>${label}</span><output>${format ? format(value) : value}</output></span>
    <${Slider.Root} className="nt-sl-root" value=${[value]} min=${min} max=${max} step=${step}
      onValueChange=${v => onValueChange?.(v[0])} aria-label=${label}>
      <${Slider.Track} className="nt-sl-track"><${Slider.Range} className="nt-sl-range" /><//>
      <${Slider.Thumb} className="nt-sl-thumb" aria-label=${label} />
    <//>
  </label>`;
}
// The shell's control may hand back an array (Radix style) or a number; we always pass on a number.
export function Slide(props) {
  const C = S.SliderControl || LocalSlider;
  const on = v => props.onValueChange?.(Array.isArray(v) ? v[0] : v);
  return html`<div className="nt-slw"><${C} ...${props} onValueChange=${on} /></div>`;
}

/* ---------- Tabs ---------- */
export const TabsRoot = T.TabsRoot || (p => html`<${Tabs.Root} ...${p} className=${clsx('nt-tabs', p.className)} />`);
export const TabsList = T.TabsList || (p => html`<${Tabs.List} ...${p} className=${clsx('nt-tabs-list', p.className)} />`);
export const TabsTrigger = T.TabsTrigger || (p => html`<${Tabs.Trigger} ...${p} className=${clsx('nt-tabs-trig', p.className)} />`);
export const TabsContent = T.TabsContent || (p => html`<${Tabs.Content} ...${p} className=${clsx('nt-tabs-body', p.className)} />`);

/* ---------- Toggle group ---------- */
export const ToggleGroupRoot = G.ToggleGroupRoot || (p => html`<${ToggleGroup.Root} ...${p} className=${clsx('nt-tg', p.className)} />`);
export const ToggleItem = G.ToggleItem || (p => html`<${ToggleGroup.Item} ...${p} className=${clsx('nt-tg-item', p.className)} />`);

/* ---------- Button ---------- */
export const Button = B.Button || (({ variant = 'outline', size = 'md', className, ...p }) =>
  html`<button type="button" ...${p} className=${clsx('nt-btn', `nt-btn-${variant}`, `nt-btn-${size}`, className)} />`);

export const HAS = { slider: !!S.SliderControl, tabs: !!T.TabsRoot, toggle: !!G.ToggleGroupRoot, button: !!B.Button };
