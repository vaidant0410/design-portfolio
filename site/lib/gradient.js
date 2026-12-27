// Gradient engine: raw WebGL2 + GLSL, after the generators on getgradients.com (Gr8r Studio).
//
// One WebGL2 context renders every <Gradient> on the page. How:
//   - The context lives on a detached canvas (never in the DOM).
//   - Each <Gradient> owns a plain 2D canvas inside its own element. To paint it, the engine sets the
//     viewport to that gradient's internal size, draws one full-screen triangle with that gradient's
//     shader, and copies the pixels across with drawImage (GPU to GPU in every modern browser).
// Why not one fixed full-screen canvas with a scissor per element: the site's gradients sit inside
// scrolling routes, cards with radius, Motion transforms and route transitions that overlap for a
// moment. A fixed canvas cannot follow transforms, clipping, radius or z-order, and it would lag a
// frame behind scrolling. A 2D canvas per element is ordinary DOM, so all of that just works, and
// the browser's 6 to 16 context limit is never reached.
//
// Gradients are soft, so each renders below device resolution and the 2D canvas scales it up (a
// budget per kind, and a pixel cap per gradient). Grain is a crisp CSS overlay at device pixels, so
// it stays sharp while the colour field renders small. Only gradients near the viewport render
// (IntersectionObserver); ambient motion runs at 30fps (it moves slowly), pointer bending at 60.
// Nothing renders while the tab is hidden. Reduced motion renders one still frame. lib/quality.js scales all of it.
// Colours: every stop is parsed (oklch/oklab/hex/rgb/any CSS colour) into OKLab, mapped into the
// output gamut by lowering chroma, and the ramp mixes in OKLab. Output is Display P3 where the screen
// and browser support it, sRGB otherwise. No WebGL2: the CSS fallback gradientCss() (in oklch) shows.

import { html, useRef, useEffect, useMemo, useLayoutEffect } from '../core.js';
import { PRESETS } from './gradients.js';
import { quality, onQuality } from './quality.js';

// the site's quality tier scales the render size and the ambient frame rate; tier 0 keeps the CSS gradient
const RES = [0, 0.6, 0.85, 1], AMBIENT = [0, 15, 30, 30];

// ---------------------------------------------------------------- colour maths (OKLab, by Björn Ottosson)
const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function linToLab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function labToLin([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
const toP3 = ([r, g, b]) => [0.8224621 * r + 0.177538 * g, 0.0331941 * r + 0.9668058 * g, 0.0170827 * r + 0.0723974 * g + 0.9105199 * b];
const inGamut = (lab, p3) => { const c = p3 ? toP3(labToLin(lab)) : labToLin(lab); return c.every(v => v > -0.0005 && v < 1.0005); };
// keep L and hue, lower chroma until the colour fits the output gamut
function gamutMap(lab, p3) {
  if (inGamut(lab, p3)) return lab;
  const [L] = lab; const Lc = Math.min(1, Math.max(0, L)); let lo = 0, hi = 1;
  for (let i = 0; i < 18; i++) { const k = (lo + hi) / 2; if (inGamut([Lc, lab[1] * k, lab[2] * k], p3)) lo = k; else hi = k; }
  return [Lc, lab[1] * lo, lab[2] * lo];
}
let probe2d = null;
const num = (s, pct = 1) => (s.endsWith('%') ? parseFloat(s) / 100 * pct : parseFloat(s));
// Parse one colour string into OKLab. Accepts oklch(), oklab(), #hex, rgb(), or any CSS colour (resolved by a 2D canvas).
export function parseColor(str) {
  const s = String(str).trim().toLowerCase();
  let m = s.match(/^oklch\(\s*([^\s,/]+)[\s,]+([^\s,/]+)[\s,]+([^\s,/)]+)/);
  if (m) { const L = num(m[1]), C = num(m[2], 0.4), H = m[3] === 'none' ? 0 : parseFloat(m[3]) * (m[3].endsWith('rad') ? 180 / Math.PI : m[3].endsWith('turn') ? 360 : 1); return [L, C * Math.cos(H * Math.PI / 180), C * Math.sin(H * Math.PI / 180)]; }
  m = s.match(/^oklab\(\s*([^\s,/]+)[\s,]+([^\s,/]+)[\s,]+([^\s,/)]+)/);
  if (m) return [num(m[1]), num(m[2], 0.4), num(m[3], 0.4)];
  m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) { let h = m[1]; if (h.length <= 4) h = [...h].map(c => c + c).join(''); return linToLab([0, 2, 4].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255))); }
  m = s.match(/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)/);
  if (m) return linToLab([m[1], m[2], m[3]].map(v => lin(v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v) / 255)));
  try { // any other CSS colour
    probe2d ||= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    probe2d.clearRect(0, 0, 1, 1); probe2d.fillStyle = '#000'; probe2d.fillStyle = s; probe2d.fillRect(0, 0, 1, 1);
    const d = probe2d.getImageData(0, 0, 1, 1).data; return linToLab([d[0], d[1], d[2]].map(v => lin(v / 255)));
  } catch { return [0.2, 0, 0]; }
}
const labToOklch = ([L, a, b]) => { const C = Math.hypot(a, b); let H = Math.atan2(b, a) * 180 / Math.PI; if (H < 0) H += 360; return `oklch(${L.toFixed(3)} ${C.toFixed(3)} ${C < 0.0005 ? 0 : H.toFixed(1)})`; };
const withAlpha = (c, a) => c.replace(/\)\s*$/, ` / ${a})`);

