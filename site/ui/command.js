// shadcn/ui Command (cmdk) parts: Command, CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup,
// CommandItem, CommandSeparator, CommandShortcut. Dialog radius 20 with 6px list padding, so items are 14 (rule 1).
// The dialog is a regular material; text on it uses the vibrancy inks.
import { html, Command as C, forwardRef } from '../core.js';
import { cn } from './cn.js';
import { Icon } from './icons.js';
import { DialogRoot, DialogContent, DialogTitle, DialogDescription } from './dialog.js';

export const Command = forwardRef(function Command({ className, ...p }, ref) {
  return html`<${C} ref=${ref} data-slot="command"
    className=${cn('flex h-full w-full flex-col overflow-hidden bg-transparent text-[var(--vib-1)]', className)} ...${p} />`;
});

export function CommandDialog({ title = 'Command menu', description = 'Search for a command to run', children, className, commandProps, ...props }) {
  return html`<${DialogRoot} ...${props}>
    <${DialogContent} showClose=${false} className=${cn('mat mat-thick top-[max(12dvh,72px)] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-[35rem]', className)}>
      <${DialogTitle} className="sr-only">${title}<//>
      <${DialogDescription} className="sr-only">${description}<//>
      <${Command} loop ...${commandProps}>${children}<//>
    <//>
  <//>`;
}

export const CommandInput = forwardRef(function CommandInput({ className, ...p }, ref) {
  return html`<div data-slot="command-input-wrapper" className="flex h-14 items-center gap-3 border-b border-line px-4 [--icon-stroke:1.5]">
    <${Icon} name="search" size=${18} className="shrink-0 text-[var(--vib-2)]" />
    <${C.Input} ref=${ref} data-slot="command-input"
      className=${cn('flex h-full w-full bg-transparent text-[1rem] text-[var(--vib-1)] outline-none placeholder:text-[var(--vib-3)] disabled:cursor-not-allowed disabled:opacity-50', className)} ...${p} />
  </div>`;
});

export const CommandList = forwardRef(function CommandList({ className, ...p }, ref) {
  return html`<${C.List} ref=${ref} data-slot="command-list"
    className=${cn('max-h-[min(26.25rem,56dvh)] scroll-py-1.5 overflow-y-auto overflow-x-hidden overscroll-contain p-1.5', className)} ...${p} />`;
});

export const CommandEmpty = p => html`<${C.Empty} data-slot="command-empty" className="py-8 text-center text-[0.875rem] text-[var(--vib-2)]" ...${p} />`;

export const CommandGroup = forwardRef(function CommandGroup({ className, ...p }, ref) {
  return html`<${C.Group} ref=${ref} data-slot="command-group"
    className=${cn('overflow-hidden text-foreground [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[0.75rem] [&_[cmdk-group-heading]]:font-[600] [&_[cmdk-group-heading]]:text-[var(--vib-3)]', className)} ...${p} />`;
});

export const CommandSeparator = forwardRef(function CommandSeparator({ className, ...p }, ref) {
  return html`<${C.Separator} ref=${ref} data-slot="command-separator" className=${cn('-mx-1.5 my-1 h-px bg-[var(--mat-edge)]', className)} ...${p} />`;
});

export const CommandItem = forwardRef(function CommandItem({ className, ...p }, ref) {
  return html`<${C.Item} ref=${ref} data-slot="command-item"
    className=${cn('sq [--sq-r:14px] relative flex min-h-11 cursor-pointer select-none items-center gap-3 px-3 py-2 text-[0.9375rem] outline-none [--icon-stroke:1.6]',
      'data-[selected=true]:bg-[var(--mat-fill2)] data-[selected=true]:text-[var(--vib-1)] data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50',
      '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:text-[var(--vib-2)]', className)} ...${p} />`;
});

export const CommandShortcut = ({ className, ...p }) =>
  html`<span data-slot="command-shortcut" className=${cn('ml-auto truncate pl-3 text-[0.8125rem] text-[var(--vib-3)]', className)} ...${p} />`;
