// OGL (tool 11) + shaders (tool 10): the Work index cards print as a two-ink risograph
// (each ink on its own halftone screen, slightly out of register) and resolve into the real
// image on hover, spreading from where the pointer came in.
// One shared OGL renderer draws every card on demand and copies the frame into a small 2D canvas
// on that card, so the page never holds more than one extra WebGL context. Cards are created
// lazily the first time they come near the screen or are pointed at.
import { RM } from '../../core.js';
import { DPR, hexRgb, byId } from './util.js';

const VERT = /* glsl */`
attribute vec2 uv; attribute vec2 position; varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position, 0., 1.); }`;

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tMap; uniform vec2 uRes; uniform float uU; uniform vec2 uMouse;
uniform vec3 uInkA; uniform vec3 uInkB; uniform vec3 uPaper; uniform float uCell; uniform vec2 uMis; uniform float uSeed;
varying vec2 vUv;
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21) + uSeed); p += dot(p, p+45.32); return fract(p.x*p.y); }
// one ink on its own rotated screen: coverage v in 0..1 becomes a dot of matching area
float screenDot(vec2 px, float ang, float cell, vec2 uvShift, int ch){
  float c = cos(ang), s = sin(ang); mat2 R = mat2(c, -s, s, c), Ri = mat2(c, s, -s, c);
  vec2 p = R * px; vec2 cellId = floor(p / cell); vec2 ctr = (cellId + .5) * cell;
  vec2 suv = (Ri * ctr) / uRes + uvShift;                // sample the image at the dot centre
  vec3 col = texture2D(tMap, clamp(suv, 0., 1.)).rgb;
  float L = lum(col);
  float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b));
  float sat = mx > 0.001 ? (mx - mn) / mx : 0.;
  float v = ch == 0 ? pow(smoothstep(.1, .95, L), 1.5)
                    : clamp(sat * 1.1 * smoothstep(.04, .5, L) + .45 * smoothstep(.12, .55, L) * (1. - L), 0., .85);
  float r = sqrt(v) * cell * .6;
  float d = length(p - ctr);
  return 1. - smoothstep(r - .9, r + .9, d);
}
void main(){
  vec2 px = vUv * uRes;
  vec3 photo = texture2D(tMap, vUv).rgb;
  float cell = uCell;
  float a = screenDot(px, .26, cell, uMis / uRes, 0);          // ink A at 15 degrees
  float b = screenDot(px + 2.3, 1.31, cell * 1.08, -uMis / uRes, 1); // ink B at 75 degrees, off register
  vec3 col = uPaper;
  col = 1. - (1. - col) * (1. - uInkB * b * .85);   // inks lay down like light on dark paper
  col = 1. - (1. - col) * (1. - uInkA * a);
  col += (h21(floor(px / 1.5)) - .5) * .05;           // paper tooth
  // reveal: a disc that grows from the pointer until it covers the card
  float far = length(uRes) * 1.15;
  float R = uU * uU * far;
  float m = 1. - smoothstep(R - cell * 3., R + cell, length(px - uMouse));
  m = max(m, smoothstep(.85, 1., uU));
  gl_FragColor = vec4(mix(col, photo, m), 1.);
}`;

let shared = null;            // { renderer, gl, program, mesh, OGL }
let loading = null;
const entries = new Map();    // frame element -> entry
let raf = 0, last = 0;

async function boot() {
  if (shared) return shared;
  if (!loading) loading = (async () => {
    const OGL = await import('../../vendor/ogl.js');
    const renderer = new OGL.Renderer({ dpr: 1, alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    const gl = renderer.gl;
    const geometry = new OGL.Triangle(gl);
    const program = new OGL.Program(gl, {
      vertex: VERT, fragment: FRAG,
      uniforms: {
        tMap: { value: null }, uRes: { value: [1, 1] }, uU: { value: 0 }, uMouse: { value: [0, 0] },
        uInkA: { value: [1, 1, 1] }, uInkB: { value: [1, 0, 0] }, uPaper: { value: [0, 0, 0] },
        uCell: { value: 6 }, uMis: { value: [2, 1] }, uSeed: { value: 0 },
      },
    });
    const mesh = new OGL.Mesh(gl, { geometry, program });
    shared = { renderer, gl, program, mesh, OGL };
    return shared;
  })().catch(() => null);
  return loading;
}

function draw(e) {
  if (!shared || !e.tex || !e.w) return;
  const { renderer, program, mesh } = shared, d = e.dpr;
  const W = Math.max(2, Math.round(e.w * d)), H = Math.max(2, Math.round(e.h * d));
  renderer.setSize(W, H);
  const u = program.uniforms;
  u.tMap.value = e.tex; u.uRes.value = [W, H]; u.uU.value = e.u; u.uMouse.value = [e.mx * d, (e.h - e.my) * d];
  u.uInkA.value = e.inkA; u.uInkB.value = e.inkB; u.uPaper.value = e.paper;
  const k = 1 - e.u;
  u.uCell.value = (4.5 + 3 * k) * d; u.uMis.value = [e.mis[0] * d * (0.4 + k), e.mis[1] * d * (0.4 + k)]; u.uSeed.value = e.seed;
  renderer.render({ scene: mesh });
  if (e.cv.width !== W || e.cv.height !== H) { e.cv.width = W; e.cv.height = H; }
  e.ctx.drawImage(renderer.gl.canvas, 0, 0, W, H);   // same task as the draw, so the buffer is still valid
  e.cv.style.opacity = e.u >= 0.999 ? '0' : '1';
  e.drawn = e.u;
}

function tick(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  let busy = false;
  entries.forEach(e => {
    if (!e.tex) return;
    if (RM) e.u = e.target;
    else { const k = 1 - Math.exp(-dt * (e.target > e.u ? 9 : 12)); e.u += (e.target - e.u) * k; if (Math.abs(e.target - e.u) < 0.004) e.u = e.target; }
    if (e.u !== e.drawn || e.dirty) { e.dirty = false; draw(e); }
    if (e.u !== e.target) busy = true;
  });
  if (busy) raf = requestAnimationFrame(tick); else last = 0;
}
const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

/**
 * Register a card. frame: the positioned box that holds the <img>. Returns an API.
 * The overlay canvas goes inside frame, over the image (pointer-events: none).
 */
export function risoCard(frame, imgEl, id) {
  const s = byId(id);
  const e = {
    frame, img: imgEl, id, u: 0, target: 0, drawn: -1, dirty: true, tex: null, cv: null, ctx: null, w: 0, h: 0, dpr: 1,
    mx: 0, my: 0, inkA: hexRgb(s.pal[2]), inkB: hexRgb(s.pal[3]), paper: hexRgb(s.pal[1]).map(c => c * 0.9),
    mis: [2.2, -1.4], seed: (id.length * 0.137) % 1, live: false, hold: false,
  };
  let gone = false, ro = null, io = null;
  const measure = () => { e.w = frame.offsetWidth; e.h = frame.offsetHeight; e.dpr = DPR(); e.dirty = true; kick(); };
  async function create() {
    if (e.live || gone) return; e.live = true;
    const sh = await boot(); if (!sh || gone) return;
    if (!imgEl.complete || !imgEl.naturalWidth) await new Promise(r => imgEl.addEventListener('load', r, { once: true }));
    if (gone) return;
    const gl = sh.gl;
    e.tex = new sh.OGL.Texture(gl, { image: imgEl, generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR, wrapS: gl.CLAMP_TO_EDGE, wrapT: gl.CLAMP_TO_EDGE });
    e.cv = document.createElement('canvas'); e.cv.className = 'wk-riso'; e.cv.setAttribute('aria-hidden', 'true');
    e.ctx = e.cv.getContext('2d'); frame.append(e.cv);
    ro = new ResizeObserver(measure); ro.observe(frame);
    entries.set(frame, e); measure();
  }
  io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); io = null; create(); } }, { rootMargin: '300px' });
  io.observe(frame);
  const at = ev => { const r = frame.getBoundingClientRect(), sx = frame.offsetWidth / (r.width || 1); e.mx = (ev.clientX - r.left) * sx; e.my = (ev.clientY - r.top) * sx; };
  return {
    enter(ev) { create(); if (ev) at(ev); e.target = 1; kick(); },
    move(ev) { if (e.target === 1 && e.u < 0.6) { at(ev); e.dirty = true; kick(); } },
    leave(ev) { if (e.hold) return; if (ev) at(ev); e.target = 0; kick(); },
    /** keep resolved (touch: the centred card) */
    hold(on) { e.hold = on; if (on) { create(); e.mx = e.w / 2; e.my = e.h / 2; e.target = 1; } else e.target = 0; kick(); },
    stop() {
      gone = true; io?.disconnect(); ro?.disconnect(); entries.delete(frame);
      e.cv?.remove(); try { e.tex && shared?.gl.deleteTexture(e.tex.texture); } catch { /* context gone */ }
    },
  };
}

/** Free the shared renderer when the route unmounts and no card is left. */
export function risoDispose() {
  if (entries.size || !shared) return;
  try { shared.gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* ignore */ }
  shared = null; loading = null;
}