// ---------------------------------------------------------------- generators and their params
// Each kind lists its params with defaults; they pack into two vec4 uniforms (uA, uB) in this order.
// q = render scale (fraction of device pixels; gradients are soft so most render small).
const KINDS = {
  silk:    { A: { folds: 1.5, foldAngle: 26, stretch: 1.6, sheen: 0.3 }, B: { lightFrom: -112, depth: 1, warp: 1, contrast: 1 }, q: 0.55 },
  warp:    { A: { scale: 1.6, warp: 3.4, detail: 4, contrast: 1 }, B: { flow: 1, veins: 0.35, bias: 0, angle: 0 }, q: 0.42 },
  mesh:    { A: { points: 6, softness: 1, drift: 1, warp: 0.6 }, B: { order: 0 }, q: 0.3, direct: true },
  bezier:  { A: { spread: 1.4, symmetric: 0, curve: 1, angle: 0 }, B: { wobble: 1, falloff: 1 }, q: 0.4 },
  columns: { A: { columns: 16, refraction: 0.95, highlight: 1, angle: 20 }, B: { flow: 1, scale: 1, shape: 1, tilt: 0 }, q: 0.7 },
  aurora:  { A: { bands: 3, height: 0.5, rays: 1, sway: 1 }, B: { sky: 0.12, spread: 1, strength: 1 }, q: 0.45 },
  dither:  { A: { scale: 1, levels: 0, pixel: 3, focus: 0.5 }, B: { swirl: 1 }, q: 1, dither: true },
  nebula:  { A: { scale: 1.4, density: 1, filaments: 1, dust: 0.6 }, B: { core: 1 }, q: 0.42 },
};
export const KIND_PARAMS = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, { ...v.A, ...v.B }]));
const MAX_PX = 600_000; // pixel cap per gradient's internal canvas

// ---------------------------------------------------------------- GLSL
const HEAD = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uSeed;
uniform vec3 uCol[8]; uniform float uPos[8]; uniform int uN;
uniform vec4 uA; uniform vec4 uB; uniform vec4 uG; uniform vec2 uD; uniform vec3 uPtr; uniform float uP3;
out vec4 outColor;
vec2 PD; // how far the pointer bent this pixel (columns use it, since their lenses follow uv)
vec2 EXT; // extents of p across the element (area-normalised, so a card and a hero show the same number of folds)
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
vec2 hash2(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy)*2.-1.; }
float hash1(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(dot(hash2(i),f),dot(hash2(i+vec2(1,0)),f-vec2(1,0)),u.x), mix(dot(hash2(i+vec2(0,1)),f-vec2(0,1)),dot(hash2(i+1.),f-1.),u.x),u.y); }
const mat2 M2 = mat2(.8,-.6,.6,.8);
float fbm(vec2 p, int oc){ float a=.5, s=0.; for(int i=0;i<7;i++){ if(i>=oc) break; s+=a*noise(p); p=M2*p*2.03+vec2(1.7,9.2); a*=.5; } return s; }
vec3 ramp(float t){ t=clamp(t,0.,1.); vec3 c=uCol[0];
  for(int i=1;i<8;i++){ if(i>=uN) break; float a=uPos[i-1], b=uPos[i]; c=mix(c,uCol[i],clamp((t-a)/max(b-a,1e-4),0.,1.)); } return c; }
float B2(vec2 a){ a=floor(a); return fract(dot(a,vec2(.5,a.y*.75))); }
float B4(vec2 a){ return B2(.5*a)*.25+B2(a); }
float B8(vec2 a){ return B4(.5*a)*.25+B2(a); }
float tanh1(float x){ float e=exp(-2.*abs(x)); return sign(x)*(1.-e)/(1.+e); }
`;

const GEN = {
  // Folded fabric: a height field of long folds, lit from one side, with a specular sheen along the ridges.
  silk: `
float silkH(vec2 q, float k, float t, float wp){
  float b1 = wp*(0.8*sin(q.y*2.1 + t*.2 + uSeed) + 0.4*sin(q.y*3.4 - t*.15 + 2.));
  float b2 = wp*0.7*noise(vec2(q.y*1.3 + t*.05, uSeed + q.x*.4));
  float x = q.x*k + (b1 + b2)*3.6;
  float h = sin(x) + 0.35*sin(2.*x + 1.3);
  float x2 = (q.x*0.55 + q.y*0.3)*k + b1*1.4 + 2.;
  h += 0.6*sin(x2);
  h *= 0.75 + 0.35*sin(q.y*0.8 + q.x*0.6 + t*.1);
  return h;
}
vec2 gen(vec2 p, vec2 uv){
  float k = uA.x*8.0, ang = radians(uA.y), st = max(uA.z,.2), sheen = uA.w, lf = radians(uB.x), depth = uB.y, wp = uB.z;
  float t = uTime*.35;
  vec2 q = rot(-ang)*p; q.y /= st;
  float e = .003;
  float h = silkH(q,k,t,wp), hx = silkH(q+vec2(e,0),k,t,wp), hy = silkH(q+vec2(0,e),k,t,wp);
  float sc = .95*depth/k;
  vec3 n = normalize(vec3(-(hx-h)/e*sc, -(hy-h)/e*sc*st, 1.));
  vec2 ld = rot(-ang)*vec2(cos(lf), sin(lf));
  vec3 L = normalize(vec3(ld, .8));
  float dif = smoothstep(-.35, 1., dot(n,L));
  float spec = pow(max(dot(n, normalize(L+vec3(0,0,1))),0.), 20.)*sheen*1.8;
  float env = clamp(.55 + .65*dot(p, vec2(cos(lf),sin(lf)))/max(EXT.x,EXT.y)*2., 0., 1.);
  float ao = .7 + .3*smoothstep(-1.6,1.6,h);
  float tt = pow(dif, 1.6*uB.w)*(.25+.85*env)*ao + spec*(.4+.6*env);
  tt = tt*1.25/(1.+.45*tt);
  return vec2(tt, 0.);
}`,
  // Domain warping (fbm fed into fbm fed into fbm), coloured by the final field plus a vein term.
  warp: `
