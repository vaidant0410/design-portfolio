// z0d1ak header: the sea from a few metres down, in the colours of his posts. A real scene in three.js: the rippled
// surface seen from below, a sand floor with the light moving over it, rocks and seagrass, shafts of light, drifting
// specks, bubbles, and three schools of fish (lib/fish.js) at different depths. The pointer scatters them and they
// regroup; a tap lets go of a burst of bubbles. Without WebGL2 a painted still stands in; reduced motion: one frame.
import { html, useEffect, useRef, useState, RM, haptic } from '../../core.js';
import * as THREE from 'three';
import { createStage, quality } from '../../lib/stage.js';
import { fishGeometry, fishMaterial, fishMesh, school } from '../../lib/fish.js';
import { rng } from './util.js';
import { markStyled } from './style-kit.js';

/* ---------------------------------------------------------------- the water every surface is seen through */
const SEA = /* glsl */`
uniform float uT; uniform vec3 uSun;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))))*43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.1 + 7.)*.28 + noise(p*4.3 + 3.)*.17; }
// the colour of the open water in a direction: light above and toward the sun, deep below
vec3 water(vec3 d){
  vec3 c = mix(vec3(.028, .275, .42), vec3(.045, .40, .56), smoothstep(-.28, .04, d.y));
  c = mix(c, vec3(.15, .60, .76), smoothstep(.0, .3, d.y));
  float s = max(0., dot(d, uSun)); c += vec3(.16, .30, .30)*pow(s, 9.) + vec3(.22, .30, .26)*pow(s, 40.);
  return mix(c, vec3(.012, .19, .33), .42*smoothstep(.05, -.5, d.x)*smoothstep(.3, -.1, d.y));
}
// red goes first, then everything turns to water
vec3 through(vec3 c, float dist, vec3 dir){ return c*exp(-dist*vec3(.085, .022, .014)) *exp(-dist*.012) + water(dir)*(1. - exp(-pow(dist*.052, 1.7))); }
// sunlight gathered into a moving net by the waves above: the borders of drifting cells, two layers
float cells(vec2 p, float t){
  vec2 i = floor(p), f = fract(p); float a = 8., b = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = hash2(i + g); o = .5 + .42*sin(t + 6.283*o); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return b - a;
}
float caustic(vec2 p){
  p += vec2(noise(p*.8 + uT*.2), noise(p*.8 - uT*.17 + 9.))*.9;
  float a = 1. - smoothstep(0., .34, cells(p, uT*.9)), b = 1. - smoothstep(0., .42, cells(p*1.37 + 4., uT*.75 + 2.));
  return pow(a, 2.2)*.75 + a*b*.9 + b*.12;
}`;
const VIEW_VS = /* glsl */`varying vec3 vD; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vD = w.xyz - cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z = gl_Position.w*.99999; }`;
const OPEN_FS = SEA + `varying vec3 vD; void main(){ vec3 c = water(normalize(vD)); gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5)/170., 1.); }`;

const TOP_VS = /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
// the surface from below: where a ripple is steep enough you see the sky through it, elsewhere it mirrors the deep
const TOP_FS = SEA + /* glsl */`
varying vec3 vW;
float wave(vec2 p){ float t = uT; return fbm(p*.42 + vec2(t*.10, t*.16))*1.5 + noise(p*1.5 + vec2(-t*.32, t*.24))*.42 + noise(p*3.6 + vec2(t*.5, t*.35))*.15; }
void main(){
  vec3 V = vW - cameraPosition; float dist = length(V); vec3 d = V/dist;
  float e = .05 + dist*.004; vec2 p = vW.xz; float h = wave(p);
  vec3 n = normalize(vec3((h - wave(p + vec2(e, 0.)))/e, 1.7, (h - wave(p + vec2(0., e)))/e));
  vec3 r = refract(d, -n, 1.18); float open = step(.001, dot(r, r))*smoothstep(0., .32, r.y);
  vec3 sky = mix(vec3(.40, .78, .87), vec3(.83, .97, .97), open) + vec3(1., .97, .85)*pow(max(0., dot(normalize(r + vec3(0., 1e-4, 0.)), normalize(uSun + vec3(0., .35, 0.)))), 14.)*.9;
  vec3 m = reflect(d, -n), deep = water(normalize(vec3(m.x, -abs(m.y)*.4 + .08, m.z)))*.86;
  vec3 c = mix(deep, sky, open*.92);
  c = c*exp(-dist*vec3(.022, .006, .004)) ; float k = 1. - exp(-pow(dist*.036, 2.2));
  gl_FragColor = vec4(mix(c, water(d), k), 1.);
}`;

