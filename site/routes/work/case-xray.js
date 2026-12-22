// "X-ray hover" (reel effect 8) on the case images: a lens under the pointer shows the design's
// other layer, its outline, like Figma's outline view (Cmd/Ctrl Y). A Sobel filter in a GLSL shader
// (tool 10) runs on OGL (tool 11) over the image itself, a little magnified, inside a thin ring.
// The lens trails the pointer slightly (no lag under reduced motion).
// - One WebGL context for the whole case, made on the first hover; textures are cached per image.
// - Touch: press and hold an image to x-ray it, then slide; a plain swipe still scrolls and a tap
//   still opens the image. The lens never takes the scroll away.
// - If WebGL is unavailable the lens falls back to a CSS filter over the same image.
import { html, useEffect, useRef, RM } from '../../core.js';
import { DPR, clamp } from './util.js';
import { oklchRgb } from './case-color.js';

const SEL = '.wk-hero .wk-open, .wk-hero .wk-cmp-f, .wk-piece:not(.wk-tilt) .wk-open';
const ZOOM = 1.4, HOLD_MS = 260, SLOP = 10;

const VERT = /* glsl */`
attribute vec2 position; attribute vec2 uv; varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position, 0., 1.); }`;

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tA; uniform sampler2D tB; uniform float uSplit;
uniform vec2 uCenter; uniform vec2 uStep; uniform float uD; uniform float uPx;
uniform vec3 uPaper; uniform vec3 uLine; uniform vec3 uRing; uniform vec3 uGrid;
varying vec2 vUv;
vec3 tex(vec2 uv){ return uv.x < uSplit ? texture2D(tA, uv).rgb : texture2D(tB, uv).rgb; }
void main(){
  vec2 p = (vUv - .5) * uD; p.y = -p.y;               // lens pixels from the centre, y down
  float r = length(p), R = uD * .5;
  if (r > R) discard;
  vec2 uv = uCenter + p * uStep;                     // the image under this pixel, magnified
  vec3 s00 = tex(uv + uStep * vec2(-1.,-1.)), s10 = tex(uv + uStep * vec2(0.,-1.)), s20 = tex(uv + uStep * vec2(1.,-1.));
  vec3 s01 = tex(uv + uStep * vec2(-1., 0.)), s11 = tex(uv),                         s21 = tex(uv + uStep * vec2(1., 0.));
  vec3 s02 = tex(uv + uStep * vec2(-1., 1.)), s12 = tex(uv + uStep * vec2(0., 1.)),  s22 = tex(uv + uStep * vec2(1., 1.));
  vec3 gx = (s20 + 2. * s21 + s22) - (s00 + 2. * s01 + s02);
  vec3 gy = (s02 + 2. * s12 + s22) - (s00 + 2. * s10 + s20);
  vec3 g = sqrt(gx * gx + gy * gy);
  float e = max(g.r, max(g.g, g.b));
  float line = smoothstep(.1, .42, e);
  float inside = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
  vec3 col = uPaper;
  vec2 gp = abs(fract(p / (12. * uPx) + .5) - .5) * 12. * uPx;      // a faint pixel grid, as Figma shows it zoomed in
  col = mix(col, uGrid, (1. - smoothstep(0., uPx, min(gp.x, gp.y))) * .55);
  vec3 ink = mix(uLine, clamp(s11 * 1.15 + .25, 0., 1.), .22);       // lines keep a hint of the design's own colour
  col = mix(col, ink, line * inside);
  float seam = (1. - smoothstep(.5 * uPx, 1.5 * uPx, abs(uv.x - uSplit) / uStep.x)) * step(uSplit, .999) * step(.001, uSplit);
  col = mix(col, uRing, seam * inside);                               // the compare line, on the two reels
  float ring = smoothstep(R - 2.6 * uPx, R - 1.6 * uPx, r);
  col = mix(col, uRing, ring);
  float a = 1. - smoothstep(R - uPx, R, r);
  gl_FragColor = vec4(col * a, a);
}`;

/** GL for the lens: one OGL renderer, one full-screen triangle, a cache of image textures. */
async function makeGL(canvas) {
  const OGL = await import('../../vendor/ogl.js');
  const renderer = new OGL.Renderer({ canvas, dpr: 1, alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  const gl = renderer.gl;
  if (!gl) throw new Error('no webgl');
  const c = n => oklchRgb(n);
  const program = new OGL.Program(gl, {
    vertex: VERT, fragment: FRAG, transparent: true, depthTest: false,
    uniforms: {
      tA: { value: null }, tB: { value: null }, uSplit: { value: 2 }, uCenter: { value: [0.5, 0.5] }, uStep: { value: [0.001, 0.001] },
      uD: { value: 180 }, uPx: { value: 1 },
      uPaper: { value: c('oklch(0.17 0.012 265)') }, uLine: { value: c('oklch(0.97 0.01 250)') },
      uRing: { value: c('oklch(0.62 0.2 258)') }, uGrid: { value: c('oklch(0.27 0.02 262)') },
    },
  });
  const mesh = new OGL.Mesh(gl, { geometry: new OGL.Triangle(gl), program });
  const cache = new Map();
  const tex = img => {
    let t = cache.get(img); if (t) return t;
    t = new OGL.Texture(gl, { image: img, flipY: false, generateMipmaps: true, minFilter: gl.LINEAR_MIPMAP_LINEAR, magFilter: gl.LINEAR });
    cache.set(img, t); return t;
  };
  return { renderer, gl, program, mesh, tex, dispose() { cache.clear(); try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* gone */ } } };
}

export function XrayLens({ rootRef }) {
  const lens = useRef(null), cv = useRef(null);
  useEffect(() => {
    const root = rootRef.current, L = lens.current, canvas = cv.current; if (!root || !L || !canvas) return;
    let GL = null, booting = null, failed = false, raf = 0, dead = false;
    const st = { target: null, imgs: [], cx: 0, cy: 0, sx: 0, sy: 0, on: false, touch: null, held: false, swallow: 0, D: 180 };

    const imgsOf = t => (t.matches('.wk-cmp-f') ? [t.querySelector('img.a'), t.querySelector('img.b')] : [t.querySelector('img')]).filter(Boolean);
    const usable = t => t && root.contains(t) && !t.closest('.wk-leaf.is-flip') && imgsOf(t).length > 0;

    function boot() {
      if (GL || failed) return Promise.resolve(GL);
      return booting ||= makeGL(canvas).then(g => { if (dead) { g.dispose(); return null; } GL = g; return g; })
        .catch(() => { failed = true; L.classList.add('is-css'); return null; });
    }

    function show(t, x, y, snap) {
      if (st.target !== t) { st.target?.classList.remove('is-xr'); st.target = t; st.imgs = imgsOf(t); t.classList.add('is-xr'); }
      st.cx = x; st.cy = y;
      if (snap || !st.on || RM) { st.sx = x; st.sy = y; }
      if (!st.on) { st.on = true; L.classList.add('is-on'); }
      boot().then(() => kick()); kick();
    }
    function hide() {
      if (!st.on && !st.target) return;
      st.on = false; L.classList.remove('is-on'); st.target?.classList.remove('is-xr'); st.target = null; st.imgs = [];
    }

    function frame() {
      raf = 0; if (!st.on || !st.target) return;
      const k = RM ? 1 : 0.3;
      st.sx += (st.cx - st.sx) * k; st.sy += (st.cy - st.sy) * k;
      if (Math.abs(st.cx - st.sx) < 0.2) st.sx = st.cx; if (Math.abs(st.cy - st.sy) < 0.2) st.sy = st.cy;
      const rr = root.getBoundingClientRect(), ir = st.imgs[0].getBoundingClientRect();
      if (!ir.width) { hide(); return; }
      const D = st.D = clamp(Math.min(ir.width, ir.height) * 0.5, st.touch ? 132 : 150, 210);
      L.style.setProperty('--d', D + 'px');
      const lift = st.held ? D / 2 + 30 : 0; // on touch the lens floats above the finger, showing what is under it
      L.style.transform = `translate3d(${(st.sx - rr.left - D / 2).toFixed(1)}px,${(st.sy - rr.top - D / 2 - lift).toFixed(1)}px,0)`;
      const u = (st.sx - ir.left) / ir.width, v = (st.sy - ir.top) / ir.height;
      if (GL) {
        const ready = st.imgs.every(i => i.complete && i.naturalWidth);
        if (ready) {
          const d = DPR(), px = Math.round(D * d);
          if (canvas.width !== px) { GL.renderer.setSize(px, px); canvas.style.width = canvas.style.height = D + 'px'; }
          const U = GL.program.uniforms;
          U.tA.value = GL.tex(st.imgs[0]); U.tB.value = GL.tex(st.imgs[1] || st.imgs[0]);
          const split = st.imgs[1] ? parseFloat(getComputedStyle(st.target).getPropertyValue('--x')) / 100 : 2;
          U.uSplit.value = Number.isFinite(split) ? split : 2;
          U.uCenter.value = [u, v]; U.uStep.value = [1 / (ir.width * ZOOM * d), 1 / (ir.height * ZOOM * d)];
          U.uD.value = px; U.uPx.value = d;
          GL.renderer.render({ scene: GL.mesh });
        } else st.imgs.forEach(i => i.addEventListener('load', kick, { once: true }));
      } else if (failed) {
        const img = st.imgs[0];
        L.style.setProperty('--src', `url("${img.currentSrc || img.src}")`);
        L.style.setProperty('--bs', `${ir.width * ZOOM}px ${ir.height * ZOOM}px`);
        L.style.setProperty('--bp', `${D / 2 - u * ir.width * ZOOM}px ${D / 2 - v * ir.height * ZOOM}px`);
      }
      if (st.sx !== st.cx || st.sy !== st.cy) raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf && st.on) raf = requestAnimationFrame(frame); };

    /* mouse and pen hover */
    let last = null;
    const hit = (x, y) => { const el = document.elementFromPoint(x, y); const t = el?.closest?.(SEL); return usable(t) ? t : null; };
    const onMove = e => {
      if (e.pointerType === 'touch') return onTouchMove(e);
      last = [e.clientX, e.clientY];
      const t = e.target.closest?.(SEL);
      if (usable(t)) show(t, e.clientX, e.clientY, st.target && st.target !== t); else hide();
    };
    const onLeave = e => { if (e.pointerType !== 'touch') { last = null; hide(); } };
    const onScroll = () => {
      if (st.touch) return;
      if (last && st.on) { const t = hit(...last); if (t) show(t, ...last, t !== st.target); else hide(); } else kick();
    };

    /* touch: press and hold, then slide */
    const onDown = e => {
      if (e.pointerType !== 'touch' || !e.isPrimary) return;
      const t = e.target.closest?.(SEL); if (!usable(t)) return;
      clearTimeout(st.touch?.timer);
      st.touch = { id: e.pointerId, x: e.clientX, y: e.clientY, t, timer: setTimeout(() => {
        if (!st.touch) return; st.held = true; show(st.touch.t, st.touch.x, st.touch.y, true);
      }, HOLD_MS) };
    };
    function onTouchMove(e) {
      const T = st.touch; if (!T || e.pointerId !== T.id) return;
      T.x = e.clientX; T.y = e.clientY;
      if (!st.held) return;
      const t = hit(e.clientX, e.clientY) || T.t; show(t, e.clientX, e.clientY);
    }
    const onDownMove = e => { // cancel the hold when the finger starts a scroll or a swipe
      const T = st.touch; if (!T || st.held || e.pointerId !== T.id) return;
      if (T.x0 == null) { T.x0 = T.x; T.y0 = T.y; }
      if (Math.hypot(e.clientX - T.x0, e.clientY - T.y0) > SLOP) { clearTimeout(T.timer); st.touch = null; }
    };
    const end = e => {
      const T = st.touch; if (!T || (e && e.pointerId !== T.id)) return;
      clearTimeout(T.timer); st.touch = null;
      if (st.held) { st.held = false; st.swallow = performance.now(); hide(); }
    };
    const blockScroll = e => { if (st.held) e.preventDefault(); };           // only while x-raying
    const blockMenu = e => { if (st.held || performance.now() - st.swallow < 600) e.preventDefault(); };
    const swallowClick = e => { if (performance.now() - st.swallow < 600) { e.preventDefault(); e.stopPropagation(); st.swallow = 0; } };

    const sc = root.closest('.route') || root;
    root.addEventListener('pointermove', onDownMove, true);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
    root.addEventListener('touchmove', blockScroll, { passive: false });
    root.addEventListener('contextmenu', blockMenu);
    root.addEventListener('click', swallowClick, true);
    sc.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      dead = true; cancelAnimationFrame(raf); clearTimeout(st.touch?.timer); hide(); GL?.dispose();
      root.removeEventListener('pointermove', onDownMove, true);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointerup', end); root.removeEventListener('pointercancel', end);
      root.removeEventListener('touchmove', blockScroll);
      root.removeEventListener('contextmenu', blockMenu);
      root.removeEventListener('click', swallowClick, true);
      sc.removeEventListener('scroll', onScroll);
    };
  }, []);
  return html`<span className="wk-xr" ref=${lens} aria-hidden="true"><canvas ref=${cv}></canvas><span className="wk-xr-tag">Outline</span></span>`;
}
