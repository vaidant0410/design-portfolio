// Home: the eight project motifs around the card fans (ported from the earlier home screen, three.js).
// Each builder gets the cluster `c` and a kit K of shared helpers from field.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';
import { img } from '../../core.js';
import { clamp, damp, easeIO, rng, DIE_FACES, FACE_N, upFace, dieStep, polyCentroid, TANGRAM } from './util.js';

export function makeMotifs(K) {
  const { PHONE, regMat, std, basic, faceMat, faceVS, stoneFS, texFor, cropTex, T, pickables, rbox, unitPlane, maxAniso } = K;
  const camera = { get position() { return K.camera.position; } };
  return {
    // Instagram: film frames cut from his two reels orbit the screens
    screen(c) {
      const n = PHONE ? 6 : 10, frames = [];
      const mats = ['reel1-a', 'reel2-a'].map(k => { const m = faceMat({ aspect: 1, c0: c.scene.pal[0], c1: c.scene.pal[1] }); m.userData.key = k; regMat(c, m); return m; });
      for (let i = 0; i < n; i++) {
        const src = mats[i % 2];
        const m = src.clone(); m.uniforms.uTime = T.time; m.userData.key = src.userData.key;
        const u = (i * 0.37) % 0.7, v = (i * 0.23) % 0.5;
        m.uniforms.uWin.value.set(u, v, 0.3, 0.5);
        const ar = (0.3 * 1106) / (0.5 * 586); m.uniforms.uAspect.value = ar;
        regMat(c, m);
        const mesh = new THREE.Mesh(unitPlane, m); mesh.scale.set(0.62 * ar, 0.62, 1);
        frames.push({ mesh, a: i / n * Math.PI * 2, r: 3.1 + (i % 3) * 0.35, y: ((i * 7) % 5 - 2) * 0.32, sp: 0.07 + (i % 4) * 0.015 });
        c.root.add(mesh);
      }
      c.motif.frames = frames;
      c.load = async () => {
        for (const k of ['reel1-a', 'reel2-a']) {
          const t = await texFor(k);
          for (const f of frames) if (f.mesh.material.userData.key === k) { f.mesh.material.uniforms.map.value = t; f.mesh.material.uniforms.uHas.value = 1; }
        }
      };
      c.update = (t) => { for (const f of frames) { const a = f.a + t * f.sp; f.mesh.position.set(Math.cos(a) * f.r, f.y + Math.sin(t * .4 + f.a) * .15, Math.sin(a) * f.r * 0.55 - 0.6); f.mesh.lookAt(camera.position); } };
    },

    // Code2Create: petals, paper lanterns, twinkling stars, a shooting star now and then
    c2c(c) {
      // petals
      const ps = new THREE.Shape(); ps.moveTo(0, -0.5); ps.bezierCurveTo(0.42, -0.25, 0.36, 0.32, 0.1, 0.5); ps.lineTo(0, 0.38); ps.lineTo(-0.1, 0.5); ps.bezierCurveTo(-0.36, 0.32, -0.42, -0.25, 0, -0.5);
      const pg = new THREE.ShapeGeometry(ps, 6);
      const np = PHONE ? 18 : 46;
      const pm = basic(c, 0xffffff, { side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
      const petals = new THREE.InstancedMesh(pg, pm, np);
      const pcol = ['#E38AAB', '#F2B8CC', '#B44E75', '#F7D3DF'].map(h => new THREE.Color(h));
      const pd = [];
      const R = rng(7);
      for (let i = 0; i < np; i++) { petals.setColorAt(i, pcol[i % 4]); pd.push({ x: (R() - .5) * 7, y: R() * 8 - 4, z: (R() - .5) * 4, s: 0.12 + R() * 0.1, sp: 0.35 + R() * 0.35, ph: R() * 6.28, rx: R() * 3, ry: R() * 3 }); }
      c.root.add(petals);
      // lanterns
      const prof = []; for (let k = 0; k <= 14; k++) { const t = k / 14; prof.push(new THREE.Vector2(0.06 + Math.sin(t * Math.PI) * 0.36, (t - .5) * 0.82)); }
      const lg = new THREE.LatheGeometry(prof, 18);
      const lanterns = [];
      const nl = PHONE ? 2 : 4;
      const lpos = [[-2.7, 1.9, -0.6], [2.6, 2.3, -0.9], [-2.1, -1.9, -1.2], [2.9, -0.6, -0.3]];
      for (let i = 0; i < nl; i++) {
        const m = std(c, i % 2 ? '#E38AAB' : '#F2B8CC', { emissive: new THREE.Color(i % 2 ? '#B44E75' : '#E38AAB'), emissiveIntensity: 0.85, roughness: 0.9, side: THREE.DoubleSide });
        const l = new THREE.Mesh(lg, m); l.scale.setScalar(0.85 + (i % 2) * 0.2);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), std(c, '#2a1520'));
        cap.position.y = 0.44; l.add(cap); const cap2 = cap.clone(); cap2.position.y = -0.44; l.add(cap2);
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 3, 4), basic(c, '#6A4359')); str.position.y = 1.95; l.add(str);
        l.position.fromArray(lpos[i]); l.userData.base = l.position.clone();
        c.root.add(l); lanterns.push(l); pickables.push(l); l.userData.motif = c;
      }
      // stars
      const ns = PHONE ? 140 : 420, sp = new Float32Array(ns * 3), sa = new Float32Array(ns);
      for (let i = 0; i < ns; i++) { const r = 3.2 + R() * 3.2, a = R() * 6.28, b = (R() - .5) * 2.2; sp.set([Math.cos(a) * r, b * 2.2, Math.sin(a) * r * 0.6 - 1.5], i * 3); sa[i] = R(); }
      const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sgeo.setAttribute('aR', new THREE.BufferAttribute(sa, 1));
      const smat = regMat(c, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uTime: T.time, uDim: { value: 1 }, uPx: { value: 1 } },
        vertexShader: `attribute float aR; uniform float uTime, uPx; varying float vT;
          void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vT = pow(.5+.5*sin(uTime*(1.2+aR*2.5)+aR*40.), 3.);
          gl_PointSize = uPx*(1.4+aR*2.2)*(1.+vT*.8)*24./max(-mv.z,1.); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform float uDim; varying float vT; void main(){ vec2 p = gl_PointCoord-.5; float d = length(p);
          float a = smoothstep(.5,.0,d) * (.25+.75*vT); a += smoothstep(.06,.0,abs(p.x))*smoothstep(.5,.0,abs(p.y))*vT*.5 + smoothstep(.06,.0,abs(p.y))*smoothstep(.5,.0,abs(p.x))*vT*.5;
          gl_FragColor = vec4(vec3(1.,.93,.96)*uDim, a); }`,
      }));
      const stars = new THREE.Points(sgeo, smat); c.root.add(stars); c.starMat = smat;
      // shooting star: a streak plane with gradient alpha
      const shm = regMat(c, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uA: { value: 0 }, uDim: { value: 1 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float uA, uDim; varying vec2 vUv; void main(){ float a = pow(vUv.x, 3.) * (1.-abs(vUv.y-.5)*2.) * uA; gl_FragColor = vec4(vec3(1.,.95,.97)*uDim, a); }`,
      }));
      const shoot = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.035), shm); shoot.visible = false; c.root.add(shoot);
      let next = 2.5 + R() * 4, st = -1;
      c.motif.shoot = () => { st = 0; shoot.visible = true; shoot.position.set(-1 + R() * 3, 2.4 + R(), -1.6); shoot.rotation.z = -0.5 - R() * 0.3; };
      const dummy = new THREE.Object3D();
      c.update = (t, dt) => {
        for (let i = 0; i < np; i++) {
          const p = pd[i]; p.y -= p.sp * dt; if (p.y < -4) { p.y = 4; p.x = (R() - .5) * 7; }
          dummy.position.set(p.x + Math.sin(t * .8 + p.ph) * 0.5, p.y, p.z + Math.cos(t * .6 + p.ph) * 0.3);
          dummy.rotation.set(p.rx + t * 1.3, p.ry + t * 0.9, Math.sin(t + p.ph)); dummy.scale.setScalar(p.s); dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix);
        }
        petals.instanceMatrix.needsUpdate = true;
        for (const l of lanterns) { const b = l.userData.base; l.position.y = b.y + Math.sin(t * .7 + b.x) * 0.12; l.rotation.z = Math.sin(t * .6 + b.x) * 0.05; l.rotation.y = t * 0.2; }
        if (st < 0) { next -= dt; if (next < 0) { c.motif.shoot(); next = 6 + R() * 6; } }
        else { st += dt / 0.9; shoot.position.x += dt * 5.2 * Math.cos(shoot.rotation.z); shoot.position.y += dt * 5.2 * Math.sin(shoot.rotation.z); shm.uniforms.uA.value = Math.sin(Math.min(st, 1) * Math.PI); if (st >= 1) { st = -1; shoot.visible = false; } }
      };
      c.tap = () => c.motif.shoot();
    },

    // z0d1ak: bubbles that burst on tap, a small school of fish that scatter, one fish with an eye that follows you
    zod(c) {
      const R = rng(11);
      const nb = PHONE ? 16 : 40;
      const bm = regMat(c, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uDim: { value: 1 } },
        vertexShader: `attribute float aPop; varying float vF; varying float vP; void main(){ vec4 mv = modelViewMatrix*instanceMatrix*vec4(position,1.); vec3 n = normalize(normalMatrix*mat3(instanceMatrix)*normal); vF = 1.-abs(dot(n, normalize(-mv.xyz))); vP = aPop; gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform float uDim; varying float vF; varying float vP; void main(){ float a = pow(vF, 2.5)*.85 + .04; a *= 1.-vP; gl_FragColor = vec4(mix(vec3(.53,.79,.91), vec3(.95,1.,1.), vF)*uDim, a); }`,
      }));
      const bgeo = new THREE.IcosahedronGeometry(1, 2);
      const pop = new Float32Array(nb); bgeo.setAttribute('aPop', new THREE.InstancedBufferAttribute(pop, 1));
      const bubbles = new THREE.InstancedMesh(bgeo, bm, nb);
      const bd = []; for (let i = 0; i < nb; i++) bd.push({ x: (R() - .5) * 6, y: R() * 7 - 3.5, z: (R() - .5) * 3, s: 0.05 + R() * 0.12, sp: 0.4 + R() * 0.5, ph: R() * 6, pop: 0 });
      c.root.add(bubbles); bubbles.userData.motif = c; pickables.push(bubbles);
      // fish
      const fs = new THREE.Shape(); fs.moveTo(0.5, 0); fs.bezierCurveTo(0.3, 0.26, -0.15, 0.24, -0.32, 0.02); fs.lineTo(-0.55, 0.2); fs.lineTo(-0.5, 0); fs.lineTo(-0.55, -0.2); fs.lineTo(-0.32, -0.02); fs.bezierCurveTo(-0.15, -0.24, 0.3, -0.26, 0.5, 0);
      const fg = new THREE.ExtrudeGeometry(fs, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 8 }); fg.center();
      const nf = PHONE ? 6 : 14;
      const fm = std(c, '#ffffff', { roughness: 0.5 });
      const fish = new THREE.InstancedMesh(fg, fm, nf);
      const fcol = ['#87C9E7', '#2395C7', '#D6D1C6', '#005A7D'].map(h => new THREE.Color(h));
      const fd = []; for (let i = 0; i < nf; i++) { fish.setColorAt(i, fcol[i % 4]); fd.push({ p: new THREE.Vector3((R() - .5) * 6, (R() - .5) * 4, R()), v: new THREE.Vector3(), a: R() * 6.28, r: 2.9 + R() * 1.2, h: (R() - .5) * 3.6, sp: (0.25 + R() * 0.2) * (i % 3 ? 1 : -1), s: 0.32 + R() * 0.18, scat: 0 }); }
      c.root.add(fish);
      // the lead fish with an eye that follows the pointer
      const lead = new THREE.Group();
      const lb = new THREE.Mesh(fg, std(c, '#2395C7')); lb.scale.setScalar(1); lead.add(lb);
      const eyeW = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), basic(c, '#f4f2ec')); eyeW.position.set(0.25, 0.05, 0.08); lead.add(eyeW);
      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.036, 16), basic(c, '#06121c')); pupil.position.set(0.25, 0.05, 0.085); lead.add(pupil);
      lead.scale.setScalar(1.25); c.root.add(lead);
      const leadD = { p: new THREE.Vector3(2.2, 1.6, 0.8), v: new THREE.Vector3(), a: 0.8, r: 3.3, h: 1.4, sp: 0.18, scat: 0 };
      c.motif.eye = { lead, pupil, eyeW };
      const dummy = new THREE.Object3D(), tmp = new THREE.Vector3(), tgt = new THREE.Vector3();
      function steer(f, t, dt) {
        const a = f.a + t * f.sp;
        tgt.set(Math.cos(a) * f.r, f.h + Math.sin(t * .5 + f.a) * 0.4, Math.sin(a) * f.r * 0.5 + 0.3);
        tmp.copy(tgt).sub(f.p).multiplyScalar(1.6 * (1 - f.scat * 0.8));
        f.v.lerp(tmp, 1 - Math.exp(-dt * 2.2)); f.scat = Math.max(0, f.scat - dt * 0.6);
        f.p.addScaledVector(f.v, dt);
      }
      function orient(o, f) { o.rotation.set(0, f.v.x < 0 ? Math.PI : 0, Math.atan2(f.v.y, Math.abs(f.v.x)) * 0.6); }
      c.update = (t, dt) => {
        for (let i = 0; i < nb; i++) {
          const b = bd[i]; b.y += b.sp * dt; if (b.pop > 0) { b.pop += dt * 5; if (b.pop >= 1) { b.pop = 0; b.y = -3.6; } }
          if (b.y > 3.8) { b.y = -3.6; b.x = (R() - .5) * 6; }
          pop[i] = b.pop;
          dummy.position.set(b.x + Math.sin(t * 1.3 + b.ph) * 0.12, b.y, b.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(b.s * (1 + b.pop * 1.6)); dummy.updateMatrix(); bubbles.setMatrixAt(i, dummy.matrix);
        }
        bubbles.instanceMatrix.needsUpdate = true; bgeo.attributes.aPop.needsUpdate = true;
        for (let i = 0; i < nf; i++) { const f = fd[i]; steer(f, t, dt); dummy.position.copy(f.p); orient(dummy, f); dummy.scale.setScalar(f.s); dummy.updateMatrix(); fish.setMatrixAt(i, dummy.matrix); }
        fish.instanceMatrix.needsUpdate = true;
        steer(leadD, t, dt); lead.position.copy(leadD.p);
        lead.scale.x = damp(lead.scale.x, leadD.v.x < 0 ? -1.25 : 1.25, 10, dt); // mirror, so the eye stays on our side
        lead.rotation.z = Math.atan2(leadD.v.y, Math.abs(leadD.v.x)) * 0.6 * Math.sign(lead.scale.x);
      };
      c.tap = (localPt) => {
        for (const b of bd) { if (b.pop === 0 && Math.hypot(b.x - localPt.x, b.y - localPt.y) < 2.2) b.pop = 0.001; }
        for (const f of [...fd, leadD]) { tmp.copy(f.p).sub(localPt); const d = Math.max(0.4, tmp.length()); if (d < 4) { f.v.addScaledVector(tmp.normalize(), 9 / d); f.scat = 1; } }
      };
    },

    // OCS: a board of tiles and a die you can grab, throw and roll
    ocs(c) {
      const board = new THREE.Group(); board.position.set(0, -2.0, 0.2); c.root.add(board); c.cardsY = 0.6;
      const tileCols = ['#5a5046', '#f2c14e', '#e5533d', '#6b6156', '#7a6e60'];
      const tg = rbox(1.02, 0.14, 1.02, 0.05);
      const tiles = [];
      for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
        const k = (ix + 1) * 3 + (iz + 1);
        const m = std(c, tileCols[k === 4 ? 1 : (k % 2 ? 0 : (k === 2 ? 2 : 3))], { roughness: 0.8 });
        const t = new THREE.Mesh(tg, m); t.position.set(ix * 1.1, 0, iz * 1.1); board.add(t); tiles.push(t);
      }
      board.rotation.x = 0.55;
      // die with pips drawn to canvas, ivory faces with dark pips, red one-face like a classic die
      const pipsFor = n => ({ 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] })[n];
      const dmats = DIE_FACES.map(n => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
        g.fillStyle = '#f3efe6'; g.fillRect(0, 0, 128, 128); g.fillStyle = n === 1 ? '#e5533d' : '#1a1612';
        for (const p of pipsFor(n)) { const x = 28 + (p % 3) * 36, y = 28 + ((p / 3) | 0) * 36; g.beginPath(); g.arc(x, y, n === 1 ? 15 : 11, 0, 6.283); g.fill(); }
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
        return std(c, '#ffffff', { map: t, roughness: 0.35 });
      });
      const die = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.62, 4, 0.11), dmats);
      board.add(die); die.userData.die = c; pickables.push(die);
      const s = { x: 0.4, y: 1.5, z: 0, vx: 0, vy: 0, vz: 0 }, w = new THREE.Vector3(), tq = new THREE.Quaternion();
      const floorY = 0.07, half = 1.45, r = 0.31;
      let settled = false, held = false, rolled = null;
      const st = c.motif.die = { mesh: die, board, s, w, get held() { return held; }, set held(v) { held = v; if (v) settled = false; } };
      st.throw = (vx, vy, vz) => { held = false; settled = false; s.vx = clamp(vx, -9, 9); s.vy = clamp(vy, -2, 12); s.vz = clamp(vz, -9, 9); w.set((Math.random() - .5) * 18, (Math.random() - .5) * 10, (Math.random() - .5) * 18); };
      st.roll = () => { s.y = Math.max(s.y, 0.9); st.throw((Math.random() - .5) * 6, 6 + Math.random() * 3, (Math.random() - .5) * 6); };
      st.onLand = null;
      const axis = new THREE.Vector3(), dq = new THREE.Quaternion(), m3 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
      c.update = (t, dt, ctx) => {
        board.rotation.x = damp(board.rotation.x, 0.55 + (ctx.tilt ? ctx.tilt.y * 0.12 : 0), 4, dt);
        board.rotation.z = damp(board.rotation.z, ctx.tilt ? -ctx.tilt.x * 0.12 : 0, 4, dt);
        if (held) { die.position.set(s.x, s.y, s.z); die.rotation.x += dt * 2; die.rotation.y += dt * 1.4; return; }
        if (settled) return;
        const steps = 3;
        for (let k = 0; k < steps; k++) {
          const h = dt / steps;
          dieStep(s, h, floorY, half, r);
          const onFloor = s.y <= floorY + r + 0.001;
          if (onFloor) { // rolling couples spin to motion
            w.x = damp(w.x, s.vz / r, 6, h); w.z = damp(w.z, -s.vx / r, 6, h); w.y = damp(w.y, 0, 3, h);
          }
          const ang = w.length() * h; if (ang > 1e-5) { axis.copy(w).normalize(); dq.setFromAxisAngle(axis, ang); die.quaternion.premultiply(dq); }
          if (onFloor && Math.hypot(s.vx, s.vz) < 0.5 && Math.abs(s.vy) < 0.1 && w.length() < 3) {
            // settle on the nearest face
            m3.makeRotationFromQuaternion(die.quaternion);
            const e = m3.elements; const f = upFace([e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]]);
            const n = new THREE.Vector3(...FACE_N[f.index]).applyQuaternion(die.quaternion);
            tq.setFromUnitVectors(n, up).multiply(die.quaternion);
            die.quaternion.slerp(tq, 1 - Math.exp(-h * 14)); w.multiplyScalar(Math.exp(-h * 8)); s.vx *= .9; s.vz *= .9;
            if (die.quaternion.angleTo(tq) < 0.01) { die.quaternion.copy(tq); settled = true; s.vx = s.vz = 0; w.set(0, 0, 0); rolled = f.value; st.onLand?.(rolled); st.onLand = null; break; }
          }
        }
        die.position.set(s.x, s.y, s.z);
      };
      c.tap = () => { if (settled || !held) st.roll(); };
      c.motif.tiles = tiles;
    },

    // OCS Design: the seven tangram pieces in the file colours, they assemble into a square on focus
    ocsd(c) {
      const cols = ['#FF793E', '#F0A3C2', '#5AA635', '#FFD82E', '#FF793E', '#F0A3C2', '#5AA635'];
      const S = 2.2, R = rng(5);
      const pieces = TANGRAM.map((poly, i) => {
        const [gx, gy] = polyCentroid(poly);
        const sh = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2((x - gx) * S, (y - gy) * S)));
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
        const m = new THREE.Mesh(geo, std(c, cols[i], { roughness: 0.55 }));
        const home = new THREE.Vector3((gx - .5) * S, (gy - .5) * S, 0);
        const a = i / 7 * Math.PI * 2 + R();
        const scatter = new THREE.Vector3(Math.cos(a) * (2.6 + R()), Math.sin(a) * (2.2 + R() * 0.8), -0.4 + R() * 1.2);
        const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - .5) * 1.4, (R() - .5) * 1.4, R() * 6.28));
        m.userData.motif = c; pickables.push(m);
        c.root.add(m);
        return { m, home, scatter, sq, hq: new THREE.Quaternion(), ph: R() * 6 };
      });
      const assembleAt = new THREE.Vector3(2.5, -1.25, -0.9);
      let amt = 0, pin = false;
      const pos = new THREE.Vector3(), q = new THREE.Quaternion();
      c.update = (t, dt) => {
        amt = damp(amt, (c.focus > 0.5 || pin) ? 1 : 0, 5, dt);
        for (const p of pieces) {
          const a = easeIO(clamp(amt * 1.15 - (p.ph % 1) * 0.15, 0, 1));
          pos.copy(p.scatter); pos.x += Math.sin(t * .4 + p.ph) * .2; pos.y += Math.cos(t * .33 + p.ph) * .2;
          pos.lerp(p.home.clone().add(assembleAt), a);
          q.copy(p.sq).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), t * 0.15 * (1 - a)));
          q.slerp(p.hq, a);
          p.m.position.copy(pos); p.m.quaternion.copy(q);
        }
      };
      c.tap = () => { pin = !pin; };
    },

    // ACM Connect: engraved objects cut from his app screens, on stone tablets, linked by a dashed line
    acm(c) {
      const crops = [
        ['acm-splash', [250, 525, 143, 250]],   // hourglass
        ['acm-login', [235, 670, 158, 170]],    // key
        ['acm-signup', [250, 750, 143, 102]],   // ticket
        ['x-engravings', [238, 36, 52, 68]],    // pocket watch (same engraving library, larger copy)
        ['acm-error', [110, 580, 180, 195]],    // snow globe
      ];
      const stone = new THREE.Color('#DDD9C8'), ink = new THREE.Color('#22201E');
      const tabs = crops.map(([k, r], i) => {
        const ar = r[2] / r[3], h = 1.15, w = h * ar;
        const g = new THREE.Group();
        const body = new THREE.Mesh(rbox(w + 0.16, h + 0.16, 0.22, 0.07), std(c, '#C4C4B6', { roughness: 0.95 }));
        const fm = regMat(c, new THREE.ShaderMaterial({ vertexShader: faceVS, fragmentShader: stoneFS, uniforms: { map: { value: null }, uHas: { value: 0 }, uDim: { value: 1 }, uStone: { value: stone }, uInk: { value: ink }, uTexel: { value: new THREE.Vector2(1 / 300, 1 / 300) } } }));
        const face = new THREE.Mesh(unitPlane, fm); face.scale.set(w, h, 1); face.position.z = 0.112;
        g.add(body, face);
        const a = Math.PI * (0.92 - i * 0.21);
        g.position.set(Math.cos(a) * 3.25, Math.sin(a) * 2.2 + 0.6, -0.9 - (i % 2) * 0.5);
        g.userData.base = g.position.clone(); g.userData.motif = c; pickables.push(body);
        body.userData.motif = c;
        c.root.add(g);
        return { g, fm, k, r };
      });
      // dashed line through the tablets
      const N = 60, lp = new Float32Array(N * 3), lgeo = new THREE.BufferGeometry(); lgeo.setAttribute('position', new THREE.BufferAttribute(lp, 3));
      const lm = regMat(c, new THREE.LineDashedMaterial({ color: '#979488', dashSize: 0.12, gapSize: 0.09, transparent: true, opacity: 0.9 }));
      const line = new THREE.Line(lgeo, lm); c.root.add(line);
      const curve = new THREE.CatmullRomCurve3(tabs.map(t => t.g.position.clone()));
      c.load = async () => {
        await Promise.all(tabs.map(async t => {
          const src = t.k === 'x-engravings' ? 'i/x-engravings.webp' : img(t.k);
          const tex = await cropTex(src, t.r, t.k === 'x-engravings' ? 3 : 2);
          t.fm.uniforms.map.value = tex; t.fm.uniforms.uHas.value = 1; t.fm.uniforms.uTexel.value.set(1 / tex.image.width, 1 / tex.image.height);
        }));
      };
      c.update = (t) => {
        tabs.forEach((tb, i) => { const b = tb.g.userData.base; tb.g.position.set(b.x, b.y + Math.sin(t * .5 + i) * 0.12, b.z); tb.g.rotation.set(Math.sin(t * .3 + i) * 0.08, Math.sin(t * .27 + i * 2) * 0.22, Math.sin(t * .2 + i) * 0.04); curve.points[i].copy(tb.g.position); curve.points[i].z -= 0.12; });
        for (let i = 0; i < N; i++) { const p = curve.getPoint(i / (N - 1)); lp[i * 3] = p.x; lp[i * 3 + 1] = p.y; lp[i * 3 + 2] = p.z; }
        lgeo.attributes.position.needsUpdate = true; line.computeLineDistances();
      };
    },

    // DSP: a wireframe globe over wireframe terrain
    dsp(c) {
      const col = new THREE.Color('#CECFCF'), col2 = new THREE.Color('#6F8197');
      const gp = [];
      const seg = 48;
      for (let m = 0; m < 12; m++) { const lo = m / 12 * Math.PI * 2; for (let k = 0; k < seg; k++) { const a1 = k / seg * Math.PI, a2 = (k + 1) / seg * Math.PI; gp.push(Math.sin(a1) * Math.cos(lo), Math.cos(a1), Math.sin(a1) * Math.sin(lo), Math.sin(a2) * Math.cos(lo), Math.cos(a2), Math.sin(a2) * Math.sin(lo)); } }
      for (let p = 1; p < 8; p++) { const la = p / 8 * Math.PI, y = Math.cos(la), rr = Math.sin(la); for (let k = 0; k < seg; k++) { const a1 = k / seg * Math.PI * 2, a2 = (k + 1) / seg * Math.PI * 2; gp.push(Math.cos(a1) * rr, y, Math.sin(a1) * rr, Math.cos(a2) * rr, y, Math.sin(a2) * rr); } }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
      const gm = regMat(c, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.55 }));
      const globe = new THREE.LineSegments(gg, gm); globe.scale.setScalar(1.05); globe.position.set(2.5, 1.55, -0.8); c.root.add(globe);
      globe.userData.motif = c; pickables.push(globe);
      // terrain grid displaced in the vertex shader
      const tp = [], n = PHONE ? 16 : 26, size = 7;
      for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) {
        const x = (i / n - .5) * size, z1 = (j / n - .5) * size, z2 = ((j + 1) / n - .5) * size; tp.push(x, 0, z1, x, 0, z2);
        tp.push(z1, 0, x, z2, 0, x);
      }
      const tgeo = new THREE.BufferGeometry(); tgeo.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
      const tm = regMat(c, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uTime: T.time, uDim: { value: 1 }, uC: { value: col2 } },
        vertexShader: `uniform float uTime; varying float vA; void main(){ vec3 p = position; float t = uTime*.25;
          p.y = sin(p.x*1.1 + t)*.22 + sin(p.z*.9 - t*1.3)*.28 + sin((p.x+p.z)*1.7 + t*.6)*.1;
          vA = 1. - smoothstep(2.2, 3.5, length(p.xz)); gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
        fragmentShader: `uniform vec3 uC; uniform float uDim; varying float vA; void main(){ gl_FragColor = vec4(uC*1.4*uDim, vA*.75);
          #include <colorspace_fragment>
        }`,
      }));
      const terr = new THREE.LineSegments(tgeo, tm); terr.position.set(0, -2.3, -0.6); terr.rotation.x = 0.18; c.root.add(terr);
      let spin = 0.15;
      c.update = (t, dt, ctx) => { spin = damp(spin, 0.15, 1.2, dt); globe.rotation.y += (spin + Math.min(4, Math.abs(ctx.flyV) * 0.12)) * dt; globe.rotation.z = 0.35; }; // flying spins it
      c.tap = () => { spin = 3.2; };
    },

    // LOGS: pages cut from the published LOGS posts drift past
    logs(c) {
      const crops = [[95, 130, 405, 255], [688, 135, 400, 200], [1270, 140, 400, 245]];
      const pages = crops.map((r, i) => {
        const ar = r[2] / r[3], h = 1.0, w = h * ar;
        const m = faceMat({ aspect: ar, c0: '#2a2a2c', c1: '#141414' }); regMat(c, m);
        const g = new THREE.Group();
        const back = new THREE.Mesh(rbox(w + 0.08, h + 0.08, 0.025, 0.012), std(c, '#2a2a2c'));
        const face = new THREE.Mesh(unitPlane, m); face.scale.set(w, h, 1); face.position.z = 0.014;
        g.add(back, face); c.root.add(g);
        g.userData.motif = c; back.userData.motif = c; pickables.push(back);
        return { g, m, r, ph: i * 2.1, rad: 3.2 + i * 0.25, flutter: 0 };
      });
      c.load = async () => {
        await Promise.all(pages.map(async p => {
          const tex = await cropTex(img('pub-logs'), p.r, 1);
          p.m.uniforms.map.value = tex; p.m.uniforms.uHas.value = 1; p.m.uniforms.uTexel.value.set(1 / p.r[2], 1 / p.r[3]);
        }));
      };
      c.update = (t, dt, ctx) => {
        for (const p of pages) {
          p.flutter = Math.max(Math.min(1, Math.abs(ctx.flyV) * 0.05), p.flutter - dt * 0.8);
          const a = p.ph + t * (0.09 + p.flutter * 0.8);
          p.g.position.set(Math.cos(a) * p.rad, Math.sin(a * 1.3) * 1.6 + 0.3, Math.sin(a) * 1.4 - 0.8);
          p.g.rotation.set(Math.sin(t * .4 + p.ph) * 0.25 + p.flutter * Math.sin(t * 14) * 0.4, Math.cos(a) * 0.5, Math.sin(t * .3 + p.ph) * 0.15);
        }
      };
      c.tap = () => { for (const p of pages) p.flutter = 1; };
    },
  };
}