vec2 gen(vec2 p, vec2 uv){
  float sc=uA.x, w=uA.y*.42; int oc=int(uA.z+.5); float t=uTime*.05*uB.x;
  vec2 x = rot(radians(uB.w))*p*sc + uSeed;
  vec2 q = vec2(fbm(x+vec2(t,-t*.7),oc), fbm(x+vec2(5.2,1.3)+vec2(-t*.6,t*.8),oc));
  vec2 r = vec2(fbm(x+w*q+vec2(1.7,9.2)+t*.9,oc), fbm(x+w*q+vec2(8.3,2.8)-t*.8,oc));
  float f = fbm(x+w*r,oc);
  float v = f*1.6*uA.w + uB.y*r.x*1.2 + .18*length(q) + uB.z;
  return vec2(smoothstep(-.55,.75,v), 0.);
}`,
  // Mesh: a jittered grid of 4 to 9 colour points that drift; weights fall off smoothly, mixed in OKLab.
  mesh: `
#define DIRECT 1
vec3 genLab(vec2 p, vec2 uv){
  int n = int(clamp(uA.x,2.,9.)+.5); float soft=max(uA.y,.15), dr=uA.z, wp=uA.w; float t=uTime*.12;
  p += wp*.14*vec2(noise(p*1.2+vec2(t*.5,uSeed)), noise(p*1.2+vec2(4.1+uSeed,t*.4)));
  int cols = int(clamp(floor(sqrt(float(n)*EXT.x/EXT.y)+.5), 1., float(n))); int rows = (n+cols-1)/cols;
  vec2 cell = EXT/vec2(cols,rows);
  vec3 acc=vec3(0); float ws=0.;
  for(int i=0;i<9;i++){ if(i>=n) break;
    int cx=i-(i/cols)*cols, cy=i/cols;
    int inRow = min(cols, n-cy*cols);
    vec2 g = vec2((float(cx)+.5)/float(inRow), (float(cy)+.5)/float(rows));
    vec2 h = hash2(vec2(float(i)*7.13+uSeed, uSeed*.37+3.));
    vec2 c = (g-.5)*EXT + h*cell*.22 + dr*cell*.2*vec2(sin(t*(.7+.3*h.x)+h.y*6.28), cos(t*(.6+.3*h.y)+h.x*6.28));
    vec2 d = (p-c)/cell;
    float w = exp(-dot(d,d)*1.6/(soft*soft));
    int ci = int(mod(float(i)+uB.x, float(uN)));
    acc += uCol[ci]*w; ws += w;
  }
  return acc/max(ws,1e-6);
}
vec2 gen(vec2 p, vec2 uv){ return vec2(0); }`,
  // A soft band along a cubic Bezier through the frame; colour by signed (or, symmetric, absolute) distance.
  bezier: `
vec2 bz(vec2 a, vec2 b, vec2 c, vec2 d, float s){ float u=1.-s; return u*u*u*a + 3.*u*u*s*b + 3.*u*s*s*c + s*s*s*d; }
vec2 gen(vec2 p, vec2 uv){
  float spread=max(uA.x,.05), sym=uA.y, cv=uA.z, ang=radians(uA.w); float t=uTime*.1;
  p = rot(-ang)*p;
  float ax = EXT.x*.5+.3, ay = EXT.y*.5;
  vec2 A=vec2(-ax, ay*(.25+.12*sin(t*.7+1.+uSeed)));
  vec2 B=vec2(-ax*.3, -ay*.95*cv + .12*sin(t+uSeed));
  vec2 C=vec2(ax*.3, ay*.95*cv + .12*cos(t*.8));
  vec2 D=vec2(ax, -ay*(.2+.12*sin(t*.6+2.)));
  float best=1e9, sd=1.; vec2 pr=A;
  for(int i=1;i<=28;i++){ vec2 cu=bz(A,B,C,D,float(i)/28.); vec2 e=cu-pr, w=p-pr; float h=clamp(dot(w,e)/dot(e,e),0.,1.); vec2 dd=w-e*h; float d2=dot(dd,dd);
    if(d2<best){ best=d2; sd=sign(e.x*w.y-e.y*w.x); } pr=cu; }
  float d = sqrt(best)*sd + .07*uB.x*noise(p*1.6+vec2(t*.5,uSeed));
  float wd = .17*spread;
  float tt = sym>.5 ? 1.-exp(-pow(abs(d)/wd, uB.y)*1.1) : .5+.5*tanh1(d/wd);
  return vec2(tt, 0.);
}`,
  // Fluted glass: N vertical columns, each a cylinder lens that refracts the flowing field behind it, with edge light.
  columns: `
