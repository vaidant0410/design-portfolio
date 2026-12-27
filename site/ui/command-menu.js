// The command menu (cmdk in a shadcn Dialog). Cmd/Ctrl+K anywhere, or the Jump to button in the status bar.
// Lists every page, every project (DATA.scenes), contact actions, and the blueprint of the page you are on. Keyboard first: type, arrows, Enter.
// openCommand() / APP.openCommand() open it from anywhere. On phones it is a half sheet (ui/sheet.js) that opens at
// half height without popping the keyboard, and goes to full height when you tap the search field.
import { html, Fragment, useState, useEffect, useRef, useSyncExternalStore, go, DATA, CONTACT, APP, haptic } from '../core.js';
import { Command, CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem, CommandShortcut, CommandSeparator } from './command.js';
import { Icon } from './icons.js';
import { Sheet } from './sheet.js';
import { toggleBlueprint, canBlueprint } from './page-tools.js';

const narrowMQ = matchMedia('(max-width: 600px)');
const useNarrow = () => useSyncExternalStore(f => (narrowMQ.addEventListener('change', f), () => narrowMQ.removeEventListener('change', f)), () => narrowMQ.matches);

let open = false, opener = null; const subs = new Set();
// the menu has no Radix trigger, so it remembers what had focus and hands it back itself
const setOpen = v => { const next = typeof v === 'function' ? v(open) : v; if (next && !open) opener = document.activeElement; open = next; subs.forEach(f => f()); };
export const openCommand = () => setOpen(true);
/** True while the command menu is open (the status bar swaps its search icon for a close icon). */
export const useCommandOpen = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => open);
APP.openCommand = openCommand;
export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

const PAGES = [
  { hash: 'home', label: 'Home', icon: 'home', words: 'start desk mat' },
  { hash: 'work', label: 'Work', icon: 'work', words: 'projects case studies acm' },
  { hash: 'about', label: 'About', icon: 'about', words: 'id card bio vaidant' },
  { hash: 'contact', label: 'Contact', icon: 'contact', words: 'email phone linkedin hire' },
];

// Open a link the way a click would (no window.open in the iframe).
function follow(href, blank) {
  const a = Object.assign(document.createElement('a'), { href });
  if (blank) { a.target = '_blank'; a.rel = 'noopener'; }
  document.body.appendChild(a); a.click(); a.remove();
}
// Word-start matches on the label first, then anywhere in it, then the keywords; loose letter order only on the label.
function filter(value, search, keywords = []) {
  const q = search.trim().toLowerCase(); if (!q) return 1;
  const v = value.toLowerCase().replace(/^(page|project|act) /, '');
  if (v.split(/[\s,/]+/).some(w => w.startsWith(q))) return 1;
  if (v.includes(q)) return 0.8;
  const k = keywords.join(' ').toLowerCase();
  if (k.split(/\s+/).some(w => w.startsWith(q))) return 0.6;
  if (k.includes(q)) return 0.4;
  let i = 0; for (const ch of v) if (ch === q[i]) i++;
  return i === q.length ? 0.1 : 0;
}
const selectedEl = () => document.querySelector('[cmdk-item][data-selected="true"]');

