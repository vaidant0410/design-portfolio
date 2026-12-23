// Fish for the z0d1ak scenes (home and the case header), three.js. One mesh per kind: a body with a real cross
// section, thin rayed fins, round eyes. They swim by bending (vertex shader), and the skin is a physical material:
// countershaded colour, rows of scales that catch the light, a wet sheen. school() moves them.
import * as THREE from 'three';

const X = [0.5, 0.485, 0.45, 0.38, 0.27, 0.13, -0.02, -0.16, -0.28, -0.37, -0.43];
const TOP = [0.02, 0.2, 0.42, 0.68, 0.9, 1, 0.93, 0.72, 0.45, 0.26, 0.24];
const BOT = [0.02, 0.16, 0.34, 0.58, 0.84, 1, 0.97, 0.74, 0.42, 0.24, 0.22];
const WID = [0.02, 0.3, 0.6, 0.88, 1, 0.97, 0.84, 0.6, 0.34, 0.16, 0.07];
const at = (A, t) => { // Catmull-Rom through the stations
  const n = A.length - 1, f = Math.min(n - 1e-6, Math.max(0, t * n)), i = f | 0, u = f - i, p = j => A[Math.min(n, Math.max(0, j))];
  const a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
  return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
};

/** H: half height, W: half width, both in body lengths. Nose at +x, back toward +y. */
export function fishGeometry({ H = 0.15, W = 0.075, rings = 26, seg = 20, tail = 1, dorsal = 1 } = {}) {
  const pos = [], nor = [], part = [], fin = [], index = [];
  const push = (p, n, k, f = [0, 0]) => { pos.push(...p); nor.push(...n); part.push(k); fin.push(...f); return pos.length / 3 - 1; };
  const Y = (t, a) => Math.sin(a) >= 0 ? Math.sin(a) * at(TOP, t) * H : Math.sin(a) * at(BOT, t) * H;
  const P = (t, a) => [at(X, t), Y(t, a), Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.9) * at(WID, t) * W];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
    const t = i / rings, a = j / seg * Math.PI * 2, e = 0.01;
    const p1 = P(Math.min(1, t + e), a), p0 = P(Math.max(0, t - e), a), q1 = P(Math.min(0.999, Math.max(0.02, t)), a + e), q0 = P(Math.min(0.999, Math.max(0.02, t)), a - e);
    const u = p1.map((v, k) => v - p0[k]), v = q1.map((x, k) => x - q0[k]);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const p = P(t, a); if (n[1] * p[1] + n[2] * p[2] < 0) n = n.map(x => -x);
    const l = Math.hypot(...n) || 1; push(p, n.map(x => x / l), 0);
  }
  const row = seg + 1;
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * row + j, b = a + row; index.push(a, a + 1, b, b, a + 1, b + 1); }
  // a fin: a strip of rays from a root curve to a tip curve
  const sheet = (root, tip, n, N) => {
    const m = 5, base = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const u = i / n, v = j / m, r = root(u), t = tip(u);
      push(r.map((x, k) => x + (t[k] - x) * v), N, 1, [u, v]);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j, b = a + m + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  };
  const L = (a, b, t) => a + (b - a) * t;
  sheet(u => [-0.415, L(0.23, -0.21, u) * H, 0], u => { const s = u * 2 - 1, k = Math.abs(s); return [-0.5 - 0.17 * Math.pow(k, 1.5) * tail, -s * (0.35 + 0.95 * k) * Math.max(H, 0.14) * tail, 0]; }, 18, [0, 0, 1]);
  const back = x => { let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; at(X, m) > x ? lo = m : hi = m; } return lo; };
  sheet(u => { const x = L(0.17, -0.27, u); return [x, at(TOP, back(x)) * H * 0.96, 0]; }, u => { const x = L(0.09, -0.35, u); return [x, at(TOP, back(L(0.17, -0.27, u))) * H + (0.075 + 0.05 * Math.sin(u * 2.4 + 0.5)) * dorsal * (1 - u * 0.55), 0]; }, 14, [0, 0, 1]);
  sheet(u => { const x = L(-0.08, -0.3, u); return [x, -at(BOT, back(x)) * H * 0.95, 0]; }, u => { const x = L(-0.15, -0.36, u); return [x, -at(BOT, back(L(-0.08, -0.3, u))) * H - 0.07 * (1 - u * 0.6) * dorsal, 0]; }, 9, [0, 0, 1]);
  for (const s of [1, -1]) {
    sheet(u => [L(0.225, 0.2, u), L(-0.12, -0.42, u) * H, s * W * 0.93], u => [L(0.05, 0.1, u), L(-0.1, -0.95, u) * H, s * (W * 0.93 + L(0.07, 0.05, u))], 8, [0.2, 0.2, s * 0.95]);
    sheet(u => [L(0.1, 0.03, u), -H * 0.93, s * W * 0.25], u => [L(0.02, -0.06, u), -H * 0.95 - 0.07, s * (W * 0.25 + 0.03)], 5, [0.1, 0, s]);
    // the eye: half a ball set in the head
    const ex = 0.395, ey = H * 0.2, r = 0.021 + H * 0.03, ez = at(WID, back(ex)) * W * 0.9, base = pos.length / 3;
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 12; j++) {
      const a = i / 6 * Math.PI * 0.5, b = j / 12 * Math.PI * 2, n = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), s * Math.cos(a)];
      push([ex + n[0] * r, ey + n[1] * r, s * ez + n[2] * r * 0.55], n, 2, [i / 6, b]);
    }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) { const a = base + i * 13 + j, b = a + 13; s > 0 ? index.push(a, b, a + 1, a + 1, b, b + 1) : index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.setAttribute('aFin', new THREE.Float32BufferAttribute(fin, 2));
  g.setIndex(index); g.userData.H = H;
  return g;
}

