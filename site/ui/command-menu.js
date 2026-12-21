// The command menu (cmdk in a shadcn Dialog). Cmd/Ctrl+K anywhere, or the Jump to button in the status bar.
// Lists every page, every project (DATA.scenes), the film, and contact actions. Keyboard first: type, arrows, Enter.
// openCommand() / APP.openCommand() open it from anywhere.
import { html, useState, useEffect, useSyncExternalStore, go, DATA, CONTACT, APP } from '../core.js';
import { CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem, CommandShortcut, CommandSeparator } from './command.js';
import { Icon } from './icons.js';

let open = false; const subs = new Set();
const setOpen = v => { open = typeof v === 'function' ? v(open) : v; subs.forEach(f => f()); };
export const openCommand = () => setOpen(true);
APP.openCommand = openCommand;
export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

const PAGES = [
  { hash: 'home', label: 'Home', icon: 'home', words: 'start particles' },
  { hash: 'work', label: 'Work', icon: 'work', words: 'projects case studies acm' },
  { hash: 'about', label: 'About', icon: 'about', words: 'me id card bio' },
  { hash: 'notes', label: 'Notes', icon: 'notes', words: 'how it is made tools process' },
  { hash: 'refs', label: 'References', icon: 'refs', words: 'inspiration links getgradients tools' },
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
  useEffect(() => { if (!isOpen) setQ(''); }, [isOpen]);

  const run = fn => () => { const el = selectedEl(); setOpen(false); requestAnimationFrame(() => fn(el)); };
  const page = hash => run(el => go(hash, el));

  return html`<${CommandDialog} open=${isOpen} onOpenChange=${setOpen}
      title="Jump to" description="Pages, projects and ways to reach me. Type to filter, Enter to open."
      commandProps=${{ label: 'Jump to', filter }}>
    <${CommandInput} placeholder="Jump to a page, a project or a contact" value=${q} onValueChange=${setQ} />
    <${CommandList}>
      <${CommandEmpty}>Nothing matches that. Try a project name, or “email”.<//>
      <${CommandGroup} heading="Pages">
        ${PAGES.map(p => html`<${CommandItem} key=${p.hash} value=${'page ' + p.label} keywords=${p.words.split(' ')} onSelect=${page(p.hash)}>
          <${Icon} name=${p.icon} size=${18} /><span>${p.label}</span>
        <//>`)}
        <${CommandItem} value="page the film" keywords=${['film', 'scroll', 'movie', 'reel']} onSelect=${run(() => follow('film/'))}>
          <${Icon} name="film" size=${18} /><span>The film</span><${CommandShortcut}>A scroll film of the work<//>
        <//>
      <//>
      <${CommandSeparator} />
      <${CommandGroup} heading="Projects">
        ${DATA.scenes.map(s => html`<${CommandItem} key=${s.id} value=${'project ' + s.title + ' ' + s.nav} keywords=${[s.id, s.nav]} onSelect=${page('work-' + s.id)}>
          <${Icon} name="work" size=${18} /><span className="truncate">${s.title}</span><${CommandShortcut}>${s.specs?.[0]?.[1] || ''}<//>
        <//>`)}
      <//>
      <${CommandSeparator} />
      <${CommandGroup} heading="Reach me">
        <${CommandItem} value="act copy email address" keywords=${['mail', CONTACT.email]} onSelect=${run(() => APP.copy(CONTACT.email, 'Email address copied'))}>
          <${Icon} name="copy" size=${18} /><span>Copy my email address</span><${CommandShortcut}>${CONTACT.email}<//>
        <//>
        <${CommandItem} value="act write an email" keywords=${['mailto', 'message']} onSelect=${run(() => follow('mailto:' + CONTACT.email))}>
          <${Icon} name="contact" size=${18} /><span>Write me an email</span>
        <//>
        <${CommandItem} value="act open linkedin" keywords=${['linkedin', 'profile']} onSelect=${run(() => follow(CONTACT.linkedin, true))}>
          <${Icon} name="link" size=${18} /><span>Open my LinkedIn</span><${CommandShortcut}>${CONTACT.linkedinName}<//>
        <//>
        <${CommandItem} value="act copy linkedin link" keywords=${['linkedin', 'url']} onSelect=${run(() => APP.copy(CONTACT.linkedin, 'LinkedIn link copied'))}>
          <${Icon} name="copy" size=${18} /><span>Copy my LinkedIn link</span>
        <//>
        <${CommandItem} value="act copy phone number" keywords=${['phone', 'call', 'whatsapp']} onSelect=${run(() => APP.copy(CONTACT.phone, 'Phone number copied'))}>
          <${Icon} name="phone" size=${18} /><span>Copy my phone number</span><${CommandShortcut}>${CONTACT.phone}<//>
        <//>
      <//>
    <//>
    <div className="cmd-foot" aria-hidden="true"><span><kbd>Enter</kbd> to open</span><span><kbd>Esc</kbd> to close</span><span><kbd>${isMac ? '⌘' : 'Ctrl'} K</kbd> from anywhere</span></div>
  <//>`;
}
