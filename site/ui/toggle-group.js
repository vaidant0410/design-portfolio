// shadcn/ui ToggleGroup on Radix ToggleGroup: ToggleGroupRoot ({ type: 'single'|'multiple', variant, size }), ToggleItem.
import { html, ToggleGroup, cva, forwardRef, createContext, useContext } from '../core.js';
import { cn } from './cn.js';

export const toggleVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-[550] text-fg2 cursor-pointer transition-[background-color,color,scale] duration-[180ms] " +
  "hover:bg-s2 hover:text-foreground active:scale-[.96] disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:outline-2 focus-visible:outline-ring " +
  "data-[state=on]:bg-s3 data-[state=on]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: { default: "bg-transparent", outline: "border border-line bg-transparent" },
      size: { sm: "h-11 min-w-11 px-3 text-[0.8125rem]", md: "h-11 min-w-11 px-3.5 text-[0.875rem]", lg: "h-12 min-w-12 px-4 text-[0.9375rem]" },
    },
    defaultVariants: { variant: "default", size: "md" },
  }
);

const Ctx = createContext({ variant: 'default', size: 'md' });

// Outer radius 14, padding 4, items 10 (rule 1).
export const ToggleGroupRoot = forwardRef(function ToggleGroupRoot({ className, variant = 'default', size = 'md', children, ...p }, ref) {
  return html`<${ToggleGroup.Root} ref=${ref} data-slot="toggle-group"
    className=${cn('sq [--sq-r:14px] inline-flex w-fit items-center gap-1 border border-line bg-s1 p-1', className)} ...${p}>
    <${Ctx.Provider} value=${{ variant, size }}>${children}<//>
  <//>`;
});
export const ToggleItem = forwardRef(function ToggleItem({ className, variant, size, ...p }, ref) {
  const c = useContext(Ctx);
  return html`<${ToggleGroup.Item} ref=${ref} data-slot="toggle-group-item"
    className=${cn(toggleVariants({ variant: variant || c.variant, size: size || c.size }), 'sq [--sq-r:10px]', className)} ...${p} />`;
});