/** back, side, belly, fin: colours. band: strength of the upright dark bands. time + caustic light their backs under water. */
export function fishMaterial(H, { back = '#0b3a63', side = '#5fb0d0', belly = '#eef3ea', fin = '#2b7fa6', band = 0, caustic = 0, time = { value: 0 }, dim = { value: 1 }, plain = false } = {}) {
  const u = { uBack: { value: new THREE.Color(back) }, uSide: { value: new THREE.Color(side) }, uBelly: { value: new THREE.Color(belly) }, uFin: { value: new THREE.Color(fin) }, uBand: { value: band }, uH: { value: H }, uCaustic: { value: caustic }, uTime: time, uDim: dim };
  const m = plain ? new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide })
    : new THREE.MeshPhysicalMaterial({ roughness: 0.38, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.25, iridescence: 0.35, iridescenceIOR: 1.4, side: THREE.DoubleSide });
  m.alphaToCoverage = true;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aPart; attribute vec2 aFin; attribute vec2 aSwim; varying vec3 vFP; varying float vPart; varying vec2 vFin; varying vec3 vWP;
      float swimAmp(float x){ float t = smoothstep(.3, -.66, x); return (.03 + .085*aSwim.y)*t*t + .006; }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        { float ph = aSwim.x + position.x*5.2, sl = cos(ph)*5.2*swimAmp(position.x); objectNormal = normalize(objectNormal + vec3(-sl*objectNormal.z, 0., 0.)); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.z += sin(aSwim.x + position.x*5.2)*swimAmp(position.x);
        if (aPart > .5 && aPart < 1.5) transformed.z += sin(aSwim.x*1.3 + aFin.x*5. + aFin.y*2.)*.014*aFin.y;
        vFP = position; vPart = aPart; vFin = aFin;
        #ifdef USE_INSTANCING
          vWP = (modelMatrix*instanceMatrix*vec4(transformed, 1.)).xyz;
        #else
          vWP = (modelMatrix*vec4(transformed, 1.)).xyz;
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uBack, uSide, uBelly, uFin; uniform float uBand, uH, uCaustic, uTime, uDim; varying vec3 vFP; varying float vPart; varying vec2 vFin; varying vec3 vWP;
      vec3 scaleN; float scaleK;
      float cz(vec2 p){ vec2 q = p; float c = 0., a = 1.; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y*1.7 + uTime*.9), cos(q.x*1.5 - uTime*.7))*.6; c += a*abs(sin(q.x)*sin(q.y)); a *= .6; q *= 1.7; } return pow(max(0., 1. - c), 4.); }`)
      .replace('#include <color_fragment>', `
        scaleN = vec3(0.); scaleK = 0.;
        if (vPart < .5) {
          float h = vFP.y/uH;
          vec3 c = mix(uBelly, uSide, smoothstep(-.6, .05, h)); c = mix(c, uBack, smoothstep(.12, .75, h));
          float b = max(smoothstep(.05, .02, abs(vFP.x - .3)), max(smoothstep(.07, .035, abs(vFP.x - .05)), smoothstep(.055, .03, abs(vFP.x + .2))));
          c = mix(c, uBack*.4, b*uBand);
          // overlapping scales behind the gill: each one lit at its rim and tilted, so rows of them glint
          vec2 q = vec2(vFP.x*30., h*7.5); q.x += mod(floor(q.y), 2.)*.5; vec2 f = fract(q) - vec2(.62, .5);
          float body = smoothstep(.235, .19, vFP.x)*smoothstep(-.42, -.36, vFP.x), d = length(f);
          scaleK = body; scaleN = vec3(f.x, f.y*.8, 0.)*body; c *= 1. - .22*smoothstep(.34, .52, d)*body; c += .06*body*smoothstep(.2, .0, d);
          // gill cover, lateral line, mouth
          float gx = length(vec2(vFP.x - .35, vFP.y*.82)) - .125*(.6 + uH*2.4);
          c *= 1. - .45*smoothstep(.012, .0, abs(gx))*step(vFP.x, .3);
          c = mix(c, uBack, .35*smoothstep(.006, .0, abs(vFP.y - uH*(.12 - .5*vFP.x*vFP.x)))*step(vFP.x, .2));
          c *= 1. - .6*smoothstep(.0045, .0, abs(vFP.y + uH*.12 - (.5 - vFP.x)*.1))*step(.445, vFP.x);
          diffuseColor.rgb = c;
        } else if (vPart < 1.5) {
          float ray = .5 + .5*cos(vFin.x*78.); diffuseColor.rgb = mix(uFin, uBack, .35*(1. - vFin.y))*(.7 + .5*ray);
          diffuseColor.a = mix(1., .3 + .45*ray, smoothstep(.15, 1., vFin.y))*(1. - smoothstep(.9 + .08*ray, 1., vFin.y)*.8);
        } else {
          float r = vFin.x; diffuseColor.rgb = r < .52 ? vec3(.008, .012, .02) : mix(vec3(.75, .68, .42), vec3(.16, .17, .16), smoothstep(.55, 1., r));
        }
        if (uCaustic > 0.) diffuseColor.rgb *= 1. + uCaustic*cz(vWP.xz*1.6 + vWP.y*.5);
        diffuseColor.rgb *= uDim;
        #include <color_fragment>`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (vPart > 1.5) roughnessFactor = .06; else if (vPart > .5) roughnessFactor = .6;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix*vec4(scaleN, 0.)).xyz*.55*scaleK);`);
  };
  m.userData.uniforms = u;
  return m;
}

