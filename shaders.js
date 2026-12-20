// Shader sources for the film portfolio. Written in three.js ShaderMaterial style.
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1.0,0.0)), u.x), mix(h21(i+vec2(0.0,1.0)), h21(i+vec2(1.0,1.0)), u.x), u.y);
}
// when a pixel leaves (0 .. 0.42) and when it arrives (0.58 .. 1.0)
float DA(vec2 uv, float s){ return 0.42*(0.6*vnoise(uv*4.0+3.1+s)+0.4*uv.x); }
float TB(vec2 uv, float s){ return 0.58+0.42*(0.6*vnoise(uv*4.0+7.7+s)+0.4*uv.x); }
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
uniform vec3 uEdge;
varying vec2 vUv;
${NOISE}
void main(){
  if(uReady < 0.5) discard;
  vec2 p = (vUv-0.5)*uSize;
  if(rbox(p, uSize*0.5, uRad) > 0.0) discard;
  float a = uIn-TB(vUv, uSeed);
  float b = DA(vUv, uSeed)-uOut;
  if(a < 0.0 || b < 0.0) discard;
  vec3 col = texture2D(map, vUv).rgb;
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
attribute vec4 aRnd;
uniform sampler2D texA;
uniform sampler2D texB;
uniform mat4 matA;
uniform mat4 matB;
uniform vec2 sizeA;
uniform vec2 sizeB;
uniform float uP;
uniform float uTxtA;
uniform float uTxtB;
uniform float uSeedA;
uniform float uSeedB;
uniform float uRad;
uniform float uPtA;
uniform float uPtB;
uniform float uScreenK;
uniform float uMaxPt;
uniform float uTime;
uniform float uSpread;
uniform float uStill;
uniform vec3 uTxtCol;
varying vec3 vCol;
${NOISE}
void main(){
  vec2 ua = uTxtA > 0.5 ? aUvT : aUvA;
  vec2 ub = uTxtB > 0.5 ? aUvT : aUvB;
  float da = DA(ua, uSeedA);
  float tb = TB(ub, uSeedB);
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
  vec3 ctrl = mix(pa, pb, 0.5) + (aRnd.xyz-0.5)*uSpread + vec3(0.0, uSpread*0.18*sin(aRnd.w*6.2831), 0.0);
  vec3 pos = mix(mix(pa, ctrl, e), mix(ctrl, pb, e), e);
  float sw = sin(e*3.14159);
  pos += sw*0.6*vec3(sin(uTime*0.7+aRnd.x*31.0), cos(uTime*0.6+aRnd.y*29.0), sin(uTime*0.5+aRnd.z*17.0));
  pos += still*uStill*vec3(sin(uTime*1.3+aRnd.x*40.0), cos(uTime*1.1+aRnd.y*40.0), sin(uTime*0.9+aRnd.z*40.0));
  vec3 ca = uTxtA > 0.5 ? uTxtCol : texture2D(texA, ua).rgb;
  vec3 cb = uTxtB > 0.5 ? uTxtCol : texture2D(texB, ub).rgb;
  vCol = mix(ca, cb, smoothstep(0.35, 0.65, e));
  vec4 mv = viewMatrix*vec4(pos, 1.0);
  gl_Position = projectionMatrix*mv;
  float s = mix(uPtA, uPtB, e)*(1.0+0.5*sw);
  gl_PointSize = clamp(s*uScreenK/max(-mv.z, 0.05), 1.0, uMaxPt);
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
varying vec2 vUv;
float hh(vec2 p){ p = fract(p*vec2(443.897, 441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }
void main(){
  float y = smoothstep(0.0, 1.0, vUv.y);
  vec3 col = mix(uBot, uTop, y*y);
  // dither so the gradient never bands
  col += (hh(gl_FragCoord.xy+fract(uTime)) - 0.5)/255.0;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

// low wire floor for the DSP scene
export const wireVert = /* glsl */`
uniform float uTime;
void main(){
  vec3 p = position;
  float d = length(p.xy);
  p.z += 0.55*sin(p.x*0.35+uTime*0.5)*cos(p.y*0.3+uTime*0.4) + 0.35*sin(d*0.5-uTime*0.8);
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
