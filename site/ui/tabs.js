// shadcn/ui Tabs on Radix Tabs: TabsRoot, TabsList, TabsTrigger, TabsContent.
// Nested radius: the list is 14px with 4px padding, so triggers are 10px. Active tab = lighter surface, no shadow.
import { html, Tabs, forwardRef } from '../core.js';
import { cn } from './cn.js';

export const TabsRoot = forwardRef(function TabsRoot({ className, ...p }, ref) {
  return html`<${Tabs.Root} ref=${ref} data-slot="tabs" className=${cn('flex flex-col gap-3', className)} ...${p} />`;
});
export const TabsList = forwardRef(function TabsList({ className, ...p }, ref) {
  return html`<${Tabs.List} ref=${ref} data-slot="tabs-list"
    className=${cn('inline-flex w-fit items-center rounded-[14px] border border-line bg-s1 p-1 text-fg2', className)} ...${p} />`;
});
export const TabsTrigger = forwardRef(function TabsTrigger({ className, ...p }, ref) {
  return html`<${Tabs.Trigger} ref=${ref} data-slot="tabs-trigger"
    className=${cn('inline-flex h-10 min-w-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-3.5 text-[14px] font-[550] cursor-pointer',
      'transition-[background-color,color,scale] duration-[180ms] hover:text-foreground active:scale-[.96] outline-none focus-visible:outline-2 focus-visible:outline-ring',
      'data-[state=active]:bg-s3 data-[state=active]:text-foreground disabled:pointer-events-none disabled:opacity-50', className)} ...${p} />`;
});
export const TabsContent = forwardRef(function TabsContent({ className, ...p }, ref) {
  return html`<${Tabs.Content} ref=${ref} data-slot="tabs-content" className=${cn('flex-1 outline-none', className)} ...${p} />`;
});
