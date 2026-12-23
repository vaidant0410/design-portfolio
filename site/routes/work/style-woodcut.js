// ACM Connect header as a wood block print (style 2 of the "17 animation styles" reel).
// His app's look is stone paper with old engravings (an hourglass, a key, a ticket, a pocket watch and a
// snow globe) linked by a dashed line. Here those very engravings, lifted from his screens, are cut into a
// block and printed: a key block in warm black (the night carved away in horizontal gouges, contour lines
// shading each figure, a white margin cleared round it, the dashed line gouged out) and a grey tone block
// printed under it a couple of pixels out of register. The ink is uneven (pressure, the wood's grain,
// specks of paper showing through), the paper has fibres. The light follows the pointer: where it falls
// the gouges widen, the figures turn their shading toward it and the tone block is cut away.
// One fragment shader (WebGL2) draws it at full resolution; it redraws only when the light moves.
import { html, useEffect, useRef, RM, img } from '../../core.js';
import { quality, onQuality } from '../../lib/quality.js';
import { clamp, visibility, hexRgb } from './util.js';
import { makeCanvas, loadImage, scheduler, fitSize, markStyled, textBox } from './style-kit.js';

/* ---------------------------------------------------------------- the figures, from his screens */
// crop: [x, y, w, h] in the screen image; open: edges where the screen cut the drawing off (no flood from there);
// keep: optional circle [cx, cy, r] (crop px) that the figure must sit in (drops neighbouring UI).
const FIGS = {
  hourglass: { k: 'acm-splash', crop: [240, 520, 153, 260] },
  key: { k: 'acm-login', crop: [236, 661, 157, 169], opening: 0, close: 4 },
  ticket: { k: 'acm-signup', crop: [244, 740, 149, 112], open: 'rb', relief: 0 },
  watch: { k: 'acm-events', crop: [0, 640, 104, 190], open: 'l', keep: [37, 107, 60], keep2: [0, 10, 46, 70] },
  globe: { k: 'acm-error', crop: [116, 572, 182, 212], close: 6, relief: 0 },
};
const UP = 2; // work at twice the screen's resolution so the cut edges come out smooth

function processFigure(im, f) {
  const [cx, cy, cw, ch] = f.crop, W = cw * UP, H = ch * UP, n = W * H;
  const c = makeCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(im, cx, cy, cw, ch, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data;
  // paper (stone, about 0.84) to ink (about 0.14): how much ink is on each pixel
  const ink = new Float32Array(n);
  for (let i = 0; i < n; i++) { const L = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255; ink[i] = clamp((0.8 - L) / 0.62, 0, 1); }
  // keep only what lies in the figure's own area (some screens have UI next to the drawing)
  if (f.keep) {
    const [kx, ky, kr] = f.keep.map(v => v * UP), k2 = f.keep2?.map(v => v * UP);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const inC = (x - kx) ** 2 + (y - ky) ** 2 < kr * kr, inR = k2 && x >= k2[0] && y >= k2[1] && x < k2[0] + k2[2] && y < k2[1] + k2[3];
      if (!inC && !inR) ink[y * W + x] = 0;
    }
  }
  // close small gaps in the outline, then flood the outside from the edges that are not cut off
  const R = (f.close || 3) * UP, bin = new Uint8Array(n), dil = new Uint8Array(n);
  for (let i = 0; i < n; i++) bin[i] = ink[i] > 0.35 ? 1 : 0;
  dilate(bin, dil, W, H, R);
  const out = new Uint8Array(n), st = [], open = f.open || '';
  const seed = (x, y) => { const i = y * W + x; if (!dil[i] && !out[i]) { out[i] = 1; st.push(i); } };
  for (let x = 0; x < W; x++) { if (!open.includes('t')) seed(x, 0); if (!open.includes('b')) seed(x, H - 1); }
  for (let y = 0; y < H; y++) { if (!open.includes('l')) seed(0, y); if (!open.includes('r')) seed(W - 1, y); }
  while (st.length) {
    const i = st.pop(), x = i % W, y = (i / W) | 0;
    if (x > 0) seed(x - 1, y); if (x < W - 1) seed(x + 1, y); if (y > 0) seed(x, y - 1); if (y < H - 1) seed(x, y + 1);
  }
  // inside = not outside, shrunk back by the closing radius
  const ins0 = new Uint8Array(n), ins = new Uint8Array(n);
  for (let i = 0; i < n; i++) ins0[i] = out[i] ? 0 : 1;
  erode(ins0, ins, W, H, R - UP);
  // opening: thin strays that the closing joined on (a dashed line, a word) are too thin to survive this
  { const t = new Uint8Array(n), b = new Uint8Array(n); const o = (f.opening ?? 3) * UP; erode(ins, t, W, H, o); dilate(t, b, W, H, o); for (let i = 0; i < n; i++) ins[i] &= b[i]; }
  // drop specks and stray marks: keep the big pieces (the key and its lock plate are two)
  keepBig(ins, W, H, 0.1);
  // ink only inside (or just round) the figure
  const near = new Uint8Array(n); dilate(ins, near, W, H, 2 * UP);
  for (let i = 0; i < n; i++) if (!near[i]) ink[i] = 0;
  // height: distance from the outline, rounded like a dome, smoothed
  const dist = chamfer(ins, W, H); let mx = 1; for (let i = 0; i < n; i++) mx = Math.max(mx, dist[i]);
  // relief: how round the figure is carved; 0 = cut flat (glass and paper: only the drawing's own lines, so it stays readable)
  const hgt = new Float32Array(n), rel = f.relief ?? 1; for (let i = 0; i < n; i++) hgt[i] = Math.sqrt(Math.min(1, dist[i] / (mx * 0.8))) * rel;
  const mask = new Float32Array(n); for (let i = 0; i < n; i++) mask[i] = ins[i];
  blur(mask, W, H, 4 * UP); blur(mask, W, H, 4 * UP); blur(hgt, W, H, 2 * UP);
  const o = g.createImageData(W, H), d = o.data;
  for (let i = 0; i < n; i++) { d[i * 4] = ink[i] * 255; d[i * 4 + 1] = Math.min(1, mask[i] * 1.0) * 255; d[i * 4 + 2] = hgt[i] * 255; d[i * 4 + 3] = 255; }
  g.putImageData(o, 0, 0);
  return { c, w: cw, h: ch };
}
const figCache = {};
/** A figure from his screens, processed once and shared by the header and the page. */
export const figure = name => figCache[name] ||= loadImage(img(FIGS[name].k)).then(im => processFigure(im, FIGS[name]));

