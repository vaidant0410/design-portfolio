// shadcn/ui Slider on Radix Slider, plus SliderControl({ label, value, min, max, step, onValueChange, format }):
// a labelled slider row with the current value read out. value and onValueChange use plain numbers.
// The thumb is 20px to look at (16px inside its border) but has a 46px hit area. The value read-out rolls its digits (ui/rolling.js).
import { html, Slider as S, forwardRef, useId } from '../core.js';
import { cn } from './cn.js';
import { Rolling } from './rolling.js';

export const Slider = forwardRef(function Slider({ className, ...props }, ref) {
  return html`<${S.Root} ref=${ref} data-slot="slider"
    className=${cn('relative flex w-full touch-none select-none items-center h-11 data-[disabled]:opacity-50', className)} ...${props}>
    <${S.Track} data-slot="slider-track" className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-s3">
      <${S.Range} data-slot="slider-range" className="absolute h-full bg-foreground" />
    <//>
    <${S.Thumb} data-slot="slider-thumb"
      className="relative block size-5 shrink-0 rounded-full border-2 border-foreground bg-background cursor-grab active:cursor-grabbing transition-[scale] duration-[180ms] active:scale-[.96] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring before:absolute before:-inset-[15px] before:content-['']" />
  <//>`;
});

export function SliderControl({ label, value, min = 0, max = 100, step = 1, onValueChange, format = v => String(v), className, disabled }) {
  const id = useId();
  return html`<div className=${cn('grid gap-1', className)} data-slot="slider-control">
    <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
      <label id=${id} className="font-[550] text-foreground">${label}</label>
      <output className="tabular-nums text-fg2" aria-live="off"><${Rolling} value=${format(value)} duration=${0.16} /></output>
    </div>
    <${Slider} aria-labelledby=${id} value=${[value]} min=${min} max=${max} step=${step} disabled=${disabled}
      onValueChange=${v => onValueChange?.(v[0])} />
  </div>`;
}