const LAND_VS = /* glsl */`varying vec3 vW, vN; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`;
const LAND_FS = SEA + /* glsl */`
uniform float uRock; varying vec3 vW, vN;
void main(){
  vec3 V = vW - cameraPosition; float dist = length(V); vec3 d = V/dist, n = normalize(vN); vec2 p = vW.xz;
  vec3 c; float fine = exp(-dist*.09);
  if (uRock < .5) {
    // sand: long ripples that bend round each other, grain, darker drifts of weed and shell
    float w = p.x*.35 + p.y*2.3 + fbm(p*.55)*4.6, rp = sin(w*2.6), e = .02; float gx = cos(w*2.6)*.30*fine;
    n = normalize(n + vec3(gx*.35, 0., gx));
    float g = hash(floor(p*95.)) - .5, big = fbm(p*.8 + 3.);
    c = mix(vec3(.70, .66, .52), vec3(.86, .82, .68), big) + rp*.035*fine + g*.13*fine;
    c = mix(c, vec3(.36, .38, .30), smoothstep(.62, .78, fbm(p*1.7 + 11.))*.5);
  } else {
    vec3 an = abs(n); vec2 q = 2.1*(an.y > max(an.x, an.z) ? p : an.x > an.z ? vW.zy : vW.xy) + 5.; float a = fbm(q), b = fbm(q*3.1 + 5.);
    c = mix(vec3(.17, .19, .20), vec3(.40, .39, .34), a*.7 + b*.4); c = mix(c, vec3(.22, .36, .20), smoothstep(.45, .8, n.y + (b - .5)*.8)*.75);
    c = mix(c, vec3(.62, .42, .44), smoothstep(.70, .76, noise(q*2.4 + 20.))*.6); n = normalize(n + (vec3(noise(q*6.), noise(q*6. + 9.), noise(q*6. + 17.)) - .5)*.7);
  }
  float up = max(0., n.y), sun = max(0., dot(n, normalize(vec3(.35, 1., .3))));
  c *= vec3(.30, .40, .44) + vec3(.58, .60, .52)*sun;
  c += c*vec3(1.5, 1.55, 1.3)*caustic(p*1.05 + vW.y*.4)*up*exp(-dist*.035);
  c = through(c, dist, d);
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5)/170., 1.);
}`;

const GRASS_VS = /* glsl */`uniform float uT; attribute vec4 aB; varying vec3 vW; varying float vH, vS; varying vec3 vN;
void main(){
  float h = position.y; vec3 p = vec3(position.x*(1. - h*.75), h*aB.x, 0.); float a = aB.y; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a))*p.xz;
  vec4 w = modelMatrix*instanceMatrix*vec4(p, 1.); float s = uT*.9 + w.x*.7 + w.z*.4 + aB.z;
  w.x += (sin(s)*.32 + sin(s*2.1 + h*2.)*.08 + .22)*h*h*aB.x; w.z += cos(s*.8)*.16*h*h*aB.x; w.y -= .12*h*h*aB.x;
  vW = w.xyz; vH = h; vS = aB.w; vN = normalize(vec3(-sin(a)*.6 + position.x*8., .5, cos(a))); gl_Position = projectionMatrix*viewMatrix*w; }`;
const GRASS_FS = SEA + /* glsl */`varying vec3 vW, vN; varying float vH, vS;
void main(){ vec3 V = vW - cameraPosition; float dist = length(V); vec3 c = mix(vec3(.05, .15, .10), mix(vec3(.30, .52, .18), vec3(.48, .55, .22), vS), vH);
  c *= .55 + .55*max(0., dot(normalize(vN), normalize(vec3(.3, .8, .5)))); c += c*caustic(vW.xz*1.1 + vW.y*.5)*vH*1.1; gl_FragColor = vec4(through(c, dist, V/dist), 1.); }`;

