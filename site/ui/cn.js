// shadcn's cn(): merge class lists, later Tailwind classes win.
import { clsx, twMerge } from '../core.js';
export const cn = (...a) => twMerge(clsx(a));
