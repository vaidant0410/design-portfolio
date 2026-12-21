// PixiJS (tool 17): the z0d1ak posts lie on a sea floor. Pick one up and drag it: it tilts with
// its speed, trails bubbles, and when you let go it carries on a little and springs into its place.
// Dropping it among the others reorders them (the Layers panel follows). A tap opens it full size.
// Keyboard: each post has a focusable button over it; Enter opens it, the arrow keys move it.
import { html, useEffect, useRef, useState, RM, img, DATA } from '../../core.js';
import { DPR, clamp, onVisible, visibility, hexRgb, WORKS } from './util.js';

const SAND = 0xd6c9a8, SAND2 = 0xb3a681;

function layout(order, W) {
  const per = W >= 680 ? 3 : 2, gap = W >= 680 ? 26 : 14, top = W >= 680 ? 56 : 40;
  const th = W >= 680 ? clamp(W * 0.3, 150, 290) : W * 0.56;
  const rects = {}; let y = top;
  for (let i = 0; i < order.length; i += per) {
    const row = order.slice(i, i + per), ars = row.map(k => WORKS[k].w / WORKS[k].h2);
    const h = Math.min(th, (W - 40 - gap * (row.length - 1)) / ars.reduce((a, b) => a + b, 0));
    const rw = ars.reduce((a, b) => a + b * h, 0) + gap * (row.length - 1);
    let x = (W - rw) / 2;
    row.forEach((k, j) => { const w = ars[j] * h; rects[k] = { x, y, w, h, cx: x + w / 2, cy: y + h / 2 }; x += w + gap; });
    y += h + gap + (W >= 680 ? 14 : 8);
  }
  return { rects, H: y + (W >= 680 ? 60 : 44) };
}