function dilate(a, o, W, H, r) {
  const t = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { if (a[y * W + x]) last = x; t[y * W + x] = x - last <= r ? 1 : 0; } last = 1e9; for (let x = W - 1; x >= 0; x--) { if (a[y * W + x]) last = x; if (last - x <= r) t[y * W + x] = 1; } }
  for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (t[y * W + x]) last = y; o[y * W + x] = y - last <= r ? 1 : 0; } last = 1e9; for (let y = H - 1; y >= 0; y--) { if (t[y * W + x]) last = y; if (last - y <= r) o[y * W + x] = 1; } }
}
function erode(a, o, W, H, r) { const inv = a.map(v => 1 - v), t = new Uint8Array(W * H); dilate(inv, t, W, H, r); for (let i = 0; i < W * H; i++) o[i] = 1 - t[i]; }
function keepBig(a, W, H, frac) {
  const lab = new Int32Array(W * H), sizes = [0]; let id = 0;
  for (let s = 0; s < W * H; s++) {
    if (!a[s] || lab[s]) continue; id++; let cnt = 0; const st = [s]; lab[s] = id;
    while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; cnt++; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && a[j] && !lab[j]) { lab[j] = id; st.push(j); } }
    sizes.push(cnt);
  }
  const big = Math.max(...sizes);
  for (let i = 0; i < W * H; i++) if (a[i] && sizes[lab[i]] < big * frac) a[i] = 0;
}
function chamfer(a, W, H) {
  const d = new Float32Array(W * H); const BIG = 1e6;
  for (let i = 0; i < W * H; i++) d[i] = a[i] ? BIG : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : d[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414); }
  return d;
}
function blur(a, W, H, r) {
  const t = new Float32Array(W * H), line = new Float32Array(Math.max(W, H) + 1);
  for (let y = 0; y < H; y++) {
    const row = y * W; for (let x = 0; x < W; x++) line[x + 1] = line[x] + a[row + x];
    for (let x = 0; x < W; x++) { const lo = Math.max(0, x - r), hi = Math.min(W - 1, x + r); t[row + x] = (line[hi + 1] - line[lo]) / (hi - lo + 1); }
  }
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) line[y + 1] = line[y] + t[y * W + x];
    for (let y = 0; y < H; y++) { const lo = Math.max(0, y - r), hi = Math.min(H - 1, y + r); a[y * W + x] = (line[hi + 1] - line[lo]) / (hi - lo + 1); }
  }
}