vec2 gen(vec2 p, vec2 uv){
  float N=max(uA.x,1.), rf=uA.y, hl=uA.z, ang=radians(uA.w); float t=uTime*.05*uB.x;
  float cx = uv.x*N; float c = fract(cx)*2.-1.; float ci = floor(cx);
  float colw = EXT.x/N;
  float sl = c/sqrt(max(1.-c*c*.9,.06));
  float xc = (ci+.5)/N*EXT.x - EXT.x*.5;
  vec2 sp = PD*1.6 + vec2(xc + colw*.5*(c - rf*sl*1.35), p.y + rf*.045*sl*sl + uB.w*(ci/N-.5)*.3);
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 w = sp*uB.y + .3*vec2(fbm(sp*.9+vec2(t,uSeed),3), fbm(sp*.9+vec2(uSeed+4.,-t),3));
  float ramp0 = .5 + dot(w,dir)/max(EXT.x,EXT.y)*1.1 + .2*sin(dot(w, vec2(2.3,1.4)) + t*4. + uSeed) + .14*sin(dot(w, vec2(-1.1,3.1)) - t*3.);
  vec2 r = rot(-ang)*w;
  float yc = .24*sin(r.x*1.6 + t*3. + uSeed) + .1*sin(r.x*3.3 - t*2.);
  float dd = r.y - yc;
  float band = exp(-dd*dd/(.05*uB.y*uB.y))*(.82+.18*sin(r.x*1.9+t*2.)) + .12*exp(-abs(dd)*1.6);
  float base = mix(ramp0, band, uB.z);
  float lightL = hl*(.16*(1.-smoothstep(-1.,-.8,c)) - .1*smoothstep(.84,1.,c) + .035*(-c));
  return vec2(clamp(base,0.,1.), lightL);
}`,
  // Aurora: curtains of light; a sharp lower edge, rays fading upward, folds swaying along x.
  aurora: `
vec2 gen(vec2 p, vec2 uv){
  float bands=uA.x, ht=uA.y, rays=uA.z, sw=uA.w; float t=uTime*.07;
  float I=0.;
  for(int j=0;j<4;j++){ float fj=float(j); if(fj>=bands) break;
    float x = p.x*(.85+.22*fj)*uB.y + fj*3.7 + uSeed;
    x += .35*noise(vec2(p.y*1.3+fj, t*.8+fj*2.));
    float ye = (.5-ht)*EXT.y*.9 + .18*EXT.y*(fj-1.)*.6 + .2*sw*noise(vec2(x*.8, t+fj*4.)) + .08*sw*sin(x*2.+t*1.3);
    float dy = ye - p.y;
    float a = dy>0. ? exp(-dy*(3.2+fj*.9)) + .5*exp(-dy*28.) : exp(dy*26.)*1.5;
    float str = .12 + .88*smoothstep(-.15,.45,noise(vec2(x*1.4, t*1.1+fj*5.)));
    float ray = 1. - rays*.45*(.5+.5*noise(vec2(x*13. + 2.*noise(vec2(x*1.7,t)), p.y*.5+t*.4)));
    I += a*str*ray*(1.-.16*fj);
  }
  float tt = 1.-exp(-I*1.2*uB.z);
  tt = max(tt, uB.x*(.4+.6*uv.y));
  return vec2(tt, 0.);
}`,
  // Retro: a soft field around a drifting focus, posterised with an 8x8 Bayer matrix (dither is forced on).
  dither: `
vec2 gen(vec2 p, vec2 uv){
  float sc=uA.x; float t=uTime*.08;
  vec2 c = vec2(EXT.x*(uA.w-.5)*.8 + .18*sin(t*.7+uSeed), -.05 + .16*cos(t*.5));
  vec2 d = p-c; d = rot(uB.x*.6*sin(length(d)*2.-t))*d;
  float f = length(d*vec2(1.,1.2))*.95*sc + .22*fbm(p*1.3*sc+vec2(t*.4,-t*.3)+uSeed,3);
  return vec2(clamp(f,0.,1.), 0.);
}`,
  // Nebula: warped gas with ridged filaments and dark dust lanes, brighter toward a core.
  nebula: `
vec2 gen(vec2 p, vec2 uv){
  float sc=uA.x, dn=uA.y, fl=uA.z, du=uA.w; float t=uTime*.03;
  vec2 x = p*sc + uSeed;
  vec2 q = vec2(fbm(x+vec2(t,0.),5), fbm(x+vec2(3.1,7.4)-t,5));
  float gas = smoothstep(-.32,.55,fbm(x+1.7*q,5)); gas *= gas;
  float r = 0., a = .5; vec2 y = x*1.9+2.*q;
  for(int i=0;i<4;i++){ float n = 1.-abs(noise(y)); r += a*n*n*n; y = M2*y*2.1; a *= .5; }
  vec2 c0 = vec2(EXT.x*.12, -.06);
  float core = exp(-dot(p-c0,p-c0)*1.1*(2.-uB.x));
  float tt = gas*(.35+.95*core*uB.x)*dn + fl*r*.6*gas;
  float dust = smoothstep(.0,.45, fbm(x*1.7+vec2(9.,-t),4)+.05);
  tt *= 1.-du*.55*dust;
  tt = 1.-exp(-tt*1.5);
  return vec2(tt, 0.);
}`,
};

const MAIN = `
vec3 labToLin(vec3 c){
  float l=c.x+.3963377774*c.y+.2158037573*c.z, m=c.x-.1055613458*c.y-.0638541728*c.z, s=c.x-.0894841775*c.y-1.291485548*c.z;
  l=l*l*l; m=m*m*m; s=s*s*s;
  return vec3(4.0767416621*l-3.3077115913*m+.2309699292*s, -1.2684380046*l+2.6097574011*m-.3413193965*s, -.0041960863*l-.7034186147*m+1.707614701*s);
}
vec3 encode(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 uv = vec2(fc.x/uRes.x, 1.-fc.y/uRes.y);
  EXT = uRes*inversesqrt(uRes.x*uRes.y);
  vec2 p = (uv-.5)*EXT;
  p = rot(uG.y)*p/uG.x;
  PD = vec2(0); if(uPtr.z>.001){ vec2 d = p-(uPtr.xy-.5)*EXT; float k = exp(-dot(d,d)*3.5)*uPtr.z; PD = -d*k*.42 + vec2(-d.y,d.x)*k*.16; p += PD; }
#ifdef DIRECT
  vec3 lab = genLab(p, uv);
#else
  vec2 g = gen(p, uv); float t = clamp(g.x,0.,1.);
  if(uD.x>1.5){ float lv=uD.x-1.; t = min(floor(t*lv + B8(fc)), lv)/lv; }
  vec3 lab = ramp(t); lab.x += g.y;
#endif
  vec3 c = labToLin(lab);
  if(uP3>.5) c = mat3(.8224621,.0331941,.0170827, .177538,.9668058,.0723974, 0.,0.,.9105199)*c;
  c = encode(clamp(c,0.,1.));
#ifdef DIRECT
  if(uD.x>1.5){ float lv=uD.x-1.; c = min(floor(c*lv + B8(fc)), lv)/lv; }
#endif
  if(uD.x<1.5) c += (hash1(fc)+hash1(fc+17.3)-1.)/255.; // de-banding
  outColor = vec4(c,1.);
}`;
const VERT = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1.); gl_Position = vec4(p,0.,1.); }`;

