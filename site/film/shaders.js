// Shader sources for the film portfolio. Written in three.js ShaderMaterial style.
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1.0,0.0)), u.x), mix(h21(i+vec2(0.0,1.0)), h21(i+vec2(1.0,1.0)), u.x), u.y);
}
// the order pixels leave or arrive in: 0 blobs, 1 left to right, 2 from the centre out, 3 scanlines from the top, 4 diagonal
float PF(vec2 uv, float s, float pat){
  float n = vnoise(uv*4.0+s);
  if(pat < 0.5) return 0.6*n+0.4*uv.x;
  if(pat < 1.5) return 0.82*uv.x+0.18*n;
  if(pat < 2.5) return 0.8*clamp(length(uv-0.5)*1.4142, 0.0, 1.0)+0.2*n;
  if(pat < 3.5){ float row = floor((1.0-uv.y)*28.0)/28.0; return 0.78*row+0.22*h21(vec2(row*91.0, s)); }
  return 0.4*(uv.x+1.0-uv.y)+0.2*n;
}
float DA(vec2 uv, float s, float pat){ return 0.42*PF(uv, s+3.1, pat); }
float TB(vec2 uv, float s, float pat){ return 0.58+0.42*PF(uv, s+7.7, pat); }
float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r; }
`;

export const planeVert = /* glsl */`
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);
}
`;

export const planeFrag = /* glsl */`
uniform sampler2D map;
uniform vec2 uSize;
uniform float uRad;
uniform float uIn;
uniform float uOut;
uniform float uSeed;
uniform float uReady;
uniform float uPatIn;
uniform float uPatOut;
uniform float uSolid;
uniform vec3 uCol;
uniform vec3 uEdge;
uniform float uCrt;
uniform vec2 uClip;
uniform sampler2D uLiq;
uniform vec2 uLiqRes;
uniform float uLiqOn;
uniform float uLiqT;
varying vec2 vUv;
${NOISE}
void main(){
  if(uReady < 0.5) discard;
  vec2 p = (vUv-0.5)*uSize;
  if(rbox(p, uSize*0.5, uRad) > 0.0) discard;
  // left of the caption's edge the screen breaks into 3px pixels and is gone by the text
  if(uClip.x > 0.0){ float k = clamp((gl_FragCoord.x-(uClip.x-uClip.y))/uClip.y, 0.0, 1.0); vec2 cb = floor(gl_FragCoord.xy/3.0); float hh = fract(sin(dot(cb, vec2(12.9898, 78.233)))*43758.5453); if(hh > k) discard; }
  float a = uIn-TB(vUv, uSeed, uPatIn);
  float b = DA(vUv, uSeed, uPatOut)-uOut;
  if(a < 0.0 || b < 0.0) discard;
  vec3 col = uSolid > 0.5 ? uCol : texture2D(map, vUv).rgb;
  // CRT power-on: while the screen arrives its rows come in with the colour channels split and a scan band rolling down
  float crt = uCrt*(1.0-smoothstep(0.8, 1.0, uIn));
  if(crt > 0.0 && uSolid < 0.5){
    float bd = exp(-pow((vUv.y-1.0+fract(uIn*2.6))*14.0, 2.0));
    vec2 cu = vUv+vec2(0.012*bd*crt, 0.0); float cs = 0.0045*crt;
    col = vec3(texture2D(map, cu+vec2(cs, 0.0)).r, texture2D(map, cu).g, texture2D(map, cu-vec2(cs, 0.0)).b);
    col *= 1.0-0.22*crt*step(1.5, mod(gl_FragCoord.y, 3.0));
    col += 0.06*crt*bd;
  }
  // liquid cursor reveal: where the pointer has been, the screen shows in outline mode, like Figma's wireframe view.
  // The trail is a soft blob field; a threshold with a little noise turns it into a liquid edge.
  if(uLiqOn > 0.0 && uSolid < 0.5){
    vec2 q = gl_FragCoord.xy/uLiqRes;
    float f = texture2D(uLiq, vec2(q.x, q.y)).r;
    f += (vnoise(gl_FragCoord.xy*0.035+uLiqT*0.8)-0.5)*0.16;
    float m = smoothstep(0.42, 0.47, f)*uLiqOn;
    if(m > 0.0){
      vec2 tx = vec2(0.0011, 0.0011*uSize.x/uSize.y);
      float l0 = dot(texture2D(map, vUv).rgb, vec3(0.299, 0.587, 0.114));
      float lx = dot(texture2D(map, vUv+vec2(tx.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
      float ly = dot(texture2D(map, vUv+vec2(0.0, tx.y)).rgb, vec3(0.299, 0.587, 0.114));
      float e = smoothstep(0.04, 0.16, abs(lx-l0)+abs(ly-l0));
      vec3 wire = mix(vec3(0.075, 0.08, 0.1), vec3(0.15, 0.6, 1.0), e);
      float rim = smoothstep(0.42, 0.45, f)*(1.0-smoothstep(0.45, 0.5, f));
      col = mix(col, wire, m);
      col = mix(col, vec3(0.55, 0.8, 1.0), rim*0.8*uLiqOn);
    }
  }
  float w = 0.014;
  if((uIn < 1.0 && a < w) || (uOut > 0.0 && b < w)) col = uEdge;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export const ptsVert = /* glsl */`
attribute vec2 aUvA;
attribute vec2 aUvB;
attribute vec2 aUvT;
attribute vec2 aUvM;
attribute vec4 aRnd;
uniform sampler2D texA;
uniform sampler2D texB;
uniform sampler2D texM;
uniform float uMTex;
uniform mat4 matA;
uniform mat4 matB;
uniform mat4 matM;
uniform vec2 sizeA;
uniform vec2 sizeB;
uniform vec3 camA;
uniform vec3 camB;
uniform float uP;
uniform float uMode;
uniform float uVia;
uniform float uPat;
uniform float uTxtA;
uniform float uTxtB;
uniform float uSeedA;
uniform float uSeedB;
uniform float uRad;
uniform float uPtA;
uniform float uPtB;
uniform float uPtM;
uniform float uScreenK;
uniform float uMaxPt;
uniform float uTime;
uniform float uSpread;
uniform float uStill;
uniform vec3 uTxtCol;
uniform vec3 uShapeCol;
uniform float uShapeMix;
uniform vec3 uMouse;
uniform float uMouseR;
uniform float uLens;
uniform float uAsp;
uniform float uHeat;
varying vec3 vCol;
${NOISE}
vec3 cubic(vec3 a, vec3 b, vec3 c, vec3 d, float t){ float u = 1.0-t; return a*u*u*u+b*3.0*u*u*t+c*3.0*u*t*t+d*t*t*t; }
vec3 quad(vec3 a, vec3 b, vec3 c, float t){ return mix(mix(a, b, t), mix(b, c, t), t); }
// a thermal camera's ramp: cold indigo, magenta, red, orange, hot yellow
vec3 thermal(float t){
  vec3 c = mix(vec3(0.02, 0.0, 0.1), vec3(0.32, 0.0, 0.42), smoothstep(0.0, 0.3, t));
  c = mix(c, vec3(0.86, 0.08, 0.04), smoothstep(0.3, 0.6, t));
  c = mix(c, vec3(1.0, 0.5, 0.0), smoothstep(0.6, 0.82, t));
  return mix(c, vec3(1.0, 0.93, 0.55), smoothstep(0.82, 1.0, t));
}
void main(){
  vec2 ua = uTxtA > 0.5 ? aUvT : aUvA;
  vec2 ub = uTxtB > 0.5 ? aUvT : aUvB;
  float da = DA(ua, uSeedA, uPat);
  float tb = TB(ub, uSeedB, uPat);
  float k = (uP-da)/(tb-da);
  float lo = uTxtA > 0.5 ? -1.0e6 : 0.0;
  float hi = uTxtB > 0.5 ? 1.0e6 : 1.0;
  bool inA = uTxtA > 0.5 || rbox((ua-0.5)*sizeA, sizeA*0.5, uRad) < 0.0;
  bool inB = uTxtB > 0.5 || rbox((ub-0.5)*sizeB, sizeB*0.5, uRad) < 0.0;
  if(!(k > lo && k < hi) || !inA || !inB){
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vCol = vec3(0.0);
    return;
  }
  float still = ((uTxtA > 0.5 && k <= 0.0) || (uTxtB > 0.5 && k >= 1.0)) ? 1.0 : 0.0;
  k = clamp(k, 0.0, 1.0);
  float e = k*k*(3.0-2.0*k);
  vec3 pa = (matA*vec4(ua-0.5, 0.0, 1.0)).xyz;
  vec3 pb = (matB*vec4(ub-0.5, 0.0, 1.0)).xyz;
  vec3 ca = texture2D(texA, ua).rgb*(uTxtA > 0.5 ? uTxtCol : vec3(1.0));
  vec3 cb = texture2D(texB, ub).rgb*(uTxtB > 0.5 ? uTxtCol : vec3(1.0));
  vec3 col = mix(ca, cb, smoothstep(0.35, 0.65, e));
  vec3 pos;
  float sw = sin(e*3.14159);
  float fly = sw;
  float size = mix(uPtA, uPtB, e)*(1.0+0.5*sw);
  if(uMode < 0.5){
    // flow: a loose arc between the two screens
    vec3 ctrl = mix(pa, pb, 0.5)+(aRnd.xyz-0.5)*uSpread+vec3(0.0, uSpread*0.18*sin(aRnd.w*6.2831), 0.0);
    pos = quad(pa, ctrl, pb, e);
    pos += sw*0.6*vec3(sin(uTime*0.7+aRnd.x*31.0), cos(uTime*0.6+aRnd.y*29.0), sin(uTime*0.5+aRnd.z*17.0));
  } else if(uMode < 1.5){
    // vortex: a spiral around the line between the screens
    vec3 dir = normalize(pb-pa+vec3(1e-4));
    vec3 up0 = abs(dir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 u1 = normalize(cross(dir, up0)); vec3 u2 = cross(dir, u1);
    float ang = aRnd.y*6.2831+e*(8.0+aRnd.z*5.0);
    float rad = sw*uSpread*(0.22+0.45*aRnd.x);
    pos = mix(pa, pb, e)+(u1*cos(ang)+u2*sin(ang))*rad;
  } else if(uMode < 2.5){
    // via: gather into a shape (or a tunnel round the camera), hold, then go on
    vec3 ps;
    if(uVia < 0.5){
      ps = (matM*vec4(aUvM-0.5, 0.0, 1.0)).xyz;
    } else {
      vec3 ax = normalize(camB-camA+vec3(1e-4));
      vec3 up0 = abs(ax.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 u1 = normalize(cross(ax, up0)); vec3 u2 = cross(ax, u1);
      float ang = aRnd.x*6.2831+uP*1.6;
      ps = mix(camA, camB, 0.08+0.84*aRnd.y)+(u1*cos(ang)+u2*sin(ang))*(2.6+1.6*aRnd.z);
    }
    float P1 = 0.44; float P2 = 0.54;
    vec3 cm = uVia < 0.5 ? (uMTex > 0.5 ? texture2D(texM, aUvM).rgb : uShapeCol) : col;
    if(uP < P1){
      float e1 = clamp((uP-da)/(P1-da), 0.0, 1.0); e1 = e1*e1*(3.0-2.0*e1);
      vec3 c1 = mix(pa, ps, 0.5)+(aRnd.xyz-0.5)*uSpread*0.45;
      pos = quad(pa, c1, ps, e1);
      vec3 cs = mix(ca, cm, uShapeMix);
      col = mix(ca, cs, smoothstep(0.3, 0.9, e1));
      size = mix(uPtA, uPtM, e1);
      fly = e1;
    } else if(uP <= P2){
      pos = ps+0.02*vec3(sin(uTime*2.0+aRnd.x*40.0), cos(uTime*1.7+aRnd.y*40.0), 0.0);
      col = mix(ca, cm, uShapeMix);
      size = uPtM;
      fly = 1.0;
    } else {
      float e2 = clamp((uP-P2)/(tb-P2), 0.0, 1.0); e2 = e2*e2*(3.0-2.0*e2);
      vec3 c2 = mix(ps, pb, 0.5)+(aRnd.zyx-0.5)*uSpread*0.45;
      pos = quad(ps, c2, pb, e2);
      col = mix(mix(ca, cm, uShapeMix), cb, smoothstep(0.1, 0.7, e2));
      size = mix(uPtM, uPtB, e2);
      fly = 1.0-e2;
    }
  } else if(uMode < 3.5){
    // rain: fall away below, then rise into the next screen like bubbles
    vec3 p1 = pa+vec3((aRnd.x-0.5)*uSpread*0.4, -uSpread*(0.7+0.4*aRnd.y), (aRnd.z-0.5)*4.0);
    vec3 p2 = pb+vec3((aRnd.z-0.5)*uSpread*0.4, -uSpread*(0.8+0.4*aRnd.w), (aRnd.x-0.5)*4.0);
    pos = cubic(pa, p1, p2, pb, e);
    pos.x += sin(e*18.0+aRnd.w*20.0)*0.35*smoothstep(0.4, 1.0, e)*(1.0-e)*4.0;
  } else {
    // burst: thrown outward, then pulled in
    vec3 rd = normalize(aRnd.xyz-0.5+vec3(1e-3));
    vec3 p1 = pa+rd*uSpread*(0.5+0.6*aRnd.w);
    vec3 p2 = pb+rd.zxy*uSpread*0.45;
    pos = cubic(pa, p1, p2, pb, e);
  }
  if(still > 0.5 && uMouseR > 0.0){ vec3 dm = pos-uMouse; dm.z = 0.0; float L = length(dm); float f = 1.0-smoothstep(0.0, uMouseR, L); pos += (dm/max(L, 1e-3))*f*f*uMouseR*0.55+vec3(0.0, 0.0, f*0.5); }
  if(still > 0.5 && uHeat > 0.0 && uMouseR > 0.05){ vec3 dh = pos-uMouse; dh.z = 0.0; float fh = 1.0-smoothstep(0.0, uMouseR*1.8, length(dh)); col = mix(col, thermal(fh), uHeat*smoothstep(0.0, 0.3, fh)); }
  pos += still*uStill*vec3(sin(uTime*1.3+aRnd.x*40.0), cos(uTime*1.1+aRnd.y*40.0), sin(uTime*0.9+aRnd.z*40.0));
  vCol = col;
  vec4 mv = viewMatrix*vec4(pos, 1.0);
  gl_Position = projectionMatrix*mv;
  gl_PointSize = clamp(size*uScreenK/max(-mv.z, 0.05), 1.0, uMaxPt);
  // fisheye: points in flight are seen through a wide lens, the middle swells and the edges bow. Points at rest are untouched.
  if(uLens > 0.0 && fly > 0.0 && gl_Position.w > 0.0){
    float kl = uLens*fly;
    float rl = length(gl_Position.xy/gl_Position.w*vec2(uAsp, 1.0))/min(uAsp, 1.0);
    float lg = (1.0+kl)/(1.0+kl*rl);
    gl_Position.xy *= lg;
    gl_PointSize = clamp(gl_PointSize*lg/sqrt(1.0+kl*rl), 1.0, uMaxPt);
  }
}
`;

export const ptsFrag = /* glsl */`
varying vec3 vCol;
void main(){
  gl_FragColor = vec4(vCol, 1.0);
  #include <colorspace_fragment>
}
`;

export const bgVert = /* glsl */`
varying vec2 vUv;
void main(){
  vUv = position.xy*0.5+0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const bgFrag = /* glsl */`
uniform vec3 uTop;
uniform vec3 uBot;
uniform float uTime;
uniform vec2 uRes;
// the opening and closing cards get bold fields after getgradients.com's generators:
// Silk (folded fabric with a sheen) behind the opening card, Columns (fluted glass) behind the contact card.
// Every stop is an OKLab colour from the projects' palettes and the ramps are mixed in OKLab.
uniform float uFI, uFE;            // how much of each field shows
uniform vec3 uSilk[5];             // OKLab ramp for the silk
uniform vec3 uAcc[8];              // OKLab: each project's accent, in film order
uniform vec3 uBase;                // OKLab: the dark the columns sink into
uniform float uAng, uFolds, uSheen, uColsN, uRefr, uScroll;
uniform vec4 uTxtI, uTxtE, uTxtN;  // text blocks in device pixels (x0, y0, x1, y1, y up): the field steps down behind them
varying vec2 vUv;
float hh(vec2 p){ p = fract(p*vec2(443.897, 441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }
vec3 ok2lin(vec3 c){
  float l_ = c.x + 0.3963377774*c.y + 0.2158037573*c.z;
  float m_ = c.x - 0.1055613458*c.y - 0.0638541728*c.z;
  float s_ = c.x - 0.0894841775*c.y - 1.2914855480*c.z;
  float l = l_*l_*l_, m = m_*m_*m_, s = s_*s_*s_;
  return max(vec3(0.0), vec3(4.0767416621*l - 3.3077115913*m + 0.2309699292*s, -1.2684380046*l + 2.6097574011*m - 0.3413193965*s, -0.0041960863*l - 0.7034186147*m + 1.7076147010*s));
}
// 1 inside a text block, easing to 0 over soft pixels outside it
float textMask(vec2 f, vec4 r, float soft){ if (r.z <= r.x) return 0.0; vec2 d = max(r.xy - f, f - r.zw); return 1.0 - smoothstep(0.0, soft, max(d.x, d.y)); }
vec3 silkRamp(float t){ t = clamp(t, 0.0, 1.0)*4.0; float i = min(floor(t), 3.0); int k = int(i); return mix(uSilk[k], uSilk[k+1], smoothstep(0.0, 1.0, t - i)); }
float silkH(vec2 p, float t){
  float a = radians(uAng); vec2 d = vec2(cos(a), sin(a)), nn = vec2(-d.y, d.x);
  float s = dot(p, d), n = dot(p, nn);
  float bend = 0.55*sin(n*1.6 + t*0.9) + 0.22*sin(n*3.1 - t*0.6 + s*1.3);
  float ph = (s + 0.38*bend)*uFolds*3.14159;
  return sin(ph + t*0.7)*0.62 + sin(ph*2.03 - t*0.5 + n*1.7)*0.24 + sin(n*0.9 + s*0.4 + t*0.3)*0.14;
}
vec3 silk(vec2 f){
  vec2 p = (f - 0.5*uRes)/uRes.y*1.6;
  float t = uTime*0.08 + uScroll*0.5, e = 0.004;
  float h = silkH(p, t);
  vec2 g = vec2(silkH(p + vec2(e, 0.0), t) - h, silkH(p + vec2(0.0, e), t) - h)/e;
  vec3 N = normalize(vec3(-g*0.2, 1.0));
  float la = radians(-112.0); vec3 L = normalize(vec3(cos(la), sin(la), 0.85));
  float dif = clamp(dot(N, L), 0.0, 1.0);
  float spec = pow(clamp(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0, 1.0), 28.0);
  float tone = 0.1 + 0.34*(h*0.5 + 0.5)*dif + 0.3*dif*dif + uSheen*spec*1.4;
  tone *= mix(0.62, 1.0, smoothstep(0.05, 0.75, vUv.y));
  tone *= 1.0 - 0.7*textMask(f, uTxtI, 0.08*uRes.y);
  tone *= 1.0 - 0.42*textMask(f, uTxtN, 0.18*uRes.y);
  return ok2lin(silkRamp(tone));
}
vec3 columns(vec2 f){
  vec2 q = f/uRes;
  float n = max(2.0, floor(uColsN*(uRes.x/uRes.y)/1.6 + 0.5));
  float cx = q.x*n, ci = floor(cx), u = fract(cx) - 0.5;
  float t = uTime*0.025 + uScroll*0.06;
  // what is behind the glass: the eight projects' colours swept across, sinking into the dark toward the bottom.
  // Each flute flips and magnifies its own strip of it.
  float x = (ci + 0.5)/n - u*uRefr*2.2/n;
  float y = q.y + u*u*uRefr*0.5;
  float sw = fract(x*0.85 + t)*8.0; int i = int(floor(sw)); int j = i == 7 ? 0 : i + 1;
  vec3 acc = mix(uAcc[i], uAcc[j], smoothstep(0.0, 1.0, fract(sw)));
  float lift = smoothstep(-0.05, 1.1, y + 0.16*sin(x*5.0 + t*7.0));
  vec3 c = mix(uBase, acc, lift*lift);
  float shade = 1.0 - 0.6*pow(abs(u)*2.0, 2.4);
  c = mix(uBase, c, shade);
  c.x += 0.045*smoothstep(0.43, 0.5, u)*lift;
  c = mix(c, uBase, 0.72*textMask(f, uTxtE, 0.06*uRes.y));
  return ok2lin(c);
}
void main(){
  float y = smoothstep(0.0, 1.0, vUv.y);
  vec3 col = mix(uBot, uTop, y*y);
  vec2 f = gl_FragCoord.xy;
  if (uFI > 0.001) col = mix(col, silk(f), uFI);
  if (uFE > 0.001) col = mix(col, columns(f), uFE);
  // dither so the gradient never bands
  col += (hh(gl_FragCoord.xy+fract(uTime)) - 0.5)/255.0;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

// low wire floor for the DSP scene
export const wireVert = /* glsl */`
uniform float uTime;
uniform vec3 uPulse;
void main(){
  vec3 p = position;
  float d = length(p.xy);
  p.z += 0.55*sin(p.x*0.35+uTime*0.5)*cos(p.y*0.3+uTime*0.4) + 0.35*sin(d*0.5-uTime*0.8);
  float age = uTime-uPulse.z;
  if(age > 0.0 && age < 6.0){ float r = length(p.xy-uPulse.xy); p.z += 1.6*exp(-age*0.7)*exp(-pow(r-age*9.0, 2.0)*0.06); }
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.0);
}
`;

export const wireFrag = /* glsl */`
uniform vec3 uCol;
void main(){
  gl_FragColor = vec4(uCol, 1.0);
  #include <colorspace_fragment>
}
`;


// an engraved globe for the DSP set: tone is drawn only by the width of the lines, like a banknote engraving
export const engVert = /* glsl */`
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);
}
`;

export const engFrag = /* glsl */`
uniform vec3 uCol;
uniform float uTime;
uniform float uA;
uniform float uLines;
varying vec2 vUv;
${NOISE}
float tri(vec3 p){ return (vnoise(p.xy*2.3+1.7)+vnoise(p.yz*2.3+5.1)+vnoise(p.zx*2.3+9.3))/3.0; }
void main(){
  vec2 q = vUv*2.0-1.0; float r = length(q);
  if(r > 1.0) discard;
  vec3 n = vec3(q, sqrt(max(0.0, 1.0-r*r)));
  // a tilted globe that turns slowly
  float ca = cos(0.41), sa = sin(0.41), ang = uTime*0.05, cb = cos(ang), sb = sin(ang);
  vec3 m = vec3(n.x*ca-n.y*sa, n.x*sa+n.y*ca, n.z);
  m = vec3(m.x*cb+m.z*sb, m.y, -m.x*sb+m.z*cb);
  float lit = clamp(dot(n, normalize(vec3(-0.62, 0.5, 0.6))), 0.0, 1.0);
  float land = smoothstep(0.47, 0.55, tri(m*1.3));
  float tone = lit*(0.4+0.6*land);
  // lines of latitude; each one is as wide as the tone under it
  float v = asin(clamp(m.y, -1.0, 1.0))*uLines/3.14159;
  float d = abs(fract(v+0.5)-0.5);
  float w = 0.46*tone;
  float aa = fwidth(v)*0.75;
  float ink = 1.0-smoothstep(w-aa, w+aa, d);
  ink = mix(ink, 2.0*w, smoothstep(0.25, 0.5, aa));
  // the outline of the globe, one engraved line
  float fr = fwidth(r);
  ink = max(ink, 0.55*(1.0-smoothstep(0.0, fr*1.5, abs(r-0.993))));
  float a = ink*uA;
  if(a < 0.004) discard;
  gl_FragColor = vec4(uCol, a);
  #include <colorspace_fragment>
}
`;
