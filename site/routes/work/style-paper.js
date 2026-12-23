// Code2Create header as a layered paper-cut lightbox (style 1 of the "17 animation styles" reel).
// The night of his C2C site rebuilt from sheets of cut paper: a backlit sky with pinhole stars and a
// moon, torn-edge hills, a cherry tree cut with a knife, blossom clusters and little five-petal flowers,
// paper lanterns hanging from the branches, petals cut from pink paper. Every sheet is drawn once into
// its own canvas (flat colour, fibres, a lit cut edge, the soft shadow it casts on the sheet behind),
// then each frame only slides the sheets for parallax (pointer and scroll) and draws the lanterns and petals.
// Pointer near a lantern swings it; pointing at the sky or tapping sends a gust of petals.
// Reduced motion: one still picture. Phones: fewer sheets and flowers, no pointer parallax.
import { html, useEffect, useRef, RM } from '../../core.js';
import { quality, onQuality } from '../../lib/quality.js';
import { rng, hash, clamp, visibility } from './util.js';
import { noise2, makeCanvas, fibreTile, headerScroll, scheduler, fitSize, markStyled } from './style-kit.js';

/* his C2C palette (DATA.scenes c2c: pal #3a1c2e #050304 #E38AAB #B44E75, swatches #49290D #6A4359), in OKLCH */
const C = {
  skyTop: 'oklch(0.17 0.04 340)', skyMid: 'oklch(0.27 0.075 345)', skyLow: 'oklch(0.5 0.13 355)', skyGlow: 'oklch(0.72 0.11 20)',
  star: 'oklch(0.97 0.03 80)', moon: 'oklch(0.94 0.04 85)', moonEdge: 'oklch(0.83 0.07 60)',
  cloud: 'oklch(0.36 0.07 338)', cloud2: 'oklch(0.3 0.06 336)',
  far: 'oklch(0.44 0.11 353)', farTree: 'oklch(0.5 0.12 356)',
  mid: 'oklch(0.28 0.075 348)', midTree: 'oklch(0.34 0.09 352)',
  bark: 'oklch(0.16 0.03 25)',
  bloomBack: 'oklch(0.52 0.14 356)', bloom: 'oklch(0.72 0.12 356)', flower: 'oklch(0.88 0.06 355)', flowerEye: 'oklch(0.58 0.15 0)',
  ground: 'oklch(0.115 0.02 345)', grass: 'oklch(0.15 0.03 345)',
  petal: ['oklch(0.78 0.11 356)', 'oklch(0.6 0.14 356)', 'oklch(0.86 0.07 355)'],
  lanternFrame: 'oklch(0.15 0.03 20)', lanternIn: 'oklch(0.93 0.09 80)', lanternMid: 'oklch(0.8 0.14 45)', lanternOut: 'oklch(0.6 0.17 25)',
};

