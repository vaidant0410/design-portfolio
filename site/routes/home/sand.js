// The sand: his name, the picture it gathers into, and the dust round each project. All of its motion is in the
// vertex shader. Every name grain has a place (and a packed colour) in the shape it comes from and the one it goes to:
// a drift line crosses the cloud, grains blow off the fading side, hang, then gather into the next shape. The pointer's
// path is kept as a ring of samples, and each grain sums the answer of a soft spring to the ones near it.
export const HN = 32;
export const sandVS = NL => /* glsl */`
uniform float uTime, uAsm, uNameA, uPx, uThermal, uAspect; uniform vec2 uPtr; uniform vec4 uCl[9]; uniform float uClDim[9];
uniform vec3 uLet[${NL}]; uniform vec2 uLetOn;
uniform float uFaint, uGrain; uniform float uT, uBlow, uSplash, uHang, uGather, uLand, uKick, uMelt, uFar, uBoxR; uniform vec2 uWind, uBoxC, uScan;
uniform vec4 uHA[${HN}]; uniform vec4 uHB[${HN}]; uniform float uNow, uHLive, uTanH;
// sum of spring kicks from the pointer's recent path, in aspect-corrected screen units (1 = half the screen height)
vec2 disperse(vec2 sp, float h1, float h2, out float energy){
  vec2 acc = vec2(0.); energy = 0.;
  vec2 q = sp * vec2(uAspect, 1.);
  for (int i = 0; i < ${HN}; i++) {
    vec4 A = uHA[i];
    float age = uNow - A.z;
    if (A.w <= 0. || age < 0. || age > 2.2) continue;
    vec4 B = uHB[i];
    vec2 d = q - A.xy; float r = B.z;
    float w = exp(-dot(d, d) / (r * r));
    if (w < .004) continue;
    vec2 dir = d / (length(d) + 1e-4);
    // blown outward, carried along the pointer's motion, and curled a little so it reads as wind, not a ring
    vec2 push = dir + B.xy + vec2(-dir.y, dir.x) * (h2 - .5) * .9;
    float om = B.w, od = om * .835; // damping ratio .55: one soft overshoot
    acc += push * (w * A.w * exp(-.55 * om * age) * sin(od * age) / od);
    energy += w * A.w * exp(-2.4 * age);
  }
  acc *= .6 + .8 * h1;
  float l = length(acc); if (l > .55) acc *= .55 / l;
  return acc;
}
attribute vec3 aStart; attribute vec4 aSeed; attribute vec4 aFrom; attribute vec4 aTo; attribute float aLet;
varying float vHeat; varying float vA; varying float vT; varying vec3 vCol; varying float vScan;
// the drift line crosses the cloud: sand blows off the fading side, hangs, then gathers into the next picture
vec3 unpack(float c){ return vec3(floor(c/65536.), mod(floor(c/256.), 256.), mod(c, 256.))/255.; }
vec3 cloud(out vec3 tone, out float air, out float fade){
  vec3 A = aFrom.xyz, B = aTo.xyz;
  vec3 Lt = uLet[int(aLet + .5)];
  if (uLetOn.x > .5) A.x = Lt.y + (A.x - Lt.x) * Lt.z;
  if (uLetOn.y > .5) B.x = Lt.y + (B.x - Lt.x) * Lt.z;
  float h1 = fract(aSeed.x*7.31 + aSeed.y*3.17), h2 = fract(aSeed.x*13.7 + aSeed.y*5.3), h3 = fract(aSeed.x*3.9 + aSeed.y*11.1);
  float j = aSeed.y * .08;
  vec2 W = uWind, P = vec2(-W.y, W.x);
  float dA, dB;
  if (uMelt > .5) {
    dA = fract(sin(floor((A.x - uBoxC.x)*2.2)*12.9898)*43758.55);
    dB = fract(sin(floor((B.x - uBoxC.x)*2.2)*78.233)*43758.55);
  } else {
    dA = clamp(dot(A.xy - uBoxC, W)/uBoxR*.5 + .5, 0., 1.);
    dB = 1. - clamp(dot(B.xy - uBoxC, W)/uBoxR*.5 + .5, 0., 1.);
  }
  float t0 = dA*uBlow + j, lin = clamp((uT - t0)/uSplash, 0., 1.);
  float sOut = uMelt > .5 ? lin*lin : 1. - pow(1. - lin, 3.);
  float hang = uBlow + uSplash + .08, tIn = hang + uHang + dB*uGather + j;
  float sIn = pow(1. - clamp((uT - tIn)/uLand, 0., 1.), 3.);
  float g = smoothstep(hang, tIn, uT);
  vec3 oO, oI;
  if (uMelt > .5) {
    float yA = clamp((A.y - uBoxC.y)/uBoxR*.5 + .5, 0., 1.), yB = clamp((B.y - uBoxC.y)/uBoxR*.5 + .5, 0., 1.);
    oO = vec3((h2 - .5)*.12, -uFar*(.55 + .9*(1. - yA))*(.7 + .6*h1), (h3 - .5)*.2);
    oI = vec3((h3 - .5)*.12, uFar*(.4 + .9*yB)*(.7 + .6*h2), 0.);
  } else {
    float far = uFar*(.45 + .8*h1);
    oO = vec3(W*far*uKick + P*(h2 - .5)*uFar*.7, (h3 - .5)*uFar*.6);
    oI = vec3(W*far*1.15 + P*(h3 - .5)*uFar*.8, (h2 - .5)*uFar*.6);
  }
  air = mix(sOut, sIn, g);
  float arc = sin(g*3.14159)*(1. - uMelt);
  vec3 p = mix(A + oO*sOut, B + oI*sIn, g);
  p += vec3(P*arc*(h1 - .5)*uFar*1.2, arc*(h2 - .5)*uFar*.8);
  p += vec3(sin(uTime*1.7 + h1*40.), cos(uTime*1.3 + h2*50.), sin(uTime*1.1 + h3*30.)) * .3*air*(1. - uMelt);
  tone = mix(unpack(aFrom.w), unpack(aTo.w), g);
  fade = uMelt > .5 ? 1. - .95*air : 1. - .35*air;
  return p;
}
void main(){
  float isName = step(aSeed.w, .5);
  float delay = aSeed.y * .45;
  float a = clamp(((isName > .5 ? uNameA : uAsm) - delay) / .6, 0., 1.); a = 1. - pow(1. - a, 3.);
  vec3 tgt; float dim = 1., air = 0., fade = 1.; vec3 tone = vec3(1.);
  vScan = 0.;
  if (isName > .5) {
    tgt = cloud(tone, air, fade);
    tgt += vec3(sin(uTime*.6 + aSeed.x*40.), cos(uTime*.5 + aSeed.x*30.), sin(uTime*.4 + aSeed.x*20.)*2.5) * .028;
    float sd = (tgt.y - uScan.x) / .22;
    vScan = exp(-sd*sd) * uScan.y * (1. - air);
  } else {
    int ci = clamp(int(aSeed.w + .5) - 1, 0, 8);
    float ang = uTime * (.04 + aSeed.x * .1) * (fract(aSeed.x*7.)>.5 ? 1. : -1.);
    float c = cos(ang), s = sin(ang);
    vec3 o = vec3(c*position.x - s*position.z, position.y + sin(uTime*.3 + aSeed.x*9.)*.25, s*position.x + c*position.z);
    if (ci == 8) o = position + vec3(sin(uTime*.05+aSeed.x*6.)*1.5, cos(uTime*.04+aSeed.x*5.)*1.2, 0.);
    tgt = uCl[ci].xyz + o*uCl[ci].w; dim = uClDim[ci];
  }
  vec3 p = mix(aStart, tgt, a);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vec4 cp = projectionMatrix * mv;
  vec2 sp = cp.xy / cp.w; vec2 d = (sp - uPtr) * vec2(uAspect, 1.);
  float dist = length(d);
  float heat = exp(-dist*dist / .028) * uThermal;
  float energy = 0.;
  if (uHLive > .5) {
    float h1 = fract(aSeed.x*7.31 + aSeed.y*3.17), h2 = fract(aSeed.x*13.7 + aSeed.y*5.3);
    vec2 kick = disperse(sp, h1, h2, energy) * (isName > .5 ? 1. : .7);
    float dz = -mv.z;
    mv.xy += kick * dz * uTanH;          // screen units to view space at this depth
    mv.z += length(kick) * dz * .35 * (h2 - .3);
  }
  energy = clamp(energy, 0., 1.);
  vHeat = heat;
  float depth = -mv.z;
  gl_Position = projectionMatrix * mv;
  float sz = isName > .5 ? 2.1 * uGrain * (1. - .2*air) : 1.6;
  gl_PointSize = uPx * aSeed.z * sz * 30. / max(depth, .6);
  // grains that are blown off the type show at full strength while they fly, then fade back into it
  float na = isName > .5 ? (.92 * fade + vScan*.35) * mix(uFaint, 1., energy) : .5 + .4 * energy;
  vA = smoothstep(.4, 2.5, depth) * (1. - smoothstep(45., 80., depth)) * (.25 + .75 * a) * na * dim;
  vT = isName; vCol = tone;
}
`;
export const sandFS = /* glsl */`

      varying float vHeat; varying float vA; varying float vT; varying vec3 vCol; varying float vScan;
vec3 thermal(float h){
  vec3 c = mix(vec3(.12,.05,.45), vec3(.75,.08,.55), smoothstep(.0,.3,h));
  c = mix(c, vec3(1.,.32,.08), smoothstep(.25,.55,h));
  c = mix(c, vec3(1.,.85,.2), smoothstep(.5,.8,h));
  return mix(c, vec3(1.,1.,.92), smoothstep(.8,1.,h));
}
void main(){
  float d = length(gl_PointCoord - .5); if (d > .5) discard;
  float a = smoothstep(.5, .2, d) * vA;
  vec3 base = mix(vec3(.72,.72,.8), vCol, vT);
  vec3 col = mix(base, thermal(vHeat), smoothstep(.04, .35, vHeat));
  gl_FragColor = vec4(col, a * (1. + vHeat*.6));
  
}
`;
