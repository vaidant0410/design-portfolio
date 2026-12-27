// The intro's modelled objects and what they are made of. The shapes come from site/tools/models (Blender): one packed
// file per page, loaded when that page is near. One material draws all of them: colour, roughness, metal, soft shading
// and the kind of surface travel with the vertices, and the fine surface itself (grain, brush marks, casting, weave) is
// drawn by the shader in the object's own space, so no object needs a texture.
import * as THREE from 'three';

export const KIND = { plain: 0, wood: 1, brushed: 2, cast: 3, cloth: 4, paper: 5, stone: 6, glaze: 7, bark: 8, leather: 9, hammered: 10, knurl: 11, glass: 12, felt: 13 };
const NOISE = `
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec4 nd(vec3 x){ vec3 i = floor(x), f = fract(x), u = f * f * (3. - 2. * f), du = 6. * f * (1. - f);
 float a = h3(i), b = h3(i + vec3(1,0,0)), c = h3(i + vec3(0,1,0)), d = h3(i + vec3(1,1,0)), e = h3(i + vec3(0,0,1)), g = h3(i + vec3(1,0,1)), h = h3(i + vec3(0,1,1)), k = h3(i + vec3(1,1,1));
 float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g, k7 = -a + b + c - d + e - g - h + k;
 return vec4(du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y), a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z); }
float n3(vec3 x){ return nd(x).w; }
/** Noise stretched by s: xyz its slope in the object's space, w its height. */
vec4 ns(vec3 p, vec3 s, float o){ vec4 n = nd(p * s + o); return vec4(n.xyz * s, n.w); }
`;
/** fine: draw the surfaces (off on slow machines, where colour and shading have to do). */
export function propMaterial({ fine = true, env, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...o }); if (env) { m.envMap = env; m.envMapIntensity = 0.8; }
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 aMat; varying vec4 vMat; varying vec3 vOb;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMat = aMat; vOb = position;');
    s.fragmentShader = 'varying vec4 vMat; varying vec3 vOb; uniform mat3 normalMatrix;\n' + (fine ? NOISE : '') + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ao = vMat.x, rgh = vMat.y, pk = floor(vMat.z * 255. + .5), kind = floor(pk / 16. + .001), met = (pk - kind * 16.) / 15.; vec3 slope = vec3(0.);
        diffuseColor.rgb *= mix(.4, 1., smoothstep(0., .75, ao));
        ${fine ? `vec3 P = vOb; int K = int(kind + .5); float big = n3(P * 2.7 + 3.), near = clamp(1.7 - length(fwidth(P)) * 30., 0., 1.); vec4 A, B;
        if (K == 1) { A = ns(P, vec3(.9, 8., 8.), big * 1.6); B = ns(P, vec3(4., 60., 60.), 0.); diffuseColor.rgb *= .76 + A.w * .32 + B.w * .12; rgh += (B.w - .5) * .16; slope = A.xyz * .0035 + B.xyz * .0009; }
        else if (K == 2) { B = ns(P, vec3(3., 120., 120.), 0.); rgh += (B.w - .5) * .24 * near + (big - .5) * .1; diffuseColor.rgb *= .92 + B.w * .1; }
        else if (K == 3) { B = ns(P, vec3(30.), 0.); float w = smoothstep(.2, .9, ao) * (.7 + big * .4); diffuseColor.rgb *= .7 + w * .36; rgh += (1. - w) * .2 + (B.w - .5) * .08; slope = B.xyz * .0011; }
        else if (K == 4) { vec3 q = P * 120.; float w = sin(q.x + q.z) * sin(q.y + q.z * .5); diffuseColor.rgb *= .92 + w * .07 * near + (big - .5) * .16; slope = vec3(cos(q.x + q.z), cos(q.y), 0.) * .12; }
        else if (K == 5) { B = ns(P, vec3(55., 16., 55.), 0.); diffuseColor.rgb *= .95 + B.w * .05 + (big - .5) * .06; slope = B.xyz * .0012; }
        else if (K == 6) { A = ns(P, vec3(6.), 0.); B = ns(P, vec3(17.), 0.); diffuseColor.rgb *= .62 + big * .36 + A.w * .26 + (B.w - .5) * .3; slope = A.xyz * .03 + B.xyz * .014; }
        else if (K == 7) { float d = smoothstep(.79, .84, n3(P * 46.)) * near; diffuseColor.rgb *= (.95 + big * .08) * (1. - d * .3); }
        else if (K == 8) { A = ns(P, vec3(11., 2.8, 11.), big * 2.); B = ns(P, vec3(30., 8., 30.), 0.); diffuseColor.rgb *= .5 + A.w * .75 + (B.w - .5) * .3; slope = A.xyz * .05 + B.xyz * .014; }
        else if (K == 9) { A = ns(P, vec3(38.), 0.); diffuseColor.rgb *= .88 + A.w * .16 + (big - .5) * .14; slope = A.xyz * .004; }
        else if (K == 10) { A = ns(P, vec3(6.5), 0.); float w = smoothstep(.2, .9, ao); diffuseColor.rgb *= .64 + w * .3 + big * .18; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .3, .27), (1. - w) * .7 * big); rgh += (big - .5) * .26 + (1. - w) * .25; slope = A.xyz * .022; }
        else if (K == 11) { float u = (P.x + P.y) * 75. + P.z * 40., v = (P.x - P.y) * 75. - P.z * 40.; diffuseColor.rgb *= .88 + sin(u) * sin(v) * .14 * near; slope = vec3(cos(u), cos(v), cos(u - v)) * .2; }
        else if (K == 13) { A = ns(P, vec3(30.), 0.); diffuseColor.rgb *= .72 + A.w * .36 + (big - .5) * .3; slope = A.xyz * .012; } slope *= near;` : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rgh, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = met;')
      .replace('#include <normal_fragment_maps>', fine ? `vec3 sv = normalMatrix * slope; normal = normalize(normal - (sv - dot(sv, normal) * normal));` : '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vMat.w * 1.15;')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= mix(ao * ao, 1., clamp(ao + .15 * (1. - roughnessFactor), 0., 1.)); reflectedLight.directDiffuse *= mix(.5, 1., ao); reflectedLight.directSpecular *= smoothstep(0., .6, ao);`)
      // highlights roll off below white and keep their hue, so nothing glares in the dark
      .replace('#include <opaque_fragment>', 'float mx = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); if (mx > .6) outgoingLight *= (.6 + (1. - exp(-(mx - .6) * 1.5)) * .34) / mx;\n #include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'prop' + fine; return m;
}

/** Page files that are here already. */
export const readyModels = {};
const packs = {}, LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c < 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
/** A page's models: { name: { parts: { part: { geo, at } }, meta } }. Shapes stay in memory, so opening the intro again is instant. */
export const loadModels = page => packs[page] ||= (async () => {
  const r = await fetch(new URL(`../../i/3d/${page}.bin`, import.meta.url)); if (!r.ok) throw new Error(`models: ${page} ${r.status}`);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), hl = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl;
  for (const k in head) for (const n in head[k].parts) {
    const p = head[k].parts[n], N = p.v; let o = base + p.o; const q = new Uint16Array(buf, o, N * 3); o += N * 6; const nb = new Int8Array(buf, o, N * 3); o += N * 3; const cb = new Uint8Array(buf, o, N * 3); o += N * 3; const mb = new Uint8Array(buf.slice(o, o + N * 4)); o += N * 4;
    const wide = N > 65535, ix = wide ? new Uint32Array(buf.slice(o, o + p.i * 4)) : new Uint16Array(buf.slice(o, o + p.i * 2)), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) { const a = i % 3; pos[i] = p.lo[a] + q[i] / 65535 * p.sz[a]; nor[i] = nb[i] / 127; col[i] = LIN[cb[i]]; }
    head[k].parts[n] = { pos, nor, col, mat: mb, ix, at: p.at };
  }
  return readyModels[page] = head;
})().catch(e => { delete packs[page]; throw e; });
export function geometryOf(p) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(p.col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(p.mat, 4, true)); g.setIndex(new THREE.BufferAttribute(p.ix, 1)); return g; }
