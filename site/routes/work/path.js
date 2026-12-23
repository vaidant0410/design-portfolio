// ACM Connect: the app links its engravings with a dashed line, so the screens here are linked the same way.
// The line is revealed (through a mask, so the dashes stay dashes) as far as you have read down the page.
import { html, useEffect, useRef, RM } from '../../core.js';
import { quality } from '../../lib/quality.js';
import { clamp } from './util.js';

export function DashedPath({ boxRef, scroller, selector = ':scope > .wk-piece' }) {
  const svgRef = useRef(null);
  useEffect(() => {
    const box = boxRef.current, svg = svgRef.current; if (!box || !svg) return;
    let raf = 0, masks = [], lens = [], total = 1;
    const seek = () => {
      raf = 0;
      const b = box.getBoundingClientRect();
      const p = RM || quality.tier === 0 ? 1 : clamp((innerHeight * 0.82 - b.top) / Math.max(1, b.height * 0.92), 0, 1);
      let run = p * total;
      masks.forEach((m, i) => { m.style.strokeDashoffset = 1 - clamp(run / lens[i], 0, 1); run -= lens[i]; });
    };
    function draw() {
      const b = box.getBoundingClientRect(); if (!b.width) return;
      // offsets, not client rects: a transform on an ancestor mid-transition must not skew the line
      const R = [...box.querySelectorAll(selector)].map(f => {
        let l = 0, t = 0; for (let e = f; e && e !== box; e = e.offsetParent) { l += e.offsetLeft; t += e.offsetTop; }
        return { l, r: l + f.offsetWidth, t, b: t + f.offsetHeight, x: l + f.offsetWidth / 2 };
      });
      const segs = [], nodes = [];
      for (let i = 0; i < R.length - 1; i++) {
        const a = R[i], c = R[i + 1];
        if (c.l > a.r) { // side by side: leave one screen low and arrive high (then the other way round)
          const h = a.b - a.t, y1 = a.t + h * (i % 2 ? 0.3 : 0.68), y2 = c.t + (c.b - c.t) * (i % 2 ? 0.68 : 0.3), x1 = a.r + 8, x2 = c.l - 8, k = (x2 - x1) * 0.75;
          segs.push(`M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`); nodes.push([x1, y1], [x2, y2]);
        } else {
          const x1 = a.x, y1 = a.b + 10, x2 = c.x, y2 = c.t - 10, k = Math.max(24, (y2 - y1) * 0.9);
          segs.push(`M${x1} ${y1}C${x1} ${y1 + k} ${x2} ${y2 - k} ${x2} ${y2}`); nodes.push([x1, y1], [x2, y2]);
        }
      }
      const W = b.width.toFixed(1), H = box.offsetHeight;
      svg.setAttribute('viewBox', `0 0 ${box.offsetWidth} ${H}`);
      svg.innerHTML = `<defs><mask id="wk-pm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${segs.map(d => `<path class="m" pathLength="1" d="${d}"/>`).join('')}</mask></defs>`
        + `<path class="d" d="${segs.join('')}" mask="url(#wk-pm)"/>${nodes.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>`).join('')}`;
      // one mask per stretch, so the line is drawn end to end rather than all stretches at once
      masks = [...svg.querySelectorAll('path.m')]; lens = masks.map(m => m.getTotalLength() || 1); total = lens.reduce((a, b) => a + b, 0) || 1; seek();
    }
    const ro = new ResizeObserver(() => requestAnimationFrame(draw)); ro.observe(box);
    const onScroll = () => { if (!raf && quality.tier > 0) raf = requestAnimationFrame(seek); };
    const sc = scroller || window;
    sc.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    draw();
    return () => { ro.disconnect(); cancelAnimationFrame(raf); sc.removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); };
  }, [scroller]);
  return html`<svg className="wk-path" ref=${svgRef} aria-hidden="true"></svg>`;
}
