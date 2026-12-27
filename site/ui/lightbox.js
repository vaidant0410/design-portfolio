// Shared lightbox: APP.lightbox(keys, index, fromEl). keys are DATA.works keys.
// shadcn Dialog (Radix) for focus trap, Escape and focus return, Motion for the shared-element grow: the frame starts at
// fromEl's rect and grows to the fitted size (image object-fit: cover throughout, so a cropped thumbnail opens without
// a jump). Closing shrinks it back into fromEl when you close on the image you opened, otherwise it fades.
// Left/right keys, swipe or drag on touch and mouse, Previous/Next buttons (text, no arrows), Escape, click outside.
// The controls sit on thin material; the count rolls its digits; a swipe lands with a 'snap' haptic. On phones the
// caption is one slim row (title and count) and its details open in a half sheet (ui/sheet.js).
import { html, useState, useEffect, useRef, Dialog, motion, AnimatePresence, RM, APP, DATA, img, haptic } from '../core.js';
import { Button } from './button.js';
import { Rolling } from './rolling.js';
import { Sheet } from './sheet.js';

let setLB = null;
APP.lightbox = (keys, index = 0, fromEl) => {
  keys = (keys || []).filter(k => DATA.works[k]); if (!keys.length || !setLB) return;
  const i = Math.max(0, Math.min(keys.length - 1, index | 0));
  const from = fromEl || document.activeElement;
  setLB({ open: true, keys, i, start: i, from, dir: 0, init: startRect(from), exit: null });
};

const EASE = [0.2, 0.8, 0.2, 1];
const CARD = 5; // the cream card round a print, as on the Work pages
const radiusOf = el => { const r = parseFloat(getComputedStyle(el).borderTopLeftRadius); return Number.isFinite(r) ? r : 12; };
function visibleRect(el) {
  if (!el?.isConnected || !el.getBoundingClientRect) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 8 || r.height < 8 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null;
  return { left: r.left, top: r.top, width: r.width, height: r.height, borderRadius: radiusOf(el) };
}
function startRect(from) { if (RM) return null; return visibleRect(from); }

function layout(vw, vh) {
  const phone = vw < 700;
  return phone ? { top: 64, bottom: 156, side: 12 } : { top: 68, bottom: 116, side: 40 };
}
function fit(k, vw, vh) {
  const w = DATA.works[k], L = layout(vw, vh);
  const aw = vw - L.side * 2 - CARD * 2, ah = Math.max(120, vh - L.top - L.bottom) - CARD * 2;
  const s = Math.min(aw / w.w, ah / w.h2, 1.6);
  const width = Math.round(w.w * s) + CARD * 2, height = Math.round(w.h2 * s) + CARD * 2;
  return { left: Math.round((vw - width) / 2), top: Math.round(L.top + (ah + CARD * 2 - height) / 2), width, height };
}

