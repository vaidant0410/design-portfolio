// ACM Connect: the app links its engravings with a dashed line, so the screens here are linked the same way.
// Anime.js (tool 20) draws the line (an SVG line draw through a mask, so the dashes stay dashes)
// as far as you have read down the page; nothing is hidden while it draws.
import { html, useEffect, useRef, RM } from '../../core.js';
import { clamp } from './util.js';

export function DashedPath({ boxRef, scroller }) {
  const svgRef = useRef(null);
  useEffect(() => {
    const box = boxRef.current, svg = svgRef.current; if (!box || !svg) return;
    let A = null, anim = null, raf = 0, dead = false, len = 1;
    const progress = () => { const b = box.getBoundingClientRect(); return RM ? 1 : clamp((innerHeight * 0.82 - b.top) / Math.max(1, b.height * 0.92), 0, 1); };
    const seek = () => { raf = 0; if (anim) anim.seek(progress() * anim.duration); };
    function draw() {
      const b = box.getBoundingClientRect(); if (!b.width) return;
      const R = [...box.querySelectorAll(':scope > .wk-piece')].map(f => {
        const i = f.querySelector('.wk-open').getBoundingClientRect(), r = f.getBoundingClientRect();
        return { l: i.left - b.left, r: i.right - b.left, t: i.top - b.top, mid: (i.top + i.bottom) / 2 - b.top, b: r.bottom - b.top };
      });
      let d = ''; const nodes = [];
      for (let i = 0; i < R.length - 1; i++) {
        const a = R[i], c = R[i + 1];
        if (Math.abs(a.t - c.t) < 4) { d += `M${a.r + 4} ${a.mid}H${c.l - 4}`; nodes.push([a.r + 4, a.mid], [c.l - 4, c.mid]); }
        else {
          const x1 = (a.l + a.r) / 2, y1 = a.b + 6, x2 = (c.l + c.r) / 2, y2 = c.t - 6, my = (y1 + y2) / 2;
          d += `M${x1} ${y1}C${x1} ${my} ${x2} ${my} ${x2} ${y2}`; nodes.push([x1, y1], [x2, y2]);
        }
      }
      const W = b.width.toFixed(1), H = b.height.toFixed(1);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = `<defs><mask id="wk-pm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><path class="m" d="${d}"/></mask></defs>`
        + `<path class="d" d="${d}" mask="url(#wk-pm)"/>${nodes.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`).join('')}`;
      if (!A) return;
      anim?.revert?.();
      const m = svg.querySelector('path.m');
      try {
        const dr = A.svg.createDrawable(m);
        anim = A.animate(dr, { draw: ['0 0', '0 1'], duration: 1000, ease: 'linear', autoplay: false });
      } catch { anim = null; }
      seek();
    }
    import('../../vendor/anime.js').then(m => { if (dead) return; A = m; draw(); }).catch(() => {});
    const ro = new ResizeObserver(() => requestAnimationFrame(draw)); ro.observe(box);
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(seek); };
    const sc = scroller || window;
    sc.addEventListener('scroll', onScroll, { passive: true });
    draw();
    return () => { dead = true; ro.disconnect(); cancelAnimationFrame(raf); sc.removeEventListener('scroll', onScroll); try { anim?.revert?.(); } catch { /* ok */ } };
  }, [scroller]);
  return html`<svg className="wk-path" ref=${svgRef} aria-hidden="true"></svg>`;
}