// a shaft of light: a tall soft sheet, brightest at the surface, its streaks drifting with the waves
const RAY_VS = /* glsl */`varying vec2 vUv; varying float vY; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position, 1.); vY = w.y; gl_Position = projectionMatrix*viewMatrix*w; }`;
const RAY_FS = SEA + /* glsl */`varying vec2 vUv; varying float vY; uniform float uK, uP;
void main(){ float x = vUv.x + (vUv.x - .5)*(1. - vUv.y)*-.25, t = uT; float a = noise(vec2(x*7. + uP + t*.10, t*.13)); a *= noise(vec2(x*19. - t*.16, uP + t*.09))*1.3 + .25; a = smoothstep(.16, .95, a);
  float edge = smoothstep(0., .22, vUv.x)*smoothstep(1., .78, vUv.x), fall = pow(min(1., vUv.y*1.2), 1.6)*smoothstep(4.65, 2.9, vY); // gone by the time it meets the surface
  gl_FragColor = vec4(vec3(.62, .92, .92)*a*edge*fall*uK, 1.); }`;

const SPECK_VS = /* glsl */`uniform float uT, uPx; attribute float aS; varying float vA;
void main(){ vec3 p = position; p.x += sin(uT*.17 + position.y*3.1)*.35; p.y = mod(position.y - uT*.05 + sin(uT*.23 + position.x)*.2 + 5., 10.) - 5.;
  vec4 mv = modelViewMatrix*vec4(p, 1.); float s = aS*uPx/-mv.z; gl_PointSize = max(1., s); vA = clamp(1.3 + mv.z/17., 0., .75)*min(1., s); gl_Position = projectionMatrix*mv; }`;
