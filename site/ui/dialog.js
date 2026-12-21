// shadcn/ui Dialog on Radix Dialog. Parts: DialogRoot, DialogTrigger, DialogContent, DialogTitle, DialogDescription, DialogClose
// (plus DialogPortal, DialogOverlay, DialogHeader, DialogFooter like shadcn). Surface is lighter than the page (rule 8), no shadow,
// alpha border, radius 20. Enter/exit use CSS keyframes from shell.css (Radix waits for them before unmounting).
import { html, Dialog, forwardRef } from '../core.js';
import { cn } from './cn.js';
import { Icon } from './icons.js';

export const DialogRoot = Dialog.Root;
export const DialogTrigger = Dialog.Trigger;
export const DialogPortal = Dialog.Portal;
export const DialogClose = Dialog.Close;

export const DialogOverlay = forwardRef(function DialogOverlay({ className, ...props }, ref) {
  return html`<${Dialog.Overlay} ref=${ref} data-slot="dialog-overlay"
    className=${cn('fixed inset-0 z-[80] bg-[oklch(0.1_0.005_285/0.78)] data-[state=open]:animate-[ui-fade-in_200ms_ease-out] data-[state=closed]:animate-[ui-fade-out_150ms_ease-in]', className)} ...${props} />`;
});

// showClose: shadcn's corner close button (an X with a hidden "Close" label).
export const DialogContent = forwardRef(function DialogContent({ className, children, showClose = true, overlay = true, ...props }, ref) {
  return html`<${DialogPortal}>
    ${overlay && html`<${DialogOverlay} />`}
    <${Dialog.Content} ref=${ref} data-slot="dialog-content"
      className=${cn('fixed left-1/2 top-1/2 z-[81] grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 sm:max-w-lg',
        'rounded-[20px] border border-line2 bg-s2 p-6 text-foreground outline-none',
        'data-[state=open]:animate-[ui-pop-in_220ms_cubic-bezier(.2,.8,.2,1)] data-[state=closed]:animate-[ui-pop-out_150ms_ease-in]', className)} ...${props}>
      ${children}
      ${showClose && html`<${Dialog.Close} className="absolute right-3 top-3 grid size-11 place-items-center rounded-[14px] text-fg2 transition-colors hover:bg-s3 hover:text-foreground active:scale-[.96] outline-none focus-visible:outline-2 focus-visible:outline-ring">
        <${Icon} name="close" size=${18} sw=${1.6} /><span className="sr-only">Close</span>
      <//>`}
    <//>
  <//>`;
});

export const DialogHeader = ({ className, ...p }) => html`<div data-slot="dialog-header" className=${cn('flex flex-col gap-2 text-left', className)} ...${p} />`;
export const DialogFooter = ({ className, ...p }) => html`<div data-slot="dialog-footer" className=${cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)} ...${p} />`;

export const DialogTitle = forwardRef(function DialogTitle({ className, ...props }, ref) {
  return html`<${Dialog.Title} ref=${ref} data-slot="dialog-title" className=${cn('text-lg font-[650] leading-tight', className)} ...${props} />`;
});
export const DialogDescription = forwardRef(function DialogDescription({ className, ...props }, ref) {
  return html`<${Dialog.Description} ref=${ref} data-slot="dialog-description" className=${cn('text-sm text-fg2', className)} ...${props} />`;
});