// ---------------------------------------------------------------- the shared engine
const E = { ok: null, gl: null, cv: null, vao: null, progs: {}, insts: new Set(), raf: 0, last: 0, lost: false, p3: false, io: null, ro: null, ptr: { x: -1e4, y: -1e4, on: false }, rmq: null, warned: new Set(), frames: 0, draws: 0, cpu: 0, fresh: true };
const UNI = ['uRes', 'uTime', 'uSeed', 'uN', 'uA', 'uB', 'uG', 'uD', 'uPtr', 'uP3'];

function initEngine() {
  if (E.ok !== null) return E.ok;
  E.ok = false;
  if (!quality.gl) return false;
  try {
    E.rmq = matchMedia('(prefers-reduced-motion: reduce)');
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'default', desynchronized: false });
    if (!gl) return false;
    // Wide gamut where the screen has it: the GL buffer and every 2D canvas are Display P3, the shader outputs P3.
    E.p3 = matchMedia('(color-gamut: p3)').matches && 'drawingBufferColorSpace' in gl;
    if (E.p3) { try { gl.drawingBufferColorSpace = 'display-p3'; } catch { E.p3 = false; } }
    E.cv = cv; E.gl = gl; E.vao = gl.createVertexArray();
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); E.lost = true; E.progs = {}; E.vao = null; cancelAnimationFrame(E.raf); E.raf = 0; });
    cv.addEventListener('webglcontextrestored', () => { E.lost = false; E.vao = gl.createVertexArray(); E.insts.forEach(i => (i.dirty = true)); kick(); });
    E.io = new IntersectionObserver(es => { for (const e of es) { const i = e.target.__gx; if (!i) continue; i.visible = e.isIntersecting; if (i.visible) { i.dirty = true; kick(); } } }, { rootMargin: '160px' });
    E.ro = new ResizeObserver(es => { for (const e of es) { const i = e.target.__gx; if (i && i.measure()) i.draw(); } });
    addEventListener('pointermove', e => { E.ptr.x = e.clientX; E.ptr.y = e.clientY; E.ptr.on = true; if (E.hasInteractive) kick(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { E.ptr.on = false; kick(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { E.last = 0; kick(); } });
    E.rmq.addEventListener?.('change', () => { E.insts.forEach(i => (i.dirty = true)); kick(); });
    E.ok = true;
    onQuality(q => {
      if (q.tier === 0) { cancelAnimationFrame(E.raf); E.raf = 0; E.insts.forEach(i => { i.cv.style.opacity = 0; i.shown = false; }); return; }
      E.insts.forEach(i => { i.measure(); i.dirty = true; }); kick();
    });
  } catch { E.ok = false; }
  return E.ok;
}

// undefined while the driver is still compiling (the CSS version shows meanwhile), null if it failed
function compile(kind) {
  const gl = E.gl; if (E.progs[kind] && !E.progs[kind].wait || E.progs[kind] === null) return E.progs[kind];
  const par = gl.getExtension('KHR_parallel_shader_compile');
  if (!E.progs[kind]) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, HEAD + GEN[kind] + MAIN);
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  E.progs[kind] = { wait: true, pr, fs };
  }
  const { pr, fs } = E.progs[kind];
  if (par && !gl.isContextLost() && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR)) return undefined;
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
    if (!gl.isContextLost() && !E.warned.has(kind)) { E.warned.add(kind); console.warn('[gradient] ' + kind + ' shader failed:', gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(pr)); }
    E.progs[kind] = null; return null;
  }
  const u = {}; for (const n of UNI) u[n] = gl.getUniformLocation(pr, n);
  u.uCol = gl.getUniformLocation(pr, 'uCol'); u.uPos = gl.getUniformLocation(pr, 'uPos');
  return (E.progs[kind] = { pr, u });
}

function kick() { if (!E.raf && E.ok && !E.lost && !document.hidden && quality.tier) { E.fresh = true; E.raf = requestAnimationFrame(frame); } }