export function SeaFloor({ keys, onOrder, openAt, say }) {
  const host = useRef(null), btns = useRef({});
  const order = useRef(keys.slice());
  const [rects, setRects] = useState(() => ({}));
  const [H, setH] = useState(520);
  const api = useRef(null);

  useEffect(() => {
    let dead = false, app = null, cleanup = [];
    const el = host.current;
    const start = async () => {
      const PIXI = await import('../../vendor/pixi.js');
      if (dead) return;
      app = new PIXI.Application();
      const W0 = el.clientWidth, L0 = layout(order.current, W0);
      await app.init({ width: W0, height: L0.H, backgroundAlpha: 0, antialias: true, resolution: DPR(), autoDensity: true, preference: 'webgl' });
      if (dead) { app.destroy(true); return; }
      const canvas = app.canvas; canvas.className = 'wk-sea-cv'; canvas.setAttribute('aria-hidden', 'true');
      canvas.style.touchAction = 'pan-y';
      el.prepend(canvas);
      app.stage.eventMode = 'none'; app.stage.sortableChildren = true;

      const sand = new PIXI.Graphics(); sand.zIndex = 0; app.stage.addChild(sand);
      const bubG = new PIXI.Graphics(); bubG.zIndex = 50; app.stage.addChild(bubG);
      const items = {};
      // load the posts as textures from the page's own files
      await Promise.all(order.current.map(async k => {
        const im = new Image(); im.decoding = 'async'; im.src = img(k);
        try { await im.decode(); } catch { await new Promise(r => { im.onload = r; im.onerror = r; }); }
        if (dead) return;
        const tex = PIXI.Texture.from(im);
        const c = new PIXI.Container(); c.zIndex = 10;
        const sp = new PIXI.Sprite(tex); const mask = new PIXI.Graphics(); const edge = new PIXI.Graphics();
        c.addChild(sp, mask, edge); sp.mask = mask;
        app.stage.addChild(c);
        items[k] = { k, c, sp, mask, edge, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, s: 1, w: 0, h: 0, tx: 0, ty: 0 };
      }));
      if (dead) return;

      let W = W0, LAY = L0;
      const shape = it => {
        const r = Math.min(12, it.w * 0.06);
        it.sp.width = it.w; it.sp.height = it.h; it.sp.x = -it.w / 2; it.sp.y = -it.h / 2;
        it.mask.clear().roundRect(-it.w / 2, -it.h / 2, it.w, it.h, r).fill(0xffffff);
        it.edge.clear().roundRect(-it.w / 2, -it.h / 2, it.w, it.h, r).stroke({ width: 1, color: 0xffffff, alpha: 0.22 });
      };
      function drawSand() {
        const h = LAY.H, y0 = h - (W >= 680 ? 120 : 84);
        sand.clear();
        sand.moveTo(0, y0 + 18);
        for (let x = 0; x <= W; x += 24) sand.lineTo(x, y0 + 12 + Math.sin(x * 0.012) * 10 + Math.sin(x * 0.041) * 4);
        sand.lineTo(W, h).lineTo(0, h).closePath().fill({ color: SAND, alpha: 0.42 });
        for (let j = 0; j < 4; j++) {
          const yy = y0 + 38 + j * 20; sand.moveTo(0, yy);
          for (let x = 0; x <= W; x += 20) sand.lineTo(x, yy + Math.sin(x * 0.02 + j * 1.7) * 3);
          sand.stroke({ width: 1, color: SAND2, alpha: 0.28 });
        }
      }
      function relayout(snap) {
        W = el.clientWidth; LAY = layout(order.current, W);
        app.renderer.resize(W, LAY.H); setH(LAY.H);
        order.current.forEach(k => {
          const it = items[k], r = LAY.rects[k]; if (!it) return;
          it.w = r.w; it.h = r.h; it.tx = r.cx; it.ty = r.cy; shape(it);
          if (snap) { it.x = it.tx; it.y = it.ty; it.vx = it.vy = 0; }
        });
        drawSand();
        setRects({ ...LAY.rects });
      }
      relayout(true);

      // bubbles
      const bubbles = [];
      const puff = (x, y, n, spread = 14) => { if (RM) return; for (let i = 0; i < n && bubbles.length < 140; i++) bubbles.push({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread, r: 1.5 + Math.random() * 4.5, vy: -(30 + Math.random() * 60), t: 0, ph: Math.random() * 6 }); };

      // dragging
      let drag = null, press = null, longT = 0;
      const local = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (LAY.H / r.height)]; };
      const hit = (x, y) => {
        let best = null;
        order.current.forEach(k => { const it = items[k]; if (it && Math.abs(x - it.x) < it.w / 2 && Math.abs(y - it.y) < it.h / 2 && (!best || it.c.zIndex >= best.c.zIndex)) best = it; });
        return best;
      };
      const blockTouch = e => { if (drag) e.preventDefault(); };
      canvas.addEventListener('touchmove', blockTouch, { passive: false });
      function pickUp(it, x, y, pid) {
        drag = { it, ox: x - it.x, oy: y - it.y, lx: x, ly: y, lt: performance.now(), pid };
        it.c.zIndex = 40; el.classList.add('is-drag'); try { canvas.setPointerCapture(pid); } catch { /* ok */ }
        puff(it.x, it.y + it.h / 2, 8, it.w * 0.6);
      }
      const down = e => {
        if (e.button > 0) return;
        const [x, y] = local(e), it = hit(x, y); if (!it) return;
        press = { it, x, y, t: performance.now(), pid: e.pointerId, type: e.pointerType };
        if (e.pointerType !== 'mouse') longT = setTimeout(() => { if (press) { pickUp(press.it, press.x, press.y, press.pid); navigator.vibrate?.(8); } }, 220);
      };
      const move = e => {
        const [x, y] = local(e);
        if (!drag && press && e.pointerId === press.pid) {
          const d = Math.hypot(x - press.x, y - press.y);
          if (press.type === 'mouse' && d > 4) pickUp(press.it, press.x, press.y, press.pid);
          else if (press.type !== 'mouse' && d > 8) { clearTimeout(longT); press = null; } // that was a scroll
        }
        if (!drag || e.pointerId !== drag.pid) {
          if (e.pointerType === 'mouse') canvas.style.cursor = hit(x, y) ? 'grab' : '';
          return;
        }
        const it = drag.it, now = performance.now(), dt = Math.max(1, now - drag.lt) / 1000;
        it.vx = (x - drag.lx) / dt * 0.6 + it.vx * 0.4; it.vy = (y - drag.ly) / dt * 0.6 + it.vy * 0.4;
        drag.lx = x; drag.ly = y; drag.lt = now;
        it.x = x - drag.ox; it.y = y - drag.oy;
        if (Math.hypot(it.vx, it.vy) > 260 && Math.random() < 0.5) puff(it.x - Math.sign(it.vx) * it.w * 0.4, it.y + it.h * 0.3, 1, 10);
        // reorder: the post takes the place of whichever slot its centre is nearest
        let best = null, bd = Infinity;
        order.current.forEach(k => { const r = LAY.rects[k], dd = Math.hypot(it.x - r.cx, it.y - r.cy); if (dd < bd) { bd = dd; best = k; } });
        if (best && best !== it.k) {
          const o = order.current.filter(k => k !== it.k), at = order.current.indexOf(best);
          o.splice(at, 0, it.k); order.current = o;
          const keep = { x: it.x, y: it.y }; relayout(false); it.x = keep.x; it.y = keep.y;
        }
      };
      const up = e => {
        clearTimeout(longT);
        if (drag && (!e || e.pointerId === drag.pid)) {
          const it = drag.it; drag = null; el.classList.remove('is-drag'); canvas.style.cursor = '';
          // a throw carries on toward the slot nearest where it would glide to
          const gx = it.x + it.vx * 0.18, gy = it.y + it.vy * 0.18;
          let best = it.k, bd = Infinity;
          order.current.forEach(k => { const r = LAY.rects[k], dd = Math.hypot(gx - r.cx, gy - r.cy); if (dd < bd) { bd = dd; best = k; } });
          if (best !== it.k) { const o = order.current.filter(k => k !== it.k); o.splice(order.current.indexOf(best), 0, it.k); order.current = o; const keep = { x: it.x, y: it.y }; relayout(false); it.x = keep.x; it.y = keep.y; }
          setTimeout(() => { it.c.zIndex = 10; }, 400);
          onOrder(order.current.slice(), it.k);
        } else if (press && e && e.pointerId === press.pid && performance.now() - press.t < 450) {
          openAt(press.it.k, btns.current[press.it.k]);
        }
        press = null;
      };
      canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { clearTimeout(longT); press = null; if (drag) up(); });
      canvas.addEventListener('pointerleave', () => { if (!drag) canvas.style.cursor = ''; });

      // the loop: springs with a little overshoot, tilt from speed, rising bubbles
      let amb = 0;
      app.ticker.add(tk => {
        const dt = Math.min(0.05, tk.deltaMS / 1000);
        order.current.forEach(k => {
          const it = items[k]; if (!it) return;
          if (!drag || drag.it !== it) {
            const K = 150, D = 15;
            it.vx += (K * (it.tx - it.x) - D * it.vx) * dt; it.vy += (K * (it.ty - it.y) - D * it.vy) * dt;
            if (RM) { it.x = it.tx; it.y = it.ty; it.vx = it.vy = 0; } else { it.x += it.vx * dt; it.y += it.vy * dt; }
            if (Math.abs(it.vx) + Math.abs(it.vy) > 140 && Math.random() < 0.15) puff(it.x, it.y + it.h * 0.4, 1, it.w * 0.5);
          }
          const wantR = clamp(it.vx * 0.00045, -0.22, 0.22), wantS = drag && drag.it === it ? 1.06 : 1;
          it.rot += (wantR - it.rot) * Math.min(1, dt * 10); it.s += (wantS - it.s) * Math.min(1, dt * 14);
          it.c.position.set(it.x, it.y); it.c.rotation = RM ? 0 : it.rot; it.c.scale.set(it.s);
        });
        // a few bubbles rise from the sand on their own
        amb += dt; if (!RM && amb > 0.55) { amb = 0; puff(Math.random() * W, LAY.H - 40 - Math.random() * 40, 1, 4); }
        bubG.clear();
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i]; b.t += dt; b.y += b.vy * dt; b.x += Math.sin(b.t * 4 + b.ph) * 18 * dt; b.r += dt * 0.8;
          if (b.y < -10 || b.t > 6) { bubbles.splice(i, 1); continue; }
          bubG.circle(b.x, b.y, b.r).fill({ color: 0xffffff, alpha: 0.06 }).stroke({ width: 1.2, color: 0xffffff, alpha: Math.min(0.55, 1.2 - b.t * 0.2) });
        }
      });
      const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - W) > 1) relayout(true); }); ro.observe(el);
      const unvis = visibility(el, v => { v ? app.ticker.start() : app.ticker.stop(); });
      api.current = {
        move(k, d) {
          const i = order.current.indexOf(k), j = i + d; if (i < 0 || j < 0 || j >= order.current.length) return false;
          const o = order.current.slice(); o.splice(i, 1); o.splice(j, 0, k); order.current = o; relayout(false);
          const it = items[k]; puff(it.tx, it.ty + it.h / 2, 10, it.w * 0.6); onOrder(o.slice(), k, true); return true;
        },
      };
      cleanup.push(() => { ro.disconnect(); unvis(); canvas.removeEventListener('touchmove', blockTouch); });
    };
    cleanup.push(onVisible(el, () => { start().catch(() => {}); }));
    return () => { dead = true; cleanup.forEach(f => f()); api.current = null; try { app?.destroy(true, { children: true, texture: true }); } catch { /* ok */ } };
  }, []);

  const key = (k, e) => {
    const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (d) { e.preventDefault(); if (api.current?.move(k, d)) setTimeout(() => btns.current[k]?.focus({ preventScroll: true }), 0); }
  };
  return html`<div className="wk-sea" ref=${host} style=${{ height: H + 'px' }}>
    ${keys.map(k => { const r = rects[k]; return html`<button type="button" key=${k} className="wk-sea-b" ref=${b => { btns.current[k] = b; }}
      style=${r ? { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' } : { display: 'none' }}
      aria-label=${`${WORKS[k].t}. Open full size. Use the arrow keys to move it earlier or later.`}
      onClick=${e => openAt(k, e.currentTarget)} onKeyDown=${e => key(k, e)}></button>`; })}
  </div>`;
}
