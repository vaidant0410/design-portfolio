// Home: the things around each project's frames, three.js. Solid ones stay inside the cluster's box (x within 3.1,
// y within 1.6, in cluster units) so they never reach a name or the picture; petals, stars, bubbles and lantern
// strings are marked airy and may drift past it. Each builder returns { update(t, dt, focus), poke?(), load?() }.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';
import { img } from '../../core.js';
import { fishGeometry, fishMaterial, fishMesh, school } from '../../lib/fish.js';
import { TANGRAM, polyCentroid, easeIO, clamp, damp, DIE_FACES, FACE_N, upFace, dieStep } from './util.js';

const images = {};
const loadImage = src => images[src] ||= new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const airy = o => { o.userData.airy = true; return o; };
const solid = (o, cast = true) => { o.castShadow = cast; o.receiveShadow = true; return o; };

export function makeMotifs(K) {
  const { stage, T, rand: R, rich, keep, cropTex } = K;
  const mesh = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = solid(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); g.add(m); return m; };
  return {
    /* Instagram: frames cut from his two reels orbit the screens */
    screen(c) {
      const n = rich ? 10 : 6, frames = [], mats = ['reel1-a', 'reel2-a'].map(k => ({ k, m: c.screenMat() }));
      for (let i = 0; i < n; i++) {
        const u = (i * 0.37) % 0.7, v = (i * 0.23) % 0.5, w = 0.64, h = 0.54, geo = keep(new THREE.PlaneGeometry(w, h)), uv = geo.attributes.uv;
        for (let j = 0; j < 4; j++) uv.setXY(j, u + uv.getX(j) * 0.3, v + uv.getY(j) * 0.46);
        const g = new THREE.Group(); mesh(g, K.rbox(w + 0.05, h + 0.05, 0.03, 0.014), c.std('#efece4', { roughness: 0.7 })); const face = mesh(g, geo, mats[i % 2].m, 0, 0, 0.017); face.castShadow = false;
        c.g.add(g); frames.push({ g, a: i / n * Math.PI * 2, r: 2.3 + (i % 3) * 0.22, y: ((i * 7) % 5 - 2) * 0.4, sp: 0.07 + (i % 4) * 0.015 });
      }
      let push = 0;
      return {
        load: () => Promise.all(mats.map(({ k, m }) => K.tex(k).then(t => c.show(m, t)))),
        poke() { push = 1; },
        update(t, dt) {
          push = damp(push, 0, 1.4, dt);
          for (const f of frames) { f.a += dt * f.sp * (1 + push * 9); const s = Math.sin(f.a); f.g.position.set(Math.cos(f.a) * f.r, f.y + Math.sin(t * 0.4 + f.a) * 0.08, s * 1.7 - 0.5); f.g.rotation.set(-f.y * 0.12, Math.cos(f.a) * 0.45, Math.sin(t * 0.5 + f.a) * 0.06); }
        },
      };
    },

    /* Code2Create: petals, paper lanterns on their strings, twinkling stars, a shooting star now and then */
    c2c(c) {
      const ps = new THREE.Shape(); ps.moveTo(0, -0.5); ps.bezierCurveTo(0.42, -0.25, 0.36, 0.32, 0.1, 0.5); ps.lineTo(0, 0.38); ps.lineTo(-0.1, 0.5); ps.bezierCurveTo(-0.36, 0.32, -0.42, -0.25, 0, -0.5);
      const pg = keep(new THREE.ShapeGeometry(ps, 6)), pp = pg.attributes.position;
      for (let i = 0; i < pp.count; i++) pp.setZ(i, (pp.getX(i) ** 2 + pp.getY(i) ** 2) * 0.55); // cupped
      pg.computeVertexNormals();
      const np = rich ? 46 : 18, petals = airy(new THREE.InstancedMesh(pg, c.std('#ffffff', { side: THREE.DoubleSide, roughness: 0.7, emissive: '#b44e75', emissiveIntensity: 0.18 }), np)); petals.frustumCulled = false;
      const pcol = ['#E38AAB', '#F2B8CC', '#C86A90', '#F7D3DF'].map(h => new THREE.Color(h));
      const pd = Array.from({ length: np }, (_, i) => { petals.setColorAt(i, pcol[i % 4]); return { x: (R() - 0.5) * 6.4, y: R() * 5 - 2.5, z: (R() - 0.5) * 3.4, s: 0.11 + R() * 0.1, sp: 0.25 + R() * 0.3, ph: R() * 6.28, rx: R() * 3, ry: R() * 3 }; });
      c.g.add(petals);
      // lanterns: paper over hoops, lit from inside (brightest low, where the lamp sits)
      const prof = []; for (let k = 0; k <= 56; k++) { const t = k / 56; prof.push(new THREE.Vector2(0.09 + Math.pow(Math.sin(t * Math.PI), 0.72) * 0.31 * (1 + 0.018 * Math.sin(t * Math.PI * 24)), (t - 0.5) * 0.74)); }
      const lg = keep(new THREE.LatheGeometry(prof, 28)), capG = keep(new THREE.CylinderGeometry(0.105, 0.105, 0.06, 18)), strG = keep(new THREE.CylinderGeometry(0.008, 0.008, 6, 5)), tasG = keep(new THREE.CylinderGeometry(0.012, 0.035, 0.24, 8));
      const glowC = canvas(8, 128), gg = glowC.getContext('2d'), gr = gg.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#5a2038'); gr.addColorStop(0.5, '#ff9cc0'); gr.addColorStop(0.72, '#ffe0c8'); gr.addColorStop(1, '#8a3a58'); gg.fillStyle = gr; gg.fillRect(0, 0, 8, 128);
      const glowT = stage.texture(glowC);
      const hc = canvas(128, 128), hg = hc.getContext('2d'), hr = hg.createRadialGradient(64, 64, 6, 64, 64, 64); hr.addColorStop(0, 'rgba(255,170,195,.55)'); hr.addColorStop(0.35, 'rgba(240,120,160,.2)'); hr.addColorStop(1, 'rgba(240,120,160,0)'); hg.fillStyle = hr; hg.fillRect(0, 0, 128, 128);
      const haloT = stage.texture(hc);
      const lanterns = [[-2.62, 0.72, -0.5, 0.95], [2.66, 0.86, -0.7, 1.1], [-2.2, -0.86, 0.5, 0.8], [2.5, -0.62, 0.3, 0.9]].slice(0, rich ? 4 : 2).map(([x, y, z, s], i) => {
        const l = new THREE.Group(), pink = i % 2 ? '#E38AAB' : '#F2B8CC';
        mesh(l, lg, c.std(pink, { emissive: '#ffffff', emissiveMap: glowT, emissiveIntensity: 0.62, roughness: 0.85, side: THREE.DoubleSide }));
        const dark = c.std('#2a1520', { roughness: 0.4 }); mesh(l, capG, dark, 0, 0.39); mesh(l, capG, dark, 0, -0.39);
        const st = airy(mesh(l, strG, c.basic('#8b5b75'), 0, 3.4)); st.castShadow = false; mesh(l, tasG, c.std('#B44E75'), 0, -0.53);
        const halo = airy(new THREE.Sprite(c.basicSprite({ map: haloT, blending: THREE.AdditiveBlending, depthWrite: false }))); halo.scale.setScalar(2.1); l.add(halo);
        l.scale.setScalar(s); c.g.add(l); return { l, x, y, z };
      });
      // stars
      const ns = rich ? 420 : 140, sp = new Float32Array(ns * 3), sa = new Float32Array(ns);
      for (let i = 0; i < ns; i++) { const r = 2.6 + R() * 3, a = R() * 6.28; sp.set([Math.cos(a) * r, (R() - 0.5) * 4.6, Math.sin(a) * r * 0.6 - 1.5], i * 3); sa[i] = R(); }
      const sgeo = keep(new THREE.BufferGeometry()); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sgeo.setAttribute('aR', new THREE.BufferAttribute(sa, 1));
      const stars = airy(new THREE.Points(sgeo, c.shader({
        transparent: true, depthWrite: false, uniforms: { uTime: T, uPx: K.px },
        vertexShader: `attribute float aR; uniform float uTime, uPx; varying float vT;
          void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vT = pow(.5+.5*sin(uTime*(1.2+aR*2.5)+aR*40.), 3.);
          gl_PointSize = uPx*(1.6+aR*2.6)*(1.+vT*.8)*30./max(-mv.z,1.); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform float uDim; varying float vT; void main(){ vec2 p = gl_PointCoord-.5; float d = length(p);
          float a = smoothstep(.5,.0,d) * (.25+.75*vT); a += smoothstep(.06,.0,abs(p.x))*smoothstep(.5,.0,abs(p.y))*vT*.5 + smoothstep(.06,.0,abs(p.y))*smoothstep(.5,.0,abs(p.x))*vT*.5;
          gl_FragColor = vec4(vec3(1.,.93,.96)*uDim, a); }`,
      }))); stars.frustumCulled = false; c.g.add(stars);
      const shm = c.shader({
        transparent: true, depthWrite: false, uniforms: { uA: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'uniform float uA, uDim; varying vec2 vUv; void main(){ float a = pow(vUv.x, 3.) * (1.-abs(vUv.y-.5)*2.) * uA; gl_FragColor = vec4(vec3(1.,.95,.97)*uDim, a); }',
      });
      const shoot = airy(new THREE.Mesh(keep(new THREE.PlaneGeometry(2.6, 0.035)), shm)); shoot.visible = false; c.g.add(shoot);
      let next = 2.5 + R() * 4, st = -1; const d = new THREE.Object3D();
      const go = () => { st = 0; shoot.visible = true; shoot.position.set(-1.6 + R() * 2.4, 1.7 + R() * 0.5, -1.2); shoot.rotation.z = -0.4 - R() * 0.25; };
      return {
        poke: go,
        update(t, dt) {
          for (let i = 0; i < np; i++) {
            const p = pd[i]; p.y -= p.sp * dt; if (p.y < -2.6) { p.y = 2.6; p.x = (R() - 0.5) * 6.4; }
            d.position.set(p.x + Math.sin(t * 0.8 + p.ph) * 0.4, p.y, p.z + Math.cos(t * 0.6 + p.ph) * 0.3); d.rotation.set(p.rx + t * 1.3, p.ry + t * 0.9, Math.sin(t + p.ph)); d.scale.setScalar(p.s * Math.min(1, (2.6 - Math.abs(p.y)) * 2.5)); d.updateMatrix(); petals.setMatrixAt(i, d.matrix);
          }
          petals.instanceMatrix.needsUpdate = true;
          for (const q of lanterns) { q.l.position.set(q.x, q.y + Math.sin(t * 0.7 + q.x) * 0.06, q.z); q.l.rotation.set(Math.sin(t * 0.5 + q.x) * 0.04, t * 0.2, Math.sin(t * 0.6 + q.x) * 0.07); }
          if (st < 0) { next -= dt; if (next < 0) { go(); next = 6 + R() * 6; } }
          else { st += dt / 0.9; shoot.position.x += dt * 5 * Math.cos(shoot.rotation.z); shoot.position.y += dt * 5 * Math.sin(shoot.rotation.z); shm.uniforms.uA.value = Math.sin(Math.min(st, 1) * Math.PI); if (st >= 1) { st = -1; shoot.visible = false; } }
        },
      };
    },

    /* z0d1ak: bubbles, a school of small fish and one large one; they scatter when the project is picked */
    zod(c) {
      const nb = rich ? 44 : 16, pop = new Float32Array(nb), bgeo = keep(new THREE.IcosahedronGeometry(1, 2)); bgeo.setAttribute('aPop', new THREE.InstancedBufferAttribute(pop, 1));
      const bubbles = airy(new THREE.InstancedMesh(bgeo, c.shader({
        transparent: true, depthWrite: false, uniforms: {},
        vertexShader: `attribute float aPop; varying vec3 vN, vV; varying float vP; void main(){ vec4 mv = modelViewMatrix*instanceMatrix*vec4(position,1.); vN = normalize(normalMatrix*mat3(instanceMatrix)*normal); vV = normalize(-mv.xyz); vP = aPop; gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform float uDim; varying vec3 vN, vV; varying float vP; void main(){ vec3 n = normalize(vN); float f = 1.-abs(dot(n, vV)); vec3 h = normalize(vec3(-.45,.75,.6));
          float a = pow(f, 2.2)*.85 + .05, s = pow(max(dot(n, h), 0.), 60.), s2 = pow(max(dot(n, normalize(vec3(.4,-.7,.6))), 0.), 24.)*.35; a = max(a, s + s2)*(1.-vP);
          vec3 film = .5 + .5*cos(6.28*(f*1.3 + vec3(0.,.33,.67))); gl_FragColor = vec4((mix(vec3(.53,.79,.91), vec3(.95,1.,1.), f)*mix(vec3(1.), film, .22) + s)*uDim, a); }`,
      }), nb)); bubbles.frustumCulled = false; c.g.add(bubbles);
      const bd = Array.from({ length: nb }, () => ({ x: (R() - 0.5) * 6, y: R() * 4.4 - 2.2, z: (R() - 0.5) * 3, s: 0.04 + R() * R() * 0.13, sp: 0.3 + R() * 0.45, ph: R() * 6, pop: 0 }));
      const H1 = 0.15, H2 = 0.24, small = fishMaterial(H1, { time: T, dim: c.dimU, plain: !rich }), big = fishMaterial(H2, { back: '#0a2c56', side: '#2f9fd0', belly: '#e8efe2', fin: '#1b6fa0', band: 0.5, time: T, dim: c.dimU, plain: !rich });
      const n1 = rich ? 13 : 6, g1 = keep(fishGeometry({ H: H1 })), g2 = keep(fishGeometry({ H: H2, W: 0.09, tail: 1.05 }));
      const m1 = airy(fishMesh(g1, small, n1)), m2 = airy(fishMesh(g2, big, 1)); [m1, m2].forEach(m => { solid(m, false); keep(m.geometry); c.g.add(m); });
      const tint = ['#ffffff', '#bfe6f7', '#f6e9cf', '#8fc4dd'].map(h => new THREE.Color(h)); for (let i = 0; i < n1; i++) m1.setColorAt(i, tint[i % 4]);
      // they circle the frames rather than fill a box
      const mk = (r, h, sp, s) => ({ p: new THREE.Vector3(), v: new THREE.Vector3(0.01, 0, 0), a: R() * 6.28, r, h, sp, s, ph: R() * 6, e: 0.3, scat: 0, h3: new THREE.Vector3(1, 0, 0) });
      const fd = Array.from({ length: n1 }, () => mk(2.1 + R() * 0.7, (R() - 0.5) * 2.3, (0.22 + R() * 0.2) * (R() < 0.3 ? -1 : 1), 0.4 + R() * 0.22)), lead = mk(2.35, 0.75, 0.2, 1.15), all = [...fd, lead];
      all.forEach(f => f.p.set(Math.cos(f.a) * f.r, f.h, Math.sin(f.a) * 1.3));
      const tgt = new THREE.Vector3(), tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), rt = new THREE.Vector3(), tp = new THREE.Vector3(), B = new THREE.Matrix4(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), d = new THREE.Object3D();
      function swim(f, t, dt) {
        const a = f.a + t * f.sp; tgt.set(Math.cos(a) * f.r, f.h + Math.sin(t * 0.5 + f.a) * 0.2, Math.sin(a) * 1.35 + 0.25);
        tmp.subVectors(tgt, f.p).multiplyScalar(1.6 * (1 - f.scat * 0.8)); f.v.lerp(tmp, 1 - Math.exp(-dt * 2.2)); f.scat = Math.max(0, f.scat - dt * 0.6); f.p.addScaledVector(f.v, dt);
        const l = f.v.length(); if (l > 0.02) f.h3.lerp(tmp.copy(f.v).setY(f.v.y * 0.6).normalize(), Math.min(1, dt * 6)).normalize();
        f.e += (Math.min(1, l * 0.45) - f.e) * Math.min(1, dt * 5); f.ph += dt * (4 + 12 * f.e);
      }
      const put = (m, i, f) => { rt.crossVectors(f.h3, up).normalize(); tp.crossVectors(rt, f.h3); B.makeBasis(f.h3, tp, rt); q.setFromRotationMatrix(B); M.compose(f.p, q, S.setScalar(f.s)); m.setMatrixAt(i, M); m.geometry.attributes.aSwim.setXY(i, f.ph, f.e); };
      return {
        poke() { for (const b of bd) if (!b.pop && Math.abs(b.x) < 2.4) b.pop = 0.001; for (const f of all) { tmp.set(f.p.x, f.p.y, f.p.z * 0.4); f.v.addScaledVector(tmp.normalize(), 3.4); f.scat = 1; } },
        update(t, dt) {
          for (let i = 0; i < nb; i++) {
            const b = bd[i]; b.y += b.sp * dt; if (b.pop > 0) { b.pop += dt * 5; if (b.pop >= 1) { b.pop = 0; b.y = -2.3; } } if (b.y > 2.4) { b.y = -2.3; b.x = (R() - 0.5) * 6; } pop[i] = b.pop;
            const wob = Math.sin(t * 5 + b.ph) * 0.06; d.position.set(b.x + Math.sin(t * 1.3 + b.ph) * 0.12, b.y, b.z); d.scale.set(b.s * (1 + wob), b.s * (1 - wob), b.s).multiplyScalar((1 + b.pop * 1.6) * Math.min(1, (2.4 - Math.abs(b.y)) * 3)); d.updateMatrix(); bubbles.setMatrixAt(i, d.matrix);
          }
          bubbles.instanceMatrix.needsUpdate = true; bgeo.attributes.aPop.needsUpdate = true;
          all.forEach(f => swim(f, t, dt)); fd.forEach((f, i) => put(m1, i, f)); put(m2, 0, lead);
          for (const m of [m1, m2]) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aSwim.needsUpdate = true; }
        },
      };
    },

    /* OCS: a corner of the board and a die that rolls when the project is picked */
    ocs(c) {
      c.cards3.position.set(-0.32, 0.18, 0);
      const board = new THREE.Group(); board.position.set(1.98, -0.68, 1.1); board.scale.setScalar(0.5); c.g.add(board);
      const cols = ['#5a5046', '#f2c14e', '#e5533d', '#6b6156'], tg = K.rbox(1.04, 0.2, 1.04, 0.05);
      mesh(board, K.rbox(3.5, 0.14, 3.5, 0.06), c.std('#241f1a', { roughness: 0.6 }), 0, -0.17);
      for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) { const k = (ix + 1) * 3 + iz + 1; mesh(board, tg, c.std(cols[k === 4 ? 1 : k % 2 ? 0 : k === 2 ? 2 : 3], { roughness: 0.62 }), ix * 1.1, 0, iz * 1.1); }
      const at = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
      const mats = DIE_FACES.map(n => {
        const cv = canvas(128, 128), g = cv.getContext('2d'); g.fillStyle = '#f3efe6'; g.fillRect(0, 0, 128, 128);
        for (const p of at[n]) { const x = 28 + p % 3 * 36, y = 28 + (p / 3 | 0) * 36, r = n === 1 ? 15 : 11; const s = g.createRadialGradient(x, y + 3, r * 0.3, x, y, r); s.addColorStop(0, n === 1 ? '#f0705a' : '#3a342d'); s.addColorStop(1, n === 1 ? '#c23c28' : '#120f0c'); g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
        return c.std('#ffffff', { map: stage.texture(cv), roughness: 0.28 });
      });
      const die = mesh(board, keep(new RoundedBoxGeometry(0.78, 0.78, 0.78, 4, 0.13)), mats), s = { x: 0.4, y: 1.6, z: 0, vx: 1, vy: 0, vz: 0.6 }, w = new THREE.Vector3(3, 2, 5), tq = new THREE.Quaternion();
      const floor = 0.1, half = 1.2, r = 0.39, ax = new THREE.Vector3(), dq = new THREE.Quaternion(), m3 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
      let settled = false;
      return {
        poke() { settled = false; s.y = Math.max(s.y, 0.8); s.vx = (R() - 0.5) * 6; s.vy = 5 + R() * 2; s.vz = (R() - 0.5) * 6; w.set((R() - 0.5) * 18, (R() - 0.5) * 10, (R() - 0.5) * 18); },
        update(t, dt) {
          board.rotation.set(0.62 + Math.sin(t * 0.4) * 0.03, -0.35 + Math.sin(t * 0.3) * 0.05, 0);
          if (settled || !dt) { if (!dt) die.position.set(0.4, floor + r, 0.2); return; }
          for (let k = 0; k < 3; k++) {
            const h = dt / 3; dieStep(s, h, floor, half, r); const on = s.y <= floor + r + 0.001;
            if (on) { w.x = damp(w.x, s.vz / r, 6, h); w.z = damp(w.z, -s.vx / r, 6, h); w.y = damp(w.y, 0, 3, h); }
            const ang = w.length() * h; if (ang > 1e-5) { ax.copy(w).normalize(); die.quaternion.premultiply(dq.setFromAxisAngle(ax, ang)); }
            if (on && Math.hypot(s.vx, s.vz) < 0.5 && Math.abs(s.vy) < 0.1 && w.length() < 3) {
              const e = m3.makeRotationFromQuaternion(die.quaternion).elements, f = upFace([e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]]), n = new THREE.Vector3(...FACE_N[f.index]).applyQuaternion(die.quaternion);
              tq.setFromUnitVectors(n, up).multiply(die.quaternion); die.quaternion.slerp(tq, 1 - Math.exp(-h * 14)); w.multiplyScalar(Math.exp(-h * 8)); s.vx *= 0.9; s.vz *= 0.9;
              if (die.quaternion.angleTo(tq) < 0.01) { die.quaternion.copy(tq); settled = true; s.vx = s.vz = 0; w.set(0, 0, 0); break; }
            }
          }
          die.position.set(s.x, s.y, s.z);
        },
      };
    },

    /* OCS Design: the seven tangram pieces in the file's colours; they meet as a square when the project is picked */
    ocsd(c) {
      const cols = ['#FF793E', '#F0A3C2', '#5AA635', '#FFD82E', '#7A5BD0', '#F0A3C2', '#5AA635'], Z = 1.5;
      const spots = [[2.45, 0.85], [-2.5, -0.75], [2.55, -0.55], [-2.75, 0.35], [-1.95, 1.1], [1.75, 1.2], [1.7, -1.15]];
      const pieces = TANGRAM.map((poly, i) => {
        const [gx, gy] = polyCentroid(poly), sh = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2((x - gx) * Z, (y - gy) * Z)));
        const m = mesh(c.g, keep(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelOffset: -0.022, bevelSegments: 3 })), c.std(cols[i], { roughness: 0.42 }));
        return { m, home: new THREE.Vector3((gx - 0.5) * Z + 2.2, (gy - 0.5) * Z - 0.62, 1.1), out: new THREE.Vector3(spots[i][0], spots[i][1], -0.2 + (i % 3) * 0.45), sq: new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 1.1, (R() - 0.5) * 1.1, R() * 6.28)), hq: new THREE.Quaternion(), ph: R() * 6 };
      });
      const z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(); let amt = 0;
      return {
        update(t, dt, focus) {
          amt = dt ? damp(amt, focus > 0.5 ? 1 : 0, 5, dt) : focus > 0.5 ? 1 : 0;
          for (const p of pieces) {
            const a = easeIO(clamp(amt * 1.15 - (p.ph % 1) * 0.15, 0, 1));
            p.m.position.copy(p.out); p.m.position.x += Math.sin(t * 0.4 + p.ph) * 0.08; p.m.position.y += Math.cos(t * 0.33 + p.ph) * 0.1; p.m.position.lerp(p.home, a);
            p.m.quaternion.copy(p.sq).multiply(q.setFromAxisAngle(z, t * 0.15 * (1 - a))).slerp(p.hq, a);
          }
        },
      };
    },

    /* ACM Connect: engravings from the app cut into stone tablets, joined by a dashed line */
    acm(c) {
      const crops = [
        ['acm-splash', [250, 525, 143, 250]], ['acm-login', [235, 670, 158, 170]], ['acm-signup', [250, 750, 143, 102]], ['x-engravings', [238, 36, 52, 68]], ['acm-error', [110, 580, 180, 195]],
      ], spots = [[-2.55, 0.72, -0.2], [-2.4, -0.82, 0.3], [2.1, 1.02, -0.4], [2.72, -0.02, 0], [2.1, -1.02, 0.4]];
      const tabs = crops.map(([k, r], i) => {
        const ar = r[2] / r[3], h = ar > 1.2 ? 0.62 : 0.8, w = h * ar, g = new THREE.Group();
        const side = c.std('#bdb9a6', { roughness: 0.95 }), face = c.std('#d8d3c0', { roughness: 0.88 });
        mesh(g, K.rbox(w + 0.14, h + 0.14, 0.2, 0.05), side); const f = mesh(g, keep(new THREE.PlaneGeometry(w + 0.06, h + 0.06)), face, 0, 0, 0.102); f.castShadow = false;
        c.g.add(g); return { g, face, k, r, at: new THREE.Vector3(...spots[i]) };
      });
      const N = 60, lp = new Float32Array(N * 3), lgeo = keep(new THREE.BufferGeometry()); lgeo.setAttribute('position', new THREE.BufferAttribute(lp, 3));
      const line = airy(new THREE.Line(lgeo, c.reg(new THREE.LineDashedMaterial({ color: '#d8d3c0', dashSize: 0.12, gapSize: 0.09, transparent: true, opacity: 0.85 })))); line.frustumCulled = false; c.g.add(line);
      const curve = new THREE.CatmullRomCurve3([1, 0, 2, 3, 4].map(i => tabs[i].g.position));
      return {
        load: () => Promise.all(tabs.map(async t => {
          const [col, cut] = await engrave(t.k === 'x-engravings' ? 'i/x-engravings.webp' : img(t.k), t.r);
          c.show(t.face, stage.texture(col)); t.face.bumpMap = stage.texture(cut, { srgb: false }); t.face.bumpScale = 3.2; t.face.needsUpdate = true;
        })),
        update(t) {
          tabs.forEach((b, i) => { b.g.position.set(b.at.x, b.at.y + Math.sin(t * 0.5 + i) * 0.06, b.at.z); b.g.rotation.set(Math.sin(t * 0.3 + i) * 0.08, Math.sin(t * 0.27 + i * 2) * 0.24, Math.sin(t * 0.2 + i) * 0.04); });
          for (let i = 0; i < N; i++) { const p = curve.getPoint(i / (N - 1)); lp[i * 3] = p.x; lp[i * 3 + 1] = p.y; lp[i * 3 + 2] = p.z - 0.05; }
          lgeo.attributes.position.needsUpdate = true; line.computeLineDistances();
        },
      };
    },

    /* DSP: a wire globe over a wire ground */
    dsp(c) {
      const gp = [], seg = 48, V = (a, l) => [Math.sin(a) * Math.cos(l), Math.cos(a), Math.sin(a) * Math.sin(l)];
      for (let m = 0; m < 12; m++) { const l = m / 12 * Math.PI * 2; for (let k = 0; k < seg; k++) gp.push(...V(k / seg * Math.PI, l), ...V((k + 1) / seg * Math.PI, l)); }
      for (let p = 1; p < 8; p++) { const a = p / 8 * Math.PI; for (let k = 0; k < seg; k++) gp.push(...V(a, k / seg * Math.PI * 2), ...V(a, (k + 1) / seg * Math.PI * 2)); }
      const gg = keep(new THREE.BufferGeometry()); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
      const globe = new THREE.Group(); globe.position.set(2.2, 0.72, 0.2); globe.scale.setScalar(0.8); c.g.add(globe);
      globe.add(new THREE.LineSegments(gg, c.reg(new THREE.LineBasicMaterial({ color: '#e6e9ea', transparent: true, opacity: 0.8 }))));
      // a dark glass ball inside it: the far lines dim, the rim catches light
      const glass = mesh(globe, keep(new THREE.SphereGeometry(0.985, 40, 28)), c.reg(rich ? new THREE.MeshPhysicalMaterial({ color: '#0b1016', roughness: 0.12, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.62, envMapIntensity: 1.6 }) : new THREE.MeshStandardMaterial({ color: '#0b1016', roughness: 0.2, transparent: true, opacity: 0.62 }))); glass.castShadow = false;
      const tp = [], n = rich ? 26 : 16, size = 6.6;
      for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) { const x = (i / n - 0.5) * size, a = (j / n - 0.5) * size, b = ((j + 1) / n - 0.5) * size; tp.push(x, 0, a, x, 0, b, a, 0, x, b, 0, x); }
      const tgeo = keep(new THREE.BufferGeometry()); tgeo.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
      const terr = airy(new THREE.LineSegments(tgeo, c.shader({
        transparent: true, depthWrite: false, uniforms: { uTime: T, uC: { value: new THREE.Color('#7d93ad') } },
        vertexShader: `uniform float uTime; varying float vA, vH; void main(){ vec3 p = position; float t = uTime*.25;
          p.y = sin(p.x*1.1 + t)*.22 + sin(p.z*.9 - t*1.3)*.28 + sin((p.x+p.z)*1.7 + t*.6)*.1; vH = p.y;
          vA = 1. - smoothstep(2., 3.25, length(p.xz)); gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
        fragmentShader: `uniform vec3 uC; uniform float uDim; varying float vA, vH; void main(){ gl_FragColor = vec4(uC*(1.5 + vH*1.6)*uDim, vA*.85);
          #include <colorspace_fragment>
        }`,
      }))); terr.position.set(0, -1.3, -0.4); terr.rotation.x = 0.22; terr.frustumCulled = false; c.g.add(terr);
      c.cards3.position.set(-0.4, 0.16, 0);
      let spin = 0.15;
      return { poke() { spin = 3.4; }, update(t, dt) { spin = damp(spin, 0.15, 1.2, dt); globe.rotation.y += spin * dt; globe.rotation.z = 0.35; } };
    },

    /* LOGS: pages cut from the published posts drift past */
    logs(c) {
      const pages = [[95, 130, 405, 255], [688, 135, 400, 200], [1270, 140, 400, 245]].map((r, i) => {
        const h = 0.74, w = h * r[2] / r[3], g = new THREE.Group(), geo = keep(new THREE.PlaneGeometry(w, h, 10, 1)), p = geo.attributes.position, m = c.std('#1d1d1f', { roughness: 0.75, side: THREE.DoubleSide });
        for (let k = 0; k < p.count; k++) p.setZ(k, 0.09 * Math.sin((p.getX(k) / w + 0.5) * Math.PI)); geo.computeVertexNormals(); // a sheet with a little curl
        mesh(g, geo, m); c.g.add(g); return { g, m, r, a: i * 2.1, rad: 2.25 + i * 0.12, fl: 0 };
      });
      return {
        load: () => Promise.all(pages.map(async p => c.show(p.m, await cropTex(img('pub-logs'), p.r, 1.5)))),
        poke() { pages.forEach(p => { p.fl = 1; }); },
        update(t, dt) {
          for (const p of pages) {
            p.fl = Math.max(0, p.fl - dt * 0.8); p.a += dt * (0.09 + p.fl * 1.1);
            p.g.position.set(Math.cos(p.a) * p.rad, Math.sin(p.a * 1.3) * 0.85 + 0.1, Math.sin(p.a) * 1.5 - 0.2);
            p.g.rotation.set(Math.sin(t * 0.4 + p.a) * 0.22 + p.fl * Math.sin(t * 14) * 0.35, Math.cos(p.a) * 0.45, Math.sin(t * 0.3 + p.a) * 0.13);
          }
        },
      };
    },
  };
}

/* One engraving as a colour map (ink on stone) and a height map (cut in), from a crop of the app's screen. */
async function engrave(src, [x, y, w, h]) {
  const im = await loadImage(src), S = 320 / Math.max(w, h), W = Math.round(w * S), H = Math.round(h * S), a = canvas(W, H), g = a.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H), p = d.data, b = canvas(W, H), bg = b.getContext('2d'), e = bg.createImageData(W, H), q = e.data;
  for (let i = 0; i < W * H; i++) {
    const l = (0.299 * p[i * 4] + 0.587 * p[i * 4 + 1] + 0.114 * p[i * 4 + 2]) / 255, ink = 1 - Math.min(1, Math.max(0, (l - 0.28) / 0.32)), n = (Math.random() - 0.5) * 14;
    const v = [216, 211, 192].map((k, j) => (k + n) * (1 - ink) + [34, 32, 30][j] * ink); p[i * 4] = v[0]; p[i * 4 + 1] = v[1]; p[i * 4 + 2] = v[2]; p[i * 4 + 3] = 255;
    q[i * 4] = q[i * 4 + 1] = q[i * 4 + 2] = 200 - ink * 160 + n; q[i * 4 + 3] = 255;
  }
  g.putImageData(d, 0, 0); bg.putImageData(e, 0, 0); return [a, b];
}
export { loadImage };