function useViewport() {
  const [v, set] = useState({ w: innerWidth, h: innerHeight });
  useEffect(() => { const f = () => set({ w: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return v;
}

const imgVariants = {
  enter: d => (RM ? { opacity: 0 } : { opacity: 0, x: d * 48 }),
  center: { opacity: 1, x: 0 },
  leave: d => (RM ? { opacity: 0 } : { opacity: 0, x: d * -48 }),
};
const frameVariants = { exit: c => c || { opacity: 0 } };

export function Lightbox() {
  const [s, set] = useState({ open: false, keys: [], i: 0 });
  const vp = useViewport();
  const content = useRef(null);
  useEffect(() => { setLB = set; return () => { setLB = null; }; }, []);

  // preload the neighbours
  useEffect(() => {
    if (!s.open || s.keys.length < 2) return;
    const n = s.keys.length;
    [s.keys[(s.i + 1) % n], s.keys[(s.i + n - 1) % n]].forEach(k => { const im = new Image(); im.src = img(k); im.decode().catch(() => {}); });
  }, [s.open, s.i]);

  const close = () => set(p => {
    if (!p.open) return p;
    const back = p.i === p.start && !RM ? visibleRect(p.from) : null;
    return { ...p, open: false, exit: back ? { ...back, opacity: 1, transition: { duration: 0.28, ease: EASE } } : { opacity: 0, scale: 0.96, transition: { duration: 0.18 } } };
  });
  const step = d => set(p => (p.keys.length < 2 ? p : { ...p, i: (p.i + d + p.keys.length) % p.keys.length, dir: d }));
  const [details, setDetails] = useState(false);
  useEffect(() => { if (!s.open) setDetails(false); }, [s.open]);
  const phone = vp.w < 700;

  const k = s.keys[s.i], w = k && DATA.works[k], many = s.keys.length > 1;
  const box = k ? fit(k, vp.w, vp.h) : null;

  return html`<${Dialog.Root} open=${s.open} onOpenChange=${o => !o && close()}>
    <${AnimatePresence} custom=${s.exit}>
      ${s.open && w && html`<${Dialog.Portal} forceMount key="lb">
        <${Dialog.Overlay} forceMount asChild>
          <${motion.div} className="lb-overlay" initial=${{ opacity: 0 }} animate=${{ opacity: 1 }} exit=${{ opacity: 0, transition: { duration: 0.2 } }} transition=${{ duration: 0.22 }} />
        <//>
        <${Dialog.Content} forceMount asChild aria-describedby=${undefined}
            onOpenAutoFocus=${e => { e.preventDefault(); content.current?.focus({ preventScroll: true }); }}
            onCloseAutoFocus=${e => { e.preventDefault(); const f = s.from; if (f?.isConnected) f.focus({ preventScroll: true }); }}
            onKeyDown=${e => { if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } }}>
          <div className="lb" ref=${content} tabIndex=${-1} onPointerDown=${e => { if (e.target === e.currentTarget) close(); }}>
            <${Dialog.Title} className="sr-only">${w.t}<//>
            <${motion.div} className="lb-frame"
                initial=${s.init ? { ...s.init, opacity: 1 } : { ...box, borderRadius: 2, opacity: 0, scale: RM ? 1 : 0.96 }}
                animate=${{ ...box, borderRadius: 2, opacity: 1, scale: 1 }}
                exit="exit" variants=${frameVariants}
                transition=${{ duration: RM ? 0.12 : 0.3, ease: EASE }}
                drag=${many ? 'x' : false} dragSnapToOrigin dragElastic=${0.35} dragConstraints=${{ left: 0, right: 0 }}
                onDragEnd=${(e, info) => { if (info.offset.x < -70 || info.velocity.x < -500) { haptic('snap'); step(1); } else if (info.offset.x > 70 || info.velocity.x > 500) { haptic('snap'); step(-1); } }}>
              <${AnimatePresence} initial=${false} custom=${s.dir}>
                <${motion.img} key=${k} src=${img(k)} alt=${w.a} draggable=${false} decoding="async"
                  custom=${s.dir} variants=${imgVariants} initial="enter" animate="center" exit="leave"
                  transition=${{ duration: 0.24, ease: EASE }} />
              <//>
            <//>
            <${motion.div} className="lb-bar" initial=${{ opacity: 0 }} animate=${{ opacity: 1 }} exit=${{ opacity: 0, transition: { duration: 0.12 } }} transition=${{ duration: 0.2, delay: RM ? 0 : 0.08 }}>
              ${many && html`<${Button} variant="outline" className="lb-prev mat-btn" onClick=${() => step(-1)}>Previous<//>`}
              ${phone ? html`<div className="lb-cap" aria-live="polite">
                <div className="lb-mini mat mat-thin sq">
                  <p className="lb-mini-t"><b>${w.t}</b><span>${many ? html`<${Rolling} value=${s.i + 1} /> of ${s.keys.length}` : w.m}</span></p>
                  <${Button} variant="outline" size="sm" className="mat-btn" aria-haspopup="dialog" onClick=${() => setDetails(true)}>Details<//>
                </div>
              </div>` : html`<div className="lb-cap" aria-live="polite">
                <p className="lb-t">${w.t}</p>
                <p className="lb-m">${w.m}${many ? html`<span className="lb-n"><${Rolling} value=${s.i + 1} /> of ${s.keys.length}</span>` : null}</p>
                ${w.h && html`<a className="lb-link" href=${w.h} target="_blank" rel="noopener">Watch it on Instagram</a>`}
              </div>`}
              ${many && html`<${Button} variant="outline" className="lb-next mat-btn" onClick=${() => step(1)}>Next<//>`}
            <//>
            <${Dialog.Close} asChild>
              <${Button} variant="outline" className="lb-close mat-btn">Close<//>
            <//>
            ${phone && html`<${Sheet} open=${details} onOpenChange=${setDetails} title=${w.t} detents=${[0.4, 0.9]}>
              <dl className="sheet-dl">
                <div><dt>Format</dt><dd>${w.m}</dd></div>
                <div><dt>In the picture</dt><dd>${w.a}</dd></div>
                ${many && html`<div><dt>Picture</dt><dd><${Rolling} value=${s.i + 1} /> of ${s.keys.length}</dd></div>`}
              </dl>
              ${w.h && html`<a className="lb-link" href=${w.h} target="_blank" rel="noopener">Watch it on Instagram</a>`}
            <//>`}
          </div>
        <//>
      <//>`}
    <//>
  <//>`;
}