/** A school steered by the usual three rules, inside a soft box, afraid of `scare` ({x, y, z, r}). */
export function school(count, { box = [6, 3, 2], speed = [0.6, 1.3], radius = 1, scale = [0.4, 0.6], rand = Math.random, together = 1 } = {}) {
  const f = Array.from({ length: count }, () => {
    const dir = rand() < 0.5 ? -1 : 1;
    return { p: new THREE.Vector3((rand() - 0.5) * box[0], (rand() - 0.5) * box[1], (rand() - 0.5) * box[2]), v: new THREE.Vector3(dir, (rand() - 0.5) * 0.3, (rand() - 0.5) * 0.3), h: new THREE.Vector3(dir, 0, 0), ph: rand() * 6, s: scale[0] + rand() * (scale[1] - scale[0]), pace: speed[0] + rand() * (speed[1] - speed[0]) * 0.5, e: 0.3 };
  });
  const a = new THREE.Vector3(), d = new THREE.Vector3(), ce = new THREE.Vector3(), al = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), R = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), rt = new THREE.Vector3(), tp = new THREE.Vector3();
  const api = {
    fish: f, scare: null, box,
    step(dt, t = 0) {
      for (let i = 0; i < count; i++) {
        const b = f[i]; a.set(Math.sin(t * 0.3 + b.ph) * 0.15, Math.sin(t * 0.23 + b.ph * 2) * 0.12, Math.cos(t * 0.27 + b.ph) * 0.12); ce.set(0, 0, 0); al.set(0, 0, 0); let n = 0;
        for (let j = 0; j < count; j++) {
          if (i === j) continue; d.subVectors(f[j].p, b.p); const l = d.length();
          if (l < radius * 1.9) { ce.add(f[j].p); al.add(f[j].v); n++; }
          const near = radius * 0.62; if (l < near && l > 1e-4) a.addScaledVector(d, -2.4 * (near - l) / near / l);
        }
        if (n) { a.addScaledVector(ce.multiplyScalar(1 / n).sub(b.p), 0.35 * together); a.addScaledVector(al.multiplyScalar(1 / n).sub(b.v), 0.7 * together); }
        for (let k = 0; k < 3; k++) { const h = box[k] / 2, p = b.p.getComponent(k), over = Math.abs(p) - h * 0.72; if (over > 0) a.setComponent(k, a.getComponent(k) - Math.sign(p) * over * 3.2 / Math.max(0.4, h * 0.28)); }
        let flee = 0;
        if (api.scare) { d.subVectors(b.p, api.scare); d.z *= 0.6; const l = d.length() || 1; if (l < api.scare.r) { flee = 1 - l / api.scare.r; a.addScaledVector(d, 16 * flee / l); } }
        a.y -= b.v.y * 0.9; // they level out
        b.v.addScaledVector(a, dt);
        const sp = b.v.length() || 1e-4, want = Math.min(speed[1] * (1 + flee * 2.2), Math.max(b.pace, sp)); b.v.multiplyScalar((sp + (want - sp) * Math.min(1, dt * 3)) / sp);
        b.p.addScaledVector(b.v, dt);
        const eff = Math.min(1, sp / speed[1] * 0.6 + flee); b.e += (eff - b.e) * Math.min(1, dt * 5);
        b.ph += dt * (4.5 + 10 * b.e); // the tail beats faster the harder it swims
        b.h.lerp(d.copy(b.v).normalize(), Math.min(1, dt * 5)).normalize();
      }
    },
    /** Write poses into an InstancedMesh whose geometry has an instanced aSwim attribute. */
    write(mesh, k = 1) {
      const sw = mesh.geometry.attributes.aSwim;
      for (let i = 0; i < count; i++) {
        const b = f[i]; rt.crossVectors(b.h, up).normalize(); tp.crossVectors(rt, b.h).normalize();
        R.makeBasis(b.h, tp, rt); q.setFromRotationMatrix(R); M.compose(b.p, q, S.setScalar(b.s * k)); mesh.setMatrixAt(i, M); sw.setXY(i, b.ph, b.e);
      }
      mesh.instanceMatrix.needsUpdate = true; sw.needsUpdate = true;
    },
  };
  return api;
}
export function fishMesh(geo, mat, count) {
  const g = geo.clone(); g.setAttribute('aSwim', new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2));
  const m = new THREE.InstancedMesh(g, mat, count); m.frustumCulled = false; return m;
}