const BUDGET_MS = 8; // CPU time per frame spent issuing gradient draws; the rest wait for the next frame (oldest first)
function frame(now) {
  E.raf = 0; if (E.lost || document.hidden) return;
  const gap = E.last ? now - E.last : 16.7; const dt = Math.min(gap / 1000, 0.1); E.last = now; E.frames++;
  const fresh = E.fresh; E.fresh = false;
  const rm = E.rmq.matches; let again = false, animating = false; E.hasInteractive = false;
  const due = [];
  for (const i of E.insts) {
    if (i.interactive && !rm) E.hasInteractive = true;
    if (!i.visible || !i.iw) continue;
    const animated = !rm && i.speed > 0;
    if (animated) { i.t += dt * i.speed; animating = true; }
    let ptrMoving = false;
    if (i.interactive && !rm) {
      const r = i.el.getBoundingClientRect();
      const inside = E.ptr.on && E.ptr.x > r.left - 40 && E.ptr.x < r.right + 40 && E.ptr.y > r.top - 40 && E.ptr.y < r.bottom + 40;
      const tx = (E.ptr.x - r.left) / Math.max(r.width, 1), ty = (E.ptr.y - r.top) / Math.max(r.height, 1);
      const k = 1 - Math.exp(-dt * 9);
      if (inside) { i.px += (tx - i.px) * (i.pa < 0.01 ? 1 : k); i.py += (ty - i.py) * (i.pa < 0.01 ? 1 : k); }
      const pa = i.pa + ((inside ? 1 : 0) - i.pa) * (1 - Math.exp(-dt * 4));
      ptrMoving = Math.abs(pa - i.pa) > 0.0005 || (inside && (Math.abs(tx - i.px) > 0.0005 || Math.abs(ty - i.py) > 0.0005));
      i.pa = pa < 0.001 && !inside ? 0 : pa;
    }
    if (animated || ptrMoving) again = true;
    const every = ptrMoving ? (quality.tier < 2 ? 29 : 0) : 1000 / AMBIENT[quality.tier] - 4; // ambient drift slow, pointer bending faster
    if (i.dirty || ((animated || ptrMoving) && now - i.drawn >= every)) due.push(i);
  }
  due.sort((a, b) => (b.dirty - a.dirty) || (a.drawn - b.drawn));
  const t0 = performance.now();
  for (let k = 0; k < due.length; k++) {
    if (k > 0 && performance.now() - t0 > BUDGET_MS) { again = true; break; }
    due[k].draw(now);
  }
  E.cpu = E.cpu * 0.9 + (performance.now() - t0) * 0.1;
  if (animating && !fresh) quality.report(gap, performance.now() - t0);
  if (again) { E.raf = requestAnimationFrame(frame); }
}

// ---------------------------------------------------------------- resolving a preset into uniforms
function readStops(list) {
  // entries: 'oklch(...)', 'oklch(...) 40%', or { color, pos }
  const out = list.slice(0, 8).map(e => {
    if (typeof e === 'object' && e) return { c: e.color, p: e.pos ?? null };
    const m = String(e).trim().match(/^(.*\))\s+([\d.]+)%$|^(#[0-9a-f]+)\s+([\d.]+)%$/i);
    return m ? { c: m[1] || m[3], p: parseFloat(m[2] || m[4]) / 100 } : { c: String(e).trim(), p: null };
  });
  out.forEach((s, k) => { if (s.p == null) s.p = out.length > 1 ? k / (out.length - 1) : 0; });
  return out;
}
const hashStr = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 100; };

// Resolve props into a plain config: { kind, stops, params, name, ... }. Exported so other builders can inspect presets.
export function resolveGradient(preset, colors, kind, params) {
  const base = typeof preset === 'string' ? PRESETS[preset] : preset;
  if (typeof preset === 'string' && !base && !resolveGradient.warned?.[preset]) { (resolveGradient.warned ||= {})[preset] = 1; console.warn('[gradient] unknown preset', preset); }
  const b = base || {};
  const k = KINDS[kind] ? kind : KINDS[b.kind] ? b.kind : 'warp';
  const cl = colors?.length ? colors : b.colors?.length ? b.colors : ['oklch(0.16 0.03 285)', 'oklch(0.36 0.12 285)', 'oklch(0.7 0.14 300)'];
  const stops = readStops(b.stops && !colors?.length ? cl.map((c, i) => ({ color: c, pos: b.stops[i] })) : cl);
  const prm = { ...KIND_PARAMS[k], ...(k === b.kind ? b.params : null), ...params };
  return { _r: 1, kind: k, stops, params: prm, name: typeof preset === 'string' ? preset : b.name || '', seed: prm.seed ?? hashStr(typeof preset === 'string' ? preset : JSON.stringify(cl)), speed: b.speed, grain: b.grain, css: b.css };
}