export default function PaperWorld({ s, hostRef }) {
  const cv = useRef(null);
  useEffect(() => {
    const canvas = cv.current, host = hostRef.current; if (!canvas || !host) return;
    const g = canvas.getContext('2d');
    const N = noise2(hash('c2c-paper')), grain = fibreTile(256, 11, { light: 0.06, dark: 0.065, fibres: 120 });
    // a ragged mask for torn edges: short streaks cut out of the pale band so it reads as fibres
    const rag = makeCanvas(64, 64); { const y = rag.getContext('2d'), R = rng(7); for (let i = 0; i < 220; i++) { y.fillStyle = `rgba(0,0,0,${0.4 + R() * 0.6})`; y.fillRect(R() * 64, R() * 64, 0.6 + R() * 2.2, 1 + R() * 3.5); } }
    let S = null, flat = null, sheets = [], tree = null, lanterns = [], sprites = null;
    const petals = [];
    const par = { x: 0, y: 0, tx: 0, ty: 0 }; let sy = 0, on = true, last = 0, lastGust = 0, px = -1, pvx = 0, pt = 0, drawn = false;

    /* ---------------------------------------------- one sheet of paper */
    // shape(P, sc) adds the outline to a Path2D in scene px; box is the sheet's bounds in scene px.
    function sheet({ box, shape, fill, depth, shadow = [8, 3, 5, 0.5], rim = 'oklch(1 0 0 / .22)', torn = false, tex = 1, extra }) {
      const { d } = S, [bx, by, bw, bh] = box;
      const c = makeCanvas(bw * d, bh * d), x = c.getContext('2d');
      x.setTransform(d, 0, 0, d, -bx * d, -by * d);
      const P = new Path2D(); shape(P);
      // the shadow it casts on the sheet behind (soft, offset down and right: the light is up and left)
      const [blur, dx, dy, a] = shadow;
      x.save(); x.shadowColor = `rgba(8,2,6,${a})`; x.shadowBlur = blur * d; x.shadowOffsetX = dx * d; x.shadowOffsetY = dy * d;
      x.fillStyle = typeof fill === 'function' ? fill(x) : fill; x.fill(P); x.restore();
      x.save(); x.clip(P);
      // a little light falls off across a sheet; fibres and tooth on top
      const lg = x.createLinearGradient(0, by, 0, by + bh); lg.addColorStop(0, 'rgba(255,240,245,.05)'); lg.addColorStop(1, 'rgba(0,0,0,.14)');
      x.fillStyle = lg; x.fillRect(bx, by, bw, bh);
      if (tex) { x.globalAlpha = tex; x.fillStyle = x.createPattern(grain, 'repeat'); x.setTransform(d * 0.5, 0, 0, d * 0.5, -bx * d, -by * d); x.fillRect(bx * 2, by * 2, bw * 2, bh * 2); x.setTransform(d, 0, 0, d, -bx * d, -by * d); x.globalAlpha = 1; }
      extra?.(x, P);
      x.restore();
      // the cut edge: the outline lit on its upper left, in shade on its lower right (only the outer outline,
      // never the overlaps inside a union): the shape minus itself nudged, on a scratch canvas
      if (rim) {
        const t = scratch(c.width, c.height), y = t.getContext('2d');
        for (const [col, dx, dy] of [[rim, 1.3, 1.6], ['rgba(0,0,0,.28)', -1.1, -1.3]]) {
          y.globalCompositeOperation = 'copy'; y.setTransform(d, 0, 0, d, -bx * d, -by * d); y.fillStyle = col; y.fill(P);
          y.globalCompositeOperation = 'destination-out'; y.translate(dx, dy); y.fillStyle = '#000'; y.fill(P);
          x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(t, 0, 0); x.setTransform(d, 0, 0, d, -bx * d, -by * d);
        }
      }
      // torn edges show the paper's pale core: a ragged pale band along the top of the tear
      if (torn) {
        const t = scratch(c.width, c.height), y = t.getContext('2d');
        y.setTransform(d, 0, 0, d, -bx * d, -by * d); y.fillStyle = 'oklch(0.9 0.035 350 / .6)'; y.fill(P);
        y.globalCompositeOperation = 'destination-out'; y.translate(0.4, 2.6); y.fillStyle = '#000'; y.fill(P);
        y.setTransform(1, 0, 0, 1, 0, 0); y.fillStyle = y.createPattern(rag, 'repeat'); y.fillRect(0, 0, c.width, c.height);
        x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(t, 0, 0);
      }
      return { c, bx, by, bw, bh, depth };
    }

    let scr0 = null;
    const scratch = (W, H) => { if (!scr0 || scr0.width < W || scr0.height < H) scr0 = makeCanvas(Math.max(W, scr0?.width || 0), Math.max(H, scr0?.height || 0)); const y = scr0.getContext('2d'); y.setTransform(1, 0, 0, 1, 0, 0); y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, scr0.width, scr0.height); return scr0; };

    /* ---------------------------------------------- outlines */
    // a hill: a wavy line across the scene, its edge torn (fine noise) or cut (smooth)
    function ridge(P, y0, amp, waves, phase, tear, x0, x1, bottom) {
      const step = 3;
      P.moveTo(x0, bottom);
      for (let x = x0; x <= x1 + step; x += step) {
        const t = x / S.w;
        let y = y0 + Math.sin(t * Math.PI * waves + phase) * amp + Math.sin(t * Math.PI * waves * 2.3 + phase * 1.7) * amp * 0.35 + N.fbm(t * 3 + phase, y0 * 0.01, 3) * amp * 0.9;
        if (tear) y += N.fbm(x * 0.09, y0, 3) * tear + (N.rand() - 0.5) * tear * 0.35;
        P.lineTo(x, y);
      }
      P.lineTo(x1, bottom); P.closePath();
    }
    // a scalloped blob: the cut-paper cloud of blossoms
    function blob(P, cx, cy, r, lobes, R) {
      const pts = [];
      for (let i = 0; i < lobes; i++) { const a = (i / lobes) * Math.PI * 2 + R() * 0.4; pts.push([cx + Math.cos(a) * r * (0.62 + R() * 0.28), cy + Math.sin(a) * r * (0.5 + R() * 0.25), r * (0.38 + R() * 0.2)]); }
      pts.push([cx, cy, r * 0.62]);
      for (const [x, y, rr] of pts) { P.moveTo(x + rr, y); P.arc(x, y, rr, 0, Math.PI * 2); }
    }
    // a sakura flower: five petals with a notch at each tip (the blossom in his logo)
    function sakura(P, cx, cy, r, rot) {
      for (let i = 0; i < 5; i++) {
        const a = rot + i * Math.PI * 2 / 5, ca = Math.cos(a), sa = Math.sin(a), q = (u, v) => [cx + ca * u - sa * v, cy + sa * u + ca * v];
        const p0 = q(r * 0.12, 0), c1 = q(r * 0.55, r * 0.52), t1 = q(r, r * 0.2), n = q(r * 0.82, 0), t2 = q(r, -r * 0.2), c2 = q(r * 0.55, -r * 0.52);
        P.moveTo(...p0); P.quadraticCurveTo(...c1, ...t1); P.lineTo(...n); P.lineTo(...t2); P.quadraticCurveTo(...c2, ...p0); P.closePath();
      }
    }
    // the tree: tapered branches along curves, grown from a seed so it is the same tree every time
    function growTree() {
      const { w, h } = S, mob = w < 760, R = rng(hash('c2c-tree')), segs = [], tips = [], hangs = [];
      const unit = Math.min(h * 0.95, w * (mob ? 1.25 : 0.62));
      function branch(x, y, ang, len, wid, lvl) {
        const bend = (R() - 0.5) * 0.7, x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len;
        const cx = (x + x1) / 2 + Math.cos(ang + Math.PI / 2) * len * bend * 0.35, cy = (y + y1) / 2 + Math.sin(ang + Math.PI / 2) * len * bend * 0.35;
        segs.push({ x, y, x1, y1, cx, cy, w0: wid, w1: wid * 0.64 });
        if (lvl >= 2 && lvl <= 3 && y1 < h * 0.5) hangs.push([x1, y1, lvl]);
        if (lvl === 0 || len < unit * 0.035) { tips.push([x1, y1, len]); return; }
        const kids = lvl > 3 ? 2 : (R() < 0.5 ? 2 : 3);
        for (let i = 0; i < kids; i++) {
          const spread = (i - (kids - 1) / 2) * (0.5 + R() * 0.35);
          let a = ang + spread + (R() - 0.5) * 0.3;
          a += (-Math.PI * 0.62 - a) * 0.12;          // reach up and to the left, toward the open sky
          if (Math.sin(a) > 0.15) a -= 0.5;           // no branch grows down into the ground
          branch(x1, y1, a, len * (0.66 + R() * 0.16), wid * 0.62, lvl - 1);
        }
      }
      const baseX = w * (mob ? 0.97 : 0.955), baseY = h * 1.02;
      branch(baseX, baseY, -Math.PI * 0.56, unit * 0.36, unit * 0.09, mob ? 5 : 6);
      // a second, lower limb sweeping out to the left over the hills
      branch(baseX - unit * 0.03, baseY - unit * 0.26, -Math.PI * 0.86, unit * 0.27, unit * 0.04, mob ? 4 : 5);
      return { segs, tips, hangs };
    }
    function treePath(P, segs) {
      for (const sg of segs) {
        const L = [], Rr = [], n = 9;
        for (let i = 0; i <= n; i++) {
          const t = i / n, u = 1 - t;
          const x = u * u * sg.x + 2 * u * t * sg.cx + t * t * sg.x1, y = u * u * sg.y + 2 * u * t * sg.cy + t * t * sg.y1;
          const dx = 2 * u * (sg.cx - sg.x) + 2 * t * (sg.x1 - sg.cx), dy = 2 * u * (sg.cy - sg.y) + 2 * t * (sg.y1 - sg.cy), m = Math.hypot(dx, dy) || 1;
          const hw = (sg.w0 + (sg.w1 - sg.w0) * t) / 2;
          L.push([x - dy / m * hw, y + dx / m * hw]); Rr.push([x + dy / m * hw, y - dx / m * hw]);
        }
        // right side out, left side back: clockwise, like the joint circles, so overlaps add up (no holes)
        P.moveTo(...Rr[0]); Rr.forEach(p => P.lineTo(...p)); L.reverse().forEach(p => P.lineTo(...p)); P.closePath();
        P.moveTo(sg.x1 + sg.w1 / 2, sg.y1); P.arc(sg.x1, sg.y1, sg.w1 / 2, 0, Math.PI * 2);
      }
    }

    /* ---------------------------------------------- lanterns and petals (drawn every frame) */
    function lanternSprite(r) {
      const { d } = S, W = r * 3.2, H = r * 3.8, c = makeCanvas(W * d, H * d), x = c.getContext('2d');
      x.setTransform(d, 0, 0, d, W / 2 * d, r * 0.55 * d);  // origin: the top of the lantern, centred
      const cy = r * 1.15, P = new Path2D(); P.ellipse(0, cy, r, r * 1.06, 0, 0, Math.PI * 2);
      x.save(); x.shadowColor = 'rgba(8,2,6,.5)'; x.shadowBlur = 9 * d; x.shadowOffsetX = 4 * d; x.shadowOffsetY = 6 * d;
      // vellum lit from inside: warm and bright in the middle, deeper at the rim
      const gr = x.createRadialGradient(-r * 0.15, cy - r * 0.1, r * 0.05, 0, cy, r * 1.08);
      gr.addColorStop(0, C.lanternIn); gr.addColorStop(0.45, C.lanternMid); gr.addColorStop(1, C.lanternOut);
      x.fillStyle = gr; x.fill(P); x.restore();
      x.save(); x.clip(P); x.globalAlpha = 0.8; x.fillStyle = x.createPattern(grain, 'repeat'); x.fillRect(-W, -H, W * 2, H * 2); x.globalAlpha = 1;
      // the cut frame: ribs of dark card over the vellum, and a five-petal window in the middle
      x.fillStyle = C.lanternFrame;
      for (const k of [0.42, 0.8]) {
        const R2 = new Path2D();
        R2.ellipse(0, cy, k * r + r * 0.045, r * 1.1, 0, 0, Math.PI * 2);
        R2.ellipse(0, cy, k * r - r * 0.045, r * 1.1, 0, 0, Math.PI * 2);
        x.fill(R2, 'evenodd');
      }
      x.fillRect(-r * 0.045, cy - r * 1.1, r * 0.09, r * 2.2);
      x.fillRect(-r * 1.2, cy - r * 0.04, r * 2.4, r * 0.08);
      x.restore();
      x.save(); x.shadowColor = 'rgba(8,2,6,.45)'; x.shadowBlur = 4 * d; x.shadowOffsetX = 2 * d; x.shadowOffsetY = 3 * d; x.fillStyle = C.lanternFrame;
      x.beginPath(); x.roundRect(-r * 0.46, cy - r * 1.2, r * 0.92, r * 0.24, r * 0.06); x.fill();
      x.beginPath(); x.roundRect(-r * 0.46, cy + r * 0.98, r * 0.92, r * 0.22, r * 0.06); x.fill();
      // tassel: cut fringe
      x.beginPath(); x.moveTo(-r * 0.2, cy + r * 1.2);
      for (let i = 0; i <= 8; i++) { const xx = -r * 0.2 + i * r * 0.05; x.lineTo(xx, cy + r * (i % 2 ? 1.85 : 1.25)); }
      x.lineTo(r * 0.2, cy + r * 1.2); x.closePath(); x.fillStyle = C.lanternOut; x.fill();
      x.restore();
      x.strokeStyle = 'oklch(1 0 0 / .18)'; x.lineWidth = 1; x.beginPath(); x.roundRect(-r * 0.46, cy - r * 1.2, r * 0.92, r * 0.24, r * 0.06); x.stroke();
      return { c, W, H, ox: W / 2, oy: r * 0.55, r };
    }
    function petalSprites() {
      const { d } = S, out = [];
      for (const col of C.petal) {
        const sz = 9, c = makeCanvas(sz * 2 * d, sz * 2 * d), x = c.getContext('2d'), sh = makeCanvas(sz * 3 * d, sz * 3 * d), y = sh.getContext('2d');
        const shape = (ctx) => { const P = new Path2D(); P.moveTo(0, -sz * 0.9); P.bezierCurveTo(sz * 0.85, -sz * 0.6, sz * 0.7, sz * 0.55, sz * 0.12, sz * 0.92); P.lineTo(0, sz * 0.7); P.lineTo(-sz * 0.12, sz * 0.92); P.bezierCurveTo(-sz * 0.7, sz * 0.55, -sz * 0.85, -sz * 0.6, 0, -sz * 0.9); return P; };
        x.setTransform(d, 0, 0, d, sz * d, sz * d); const P = shape(); x.fillStyle = col; x.fill(P);
        x.save(); x.clip(P); x.fillStyle = x.createPattern(grain, 'repeat'); x.fillRect(-sz, -sz, sz * 2, sz * 2); x.strokeStyle = 'oklch(1 0 0 / .3)'; x.lineWidth = 1.4; x.stroke(P); x.restore();
        y.setTransform(d, 0, 0, d, sz * 1.5 * d, sz * 1.5 * d); y.filter = `blur(${1.6 * d}px)`; y.fillStyle = 'rgba(8,2,6,.42)'; y.fill(P);
        out.push({ c, sh, sz });
      }
      return out;
    }

    /* ---------------------------------------------- build every sheet for this size */
    function build() {
      const f = fitSize(canvas, 1.5); if (!f.w) return false; // paper sheets are big: 1.5x is crisp enough and halves the memory
      canvas.width = f.W; canvas.height = f.H;
      S = { w: f.w, h: f.h, d: f.d, M: 30 };
      const { w, h, M } = S, mob = w < 760, R = rng(hash('c2c-sheets'));
      const all = [-M, -M, w + M * 2, h + M * 2];
      sheets = [];
      // 0. the back panel: lit from behind, so it is brightest low in the sky; stars are pinholes, the moon a cut window
      const moon = mob ? [w * 0.3, h * 0.2, h * 0.05] : [w * 0.5, h * 0.2, h * 0.075];
      sheets.push(sheet({ box: all, depth: 0, shadow: [0, 0, 0, 0], rim: null, tex: 0.7,
        shape: P => P.rect(...all),
        fill: x => { const lg = x.createLinearGradient(0, -M, 0, h * 0.8); lg.addColorStop(0, C.skyTop); lg.addColorStop(0.45, C.skyMid); lg.addColorStop(0.82, C.skyLow); lg.addColorStop(1, C.skyGlow); return lg; },
        extra: x => {
          const Rs = rng(hash('c2c-stars'));
          for (let i = 0; i < (mob ? 70 : 150); i++) {
            const sx = Rs() * w, syy = Rs() * Rs() * h * 0.62, r = 0.45 + Rs() * Rs() * 1.3;
            x.fillStyle = 'oklch(0.97 0.03 80 / .16)'; x.beginPath(); x.arc(sx, syy, r * 2.3, 0, Math.PI * 2); x.fill();
            x.fillStyle = C.star; x.beginPath(); x.arc(sx, syy, r, 0, Math.PI * 2); x.fill();
          }
          const [mx, my, mr] = moon;
          const ring = x.createRadialGradient(mx, my, mr, mx, my, mr * 2.1); ring.addColorStop(0, 'oklch(0.75 0.08 20 / .28)'); ring.addColorStop(1, 'oklch(0.75 0.08 20 / 0)');
          x.fillStyle = ring; x.fillRect(mx - mr * 2.2, my - mr * 2.2, mr * 4.4, mr * 4.4);
          const mg = x.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr); mg.addColorStop(0, C.moon); mg.addColorStop(1, C.moonEdge);
          x.fillStyle = mg; x.beginPath(); x.arc(mx, my, mr, 0, Math.PI * 2); x.fill();
          x.save(); x.beginPath(); x.arc(mx, my, mr, 0, Math.PI * 2); x.clip(); x.globalAlpha = 0.9; x.fillStyle = x.createPattern(grain, 'repeat'); x.fillRect(mx - mr, my - mr, mr * 2, mr * 2); x.restore();
        } }));
      // 1. clouds drifting across the moon, cut in two plums
      {
        const [mx, my, mr] = moon;
        sheets.push(sheet({ box: [mx - mr * 6, my - mr * 2, mr * 12, mr * 4.2], depth: 0.12, fill: C.cloud2, shadow: [10, 3, 4, 0.45], rim: 'oklch(1 0 0 / .12)',
          shape: P => { const Rc = rng(hash('cl1')); for (let i = 0; i < 4; i++) { const cx = mx - mr * 4.6 + i * mr * 1.3, cy = my + mr * 0.25 + Math.sin(i * 1.7) * mr * 0.15; P.moveTo(cx + mr, cy); P.ellipse(cx, cy, mr * (1 + Rc() * 0.5), mr * 0.34, 0, 0, Math.PI * 2); } } }));
        sheets.push(sheet({ box: [mx - mr * 3, my - mr * 1.5, mr * 9, mr * 3.4], depth: 0.18, fill: C.cloud, shadow: [10, 3, 5, 0.5], rim: 'oklch(1 0 0 / .14)',
          shape: P => { for (let i = 0; i < 4; i++) { const cx = mx + mr * 0.2 + i * mr * 1.25, cy = my + mr * 0.62 - i * mr * 0.05; P.moveTo(cx + mr, cy); P.ellipse(cx, cy, mr * 1.05, mr * 0.3, 0, 0, Math.PI * 2); } } }));
      }
      // 2. far hills, torn, with a row of small trees on the crest
      const farY = h * (mob ? 0.62 : 0.66);
      sheets.push(sheet({ box: [-M, farY - h * 0.16, w + M * 2, h - farY + h * 0.16 + M], depth: 0.28, fill: C.far, torn: true, shadow: [12, 2, 5, 0.5],
        shape: P => {
          ridge(P, farY, h * 0.035, 2.2, 0.6, 1.6, -M, w + M, h + M);
          const Rt = rng(hash('far-trees'));
          for (let i = 0; i < (mob ? 7 : 14); i++) { const tx = (i + Rt() * 0.6) / (mob ? 7 : 14) * w, ty = farY + Math.sin(tx / w * Math.PI * 2.2 + 0.6) * h * 0.035 + N.fbm(tx / w * 3 + 0.6, farY * 0.01, 3) * h * 0.03, tr = h * (0.012 + Rt() * 0.012); for (const [ox, oy, k] of [[-0.7, 0, 0.75], [0.7, 0.05, 0.7], [0, -0.55, 0.9]]) { P.moveTo(tx + ox * tr + tr * k, ty - tr * 0.4 + oy * tr); P.arc(tx + ox * tr, ty - tr * 0.4 + oy * tr, tr * k, 0, Math.PI * 2); } }
        } }));
      // 3. mid hills, darker, a few blossom trees standing on them
      const midY = h * (mob ? 0.72 : 0.76);
      sheets.push(sheet({ box: [-M, midY - h * 0.2, w + M * 2, h - midY + h * 0.2 + M], depth: 0.45, fill: C.mid, torn: true, shadow: [14, 3, 6, 0.55],
        shape: P => {
          ridge(P, midY, h * 0.045, 1.6, 2.4, 1.8, -M, w + M, h + M);
          const Rt = rng(hash('mid-trees'));
          for (let i = 0; i < (mob ? 3 : 6); i++) {
            const tx = w * (0.08 + i * (mob ? 0.28 : 0.13) + Rt() * 0.05), ty = midY + Math.sin(tx / w * Math.PI * 1.6 + 2.4) * h * 0.045 + 6, tr = h * (0.03 + Rt() * 0.02);
            P.rect(tx - tr * 0.08, ty - tr * 1.6, tr * 0.16, tr * 1.7); blob(P, tx, ty - tr * 1.75, tr, 6, Rt);
          }
        } }));
      // 4. the cherry tree: bark, then blossoms behind and in front, then the little flowers
      tree = growTree();
      // the tree's sheets are as big as the tree (plus room for the blossoms and their shadows)
      let tx0 = w, ty0 = h; for (const sg of tree.segs) { tx0 = Math.min(tx0, sg.x1, sg.x); ty0 = Math.min(ty0, sg.y1, sg.y); }
      const tb = [Math.max(-M, tx0 - h * 0.2), Math.max(-M, ty0 - h * 0.2), 0, 0]; tb[2] = w + M - tb[0]; tb[3] = h + M - tb[1];
      const RB = rng(hash('bloom'));
      // blossom clusters at the branch tips, kept apart so the branches show between them
      const clusters = [];
      for (const [x, y, len] of tree.tips) {
        const r = Math.max(h * 0.03, len * (0.6 + RB() * 0.35));
        if (clusters.some(([cx, cy, cr]) => Math.hypot(cx - x, cy - y) < (cr + r) * 0.62)) continue;
        clusters.push([x + (RB() - 0.5) * 10, y + (RB() - 0.5) * 10, r]);
      }
      sheets.push(sheet({ box: tb, depth: 0.6, fill: C.bloomBack, shadow: [12, 3, 6, 0.5], rim: 'oklch(1 0 0 / .16)',
        shape: P => clusters.forEach(([x, y, r]) => blob(P, x - r * 0.2, y - r * 0.3, r * 1.12, 7, RB)) }));
      sheets.push(sheet({ box: tb, depth: 0.64, fill: C.bark, shadow: [10, 4, 7, 0.6], rim: 'oklch(1 0.03 60 / .14)', shape: P => treePath(P, tree.segs) }));
      const RF = rng(hash('bloom-front'));
      sheets.push(sheet({ box: tb, depth: 0.7, fill: C.bloom, shadow: [9, 3, 5, 0.5], rim: 'oklch(1 0 0 / .3)',
        shape: P => clusters.forEach(([x, y, r], i) => { if (i % (mob ? 2 : 1) === 0) blob(P, x + r * 0.2, y, r * 0.85, 6, RF); }) }));
      const RS = rng(hash('sakura'));
      const flowers = clusters.filter((_, i) => i % (mob ? 3 : 2) === 0).flatMap(([x, y, r]) => [0, 1].slice(0, mob ? 1 : 2).map(() => [x + (RS() - 0.4) * r * 1.1, y + (RS() - 0.5) * r * 0.8, r * (0.3 + RS() * 0.14), RS() * 6]));
      sheets.push(sheet({ box: tb, depth: 0.76, fill: C.flower, shadow: [4, 1.5, 2.5, 0.45], rim: 'oklch(1 0 0 / .35)',
        shape: P => flowers.forEach(f => sakura(P, ...f)),
        extra: x => { x.fillStyle = C.flowerEye; flowers.forEach(([fx, fy, r]) => { x.beginPath(); x.arc(fx, fy, r * 0.16, 0, Math.PI * 2); x.fill(); }); } }));
      // 5. the ground in front: near black, a cut edge of grass tufts, a few fallen petals cut into it
      const gY = h * (mob ? 0.86 : 0.88);
      sheets.push(sheet({ box: [-M, gY - h * 0.08, w + M * 2, h - gY + h * 0.08 + M], depth: 1, fill: C.ground, shadow: [16, 0, -4, 0.6], rim: 'oklch(1 0 0 / .1)',
        shape: P => {
          const step = 4, Rg = rng(hash('grass'));
          P.moveTo(-M, h + M);
          for (let x = -M; x <= w + M; x += step) {
            const y = gY + Math.sin(x / w * Math.PI * 1.3 + 0.5) * h * 0.03 + N.fbm(x * 0.004, 3, 3) * h * 0.04;
            P.lineTo(x, y);
            if (Rg() < 0.16) { const bh = 5 + Rg() * 13; P.lineTo(x + 1.5 + Rg() * 2, y - bh); P.lineTo(x + 3, y); }
          }
          P.lineTo(w + M, h + M); P.closePath();
        },
        extra: x => {
          const Rp = rng(hash('fallen'));
          for (let i = 0; i < (mob ? 12 : 28); i++) {
            const fx = Rp() * w, fy = gY + h * 0.04 + Rp() * h * 0.1, r = 2.5 + Rp() * 3, a = Rp() * 6;
            x.save(); x.translate(fx, fy); x.rotate(a); x.scale(1, 0.55); x.fillStyle = C.petal[i % 3]; x.globalAlpha = 0.75;
            x.beginPath(); x.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); x.fill(); x.restore();
          }
        } }));
      // lanterns hang from the tree's middle branches, spread across the sky between the moon and the title
      const RL = rng(hash('lanterns'));
      const want = mob ? 3 : 5, cand = tree.hangs.filter(([x]) => x > w * (mob ? 0.35 : 0.42) && x < w * 0.93).sort((a, b) => a[0] - b[0]);
      const picks = []; for (let i = 0; i < want && cand.length; i++) picks.push(cand[Math.min(cand.length - 1, Math.floor((i + 0.5) / want * cand.length))]);
      const sc = clamp(h / 820, 0.6, 1.2) * (mob ? 0.75 : 1);
      lanterns = picks.map(([x, y], i) => ({ ax: x, ay: y, len: (40 + RL() * 120) * sc, r: (20 + RL() * 10) * sc * (i % 2 ? 0.85 : 1.1), a: lanterns[i]?.a || 0, v: lanterns[i]?.v || 0 }));
      lanterns.forEach(l => { l.sp = lanternSprite(l.r); });
      sprites = petalSprites();
      flat = null;
      if (quality.tier === 0) {
        flat = [makeCanvas(canvas.width, canvas.height), makeCanvas(canvas.width, canvas.height)];
        for (const sh of sheets) flat[sh.depth < 1 ? 0 : 1].getContext('2d').drawImage(sh.c, Math.round(sh.bx * S.d), Math.round(sh.by * S.d));
      }
      return true;
    }

    /* ---------------------------------------------- per frame */
    const off = dep => flat ? [0, 0] : [-par.x * dep * (S.w < 760 ? 8 : 18), -par.y * dep * 10 + sy * 0.3 * (1 - dep)];
    function lanternPos(l) {
      const [ox, oy] = off(0.66), x = l.ax + ox, y = l.ay + oy;
      return { x, y, bx: x + Math.sin(l.a) * (l.len + l.r * 1.2), by: y + Math.cos(l.a) * (l.len + l.r * 1.2) };
    }
    function frame(now) {
      if (!S) return;
      if (flat && drawn && now - last < 30) { kick(); return; }
      const dt = drawn && !RM ? Math.min(0.05, (now - (last || now)) / 1000) : 0; last = now;
      let moving = false;
      // parallax eases toward the pointer
      if (!RM) { par.x += (par.tx - par.x) * Math.min(1, dt * 7 || 1); par.y += (par.ty - par.y) * Math.min(1, dt * 7 || 1); if (Math.abs(par.tx - par.x) + Math.abs(par.ty - par.y) > 0.002) moving = true; }
      const { w, h, d } = S;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
      if (flat) { g.drawImage(flat[0], 0, 0); drawLanterns(dt); g.drawImage(flat[1], 0, 0); }
      else for (const sh of sheets) {
        if (sh.depth === 1) drawLanterns(dt);
        const [ox, oy] = off(sh.depth);
        g.drawImage(sh.c, Math.round((sh.bx + ox) * d), Math.round((sh.by + oy) * d));
      }
      for (const l of lanterns) if (Math.abs(l.a) > 0.002 || Math.abs(l.v) > 0.002) moving = true;
      // petals in front of everything
      g.setTransform(d, 0, 0, d, 0, 0);
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        if (dt) { p.t += dt; p.vx += (p.wind - p.vx) * dt * 0.8; p.vy += (40 - p.vy) * dt * 1.2; p.x += (p.vx + Math.sin(p.t * 3 + p.ph) * 22) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += p.vf * dt; }
        if (p.y > h + 20 || p.x > w + 40 || p.t > 7) { petals.splice(i, 1); continue; }
        if (p.t < 0) continue;
        const sp = sprites[p.c], k = p.s / sp.sz;
        g.save(); g.globalAlpha = Math.min(1, p.t * 5, 7 - p.t);
        g.translate(p.x + 3, p.y + 4); g.rotate(p.rot); g.scale(k, k * Math.cos(p.flip)); g.drawImage(sp.sh, -sp.sz * 1.5, -sp.sz * 1.5, sp.sz * 3, sp.sz * 3);
        g.setTransform(d, 0, 0, d, 0, 0); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(k, k * Math.cos(p.flip)); g.drawImage(sp.c, -sp.sz, -sp.sz, sp.sz * 2, sp.sz * 2);
        g.restore();
      }
      if (petals.length) moving = true;
      drawn = true;
      if (moving && on && !RM) kick(); else last = 0;
    }
    function drawLanterns(dt) {
      const { d } = S;
      g.setTransform(d, 0, 0, d, 0, 0);
      for (const l of lanterns) {
        if (dt) { const k = 9.8 * 60 / (l.len + 60); l.v += (-k * Math.sin(l.a) - 1.5 * l.v) * dt; l.a = clamp(l.a + l.v * dt, -0.9, 0.9); }
        const { x, y } = lanternPos(l);
        g.save(); g.translate(x, y); g.rotate(-l.a);
        g.strokeStyle = 'oklch(0.12 0.02 20 / .9)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, l.len); g.stroke();
        g.translate(0, l.len); g.drawImage(l.sp.c, -l.sp.ox, -l.sp.oy, l.sp.W, l.sp.H);
        g.restore();
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    const kick = scheduler(frame);

    /* ---------------------------------------------- input */
    function gust(x, y) {
      if (RM || petals.length > 90) return;
      for (let i = 0; i < 26; i++) petals.push({
        x: (x ?? S.w * 0.4) - 120 + Math.random() * 160, y: (y ?? S.h * 0.25) - 80 + Math.random() * 120, vx: 40 + Math.random() * 120, vy: -20 + Math.random() * 40,
        wind: 70 + Math.random() * 90, s: 4.5 + Math.random() * 5, rot: Math.random() * 6, vr: -2 + Math.random() * 4, flip: Math.random() * 6, vf: 2 + Math.random() * 5,
        c: i % 3, t: -i * 0.02, ph: Math.random() * 6,
      });
      for (const l of lanterns) l.v += (0.3 + Math.random() * 0.25) * (Math.random() < 0.5 ? -1 : 1);
      kick();
    }
    function brush(x, y, vx) {
      if (RM) return;
      for (const l of lanterns) {
        const { bx, by } = lanternPos(l), rr = l.r * 2.4, dd = Math.hypot(x - bx, y - by);
        if (dd < rr) l.v += clamp(vx, -900, 900) * 0.0018 * (1 - dd / rr);
      }
      kick();
    }
    const pos = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const onMove = e => {
      if (!S || flat) return; // weak machines: taps only
      const [x, y] = pos(e);
      if (px >= 0) pvx = (x - px) / Math.max(1, e.timeStamp - pt) * 1000; pt = e.timeStamp; px = x;
      if (e.pointerType === 'mouse' && !flat) { par.tx = clamp(x / S.w * 2 - 1, -1, 1); par.ty = clamp(y / S.h * 2 - 1, -1, 1); }
      if (e.pointerType === 'mouse' || e.buttons & 1) brush(x, y, pvx);
      kick();
    };
    const onEnter = e => { if (e.pointerType === 'mouse' && performance.now() - lastGust > 2600) { lastGust = performance.now(); const [x, y] = pos(e); gust(x, y); } };
    const onDown = e => { if (e.target.closest('a,button')) return; lastGust = performance.now(); const [x, y] = pos(e); gust(x, y); };
    const onLeave = () => { px = -1; par.tx = 0; par.ty = 0; kick(); };
    host.addEventListener('pointermove', onMove); host.addEventListener('pointerenter', onEnter);
    host.addEventListener('pointerdown', onDown); host.addEventListener('pointerleave', onLeave);
    const scr = headerScroll(host, y => { const ny = Math.min(y, S?.h || 0); if (RM || flat || ny === sy) return; sy = ny; kick(); });
    sy = RM ? 0 : scr.read();

    let rebuild = 0;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(rebuild); rebuild = requestAnimationFrame(() => { if (build()) { drawn = false; frame(performance.now()); markStyled(host); } }); });
    ro.observe(canvas);
    const unvis = visibility(canvas, v => { on = v; if (v) kick(); });
    const unq = onQuality(() => { if (build()) { drawn = false; kick(); } });
    return () => {
      unq(); kick.stop(); cancelAnimationFrame(rebuild); ro.disconnect(); unvis(); scr.stop(); markStyled(host, false);
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerenter', onEnter);
      host.removeEventListener('pointerdown', onDown); host.removeEventListener('pointerleave', onLeave);
      sheets = []; lanterns = []; sprites = null;
    };
  }, []);
  return html`<canvas className="wk-paper" ref=${cv} aria-hidden="true"></canvas>`;
}
