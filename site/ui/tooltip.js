// shadcn/ui Tooltip on Radix Tooltip. Tip({ label, children, side }) wraps one focusable child.
// The shell mounts one TooltipProvider at the root, so Tip works anywhere inside the app.
import { html, Tooltip, forwardRef } from '../core.js';
import { cn } from './cn.js';

export const TooltipProvider = ({ delayDuration = 350, skipDelayDuration = 250, ...p }) =>
  html`<${Tooltip.Provider} delayDuration=${delayDuration} skipDelayDuration=${skipDelayDuration} ...${p} />`;
export const TooltipRoot = Tooltip.Root;
export const TooltipTrigger = Tooltip.Trigger;

export const TooltipContent = forwardRef(function TooltipContent({ className, sideOffset = 8, children, ...props }, ref) {
  // A tooltip still closes on Escape, but marks the event so the shell's Escape (walk back toward home) still runs.
  return html`<${Tooltip.Portal}><${Tooltip.Content} ref=${ref} data-slot="tooltip-content" sideOffset=${sideOffset}
    onEscapeKeyDown=${e => { e.__tooltip = true; }}
    className=${cn('z-[90] w-fit select-none rounded-[8px] border border-line2 bg-s3 px-2.5 py-1.5 text-[12px] font-[550] leading-none text-foreground',
      'origin-[var(--radix-tooltip-content-transform-origin)] data-[state=closed]:animate-[ui-tip-out_120ms_ease-in] data-[state=delayed-open]:animate-[ui-tip-in_160ms_cubic-bezier(.2,.8,.2,1)] data-[state=instant-open]:animate-[ui-tip-in_120ms_cubic-bezier(.2,.8,.2,1)]', className)}
    ...${props}>${children}<//><//>`;
});

export function Tip({ label, children, side = 'top', sideOffset = 8, disabled = false }) {
  if (disabled || !label) return children;
  return html`<${Tooltip.Root}>
    <${Tooltip.Trigger} asChild>${children}<//>
    <${TooltipContent} side=${side} sideOffset=${sideOffset}>${label}<//>
  <//>`;
}