class Inst {
  constructor(el, cv, grainEl) { this.el = el; this.cv = cv; this.grainEl = grainEl; this.ctx = null; this.visible = false; this.iw = 0; this.ih = 0; this.t = 0; this.drawn = -1e9; this.dirty = true; this.px = 0.5; this.py = 0.5; this.pa = 0; this.shown = false; el.__gx = this; }
  set(cfg, speed, interactive) {
    const kindChanged = !this.cfg || this.cfg.kind !== cfg.kind || this.cfg.params.pixel !== cfg.params.pixel || this.cfg.params.dither !== cfg.params.dither || this.cfg.params.quality !== cfg.params.quality;
    this.cfg = cfg; this.speed = speed; this.interactive = interactive;
    if (!this.started) { this.t = cfg.seed * 7.3; this.started = true; }
    const lab = cfg.stops.map(s => gamutMap(parseColor(s.c), E.p3));
    this.col = new Float32Array(24); lab.forEach((c, k) => this.col.set(c, k * 3));
    this.pos = new Float32Array(8).fill(1); cfg.stops.forEach((s, k) => (this.pos[k] = s.p));
    const K = KINDS[cfg.kind], P = cfg.params;
    const pack = keys => Object.keys(keys).map(n => +P[n] || 0).concat([0, 0, 0, 0]).slice(0, 4);
    this.A = pack(K.A); this.B = pack(K.B);
    this.G = [P.zoom || 1, ((P.rotate || 0) * Math.PI) / 180, 0, 0];
    const ditherPx = K.dither ? P.pixel || 3 : P.dither || 0; // css px per dither cell (0 = off)
    this.cell = ditherPx;
    this.levels = ditherPx ? (P.levels || cfg.stops.length * 2 + 1) + 1 : 0;
    this.cv.style.imageRendering = ditherPx ? 'pixelated' : 'auto';
    if (kindChanged) this.measure();
    this.dirty = true; kick();
  }
  measure() { // compute internal size; returns true if it changed
    const r = this.el.getBoundingClientRect(); const w = r.width, h = r.height;
    if (w < 1 || h < 1) { this.iw = 0; return false; }
    const small = matchMedia('(pointer: coarse)').matches || innerWidth <= 900;
    const dpr = Math.min(quality.dpr || 1, small ? 1.5 : 2);
    let iw, ih;
    if (this.cell) { iw = Math.ceil(w / this.cell); ih = Math.ceil(h / this.cell); }
    else {
      const q = (this.cfg.params.quality || KINDS[this.cfg.kind].q) * RES[quality.tier];
      iw = w * dpr * q; ih = h * dpr * q;
      const s = Math.min(1, Math.sqrt(MAX_PX / (iw * ih))); iw = Math.max(2, Math.round(iw * s)); ih = Math.max(2, Math.round(ih * s));
    }
    iw = Math.min(iw, 2048); ih = Math.min(ih, 2048);
    if (iw === this.iw && ih === this.ih) return false;
    this.iw = iw; this.ih = ih; this.cv.width = iw; this.cv.height = ih; this.ctx = null; this.dirty = true;
    if (this.grainEl) this.grainEl.style.backgroundSize = `${128 / dpr}px ${128 / dpr}px`;
    return true;
  }
  draw(now = performance.now()) {
    if (!this.iw || E.lost || !this.visible || !quality.tier) return;
    const gl = E.gl, prog = compile(this.cfg.kind);
    if (prog === undefined) { this.dirty = true; clearTimeout(E.later); E.later = setTimeout(kick, 40); return; }
    if (!prog) { this.cv.style.opacity = 0; this.dirty = false; return; }
    if (E.cv.width < this.iw || E.cv.height < this.ih) { // grow the shared buffer (in steps, rarely)
      E.cv.width = Math.min(2048, Math.max(E.cv.width, Math.ceil(this.iw / 256) * 256)); E.cv.height = Math.min(2048, Math.max(E.cv.height, Math.ceil(this.ih / 256) * 256));
    }
    const u = prog.u;
    gl.useProgram(prog.pr); gl.bindVertexArray(E.vao); gl.viewport(0, 0, this.iw, this.ih);
    gl.uniform2f(u.uRes, this.iw, this.ih); gl.uniform1f(u.uTime, this.t); gl.uniform1f(u.uSeed, this.cfg.seed % 50);
    gl.uniform3fv(u.uCol, this.col); gl.uniform1fv(u.uPos, this.pos); gl.uniform1i(u.uN, this.cfg.stops.length);
    gl.uniform4fv(u.uA, this.A); gl.uniform4fv(u.uB, this.B); gl.uniform4fv(u.uG, this.G); gl.uniform2f(u.uD, this.levels, 0);
    gl.uniform3f(u.uPtr, this.px, this.py, this.interactive && !E.rmq.matches ? this.pa : 0); gl.uniform1f(u.uP3, E.p3 ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!this.ctx) { this.ctx = this.cv.getContext('2d', { alpha: false, colorSpace: E.p3 ? 'display-p3' : 'srgb' }); if (!this.ctx) return; this.ctx.imageSmoothingEnabled = false; }
    // the GL buffer's origin is bottom-left; copy the rectangle we drew
    this.ctx.drawImage(E.cv, 0, E.cv.height - this.ih, this.iw, this.ih, 0, 0, this.iw, this.ih);
    this.drawn = now; this.dirty = false; E.draws++;
    if (!this.shown) { this.shown = true; this.cv.style.opacity = 1; }
  }
  destroy() { E.io?.unobserve(this.el); E.ro?.unobserve(this.el); E.insts.delete(this); this.el.__gx = null; this.cv.width = this.cv.height = 0; }
}

// ---------------------------------------------------------------- grain tile (generated once, crisp at device pixels)
let grainURL = null;
function grainTile() {
  if (grainURL !== null) return grainURL;
  try {
    const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), x = c.getContext('2d'), d = x.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) { const g = (Math.random() + Math.random() + Math.random() - 1.5) * 90 + 128; d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.max(0, Math.min(255, g)); d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); grainURL = c.toDataURL('image/png');
  } catch { grainURL = ''; }
  return grainURL;
}