const SPECK_FS = /* glsl */`varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(.78, .93, .92, vA*smoothstep(.5, .1, d)); }`;
const BUB_VS = `
uniform float uPx;
attribute float psize;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = psize * uPx / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
// a bubble seen under water: bright rim (total reflection), clear middle, a highlight toward the surface
const BUB_FS = `
precision highp float;
void main(){
  vec2 q = (gl_PointCoord - 0.5) * 2.0; q.y = -q.y;
  float d = length(q); if (d > 1.0) discard;
  float rim = smoothstep(0.55, 0.92, d) * smoothstep(1.0, 0.92, d);
  float glint = smoothstep(0.3, 0.05, length(q - vec2(-0.3, 0.42)));
  float low = smoothstep(0.25, 0.0, abs(d - 0.66)) * smoothstep(0.0, -0.7, q.y) * 0.5;
  float a = rim * (0.5 + 0.3 * q.y) + glint * 0.95 + low + 0.05;
  gl_FragColor = vec4(0.82, 0.95, 0.97, clamp(a, 0.0, 0.95));
}`;

/* ---------------------------------------------------------------- the scene */
const DIST = 12, FOV = 34, FLOOR = -3.75;
const noise1 = (x, z) => Math.sin(x * 0.9 + z * 0.4) * 0.5 + Math.sin(x * 0.37 - z * 0.83 + 1.7) * 0.8 + Math.sin(x * 1.9 + z * 1.3 + 4) * 0.16;
const land = (x, z) => FLOOR + noise1(x, z) * 0.17 + 1.15 * THREE.MathUtils.smoothstep(x - z * 0.12, 0, 11) - 0.35 * THREE.MathUtils.smoothstep(-x, 0, 8);

function build(stage, host) {
  const { scene, camera, canvas, keep } = stage, R = rng(7), P = quality.particles || 0.3, rich = quality.tier > 1;
  camera.position.set(0, 0, DIST); camera.lookAt(0, 0, 0);
  const uT = { value: 4 }, uSun = { value: new THREE.Vector3(0.3, 0.42, -1).normalize() }, uPx = { value: 1000 }, base = { uT, uSun };
  const mat = (vertexShader, fragmentShader, o = {}, u = {}) => keep(new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...base, ...u }, ...o }));
  const add = (geo, m, order = 0) => { const o = new THREE.Mesh(keep(geo), m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };

  add(new THREE.PlaneGeometry(260, 120), mat(VIEW_VS, OPEN_FS, { depthWrite: false }), -10).position.z = -45;
  const top = add(new THREE.PlaneGeometry(150, 62), mat(TOP_VS, TOP_FS, { side: THREE.DoubleSide })); top.rotation.x = Math.PI / 2; top.position.set(0, 4.7, -26);
  const fg = new THREE.PlaneGeometry(100, 50, rich ? 150 : 70, rich ? 90 : 40); fg.rotateX(-Math.PI / 2); fg.translate(0, 0, -20);
  { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, land(p.getX(i), p.getZ(i))); fg.computeVertexNormals(); }
  add(fg, mat(LAND_VS, LAND_FS, {}, { uRock: { value: 0 } }));

  // rocks: lumps worn smooth, half sunk in the sand
  const rockM = mat(LAND_VS, LAND_FS, {}, { uRock: { value: 1 } }), rocks = [[5.6, -3.2, 1.25], [7.5, -4.6, 1.8], [4.3, -4.4, 0.62], [3.2, -8.5, 1.5], [9.8, -9, 2.6], [-7.4, -9.5, 1.5], [-10.5, -12, 2.4], [0.4, -13, 1.2], [6.6, -1.4, 0.42]];
  for (const [x, z, r] of rocks) {
    const g = new THREE.IcosahedronGeometry(r, rich ? 7 : 4), p = g.attributes.position, v = new THREE.Vector3(), k = x * 3.1 + z;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const u = v.clone().divideScalar(r), n = Math.sin(u.x * 2.7 + k) * Math.sin(u.y * 3.1 + k * 1.3) * Math.sin(u.z * 2.9 + k * 0.7), f = Math.sin(u.x * 7.1 + k) * Math.sin(u.y * 6.3 - k) * Math.sin(u.z * 6.9 + 1); v.multiplyScalar(1 + n * 0.34 + f * 0.09); p.setXYZ(i, v.x * 1.25, v.y * 0.78, v.z); }
    // smooth normals across the split corners
    const sum = new Map(); g.computeVertexNormals(); const nn = g.attributes.normal, key = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    for (let i = 0; i < p.count; i++) { const q = key(i), a = sum.get(q) || new THREE.Vector3(); sum.set(q, a.add(v.fromBufferAttribute(nn, i))); } for (let i = 0; i < p.count; i++) { v.copy(sum.get(key(i))).normalize(); nn.setXYZ(i, v.x, v.y, v.z); }
    const m = add(g, rockM); m.position.set(x, land(x, z) + r * 0.16, z); m.rotation.y = k;
  }
  // seagrass in clumps round them
  const NG = Math.round(60 + 340 * P), gg = new THREE.PlaneGeometry(0.075, 1, 2, 8); gg.translate(0, 0.5, 0);
  const aB = new Float32Array(NG * 4), grass = new THREE.InstancedMesh(keep(gg), mat(GRASS_VS, GRASS_FS, { side: THREE.DoubleSide }), NG), M = new THREE.Matrix4();
  const beds = [[4.9, -2.7, 0.7], [6.6, -3, 0.9], [8.7, -5, 1.2], [3.5, -5.2, 0.6], [2.4, -8, 1], [-6.4, -8.6, 1], [-9, -11, 1.4], [5.7, -6.2, 1]];
  for (let i = 0; i < NG; i++) { const b = beds[i % beds.length], a = R() * 6.283, r = Math.sqrt(R()) * b[2], x = b[0] + Math.cos(a) * r, z = b[1] + Math.sin(a) * r * 0.7; M.makeTranslation(x, land(x, z) - 0.05, z); grass.setMatrixAt(i, M); aB.set([0.45 + R() * 0.95, R() * 3.14, R() * 1.2, R()], i * 4); }
  gg.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4)); grass.frustumCulled = false; scene.add(grass);

  // shafts of light at three depths, so the fish pass in front of some and behind others
  const rayG = keep(new THREE.PlaneGeometry(1, 1)); let rk = 0;
  for (const [x, z, w, k] of rich ? [[4.5, -9, 17, 0.5], [0.5, -4, 10, 0.24], [4.8, -1.2, 9, 0.24], [-6, -7, 13, 0.16]] : [[4, -6, 15, 0.5]]) {
    const m = new THREE.Mesh(rayG, mat(RAY_VS, RAY_FS, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }, { uK: { value: k }, uP: { value: rk++ * 13.7 } })); m.scale.set(w, 15, 1); m.position.set(x, 0.6, z); m.rotation.z = -0.2; m.renderOrder = 3; scene.add(m);
  }

  const nS = Math.round(700 * P), sp = new Float32Array(nS * 3), ss = new Float32Array(nS), sg = keep(new THREE.BufferGeometry());
  for (let i = 0; i < nS; i++) { sp.set([(R() - 0.5) * 20, (R() - 0.5) * 10, (R() - 0.55) * 14], i * 3); ss[i] = 0.012 + R() * R() * 0.035; }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(ss, 1));
  const specks = new THREE.Points(sg, mat(SPECK_VS, SPECK_FS, { transparent: true, depthWrite: false }, { uPx })); specks.renderOrder = 4; specks.frustumCulled = false; scene.add(specks);

  const NB = 90, bpos = new THREE.BufferAttribute(new Float32Array(NB * 3), 3).setUsage(THREE.DynamicDrawUsage), bsize = new THREE.BufferAttribute(new Float32Array(NB), 1).setUsage(THREE.DynamicDrawUsage), bubbles = [], bg = keep(new THREE.BufferGeometry());
  bg.setAttribute('position', bpos); bg.setAttribute('psize', bsize);
  const bubs = new THREE.Points(bg, mat(BUB_VS, BUB_FS, { transparent: true, depthWrite: false }, { uPx })); bubs.renderOrder = 5; bubs.frustumCulled = false; scene.add(bubs);
  const bubble = (x, y, z, r, delay = 0) => { if (bubbles.length < NB) bubbles.push({ x, y, z, r, v: 0.35 + r * 5, ph: R() * 6, t: -delay }); };

  /* light for the fish: bright from above, blue from everywhere, and the water between them and you */
  scene.fog = new THREE.FogExp2(new THREE.Color('#1379a0'), 0.047);
  scene.add(new THREE.HemisphereLight(0xd8f6ff, 0x1d6a86, 2.1));
  const sun = new THREE.DirectionalLight(0xf2fff6, 2.7); sun.position.set(3, 9, 5); scene.add(sun);
  const kinds = [
    { n: Math.round(12 + 34 * P), geo: { H: 0.145 }, look: { back: '#0b3558', side: '#5fb2d6', belly: '#f1f3e6', fin: '#3a86a6', caustic: 1.1 }, scale: [0.5, 0.78], speed: [0.55, 1.25], z: 0, box: 3.4, far: 0 },
    { n: Math.max(3, Math.round(6 * P)), geo: { H: 0.235, W: 0.085, tail: 0.95, dorsal: 1.15 }, look: { back: '#12304c', side: '#d9cfa2', belly: '#f4eedb', fin: '#d0a544', band: 1, caustic: 0.8 }, scale: [0.85, 1.15], speed: [0.28, 0.6], z: 1, box: 2.4, far: 0 },
    { n: Math.round(8 + 30 * P), geo: { H: 0.15, rings: 14, seg: 10 }, look: { back: '#0b3f63', side: '#4d9dbb', belly: '#a9d3da', fin: '#2f7f9f', plain: true }, scale: [0.55, 0.8], speed: [0.5, 0.95], z: -8.5, box: 4, far: 1 },
  ].map(k => {
    const m = fishMaterial(k.geo.H, { ...k.look, time: uT, plain: k.look.plain || !rich }), mesh = fishMesh(keep(fishGeometry(k.geo)), m, k.n); keep(mesh.geometry); scene.add(mesh);
    const tint = ['#ffffff', '#d3edf6', '#fbf3df', '#bfdde8'].map(h => new THREE.Color(h)); for (let i = 0; i < k.n; i++) mesh.setColorAt(i, tint[i % 4]);
    return { ...k, mesh, s: null };
  });
  const size = { w: 0, h: 0, vw: 0, vh: 0 };
  function makeSchools() {
    const narrow = size.w < 760;
    for (const k of kinds) {
      // they keep to the open water: right of the title on a wide screen, above it on a phone
      const g = (DIST - k.z) / DIST, bw = size.vw * g * (narrow ? 0.95 : 0.56), bh = size.vh * g * (narrow ? 0.34 : k.far ? 0.34 : 0.55);
      k.mesh.position.set(narrow ? 0 : size.vw * g * (k.far ? 0.1 : 0.19), size.vh * g * (narrow ? 0.2 : k.far ? 0.1 : 0.04), k.z);
      k.k = narrow ? 0.72 : 1; k.s = school(k.n, { box: [bw, bh, k.box], speed: k.speed, radius: k.far ? 1.1 : 1.25, scale: k.scale, rand: R, together: 1.1 });
      for (let j = 0; j < 100; j++) k.s.step(1 / 30, j / 30); k.s.write(k.mesh, k.k);
    }
  }

  let fear = 0, vent = 0.4; const pointer = { on: false, at: new THREE.Vector3() }, FWD = new THREE.Vector3(0, 0, 1), ORG = new THREE.Vector3();
  stage.onFrame(dt => {
    if (RM) return false;
    uT.value += dt; fear = Math.max(0, fear - dt * 1.3);
    for (const k of kinds) {
      if (k.far) k.s.scare = null;
      else if (pointer.on || fear > 0) { const s = k.s.scare ||= Object.assign(new THREE.Vector3(), { r: 1 }); s.copy(pointer.at).sub(k.mesh.position); s.r = 1.6 + fear * 1.8; } else k.s.scare = null;
      k.s.step(dt, uT.value); k.s.write(k.mesh, k.k);
    }
    if ((vent -= dt) < 0) { // a thin string of bubbles off the sand
      vent = 1.8 + R() * 2.4; const x = size.vw * (0.14 + R() * 0.3);
      for (let i = 0; i < 8; i++) bubble(x + (R() - 0.5) * 0.12, land(x, -1.5) + 0.05, -1.5, 0.02 + R() * 0.04, i * 0.15);
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i]; b.t += dt; if (b.t < 0) continue;
      b.y += b.v * dt; b.v += dt * 0.25; b.r += dt * b.r * 0.2; // rises faster and swells as the water thins
      if (b.y > 4.4 || b.t > 14) bubbles.splice(i, 1);
    }
    for (let i = 0; i < NB; i++) { const b = bubbles[i]; if (!b || b.t < 0) { bsize.setX(i, 0); continue; } bpos.setXYZ(i, b.x + Math.sin(b.t * 4.2 + b.ph) * (0.03 + b.r * 0.5), b.y, b.z); bsize.setX(i, b.r * 2); }
    bpos.needsUpdate = bsize.needsUpdate = true; return true;
  });
  stage.onResize((w, h) => {
    const same = size.w && Math.abs(w - size.w) < 40; size.w = w; size.h = h; size.vh = 2 * DIST * Math.tan(FOV * Math.PI / 360); size.vw = size.vh * w / h;
    uPx.value = canvas.height / (2 * Math.tan(FOV * Math.PI / 360)); if (!same) makeSchools(); markStyled(host);
  });

  const aim = e => stage.onPlane(e, FWD, ORG, pointer.at);
  const move = e => { if (RM || e.pointerType !== 'mouse') return; if (aim(e)) { pointer.on = true; stage.wake(); } };
  const leave = () => { pointer.on = false; };
  const tap = e => {
    if (RM || e.target.closest('a,button')) return; const p = aim(e); if (!p) return; fear = 1; haptic('tap');
    for (let i = 0; i < 18; i++) bubble(p.x + (R() - 0.5) * 0.5, p.y + (R() - 0.5) * 0.3, 0.2, 0.02 + R() * R() * 0.09, R() * 0.2); stage.wake();
  };
  host.addEventListener('pointermove', move); host.addEventListener('pointerleave', leave); host.addEventListener('click', tap);
  return () => { host.removeEventListener('pointermove', move); host.removeEventListener('pointerleave', leave); host.removeEventListener('click', tap); };
}

/* ---------------------------------------------------------------- the still */
function paintStill(c) {
  const r = c.getBoundingClientRect(); if (!r.width) return;
  c.width = r.width; c.height = r.height;
  const g = c.getContext('2d'), w = r.width, h = r.height, R = rng(5);
  const sea = g.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#2b9cc4'); sea.addColorStop(0.45, '#0d6a8f'); sea.addColorStop(1, '#0c577d');
  g.fillStyle = sea; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const y = R() * R() * h * 0.17, x = R() * w;
    g.fillStyle = `rgb(190 232 235 / ${0.08 + R() * 0.2})`;
    g.beginPath(); g.ellipse(x, y, 14 + R() * 60, 1.5 + y * 0.05, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 9; i++) {
    const x = w * (0.4 + R() * 0.55), top = 8 + R() * 30;
    const beam = g.createLinearGradient(0, 0, 0, h * 0.85); beam.addColorStop(0, 'rgb(170 225 232 / .16)'); beam.addColorStop(1, 'rgb(170 225 232 / 0)');
    g.fillStyle = beam; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + top, 0); g.lineTo(x + top * 3 + (x - w * 0.66) * 0.5, h); g.lineTo(x - top + (x - w * 0.66) * 0.5, h); g.fill();
  }
  const sand = g.createLinearGradient(0, h * 0.76, 0, h); sand.addColorStop(0, '#8fae9f'); sand.addColorStop(1, 'rgb(12 87 125 / 0)');
  g.fillStyle = sand; g.beginPath(); g.moveTo(w * 0.3, h); g.bezierCurveTo(w * 0.55, h * 0.93, w * 0.75, h * 0.74, w, h * 0.78); g.lineTo(w, h); g.fill();
  const narrow = w < 760;
  for (let i = 0; i < 22; i++) {
    const L = 22 + R() * 34, x = w * (narrow ? 0.1 + R() * 0.8 : 0.52 + R() * 0.44), y = h * (narrow ? 0.14 + R() * 0.3 : 0.2 + R() * 0.45);
    const f = g.createLinearGradient(0, y - L * 0.18, 0, y + L * 0.18); f.addColorStop(0, '#04264a'); f.addColorStop(0.5, '#4f9fc2'); f.addColorStop(1, '#dfe4d6');
    g.fillStyle = f; g.globalAlpha = 0.55 + L / 120;
    g.beginPath(); g.moveTo(x + L / 2, y); g.quadraticCurveTo(x + L * 0.1, y - L * 0.26, x - L * 0.32, y - L * 0.03);
    g.lineTo(x - L * 0.55, y - L * 0.19); g.lineTo(x - L * 0.45, y); g.lineTo(x - L * 0.55, y + L * 0.19); g.lineTo(x - L * 0.32, y + L * 0.03);
    g.quadraticCurveTo(x + L * 0.1, y + L * 0.24, x + L / 2, y); g.fill();
    g.fillStyle = '#031a30'; g.beginPath(); g.arc(x + L * 0.32, y - L * 0.03, L * 0.028, 0, 7); g.fill();
    g.globalAlpha = 1;
  }
}

export default function WaterWorld({ hostRef }) {
  const box = useRef(null), still = useRef(null);
  const [flat, setFlat] = useState(false);
  useEffect(() => { if (flat) { paintStill(still.current); markStyled(hostRef.current); } }, [flat]);
  useEffect(() => {
    const el = box.current, host = hostRef.current; if (!el || !host) return;
    let dead = false, stage = null, stop = null;
    (async () => {
      stage = createStage(el, { fov: FOV, near: 1, far: 90, alpha: false, dprMax: 1.5, env: 0.55, hold: true });
      if (!stage) { setFlat(true); return; }
      stage.renderer.setClearColor(0x0c6a90, 1); stop = build(stage, host);
      stage.onTier(q => { if (q.tier === 0) { stage.canvas.style.display = 'none'; if (!dead) setFlat(true); } });
      await stage.ready(); if (!dead) markStyled(host);
    })().catch(e => { console.warn('water', e); if (!dead) setFlat(true); });
    return () => { dead = true; stop?.(); stage?.dispose(); markStyled(host, false); };
  }, []);
  // the foot of the header settles into the colour the page starts with
  return html`<div className="wk-water" ref=${box} style=${{ position: 'absolute', inset: 0, background: '#0c6a90' }} aria-hidden="true">
    ${flat && html`<canvas ref=${still} style=${{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}></canvas>`}
    <i style=${{ position: 'absolute', inset: 'auto 0 0', height: '16%', background: 'linear-gradient(to top, rgb(12 87 125), rgb(12 87 125 / 0))' }}></i>
  </div>`;
}
