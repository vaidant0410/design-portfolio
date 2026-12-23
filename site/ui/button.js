// shadcn/ui Button, ported to htm. Same shape as shadcn's source (cva variants, Slot for asChild),
// themed to our OKLCH tokens, continuous corners (.sq). Rules applied: 44px targets, press squash .96, no shadows (depth = lighter surface),
// alpha borders, visible focus. No arrows inside buttons.
import { html, React, Slot, cva, forwardRef } from '../core.js';
import { cn } from './cn.js';

export const buttonVariants = cva(
  "sq [--sq-r:12px] inline-flex items-center justify-center gap-2 whitespace-nowrap font-[550] leading-none select-none cursor-pointer " +
  "transition-[background-color,color,border-color,scale] duration-[180ms] ease-[cubic-bezier(.2,.8,.2,1)] active:scale-[.96] " +
  "disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
  "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        ghost: "text-fg2 hover:bg-s2 hover:text-foreground",
        outline: "border border-line2 bg-s1 text-foreground hover:bg-s2 hover:border-[color-mix(in_oklch,var(--fg)_26%,transparent)]",
        gold: "bg-gold text-gold-foreground hover:bg-[oklch(0.88_0.15_88)]",
      },
      size: {
        sm: "h-11 px-3.5 text-[0.8125rem]",
        md: "h-11 px-5 text-[0.9375rem]",
        lg: "h-12 px-6 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "md" },
  }
);

export const Button = forwardRef(function Button({ className, variant, size, asChild = false, type, ...props }, ref) {
  const Comp = asChild ? Slot : 'button';
  return html`<${Comp} ref=${ref} data-slot="button" type=${asChild ? undefined : (type || 'button')}
    className=${cn(buttonVariants({ variant, size }), className)} ...${props} />`;
});