export function CommandMenu() {
  const isOpen = useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => open);
  const [q, setQ] = useState('');
  useEffect(() => {
    const k = e => {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !e.altKey) { e.preventDefault(); setOpen(o => !o); }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
  const was = useRef(false);
  useEffect(() => {
    if (isOpen) { was.current = true; return; }
    if (!was.current) return;
    was.current = false; setQ('');
    // after the dialog's exit, and only if nothing else has taken focus
    const t = setTimeout(() => { if (document.activeElement === document.body && opener?.isConnected) opener.focus({ preventScroll: true }); }, 320);
    return () => clearTimeout(t);
  }, [isOpen]);

  const narrow = useNarrow();
  const run = fn => () => { const el = selectedEl(); haptic('tap'); setOpen(false); requestAnimationFrame(() => fn(el)); };
  const page = hash => run(el => { opener = null; go(hash, el); });
  // where you are now carries the brass dashed line, as the bars do
  const here = location.hash.slice(1) || 'home';
  const mark = hash => (here === hash ? { 'aria-current': 'page' } : {});

  const items = html`<${Fragment}>
    <${CommandInput} placeholder="Search pages, projects and contacts" value=${q} onValueChange=${setQ} />
    <${CommandList}>
      <${CommandEmpty}>No matches<//>
      <${CommandGroup} heading="Pages">
        ${PAGES.map(p => html`<${CommandItem} key=${p.hash} value=${'page ' + p.label} keywords=${p.words.split(' ')} onSelect=${page(p.hash)} ...${mark(p.hash)}>
          <${Icon} name=${p.icon} size=${18} /><span>${p.label}</span>
        <//>`)}
      <//>
      <${CommandSeparator} />
      <${CommandGroup} heading="Projects">
        ${DATA.scenes.map(s => html`<${CommandItem} key=${s.id} value=${'project ' + s.title + ' ' + s.nav} keywords=${[s.id, s.nav]} onSelect=${page('work-' + s.id)} ...${mark('work-' + s.id)}>
          <${Icon} name="work" size=${18} /><span className="truncate">${s.title}</span><${CommandShortcut}>${s.specs?.[0]?.[1] || ''}<//>
        <//>`)}
      <//>
      ${canBlueprint() && html`<${CommandSeparator} />
      <${CommandGroup} heading="This page">
        <${CommandItem} value="act show the blueprint of this page" keywords=${['grid', 'layout', 'measure', 'columns']} onSelect=${run(() => toggleBlueprint())}>
          <${Icon} name="ruler" size=${18} /><span>Show this page as a blueprint</span><${CommandShortcut}>G<//>
        <//>
      <//>`}
      <${CommandSeparator} />
      <${CommandGroup} heading="Contact">
        <${CommandItem} value="act copy email address" keywords=${['mail', CONTACT.email]} onSelect=${run(() => APP.copy(CONTACT.email, 'Email address copied'))}>
          <${Icon} name="copy" size=${18} /><span>Copy email address</span><${CommandShortcut}>${CONTACT.email}<//>
        <//>
        <${CommandItem} value="act write an email" keywords=${['mailto', 'message']} onSelect=${run(() => follow('mailto:' + CONTACT.email))}>
          <${Icon} name="contact" size=${18} /><span>Write an email</span>
        <//>
        <${CommandItem} value="act open linkedin" keywords=${['linkedin', 'profile']} onSelect=${run(() => follow(CONTACT.linkedin, true))}>
          <${Icon} name="link" size=${18} /><span>Open LinkedIn</span><${CommandShortcut}>${CONTACT.linkedinName}<//>
        <//>
        <${CommandItem} value="act copy linkedin link" keywords=${['linkedin', 'url']} onSelect=${run(() => APP.copy(CONTACT.linkedin, 'LinkedIn link copied'))}>
          <${Icon} name="copy" size=${18} /><span>Copy LinkedIn link</span>
        <//>
        <${CommandItem} value="act copy phone number" keywords=${['phone', 'call', 'whatsapp']} onSelect=${run(() => APP.copy(CONTACT.phone, 'Phone number copied'))}>
          <${Icon} name="phone" size=${18} /><span>Copy phone number</span><${CommandShortcut}>${CONTACT.phone}<//>
        <//>
      <//>
    <//>
  <//>`;
  const desc = 'Pages, projects and contact details';
  if (narrow) return html`<${Sheet} open=${isOpen} onOpenChange=${setOpen} title="Jump to" description=${desc}
      detents=${[0.56, 0.92]} expandOnFocus=${true} className="cmd-sheet">
    <${Command} loop label="Jump to" filter=${filter}>${items}<//>
  <//>`;
  return html`<${CommandDialog} open=${isOpen} onOpenChange=${setOpen}
      title="Jump to" description=${desc}
      commandProps=${{ label: 'Jump to', filter }}>
    ${items}
  <//>`;
}