/* ---------------------------------------------------------------- where they sit on the block */
// in the picture panel's own units (0..1); s is the figure's height as a share of the panel's height.
// The watch and the ticket were cut off by his screens' edges, so they sit against the panel's frame,
// cut off by it the same way.
const LAYOUT = {
  wide: { watch: [0, 0.06, 0.4, 'l'], key: [0.6, 0.05, 0.36], hourglass: [0.22, 0.4, 0.56], globe: [0.52, 0.44, 0.42], ticket: [1, 1, 0.26, 'rb'] },
  tall: { watch: [0, 0.1, 0.5, 'l'], hourglass: [0.2, 0.12, 0.8], key: [0.62, 0.04, 0.44], globe: [0.47, 0.4, 0.54], ticket: [1, 1, 0.32, 'rb'] },
};

/* ---------------------------------------------------------------- the print */
const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uDpr; uniform vec4 uPanel; uniform vec4 uBlock; uniform vec2 uLight; uniform float uR; uniform vec2 uOff;
uniform sampler2D tScene, tPath;
uniform vec3 cPaper, cInk, cTone;
out vec4 o;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float rectD(vec2 p, vec4 r){ vec2 c = (r.xy + r.zw) * .5, e = (r.zw - r.xy) * .5; vec2 d = abs(p - c) - e; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float boxD(vec2 p){ return rectD(p, uPanel); }
vec4 scene(vec2 p){ return texture(tScene, p / uRes); }
float lightAt(vec2 p){ float d = length(p - uLight) / uR; return exp(-d * d * 1.5); }
// a gouge of the given width (0..1 of the spacing) along the phase lines
float gouge(float ph, float w){ float c = abs(fract(ph) - .5) * 2.; float aa = fwidth(ph) * 1.6 + .02; return 1. - smoothstep(w - aa, w + aa, c); }
float shadeAt(vec2 p, vec4 s){
  float e = 2.5;
  float hx = scene(p + vec2(e, 0.)).b - scene(p - vec2(e, 0.)).b, hy = scene(p + vec2(0., e)).b - scene(p - vec2(0., e)).b;
  vec3 n = normalize(vec3(-hx * 5., -hy * 5., 1.));
  vec3 ld = normalize(vec3(uLight - p, uR * .45));
  return clamp(dot(n, ld), 0., 1.);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  // stone paper with fibres
  float fib = fbm(p * vec2(.8, .22)) * .6 + vn(p * 2.4) * .4;
  vec3 col = cPaper * (.93 + .09 * fib);
  // how well the ink took: pressure, the grain of the plank, tooth of the paper
  float gn = fbm(vec2(p.x * .0032, p.y * .05) + fbm(p * .0035) * 1.8);
  float grain = smoothstep(.55, .95, fract(gn * 9.)) * smoothstep(.2, .7, vn(p * vec2(.004, .02)));
  float press = .9 + .1 * fbm(p * .005 + 3.1);
  float tooth = smoothstep(.7, .78, fbm(p * .03 + 9.)) * step(.8, h21(floor(p * 1.3))) * .8 + step(.9975, h21(floor(p * .9)));
  float dens = clamp(press - grain * .12 - tooth * .6, 0., 1.);

  // ---- key block: the plank's edge leaves a paper margin round the print, inked thinner and ragged
  float sb = rectD(p, uBlock) + (vn(p * .35) - .5) * 1.4 + (vn(p * .04) - .5) * 2.;
  float inBlock = 1. - smoothstep(-.6, .6, sb);
  dens *= .78 + .22 * smoothstep(0., 22., -sb);
  float K = inBlock;
  float sd = boxD(p);
  vec4 sc = scene(p + (vec2(vn(p * .3), vn(p * .3 + 7.)) - .5) * 1.6);
  float obj = smoothstep(.45, .6, sc.g);
  float halo = smoothstep(.06, .22, sc.g);
  float L = lightAt(p);
  if (inBlock > 0. && sd < -10.) {
    // the night: horizontal gouges, bowing round the figures, widest where the light is,
    // broken into separate strokes away from it
    float sp = 5.4;
    float ph = (p.y + 3. * sin(p.x * .009 + fbm(p * .008) * 3.) + 8. * fbm(p * .0035) - sc.g * 9.) / sp;
    float idx = floor(ph);
    float stroke = smoothstep(.28, .6, vn(vec2(p.x * .016 + idx * 13.7, idx * 3.1)));
    float w = clamp(.05 + .86 * L, 0., .92) * max(stroke, smoothstep(.12, .55, L));
    K = 1. - gouge(ph, w);
    // a margin cleared round each figure, its edge left rough by the gouge
    float hr = halo * (1. - obj);
    K = mix(K, 0., smoothstep(.35, .65, hr + (vn(p * .5) - .5) * .5));
    // the dashed line between the figures, gouged out
    float dash = smoothstep(.4, .6, texture(tPath, p / uRes).r);
    K = mix(K, 0., dash * (1. - obj));
    if (obj > 0.) {
      float ink = smoothstep(.18, .42, sc.r);
      float flt = 1. - smoothstep(.015, .06, scene(p).b);
      float sh = mix(shadeAt(p, sc), 1., flt), dark = 1. - sh;
      float c1 = gouge(sc.b * 15. + fbm(p * .05) * .35, clamp(dark * 1.1 - .4, 0., .75));
      float c2 = gouge((p.x * .74 - p.y * .67) / 3.4, clamp(dark * 1.4 - .8, 0., .6));
      K = mix(K, max(ink, max(c1, c2)), obj);
    }
  } else if (sd < 0.) {
    // the frame: a thin white rule cut just inside the border
    K = inBlock * (1. - (smoothstep(-7.6, -7., sd) - smoothstep(-5.6, -5., sd)));
  }

  // ---- tone block (grey), printed first and a little out of register
  vec2 q = p - uOff; float sdq = boxD(q); float T = 0.;
  if (sdq < -3.) {
    vec4 sq = scene(q);
    float objq = smoothstep(.45, .6, sq.g);
    T = 1. - smoothstep(.3, .62, lightAt(q) + (vn(q * .06) - .5) * .12);
    T *= 1. - smoothstep(.06, .22, sq.g) * (1. - objq);
    if (objq > 0.) { float shq = mix(shadeAt(q, sq), 1., 1. - smoothstep(.015, .06, sq.b)); T = mix(T, 1. - smoothstep(.42, .5, shq), objq); }
    T *= .92 + .08 * vn(q * .7);
  }
  col = mix(col, cTone * (.95 + .07 * fib), T * .9 * (.85 + .15 * press));
  col = mix(col, cInk, K * dens);
  o = vec4(col, 1.);
}`;

export default function WoodcutWorld({ s, hostRef }) {
  const cv = useRef(null);
  useEffect(() => {
    const canvas = cv.current, host = hostRef.current; if (!canvas || !host) return;
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) return; // no WebGL2: the gradient field stays
    let dead = false, on = true, figs = null, ready = false;
    const st = { w: 0, h: 0, d: 1, panel: [0, 0, 0, 0], L: [0, 0], T: [0, 0], R: 200 };

    /* GL setup */
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
    const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return; }
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    const u = { block: U('uBlock'), res: U('uRes'), dpr: U('uDpr'), panel: U('uPanel'), light: U('uLight'), r: U('uR'), off: U('uOff'), scene: U('tScene'), path: U('tPath'), paper: U('cPaper'), ink: U('cInk'), tone: U('cTone') };
    // his palette: stone paper (#DDD9C8), warm black ink (#22201E), grey tone (#979488)
    gl.uniform3fv(u.paper, hexRgb(s.sw[4] || '#DDD9C8')); gl.uniform3fv(u.ink, hexRgb(s.sw[0] || '#22201E')); gl.uniform3fv(u.tone, hexRgb(s.sw[2] || '#979488'));
    gl.uniform1i(u.scene, 0); gl.uniform1i(u.path, 1);
    const mkTex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const tScene = mkTex(), tPath = mkTex();
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const sceneCv = makeCanvas(1, 1), pathCv = makeCanvas(1, 1);

    /* layout: the picture panel sits to the right of the title (above it on phones) */
    function layout() {
      const f = fitSize(canvas, quality.tier === 0 ? 1 : quality.dpr); if (!f.w) return false;
      canvas.width = f.W; canvas.height = f.H; st.w = f.w; st.h = f.h; st.d = f.d;
      const { w, h } = st, tall = w < 760, bar = 56;
      const tb = textBox(host), textTop = tb.top ?? h * 0.5;
      const P = tall ? [14, bar + 8, w - 14, Math.max(bar + 160, Math.min(textTop - 14, bar + 8 + (w - 28) * 0.8))]
        : [Math.max(w - 640, clamp((tb.right ?? w * 0.58) + 30, w * 0.5, w * 0.64)), bar + 22, w - Math.max(28, w * 0.035), h * 0.8];
      const m = tall ? 8 : clamp(w * 0.012, 12, 22);
      st.block = [m, -20, w - m, h + 40];
      st.panel = P; st.R = Math.max(P[2] - P[0], P[3] - P[1]) * 0.62;
      if (!st.lit) { st.L = [P[0] + (P[2] - P[0]) * 0.3, P[1] + (P[3] - P[1]) * 0.25]; st.T = [...st.L]; st.lit = true; }
      return true;
    }
    function compose() {
      const { w, h, panel: [x0, y0, x1, y1] } = st, pw = x1 - x0, ph = y1 - y0, tall = w < 760;
      const W = Math.ceil(w), H = Math.ceil(h);
      sceneCv.width = W; sceneCv.height = H; pathCv.width = W; pathCv.height = H;
      const g = sceneCv.getContext('2d'), p = pathCv.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
      const L = LAYOUT[tall ? 'tall' : 'wide'], spots = [];
      for (const [name, [ux, uy, sh, cut]] of Object.entries(L)) {
        const fg = figs[name]; if (!fg) continue;
        const dh = ph * sh, dw = dh * fg.w / fg.h;
        let x = x0 + ux * pw, y = y0 + uy * ph;
        if (cut?.includes('l')) x = x0 - 2; if (cut?.includes('r')) x = x1 - dw + 2; if (cut?.includes('b')) y = y1 - dh + 2;
        g.drawImage(fg.c, x, y, dw, dh);
        spots.push([name, x + dw / 2, y + dh / 2, dw, dh]);
      }
      // the dashed line: a loose curve that visits each figure, passing beside it
      const by = Object.fromEntries(spots.map(s => [s[0], s]));
      const order = ['watch', 'hourglass', 'key', 'globe', 'ticket'].filter(n => by[n]);
      const pts = [[x0 - 20, y0 + ph * 0.62]];
      order.forEach((n, i) => { const [, cx, cy, dw, dh] = by[n]; pts.push([cx + (i % 2 ? -1 : 1) * dw * 0.55, cy + (i % 2 ? 1 : -1) * dh * 0.18]); });
      pts.push([x1 + 20, y0 + ph * 0.55]);
      p.clearRect(0, 0, W, H); p.strokeStyle = '#fff'; p.lineWidth = tall ? 2 : 2.6; p.lineCap = 'round'; p.setLineDash(tall ? [7, 6] : [10, 8]);
      p.beginPath(); p.moveTo(...pts[0]);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
        p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
      }
      p.stroke();
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tScene); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sceneCv);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tPath); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pathCv);
    }
    function draw() {
      if (!ready || dead) return;
      const k = RM ? 1 : 0.22;
      st.L[0] += (st.T[0] - st.L[0]) * k; st.L[1] += (st.T[1] - st.L[1]) * k;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.res, st.w, st.h); gl.uniform1f(u.dpr, st.d);
      gl.uniform4f(u.panel, ...st.panel); gl.uniform4f(u.block, ...st.block); gl.uniform2f(u.light, ...st.L); gl.uniform1f(u.r, st.R);
      gl.uniform2f(u.off, st.w < 760 ? 2 : 3, st.w < 760 ? -1.5 : -2.2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (on && Math.hypot(st.T[0] - st.L[0], st.T[1] - st.L[1]) > 0.5) kick();
    }
    const kick = scheduler(draw);

    Promise.all(Object.keys(FIGS).map(n => figure(n).then(fg => [n, fg]).catch(() => [n, null])))
      .then(list => {
        if (dead) return; figs = Object.fromEntries(list);
        if (layout()) { compose(); ready = true; draw(); markStyled(host); }
      });

    /* the light follows the pointer (a finger drags it) */
    const onMove = e => {
      if (quality.tier === 0) return; // the shader is too slow to re-run in software: a still print
      if (e.type === 'pointermove' && e.pointerType !== 'mouse' && !(e.buttons & 1)) return;
      if (e.type === 'pointerdown' && e.target.closest('a,button')) return;
      const r = host.getBoundingClientRect(), [x0, y0, x1, y1] = st.panel;
      st.T = [clamp(e.clientX - r.left, x0 - 120, x1 + 60), clamp(e.clientY - r.top, y0 - 60, y1 + 60)]; kick();
    };
    host.addEventListener('pointermove', onMove); host.addEventListener('pointerdown', onMove);
    let rz = 0;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (figs && layout()) { compose(); ready = true; draw(); } }); });
    ro.observe(canvas);
    const unvis = visibility(canvas, v => { on = v; if (v) kick(); });
    return () => {
      dead = true; kick.stop(); cancelAnimationFrame(rz); ro.disconnect(); unvis(); markStyled(host, false);
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerdown', onMove);
      gl.deleteTexture(tScene); gl.deleteTexture(tPath); gl.deleteBuffer(buf); gl.deleteProgram(prog);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);
  return html`<canvas className="wk-woodcut" ref=${cv} aria-hidden="true"></canvas>`;
}