// ---------------------------------------------------------------- CSS fallback (in oklch, rule 4)
const STOPS_AT = (stops, upTo = 1) => { const n = stops.filter(s => s.p <= upTo + 1e-6); const last = stops.find(s => s.p > upTo + 1e-6); return (last ? [...n, { ...last, p: upTo }] : n).map(s => `${s.c} ${Math.round(s.p / upTo * 1000) / 10}%`); };
// Returns a CSS background (layers joined by commas) that approximates the preset; every layer interpolates in oklch.
export function gradientCss(preset, opts = {}) {
  const cfg = preset && preset._r ? preset : resolveGradient(preset, opts.colors, opts.kind, opts.params);
  if (cfg.css) return cfg.css;
  const s = cfg.stops.map(x => ({ c: /^oklch/i.test(String(x.c)) ? x.c : labToOklch(parseColor(x.c)), p: x.p })), n = s.length, P = cfg.params;
  const at = t => { // colour at ramp position t, as oklch string (mixed in OKLab like the shader)
    let lab = parseColor(s[0].c); for (let i = 1; i < n; i++) { const f = Math.min(1, Math.max(0, (t - s[i - 1].p) / Math.max(s[i].p - s[i - 1].p, 1e-4))); const b = parseColor(s[i].c); lab = lab.map((v, k) => v + (b[k] - v) * f); } return labToOklch(lab);
  };
  switch (cfg.kind) {
    case 'mesh': {
      const spots = [[18, 22], [82, 18], [50, 55], [15, 85], [85, 82], [50, 10], [50, 95], [5, 50], [95, 50]].slice(0, Math.max(2, Math.min(9, P.points | 0)));
      return spots.map(([x, y], i) => `radial-gradient(60% 60% at ${x}% ${y}% in oklch, ${s[(i + (P.order | 0)) % n].c}, ${withAlpha(s[(i + (P.order | 0)) % n].c, 0)})`).join(', ') + `, ${s[0].c}`;
    }
    case 'bezier': {
      if (P.symmetric) return `linear-gradient(in oklch ${160 + (P.angle || 0)}deg, ${s[n - 1].c} 0%, ${at(0.55)} 32%, ${s[0].c} 50%, ${at(0.55)} 68%, ${s[n - 1].c} 100%)`;
      return `linear-gradient(in oklch ${160 + (P.angle || 0)}deg, ${s.map(x => `${x.c} ${Math.round(x.p * 1000) / 10}%`).join(', ')})`;
    }
    case 'columns': return `linear-gradient(in oklch ${(P.angle ?? 20) + 90}deg, ${STOPS_AT(s, 0.85).join(', ')})`;
    case 'dither': return `radial-gradient(80% 90% at ${(P.focus ?? 0.5) * 100}% 50% in oklch, ${s.map(x => `${x.c} ${Math.round(x.p * 1000) / 10}%`).join(', ')})`;
    case 'aurora': return `radial-gradient(120% 60% at 50% 70% in oklch, ${withAlpha(at(0.55), 0.85)}, ${withAlpha(at(0.2), 0)} 70%), linear-gradient(in oklch 180deg, ${s[0].c}, ${at(0.12)})`;
    default: { // silk, warp, nebula: mostly the lower ramp, with the bright end as a soft light
      return `radial-gradient(90% 80% at 72% 28% in oklch, ${withAlpha(at(0.72), 0.55)}, ${withAlpha(at(0.45), 0)} 75%), linear-gradient(in oklch 155deg, ${STOPS_AT(s, 0.6).join(', ')})`;
    }
  }
}

// True when the WebGL2 engine is available (after the first <Gradient> mounted). Before that, null.
export const gradientSupported = () => E.ok;
// Debug numbers for test pages: one context, how many instances, how many visible, frames and draws so far.
export const gradientStats = () => ({ contexts: E.ok ? 1 : 0, p3: E.p3, instances: E.insts.size, visible: [...E.insts].filter(i => i.visible).length, frames: E.frames, draws: E.draws, lost: E.lost, quality: quality.tier, cpuMsPerFrame: +E.cpu.toFixed(2) });
// For tests: lose and restore the shared context.
export function _loseContext(ms = 400) { const x = E.gl?.getExtension('WEBGL_lose_context'); if (!x) return false; x.loseContext(); setTimeout(() => x.restoreContext(), ms); return true; }

// ---------------------------------------------------------------- the React component
// <Gradient preset="indigoHero" /> fills its positioned parent (position absolute, inset 0, radius inherited).
// preset: a PRESETS name or a preset object. colors: override stops (oklch strings, optionally 'oklch(..) 40%').
// kind: override the generator. params: override generator params (see KIND_PARAMS), plus common ones:
//   seed, zoom, rotate (deg), dither (css px per cell, 0 off), levels, quality (render scale, 0.2..1).
// speed: 1 = default slow drift, 0 = still. grain: 0..0.2 film grain. interactive: pointer bends the field.
export function Gradient({ preset, colors, kind, speed, grain, className, style, interactive = false, params, ...rest }) {
  const el = useRef(null), cv = useRef(null), gr = useRef(null), inst = useRef(null);
  const key = JSON.stringify([typeof preset === 'string' ? preset : preset && { ...preset }, colors, kind, params]);
  const cfg = useMemo(() => resolveGradient(preset, colors, kind, params), [key]);
  const sp = speed ?? cfg.speed ?? 1, gn = grain ?? cfg.grain ?? 0.06;
  const css = useMemo(() => gradientCss(cfg), [cfg]);
  useLayoutEffect(() => {
    if (!initEngine()) return;
    const i = new Inst(el.current, cv.current, gr.current); inst.current = i;
    E.insts.add(i); i.set(cfg, sp, interactive); E.io.observe(el.current); E.ro.observe(el.current);
    return () => { i.destroy(); inst.current = null; };
  }, []);
  useEffect(() => { inst.current?.set(cfg, sp, interactive); }, [cfg, sp, interactive]);
  return html`<div ref=${el} aria-hidden="true" data-gradient=${cfg.name || cfg.kind} className=${className}
    style=${{ position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 'inherit', pointerEvents: 'none', isolation: 'isolate', contain: 'strict', background: css, ...style }} ...${rest}>
    <canvas ref=${cv} style=${{ position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', opacity: 0, transition: 'opacity 240ms cubic-bezier(.2,.8,.2,1)' }} />
    <div ref=${gr} style=${{ position: 'absolute', inset: 0, display: gn > 0 ? 'block' : 'none', backgroundImage: gn > 0 ? `url(${grainTile()})` : 'none', backgroundSize: '64px 64px', mixBlendMode: quality.tier > 1 ? 'overlay' : 'normal', opacity: quality.tier > 1 ? Math.min(0.8, gn * 1.7) : 0 }} />
  <//>`;
}
export default Gradient;
