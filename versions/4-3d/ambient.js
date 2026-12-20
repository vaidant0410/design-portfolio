// Moving backdrops: every project brings its own world behind (and a little in front of) its 3D scene.
// One camera covers the whole window; each project's set is pinned to its section and fades in as you reach it.
export function createAmbient(THREE, RoundedBoxGeometry, { ENV, reduce, lite }) {
  // on phones: fewer pieces, no near layer in front of the scenes, and everything a little smaller
  const N = n => lite ? Math.max(4, Math.round(n * .5)) : n;
  const V3 = THREE.Vector3;
  const CZ = 24, TAN = Math.tan(THREE.MathUtils.degToRad(20));
  const cam = new THREE.PerspectiveCamera(40, 1, .5, 140); cam.position.set(0, 0, CZ);
  const back = new THREE.Scene(), front = new THREE.Scene();
  const lights = [];
  for (const s of [back, front]) {
    s.environment = ENV;
    const h = new THREE.HemisphereLight(0xffffff, 0x8d9095, .9), d = new THREE.DirectionalLight(0xffffff, 1.5);
    d.position.set(-6, 10, 12); s.add(h, d); lights.push([h, d]);
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hw = z => (CZ - z) * TAN * cam.aspect, hh = z => (CZ - z) * TAN;
  let W = 1, H = 1, k = .02;

  // the pointer and the scroll both stir things up
  const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, lt: 0 };
  addEventListener('pointermove', e => {
    const dt = Math.max(8, e.timeStamp - ptr.lt);
    if (ptr.lt) { ptr.vx = lerp(ptr.vx, (e.clientX - ptr.x) / dt * 16, .5); ptr.vy = lerp(ptr.vy, (e.clientY - ptr.y) / dt * 16, .5); }
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.lt = e.timeStamp;
  }, { passive: true });
  addEventListener('pointerleave', () => { ptr.x = ptr.y = -9999; });
  const letGo = e => { if (e.pointerType !== 'mouse') { ptr.x = ptr.y = -9999; ptr.vx = ptr.vy = 0; ptr.lt = 0; } };
  addEventListener('pointerup', letGo, { passive: true }); addEventListener('pointercancel', letGo, { passive: true });
  const taps = [];
  addEventListener('pointerdown', e => { taps.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (taps.length > 4) taps.shift(); }, { passive: true });
  let lastScroll = scrollY, scrollV = 0;
  // screen point to a point on the plane z, in world space
  const ray3 = new V3();
  const onPlane = (x, y, z, out) => { ray3.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).sub(cam.position).normalize(); return out.copy(cam.position).addScaledVector(ray3, (z - CZ) / ray3.z); };

  const sp = new V3(), wp = new V3();
  const toPx = v => { sp.copy(v).project(cam); return [(sp.x + 1) / 2 * W, (1 - sp.y) / 2 * H]; };
  // how close a point is to the pointer on screen: null when far
  const near = (v, R) => {
    const [x, y] = toPx(v), dx = x - ptr.x, dy = y - ptr.y, d = Math.hypot(dx, dy);
    return d > R ? null : { dx: dx / (d || 1), dy: dy / (d || 1), f: 1 - d / R };
  };
  const dummy = new THREE.Object3D();
  const fade = []; // [material, full opacity, theme]
  function mat(theme, opts, full = 1) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ transparent: true, opacity: 0 }, opts));
    fade.push([m, full, theme]); return m;
  }
  function basic(theme, opts, full = 1) {
    const m = new THREE.MeshBasicMaterial(Object.assign({ transparent: true, opacity: 0 }, opts));
    fade.push([m, full, theme]); return m;
  }
  function lineMat(theme, opts, full = 1) {
    const m = new THREE.LineDashedMaterial(Object.assign({ transparent: true, opacity: 0 }, opts));
    fade.push([m, full, theme]); return m;
  }
  const centred = g => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new V3()); g.translate(-c.x, -c.y, -c.z); return g; };
  const extrude = (shape, depth, bevel = .04) => centred(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 14 }));
  const poly = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
  const colorize = (mesh, cols) => { const c = new THREE.Color(); for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, c.set(pick(cols))); mesh.instanceColor.needsUpdate = true; };

  // particles that drift through a section; each knows how to wrap round inside it
  function swarm(n, z0, z1) {
    return Array.from({ length: n }, () => ({
      x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(z0, z1), s: rnd(.7, 1.3), ph: rnd(0, 6.28), ph2: rnd(0, 6.28),
      v: rnd(.7, 1.3), vx: 0, vy: 0, rx: rnd(0, 6.28), ry: rnd(0, 6.28), rz: rnd(0, 6.28),
      wx: rnd(-1, 1), wy: rnd(-1, 1), wz: rnd(-1, 1), spin: 0,
    }));
  }
  // local x, y (world units at that depth) of a swarm member that wraps around the section
  const ext = (c, z) => [hw(z) * 1.08, c.half * (CZ - z) / CZ + 2.5];
  const edge = y => smooth(-1, -.84, y) * (1 - smooth(.84, 1, y));

  const T = {};

  /* ---------- On Instagram: hearts float up like reactions on a reel ---------- */
  T.screen = (() => {
    const th = 'screen', s = new THREE.Shape();
    s.moveTo(0, -.5); s.bezierCurveTo(-.16, -.36, -.56, -.1, -.56, .18); s.bezierCurveTo(-.56, .46, -.3, .6, -.15, .56);
    s.bezierCurveTo(-.05, .54, 0, .46, 0, .4); s.bezierCurveTo(0, .46, .05, .54, .15, .56); s.bezierCurveTo(.3, .6, .56, .46, .56, .18);
    s.bezierCurveTo(.56, -.1, .16, -.36, 0, -.5);
    const geo = extrude(s, .16, .06), cols = ['#E4405F', '#F56A79', '#C13584', '#F77737'];
    const make = (n, z0, z1, sc, scene) => {
      const m = new THREE.InstancedMesh(geo, mat(th, { roughness: .35, metalness: .05 }, .95), n); colorize(m, cols); scene.add(m);
      return { m, P: swarm(n, z0, z1), sc };
    };
    const sets = [make(N(40), -12, 3, .55, back), ...(lite ? [] : [make(7, 10, 15, .5, front)])];
    return {
      accent: '#C8577A', groups: sets.map(S => S.m),
      update(c) {
        for (const S of sets) S.P.forEach((q, i) => {
          const [ex, ey] = ext(c, q.z);
          q.y += q.v * .9 * c.dt / ey; q.x += Math.sin(c.t * .9 + q.ph) * .25 * c.dt / ex;
          if (q.y > 1) { q.y = -1; q.x = rnd(-1, 1); }
          wp.set(q.x * ex, q.y * ey + c.gy, q.z);
          const hit = near(wp, 150); if (hit) { q.vx += hit.dx * hit.f * 6 * c.dt; q.spin += hit.f * 4 * c.dt; }
          q.x += q.vx * c.dt / ex; q.vx *= Math.pow(.2, c.dt); q.spin *= Math.pow(.3, c.dt);
          const life = smooth(-1, -.8, q.y) * (1 - smooth(.7, 1, q.y));
          dummy.position.set(q.x * ex, q.y * ey, q.z);
          dummy.rotation.set(0, Math.sin(c.t * 1.2 + q.ph2) * .45 + q.spin, Math.sin(c.t * .8 + q.ph) * .2);
          dummy.scale.setScalar(S.sc * q.s * (.3 + .7 * life) * c.sk);
          dummy.updateMatrix(); S.m.setMatrixAt(i, dummy.matrix);
        });
        sets.forEach(S => S.m.instanceMatrix.needsUpdate = true);
      },
    };
  })();

  /* ---------- Code2Create: cherry petals drifting down, paper lanterns overhead ---------- */
  T.c2c = (() => {
    const th = 'c2c', s = new THREE.Shape();
    s.moveTo(0, 0); s.bezierCurveTo(.34, .14, .46, .6, .2, .96); s.lineTo(0, .86); s.lineTo(-.2, .96); s.bezierCurveTo(-.46, .6, -.34, .14, 0, 0);
    const geo = new THREE.ShapeGeometry(s, 10); const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, .28 * pos.getY(i) ** 2 - .12 * Math.abs(pos.getX(i)));
    geo.computeVertexNormals(); centred(geo);
    const cols = ['#F7C1D3', '#F2A9C4', '#E38AAB', '#F9D7E2'];
    const make = (n, z0, z1, sc, scene) => {
      const m = new THREE.InstancedMesh(geo, mat(th, { roughness: .55, side: THREE.DoubleSide }, .96), n); colorize(m, cols); scene.add(m);
      return { m, P: swarm(n, z0, z1), sc };
    };
    const sets = [make(N(190), -14, 4, .85, back), ...(lite ? [] : [make(22, 9, 15, .9, front)])];
    // lanterns: warm paper, dark caps, hanging from the top of the section on strings
    const paper = mat(th, { color: 0xF06A3B, emissive: 0xFF7A3D, emissiveIntensity: .55, roughness: .8 }), cap = mat(th, { color: 0x2A1A12, roughness: .6 });
    const string = basic(th, { color: 0x3a2a22 }, .7);
    const body = new THREE.LatheGeometry([[.0, -.62], [.42, -.55], [.58, -.2], [.6, .1], [.5, .45], [.0, .55]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
    const lanterns = [-.82, -.55, -.12, .5, .78, .3].map((x, i) => {
      const g = new THREE.Group(), z = [-9, -5, -11, -6, -3, -12][i];
      const len = rnd(1.6, 4.2);
      const b = new THREE.Mesh(body, paper); b.position.y = -len - .6;
      const c1 = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .12, 16), cap); c1.position.y = -len + .02;
      const c2 = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .1, 16), cap); c2.position.y = -len - 1.2;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, len + 6, 4), string); st.position.y = (6 - len) / 2;
      g.add(b, c1, c2, st); g.userData = { x, z, ph: rnd(0, 6.28), push: 0, pv: 0 }; back.add(g);
      return g;
    });
    const NS = lite ? 220 : 460, SZ = -18, starSets = [0, 1].map(j => {
      const g = new THREE.BufferGeometry(), a = new Float32Array(NS * 3), uv = Array.from({ length: NS }, () => [rnd(-1, 1), rnd(-1, 1)]);
      g.setAttribute('position', new THREE.BufferAttribute(a, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: j ? 3.6 : 2.3, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, color: 0xffffff }));
      back.add(pts); return { pts, uv, a, ph: j * Math.PI };
    });
    // shooting stars: a bright streak crosses the sky every few seconds
    const streakGeo = new THREE.PlaneGeometry(1, 1); streakGeo.translate(-.5, 0, 0);
    const shoot = Array.from({ length: 2 }, () => { const m = new THREE.Mesh(streakGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); back.add(m); m.userData = { age: 9, life: 1, wait: rnd(.5, 2.5) }; return m; });
    return {
      accent: '#D7799B', groups: [...sets.map(S => S.m), ...lanterns, ...starSets.map(S => S.pts), ...shoot],
      update(c) {
        const ex = hw(SZ) * 1.05, ey = c.half * (CZ - SZ) / CZ + 2;
        starSets.forEach(S => {
          S.uv.forEach(([u, v], i) => { S.a[i * 3] = u * ex; S.a[i * 3 + 1] = v * ey; S.a[i * 3 + 2] = SZ; });
          S.pts.geometry.attributes.position.needsUpdate = true;
          S.pts.material.color.set(darkNow ? 0xffffff : 0x9C3762);
          S.pts.material.opacity = c.w * (darkNow ? 1 : .7) * (.35 + .65 * Math.max(0, Math.sin(c.t * 1.6 + S.ph)));
        });
        shoot.forEach(m => {
          const u = m.userData, dt = c.dt;
          if (u.age >= u.life) { u.wait -= dt; m.material.opacity = 0; if (u.wait <= 0 && dt > 0) { u.age = 0; u.life = rnd(.7, 1.1); u.wait = rnd(2.5, 5); u.x = rnd(-.7, .9) * ex; u.y = rnd(.2, .95) * ey; u.a = rnd(-2.75, -2.45); u.len = rnd(3.5, 6) * c.sk; } return; }
          u.age += dt; const e = u.age / u.life, d = e * 14 * c.sk;
          m.position.set(u.x + Math.cos(u.a) * d, u.y + Math.sin(u.a) * d, SZ + 1); m.rotation.z = u.a;
          m.scale.set(u.len * Math.min(1, e * 4), .07 * c.sk, 1);
          m.material.color.set(darkNow ? 0xffffff : 0x9C3762);
          m.material.opacity = c.w * Math.sin(Math.min(1, e) * Math.PI) * (darkNow ? 1 : .75);
        });
        const wind = Math.sin(c.t * .3) * .35;
        for (const S of sets) S.P.forEach((q, i) => {
          const [ex, ey] = ext(c, q.z);
          q.y -= q.v * (.75 + c.scroll * .02) * c.dt / ey;
          q.x += (Math.sin(c.t * .7 + q.ph) * .5 + wind + q.vx) * c.dt / ex;
          if (q.y < -1) { q.y = 1; q.x = rnd(-1, 1); }
          if (q.x > 1) q.x -= 2; else if (q.x < -1) q.x += 2;
          wp.set(q.x * ex, q.y * ey + c.gy, q.z);
          const hit = near(wp, 170);
          if (hit) { q.vx += (hit.dx * 3 + ptr.vx * .25) * hit.f * c.dt * 4; q.y -= ptr.vy * .02 * hit.f * c.dt; q.spin += hit.f * 6 * c.dt; }
          q.vx *= Math.pow(.25, c.dt); q.spin *= Math.pow(.4, c.dt);
          q.rx += (q.wx * 1.4 + q.spin) * c.dt; q.ry += q.wy * 1.1 * c.dt; q.rz += q.wz * .8 * c.dt;
          dummy.position.set(q.x * ex, q.y * ey, q.z); dummy.rotation.set(q.rx, q.ry, q.rz);
          dummy.scale.setScalar(S.sc * q.s * edge(q.y) * c.sk); dummy.updateMatrix(); S.m.setMatrixAt(i, dummy.matrix);
        });
        sets.forEach(S => S.m.instanceMatrix.needsUpdate = true);
        lanterns.forEach(g => {
          const u = g.userData; g.position.set(u.x * hw(u.z), c.half * (CZ - u.z) / CZ + 1.5, u.z);
          wp.set(g.position.x, g.position.y - 3 + c.gy, u.z);
          const hit = near(wp, 200);
          const dt = Math.min(c.dt, 1 / 30);
          if (hit) u.pv += clamp(ptr.vx * .004, -.4, .4) * hit.f * dt * 6;
          u.pv += (-u.push * 5 - u.pv * 2.6) * dt; u.push = clamp(u.push + u.pv * dt, -.22, .22);
          g.rotation.z = Math.sin(c.t * .5 + u.ph) * .04 + u.push;
          g.scale.setScalar(.9 * c.sk);
        });
      },
    };
  })();

  /* ---------- z0d1ak: deep water, bubbles rising, small fish that dart away from the pointer ---------- */
  T.zod = (() => {
    const th = 'zod';
    const bub = new THREE.SphereGeometry(.13, 14, 10);
    const bm = mat(th, { color: 0xD8F3FF, roughness: .05, metalness: .35, envMapIntensity: 1.6 }, .55);
    const bsets = [[N(110), -14, 4, 1, back], ...(lite ? [] : [[16, 9, 15, 2.2, front]])].map(([n, z0, z1, sc, scene]) => {
      const m = new THREE.InstancedMesh(bub, bm, n); scene.add(m); return { m, P: swarm(n, z0, z1), sc };
    });
    const f = new THREE.Shape();
    f.moveTo(.9, 0); f.bezierCurveTo(.72, .32, .12, .4, -.34, .12); f.lineTo(-.76, .36); f.lineTo(-.6, 0); f.lineTo(-.76, -.36); f.lineTo(-.34, -.12); f.bezierCurveTo(.12, -.4, .72, -.32, .9, 0);
    const fishGeo = extrude(f, .14, .05);
    const NF = lite ? 24 : 42, fm = new THREE.InstancedMesh(fishGeo, mat(th, { roughness: .45, metalness: .15, side: THREE.DoubleSide }, .95), NF);
    colorize(fm, ['#005A7D', '#2395C7', '#87C9E7', '#D6D1C6', '#002654']); back.add(fm);
    // three schools, each with its own lane, depth and direction
    const schools = [[-.45, -8, 1], [.25, -4, -1], [.6, -11, 1]].map(([y, z, dir]) => ({ y, z, dir, x: rnd(-1, 1), sp: rnd(.05, .09) }));
    const fish = Array.from({ length: NF }, (_, i) => ({ sc: schools[i % 3], ox: rnd(-2.6, 2.6), oy: rnd(-1.1, 1.1), oz: rnd(-1.5, 1.5), s: rnd(.45, .8), ph: rnd(0, 6.28), fx: 0, fy: 0 }));
    // a tap lets out a burst of bubbles that rush up and away, and the fish nearby scatter; a moving pointer leaves a bubble trail
    const RZ = -3, NB = lite ? 60 : 110, burstM = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 14, 10), new THREE.MeshStandardMaterial({ color: 0xE6F7FF, roughness: .05, metalness: .3, envMapIntensity: 1.8, transparent: true, opacity: 0, depthWrite: false }), NB);
    back.add(burstM);
    const B = Array.from({ length: NB }, () => ({ age: 9, life: 1, p: new V3(), v: new V3(), s: 1 }));
    let bi = 0, trail = 0;
    const tapW = new V3(), scare = [];
    const burst = (x, y, c, n, strong) => {
      onPlane(x, y, RZ, tapW); tapW.y -= c.gy;
      for (let j = 0; j < n; j++) {
        const b = B[bi++ % NB], a = rnd(0, 6.28), sp = strong ? rnd(2.5, 7) : rnd(.4, 1.4);
        b.p.copy(tapW).add(new V3(rnd(-.2, .2), rnd(-.2, .2), rnd(-.4, .4)));
        b.v.set(Math.cos(a) * sp, Math.sin(a) * sp * .7 + (strong ? 2.2 : .9), rnd(-.6, .6));
        b.age = 0; b.life = strong ? rnd(1.4, 2.4) : rnd(.9, 1.5); b.s = strong ? rnd(.7, 2.1) : rnd(.45, .9);
      }
      if (strong) scare.push({ x, y, t: 0 });
    };
    return {
      accent: '#2C8DBE', groups: [...bsets.map(S => S.m), fm, burstM],
      update(c) {
        const top = (H / 2) - (c.gy / (2 * hh(0))) * H - c.half / k, bot = top + 2 * c.half / k;
        const now = performance.now();
        while (taps.length) { const p = taps.shift(); if (now - p.t < 500 && p.y > top && p.y < bot && p.y > 60) burst(p.x, p.y, c, lite ? 16 : 26, true); }
        trail -= c.dt;
        if (ptr.x > -9000 && Math.hypot(ptr.vx, ptr.vy) > 4 && trail <= 0 && ptr.y > top && ptr.y < bot) { burst(ptr.x, ptr.y, c, 2, false); trail = .05; }
        const dt = Math.min(c.dt, 1 / 30);
        B.forEach((b, i) => {
          if (b.age < b.life) {
            b.age += dt; b.v.multiplyScalar(Math.pow(.25, dt)); b.v.y += 3.2 * dt; b.v.x += Math.sin(b.age * 9 + i) * .8 * dt;
            b.p.addScaledVector(b.v, dt);
          }
          const e = b.age / b.life, sc = b.age < b.life ? b.s * c.sk * Math.min(1, b.age * 8) * (1 - Math.pow(e, 3)) : 0;
          dummy.position.copy(b.p); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(sc); dummy.updateMatrix(); burstM.setMatrixAt(i, dummy.matrix);
        });
        burstM.instanceMatrix.needsUpdate = true; burstM.material.opacity = .85 * c.w;
        scare.forEach(sq => sq.t += dt); while (scare.length && scare[0].t > .6) scare.shift();
        for (const S of bsets) S.P.forEach((q, i) => {
          const [ex, ey] = ext(c, q.z);
          q.y += q.v * 1.1 * c.dt / ey; q.x += Math.sin(c.t * 2 + q.ph) * .18 * c.dt / ex;
          if (q.y > 1) { q.y = -1; q.x = rnd(-1, 1); }
          wp.set(q.x * ex, q.y * ey + c.gy, q.z);
          const hit = near(wp, 120); if (hit) q.vx += hit.dx * hit.f * 8 * c.dt;
          q.x += q.vx * c.dt / ex; q.vx *= Math.pow(.15, c.dt);
          dummy.position.set(q.x * ex, q.y * ey, q.z); dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(S.sc * q.s * (1 + Math.sin(c.t * 3 + q.ph) * .06) * edge(q.y) * c.sk); dummy.updateMatrix(); S.m.setMatrixAt(i, dummy.matrix);
        });
        bsets.forEach(S => S.m.instanceMatrix.needsUpdate = true);
        schools.forEach(s => { s.x += s.dir * s.sp * c.dt; if (s.x > 1.35) s.x = -1.35; if (s.x < -1.35) s.x = 1.35; });
        fish.forEach((q, i) => {
          const s = q.sc, ex = hw(s.z + q.oz), ey = c.half * (CZ - s.z) / CZ;
          const x = s.x * ex + q.ox + Math.sin(c.t * .5 + q.ph) * .4, y = s.y * ey + q.oy + Math.sin(c.t * 1.3 + q.ph) * .15;
          wp.set(x + q.fx, y + q.fy + c.gy, s.z + q.oz);
          const hit = near(wp, 160); if (hit) { q.fx += hit.dx * hit.f * 9 * c.dt; q.fy -= hit.dy * hit.f * 9 * c.dt; }
          if (scare.length) { const [px, py] = toPx(wp); scare.forEach(sq => { const dx = px - sq.x, dy = py - sq.y, d = Math.hypot(dx, dy); if (d < 320) { const f = (1 - d / 320) * (1 - sq.t / .6) * 60 * c.dt; q.fx += dx / (d || 1) * f; q.fy -= dy / (d || 1) * f; } }); }
          q.fx *= Math.pow(.5, c.dt); q.fy *= Math.pow(.5, c.dt);
          dummy.position.set(x + q.fx, y + q.fy, s.z + q.oz);
          dummy.rotation.set(0, Math.sin(c.t * 7 + q.ph) * .14, Math.sin(c.t * 1.3 + q.ph) * .08 * s.dir);
          const fs = q.s * c.sk; dummy.scale.set(fs * s.dir, fs, fs); dummy.updateMatrix(); fm.setMatrixAt(i, dummy.matrix);
        });
        fm.instanceMatrix.needsUpdate = true;
      },
    };
  })();

  /* ---------- OCS landing: a board game, with dice, houses and hotels, and a track of property tiles ---------- */
  T.ocs = (() => {
    const th = 'ocs';
    const ivory = mat(th, { color: 0xF4EFE6, roughness: .35 }), pipM = mat(th, { color: 0x1d1d1f, roughness: .5 });
    const dieGeo = new RoundedBoxGeometry(1, 1, 1, 3, .16), pipGeo = new THREE.SphereGeometry(.085, 12, 8);
    const o = .25, FACES = [[1, [[0, 0]]], [6, [[-o, -o], [-o, 0], [-o, o], [o, -o], [o, 0], [o, o]]], [3, [[-o, -o], [0, 0], [o, o]]], [4, [[-o, -o], [o, -o], [-o, o], [o, o]]], [2, [[-o, -o], [o, o]]], [5, [[-o, -o], [o, -o], [0, 0], [-o, o], [o, o]]]];
    const N = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
    const pipM4 = [];
    FACES.forEach(([, pts], f) => {
      const n = new V3(...N[f]), u = Math.abs(n.y) > .5 ? new V3(1, 0, 0) : new V3(0, 1, 0), v = new V3().crossVectors(n, u);
      pts.forEach(([a, b]) => { const p = n.clone().multiplyScalar(.485).addScaledVector(u, a).addScaledVector(v, b); dummy.position.copy(p); dummy.lookAt(p.clone().add(n)); dummy.scale.set(1, 1, .45); dummy.updateMatrix(); pipM4.push(dummy.matrix.clone()); });
    });
    const dice = Array.from({ length: 7 }, (_, i) => {
      const g = new THREE.Group(), body = new THREE.Mesh(dieGeo, ivory), pips = new THREE.InstancedMesh(pipGeo, pipM, pipM4.length);
      pipM4.forEach((m, j) => pips.setMatrixAt(j, m)); g.add(body, pips); back.add(g);
      g.userData = { x: [-.86, .84, -.6, .62, -.92, .9, .1][i], y: [.62, .7, -.15, .05, -.62, -.5, .88][i], z: rnd(-10, 1), s: rnd(.75, 1.25), ph: rnd(0, 6.28), w: new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), sp: rnd(.25, .5), kick: 0 };
      g.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6));
      return g;
    });
    const house = extrude(poly([[-.3, 0], [.3, 0], [.3, .36], [0, .62], [-.3, .36]]), .42, .03);
    const hotel = extrude(poly([[-.58, 0], [.58, 0], [.58, .42], [0, .72], [-.58, .42]]), .5, .03);
    const hm = new THREE.InstancedMesh(house, mat(th, { color: 0x2F9E54, roughness: .4 }), 12), tm = new THREE.InstancedMesh(hotel, mat(th, { color: 0xC8352E, roughness: .4 }), 5);
    back.add(hm, tm);
    const pieces = [...Array.from({ length: 12 }, () => ({ m: hm })), ...Array.from({ length: 5 }, () => ({ m: tm }))].map((q, i) => Object.assign(q, { i: q.m === hm ? i : i - 12, x: rnd(-1, 1), y: rnd(-.9, .9), z: rnd(-12, 2), s: rnd(.8, 1.4), ph: rnd(0, 6.28), rx: rnd(-.5, .5), ry: rnd(0, 6.28), w: rnd(-.6, .6), kick: 0 }));
    return {
      accent: '#6E8F55', groups: [...dice, hm, tm],
      update(c) {
        dice.forEach(g => {
          const u = g.userData, ey = c.half * (CZ - u.z) / CZ;
          g.position.set(u.x * hw(u.z), u.y * ey + Math.sin(c.t * .6 + u.ph) * .35, u.z);
          wp.copy(g.position); wp.y += c.gy;
          const hit = near(wp, 170); if (hit) u.kick += hit.f * 9 * c.dt;
          u.kick = Math.min(u.kick + Math.abs(c.scroll) * .004, 14) * Math.pow(.35, c.dt);
          g.rotateOnAxis(u.w, (u.sp + u.kick) * c.dt);
          g.scale.setScalar(u.s * c.sk);
        });
        pieces.forEach(q => {
          const ey = c.half * (CZ - q.z) / CZ;
          wp.set(q.x * hw(q.z), q.y * ey + Math.sin(c.t * .5 + q.ph) * .3 + c.gy, q.z);
          const hit = near(wp, 150); if (hit) q.kick += hit.f * 7 * c.dt;
          q.kick *= Math.pow(.3, c.dt); q.ry += (q.w + q.kick) * c.dt;
          dummy.position.set(wp.x, wp.y - c.gy, q.z); dummy.rotation.set(q.rx + Math.sin(c.t * .4 + q.ph) * .25, q.ry, Math.sin(c.t * .5 + q.ph) * .15);
          dummy.scale.setScalar(q.s * c.sk); dummy.updateMatrix(); q.m.setMatrixAt(q.i, dummy.matrix);
        });
        hm.instanceMatrix.needsUpdate = tm.instanceMatrix.needsUpdate = true;
      },
    };
  })();

  /* ---------- the opening: a sheet of silk behind the turntable, rippling on its own and pushed by the pointer ---------- */
  T.top = (() => {
    const th = 'top', SX = lite ? 44 : 96, SY = lite ? 28 : 58, Z = -9;
    const geo = new THREE.PlaneGeometry(1, 1, SX, SY), base = Float32Array.from(geo.attributes.position.array);
    const m = new THREE.MeshPhysicalMaterial({ color: 0xD8D0E8, roughness: .42, metalness: 0, sheen: 1, sheenRoughness: .3, sheenColor: 0xffffff, clearcoat: .25, clearcoatRoughness: .5, side: THREE.DoubleSide, transparent: true, opacity: 0 });
    fade.push([m, 1, th]);
    const cloth = new THREE.Mesh(geo, m); cloth.rotation.x = -.18; back.add(cloth);
    const inv = new THREE.Matrix4(), hitP = new V3(), pv = { x: 0, y: 0, a: 0 };
    let nt = 0;
    return {
      accent: null, groups: [cloth],
      theme(d) { m.color.set(d ? 0x3B3552 : 0xD8D0E8); m.sheenColor.set(d ? 0x9C8FC6 : 0xffffff); },
      update(c) {
        const w = hw(Z) * 2.5, h = (c.half * (CZ - Z) / CZ) * 2.4;
        cloth.position.set(0, 0, Z); cloth.scale.set(w, h, 1); cloth.updateMatrixWorld();
        // where the pointer sits on the silk, in the cloth's own units
        if (ptr.x > -9000) { onPlane(ptr.x, ptr.y, Z, hitP); inv.copy(cloth.matrixWorld).invert(); hitP.applyMatrix4(inv); const sp = Math.min(1, Math.hypot(ptr.vx, ptr.vy) / 25); pv.x += (hitP.x - pv.x) * .2; pv.y += (hitP.y - pv.y) * .2; pv.a = Math.max(pv.a * Math.pow(.3, c.dt), sp); }
        else pv.a *= Math.pow(.3, c.dt);
        nt -= c.dt; if (nt > 0 && lite) return; nt = lite ? 1 / 30 : 0;
        const a = geo.attributes.position, arr = a.array, t = c.t;
        for (let i = 0; i < a.count; i++) {
          const x = base[i * 3], y = base[i * 3 + 1];
          // long soft folds that travel slowly across, plus a bulge where the pointer moves
          let z = Math.sin(x * 7 + t * .7 + Math.sin(y * 3 + t * .3) * 1.4) * .045 + Math.sin((x + y) * 11 - t * 1.1) * .018 + Math.sin(y * 9 + t * .5) * .02;
          const dx = (x - pv.x) * 1.8, dy = y - pv.y, d2 = dx * dx + dy * dy;
          z += Math.exp(-d2 / .012) * .09 * pv.a + Math.exp(-d2 / .04) * Math.sin(Math.sqrt(d2) * 60 - t * 9) * .012 * pv.a;
          arr[i * 3 + 2] = z * 7;
        }
        a.needsUpdate = true; geo.computeVertexNormals();
      },
    };
  })();

  /* ---------- between the two OCS sections: a strip of property tiles in its own band, sliding left ---------- */
  T.strip = (() => {
    const th = 'strip', NT = 64;
    const tileGeo = new THREE.BoxGeometry(1.5, .08, 1.9), bandGeo = new THREE.BoxGeometry(1.5, .1, .44);
    const tiles = new THREE.InstancedMesh(tileGeo, mat(th, { color: 0xEDE7D6, roughness: .7 }), NT), bands = new THREE.InstancedMesh(bandGeo, mat(th, { roughness: .6 }), NT);
    const BAND = ['#8B5A3C', '#9FD4EA', '#D6458E', '#F19A2E', '#D8342B', '#F2D43B', '#2E9A57', '#1F4FA0'], col = new THREE.Color();
    for (let i = 0; i < NT; i++) bands.setColorAt(i, col.set(BAND[Math.floor(i / 3) % BAND.length]));
    bands.instanceColor.needsUpdate = true;
    const track = new THREE.Group(); track.add(tiles, bands); track.rotation.x = 1.12; back.add(track);
    let off = 0;
    return {
      accent: null, groups: [track],
      update(c) {
        // sized to the band on the page, so the tiles never reach the text above or below it
        const S = (2 * c.half * .7) / 1.75, step = 1.6 * S, n = Math.min(NT, Math.ceil(2 * hw(0) / step) + 4), span = n * step;
        off = (off + c.dt * .35 * S + Math.max(0, c.scroll) * .002 * S) % span;
        track.position.set(0, 0, 0);
        tiles.count = bands.count = n;
        for (let i = 0; i < n; i++) {
          const x = ((i * step - off) % span + span) % span - span / 2;
          dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(S);
          dummy.position.set(x, 0, 0); dummy.updateMatrix(); tiles.setMatrixAt(i, dummy.matrix);
          dummy.position.set(x, .02 * S, -.73 * S); dummy.updateMatrix(); bands.setMatrixAt(i, dummy.matrix);
        }
        tiles.instanceMatrix.needsUpdate = bands.instanceMatrix.needsUpdate = true;
      },
    };
  })();

  /* ---------- OCS Design: the seven tangram pieces come together into a square as you scroll, then let go ---------- */
  T.ocsd = (() => {
    const th = 'ocsd';
    // the classic square, side 4, split into its seven pieces
    const P = [
      [[0, 0], [0, 4], [2, 2]], [[0, 4], [4, 4], [2, 2]], [[2, 0], [4, 0], [4, 2]],
      [[2, 2], [3, 1], [4, 2], [3, 3]], [[4, 2], [4, 4], [3, 3]], [[1, 1], [3, 1], [2, 2]], [[0, 0], [2, 0], [3, 1], [1, 1]],
    ];
    const COL = ['#FF793E', '#F0A3C2', '#5AA635', '#FFD82E', '#F0A3C2', '#5AA635', '#FF793E'];
    const pieces = P.map((pts, i) => {
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      const geo = new THREE.ExtrudeGeometry(poly(pts.map(([x, y]) => [x - cx, y - cy])), { depth: .3, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 2 });
      geo.translate(0, 0, -.15);
      const m = new THREE.Mesh(geo, mat(th, { color: COL[i], roughness: .45 })); back.add(m);
      m.userData = { home: new V3(cx - 2, cy - 2, 0), sx: rnd(-1, 1), sy: rnd(-1, 1), sz: rnd(-3, 3), q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-1.2, 1.2), rnd(-1.2, 1.2), rnd(0, 6.28))), ph: rnd(0, 6.28) };
      return { m, geo, i };
    });
    // a few loose sets drifting further back
    const small = Array.from({ length: lite ? 9 : 21 }, (_, i) => {
      const src = pieces[i % 7], m = new THREE.Mesh(src.geo, src.m.material); back.add(m);
      m.userData = { x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(-14, -4), s: rnd(.22, .4), w: new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), sp: rnd(.15, .35), ph: rnd(0, 6.28), kick: 0 };
      m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6));
      return m;
    });
    const q1 = new THREE.Quaternion(), qz = new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), -.12);
    return {
      accent: '#E8743F', groups: [...pieces.map(p => p.m), ...small],
      update(c) {
        // the finished square stays small and sits up behind the screens, so the screens stay in front
        const Z = -7, dz = (CZ - Z) / CZ, S = clamp(Math.min(c.stage.h, c.stage.w) * dz / 4 * (lite ? .34 : .4), .3, 3);
        const side = c.stage.x < 0 ? -1 : 1;
        const cx = (c.stage.x + (lite ? 0 : side * c.stage.w * .3)) * dz, cy = (c.stage.y + c.stage.h * (lite ? .3 : .24)) * dz;
        const e = smooth(.12, .42, c.p) * (1 - smooth(.74, .96, c.p));
        pieces.forEach(({ m, i }) => {
          const u = m.userData, ei = clamp(e * 1.45 - i * .065);
          const scatter = new V3(cx + u.sx * hw(Z) * .9 + Math.sin(c.t * .25 + u.ph) * .6, cy + u.sy * c.half * .8 + Math.cos(c.t * .3 + u.ph) * .5, Z + u.sz);
          const home = u.home.clone().applyQuaternion(qz).multiplyScalar(S).add(new V3(cx, cy, Z));
          m.position.lerpVectors(scatter, home, ei);
          wp.copy(m.position); wp.y += c.gy;
          const hit = near(wp, 180); if (hit) m.position.z += hit.f * 1.2;
          q1.copy(u.q0).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(c.t * .3 + u.ph) * .3, Math.cos(c.t * .25 + u.ph) * .3, 0)));
          m.quaternion.slerpQuaternions(q1, qz, ei); m.scale.setScalar(S);
        });
        small.forEach(m => {
          const u = m.userData, ey = c.half * (CZ - u.z) / CZ;
          m.position.set(u.x * hw(u.z) + Math.sin(c.t * .2 + u.ph) * .8, u.y * ey + Math.cos(c.t * .17 + u.ph) * .6, u.z);
          wp.copy(m.position); wp.y += c.gy; const hit = near(wp, 140); if (hit) u.kick += hit.f * 6 * c.dt;
          u.kick *= Math.pow(.3, c.dt); m.rotateOnAxis(u.w, (u.sp + u.kick) * c.dt); m.scale.setScalar(u.s * 2.2 * c.sk);
        });
      },
    };
  })();

  /* ---------- ACM Connect: stone engravings of an hourglass, a key, a ticket, a pocket watch and a snow globe, joined by a dashed line ---------- */
  T.acm = (() => {
    const th = 'acm';
    const stone = mat(th, { color: 0xC9C6B6, roughness: .88 }), dark = mat(th, { color: 0x6F6C62, roughness: .7 }), face = mat(th, { color: 0xEEEBDD, roughness: .9 });
    const glass = mat(th, { color: 0xEAF2F2, roughness: .05, metalness: .2, envMapIntensity: 1.4, depthWrite: false }, .28);
    const V2 = THREE.Vector2;
    // hourglass
    const hg = new THREE.Group();
    const bulb = new THREE.LatheGeometry([[0, -.95], [.46, -.88], [.5, -.6], [.12, -.06], [.1, 0], [.12, .06], [.5, .6], [.46, .88], [0, .95]].map(([x, y]) => new V2(x, y)), 28);
    hg.add(new THREE.Mesh(bulb, glass));
    [-1.02, 1.02].forEach(y => { const d = new THREE.Mesh(new THREE.CylinderGeometry(.66, .66, .12, 28), stone); d.position.y = y; hg.add(d); });
    for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2, 8), dark); const a = i * 2.094; p.position.set(Math.cos(a) * .56, 0, Math.sin(a) * .56); hg.add(p); }
    const sand = new THREE.Mesh(new THREE.ConeGeometry(.4, .38, 24), mat(th, { color: 0xB9A77F, roughness: 1 })); sand.position.y = -.7; hg.add(sand);
    // key
    const key = new THREE.Group();
    const bow = new THREE.Mesh(new THREE.TorusGeometry(.34, .09, 10, 28), stone); bow.position.x = -.9; key.add(bow);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.5, .13, .13), stone); shaft.position.x = .2; key.add(shaft);
    [[.75, .18], [.55, .13], [.92, .22]].forEach(([x, h]) => { const t = new THREE.Mesh(new THREE.BoxGeometry(.12, h, .13), stone); t.position.set(x, -.065 - h / 2, 0); key.add(t); });
    // ticket with notched sides
    const ts = new THREE.Shape(); ts.moveTo(-1, -.5); ts.lineTo(1, -.5); ts.lineTo(1, -.14); ts.absarc(1, 0, .14, -Math.PI / 2, Math.PI / 2, true); ts.lineTo(1, .5); ts.lineTo(-1, .5); ts.lineTo(-1, .14); ts.absarc(-1, 0, .14, Math.PI / 2, -Math.PI / 2, true); ts.closePath();
    const ticket = new THREE.Group(); ticket.add(new THREE.Mesh(extrude(ts, .05, .02), stone));
    const perf = new THREE.Mesh(new THREE.BoxGeometry(.02, .9, .1), dark); perf.position.x = .45; ticket.add(perf);
    // pocket watch, keeping the real time
    const watch = new THREE.Group();
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(.72, .72, .2, 40), stone); caseM.rotation.x = Math.PI / 2; watch.add(caseM);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(.62, 40), face); dial.position.z = .105; watch.add(dial);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.66, .05, 10, 40), dark); rim.position.z = .1; watch.add(rim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .18, 12), stone); crown.position.y = .82; watch.add(crown);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.17, .04, 8, 20), stone); ring.position.y = 1.03; watch.add(ring);
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.03, i % 3 ? .06 : .12, .01), dark); const a = i / 12 * Math.PI * 2; m.position.set(Math.sin(a) * .52, Math.cos(a) * .52, .11); m.rotation.z = -a; watch.add(m); }
    const hand = (len, wd) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(wd, len, .015), dark); m.position.y = len / 2 - .04; g.add(m); g.position.z = .12; watch.add(g); return g; };
    const hH = hand(.32, .05), mH = hand(.46, .035), sH = hand(.5, .015);
    // snow globe
    const globe = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.55, .7, .38, 32), dark); base.position.y = -.62; globe.add(base);
    const sph = new THREE.Mesh(new THREE.SphereGeometry(.68, 32, 20), glass); sph.position.y = .15; globe.add(sph);
    const tree = new THREE.Mesh(new THREE.ConeGeometry(.24, .6, 16), stone); tree.position.y = -.05; globe.add(tree);
    const flake = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.025, 0), face, 46); globe.add(flake);
    const snow = Array.from({ length: 46 }, () => ({ a: rnd(0, 6.28), r: rnd(0, .5), y: rnd(-.3, .7), v: rnd(.08, .2), sw: 0 }));
    const objs = [[hg, -.84, .62, -6], [key, .82, .48, -5], [ticket, -.8, -.18, -4], [watch, .86, -.42, -6], [globe, -.06, -.82, -7]].map(([g, x, y, z], i) => {
      g.userData = { x, y, z, ph: rnd(0, 6.28), shake: 0 }; g.scale.setScalar(1.45); back.add(g); return g;
    });
    // the dashed line that ties them together, drawn in as you scroll
    const NP = 260, lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
    const line = new THREE.Line(lineGeo, lineMat(th, { color: 0x555248, dashSize: .32, gapSize: .24 }, .8)); back.add(line);
    let flipT = 0;
    return {
      accent: '#8F8B7C', groups: [...objs, line],
      update(c) {
        objs.forEach(g => {
          const u = g.userData; g.position.set(u.x * hw(u.z), u.y * c.half * (CZ - u.z) / CZ + Math.sin(c.t * .5 + u.ph) * .15, u.z); g.scale.setScalar(1.45 * c.sk);
          wp.copy(g.position); wp.y += c.gy;
          const hit = near(wp, 180);
          const tx = hit ? -hit.dy * .35 * hit.f : 0, ty = hit ? hit.dx * .5 * hit.f : 0;
          g.rotation.x = lerp(g.rotation.x, tx + Math.sin(c.t * .3 + u.ph) * .08, .08);
          if (g !== hg) g.rotation.y = lerp(g.rotation.y, ty + Math.sin(c.t * .25 + u.ph) * .25, .08);
          if (g === globe && hit) u.shake = Math.min(1, u.shake + hit.f * 3 * c.dt);
          u.shake *= Math.pow(.5, c.dt);
        });
        // the hourglass turns over every few seconds
        flipT += c.dt; const cyc = flipT % 8, f = smooth(6.6, 7.8, cyc);
        hg.rotation.z = (Math.floor(flipT / 8) % 2) * Math.PI + f * Math.PI;
        
        const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
        sH.rotation.z = -Math.floor(s) / 60 * Math.PI * 2; mH.rotation.z = -m / 60 * Math.PI * 2; hH.rotation.z = -h / 12 * Math.PI * 2;
        const gu = globe.userData;
        snow.forEach((q, i) => {
          q.y -= q.v * c.dt * (1 - gu.shake * 2.2); q.a += (.2 + gu.shake * 4) * c.dt;
          if (q.y < -.35) q.y = .75; if (q.y > .8) q.y = -.3;
          const r = Math.min(q.r + gu.shake * .1, Math.sqrt(Math.max(0, .42 - (q.y - .15) ** 2)) * .9);
          dummy.position.set(Math.cos(q.a) * r, q.y, Math.sin(q.a) * r); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); flake.setMatrixAt(i, dummy.matrix);
        });
        flake.instanceMatrix.needsUpdate = true;
        // rebuild the path through the objects (they move with the window size), reveal it with the scroll
        const pts = [new V3(-hw(-6) * 1.1, c.half * 1.05, -6), ...objs.map(g => g.position.clone()), new V3(hw(-6) * 1.1, -c.half * 1.05, -6)];
        const curve = new THREE.CatmullRomCurve3([pts[0], pts[1], pts[3], pts[5], pts[4], pts[2], pts[6]], false, 'centripetal');
        const a = lineGeo.attributes.position;
        for (let i = 0; i < NP; i++) { curve.getPoint(i / (NP - 1), wp); a.setXYZ(i, wp.x, wp.y, wp.z); }
        a.needsUpdate = true; line.computeLineDistances();
        lineGeo.setDrawRange(0, Math.floor(NP * smooth(.05, .7, c.p)));
      },
    };
  })();

  /* ---------- DSP: the dark wireframe mesh from the event site, rippling under the pointer ---------- */
  T.dsp = (() => {
    const th = 'dsp';
    const geo = new THREE.PlaneGeometry(52, 30, lite ? 46 : 78, lite ? 26 : 44), wm = basic(th, { color: 0x334349, wireframe: true }, .42);
    const mesh = new THREE.Mesh(geo, wm); mesh.rotation.x = -1.12; back.add(mesh);
    const base = Float32Array.from(geo.attributes.position.array);
    const inv = new THREE.Matrix4(), ray = new THREE.Ray(), plane = new THREE.Plane(), hitP = new V3();
    return {
      accent: '#6F8197', groups: [mesh], mats: { wm },
      update(c) {
        mesh.position.set(0, -c.half * .35, -10);
        mesh.updateMatrixWorld();
        // where the pointer meets the mesh, in the mesh's own coordinates
        let px = 1e9, py = 1e9;
        if (ptr.x > -9000) {
          const nx = ptr.x / W * 2 - 1, ny = 1 - ptr.y / H * 2;
          ray.origin.copy(cam.position); ray.direction.set(nx, ny, .5).unproject(cam).sub(cam.position).normalize();
          const wq = mesh.getWorldQuaternion(new THREE.Quaternion()), wpos = mesh.getWorldPosition(new V3());
          plane.setFromNormalAndCoplanarPoint(new V3(0, 0, 1).applyQuaternion(wq), wpos);
          if (ray.intersectPlane(plane, hitP)) { inv.copy(mesh.matrixWorld).invert(); hitP.applyMatrix4(inv); px = hitP.x; py = hitP.y; }
        }
        const a = geo.attributes.position, arr = a.array, t = c.t;
        for (let i = 0; i < a.count; i++) {
          const x = base[i * 3], y = base[i * 3 + 1];
          let z = Math.sin(x * .32 + t * .5) * .55 + Math.cos(y * .38 + t * .35) * .55 + Math.sin((x + y) * .18 + t * .2) * .4;
          const d = Math.hypot(x - px, y - py); if (d < 9) z += Math.exp(-d * d / 10) * Math.sin(d * 1.6 - t * 4) * .9;
          arr[i * 3 + 2] = z;
        }
        a.needsUpdate = true;
      },
    };
  })();

  /* ---------- LOGS: loose pages drifting down like leaves, turning over when you pass ---------- */
  T.logs = (() => {
    const th = 'logs';
    const geo = new THREE.PlaneGeometry(1.2, 1.6, 10, 2), a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin((a.getX(i) / 1.2 + .5) * Math.PI) * .12 + a.getY(i) ** 2 * .05);
    geo.computeVertexNormals();
    const cols = ['#F4F1EA', '#EDE7DC', '#E4DED3', '#F8F6F1'];
    const make = (n, z0, z1, sc, scene) => {
      const m = new THREE.InstancedMesh(geo, mat(th, { roughness: .92, side: THREE.DoubleSide }), n); colorize(m, cols); scene.add(m);
      return { m, P: swarm(n, z0, z1), sc };
    };
    const sets = [make(N(26), -14, 2, 1, back), ...(lite ? [] : [make(4, 10, 14, 1.1, front)])];
    return {
      accent: '#8A7B73', groups: sets.map(S => S.m),
      update(c) {
        for (const S of sets) S.P.forEach((q, i) => {
          const [ex, ey] = ext(c, q.z);
          q.y -= q.v * .32 * c.dt / ey; q.x += (Math.sin(c.t * .35 + q.ph) * .4 + q.vx) * c.dt / ex;
          if (q.y < -1) { q.y = 1; q.x = rnd(-1, 1); }
          wp.set(q.x * ex, q.y * ey + c.gy, q.z);
          const hit = near(wp, 170); if (hit) { q.spin += hit.f * 5 * c.dt; q.vx += hit.dx * hit.f * 2 * c.dt; }
          q.spin *= Math.pow(.35, c.dt); q.vx *= Math.pow(.3, c.dt); q.ry += q.spin * c.dt;
          // pages sway and turn over, but come back to face you
          dummy.position.set(q.x * ex, q.y * ey, q.z);
          dummy.rotation.set(Math.sin(c.t * .7 + q.ph) * .45, Math.sin(c.t * .5 + q.ph2) * .6 + Math.sin(q.ry) * .9, Math.sin(c.t * .4 + q.ph) * .35);
          dummy.scale.setScalar(S.sc * q.s * edge(q.y) * c.sk); dummy.updateMatrix(); S.m.setMatrixAt(i, dummy.matrix);
        });
        sets.forEach(S => S.m.instanceMatrix.needsUpdate = true);
      },
    };
  })();

  /* ---------- tie each set to its section ---------- */
  const secs = Object.keys(T).map(id => ({ id, el: document.getElementById(id), stage: document.querySelector('#' + id + ' .stage'), th: T[id], w: 0, p: 0 })).filter(s => s.el);
  const allGroups = id => T[id].groups;
  Object.keys(T).forEach(id => allGroups(id).forEach(g => { g.userData.theme = id; g.visible = false; }));
  // each set lives in a holder that moves with its section, so deeper things drift slower than the page
  const holders = {};
  Object.keys(T).forEach(id => {
    const hb = new THREE.Group(), hf = new THREE.Group(); back.add(hb); front.add(hf);
    allGroups(id).forEach(g => { const inFront = g.parent === front; (inFront ? hf : hb).add(g); });
    holders[id] = [hb, hf];
  });
  const bgC = new THREE.Color(), acC = new THREE.Color(), outC = new THREE.Color();
  let tintStr = '', darkNow = false;
  function tint(root, baseHex) {
    outC.set(0, 0, 0); let tw = 0;
    bgC.set(baseHex);
    secs.forEach(s => { if (s.w > 0 && s.th.accent) { acC.set(s.th.accent); outC.r += lerp(bgC.r, acC.r, darkNow ? .2 : .17) * s.w; outC.g += lerp(bgC.g, acC.g, darkNow ? .2 : .17) * s.w; outC.b += lerp(bgC.b, acC.b, darkNow ? .2 : .17) * s.w; tw += s.w; } });
    if (tw < 1) { outC.r += bgC.r * (1 - tw); outC.g += bgC.g * (1 - tw); outC.b += bgC.b * (1 - tw); tw = 1; }
    outC.r /= tw; outC.g /= tw; outC.b /= tw;
    const str = '#' + outC.getHexString();
    if (str !== tintStr) { tintStr = str; root.style.setProperty('--tint', str); }
  }
  function weights(vh) {
    secs.forEach(s => {
      const r = s.el.getBoundingClientRect(); s.r = r;
      const vis = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
      s.w = smooth(0, Math.min(vh, r.height) * .55, vis);
      s.p = clamp((vh - r.top) / (vh + r.height));
    });
  }

  return {
    cam, back, front,
    theme(d) {
      darkNow = d;
      lights.forEach(([h, l]) => { h.intensity = d ? .35 : .9; l.intensity = d ? 1.7 : 1.5; });
      back.environmentIntensity = front.environmentIntensity = d ? .5 : 1;
      T.dsp.mats.wm.color.set(d ? 0x6F8197 : 0x334349);
      T.top.theme(d);
    },
    retint(root, baseHex) { weights(innerHeight); tint(root, baseHex); },
    frame(dt, t, w, h, root, baseHex) {
      if (w !== W || h !== H) { W = w; H = h; cam.aspect = W / H; cam.updateProjectionMatrix(); }
      k = 2 * hh(0) / H;
      const sv = scrollY - lastScroll; lastScroll = scrollY; scrollV = lerp(scrollV, sv / Math.max(dt, .001) / 60, .2);
      ptr.vx *= Math.pow(.05, dt); ptr.vy *= Math.pow(.05, dt);
      weights(H); tint(root, baseHex);
      const mdt = reduce ? 0 : dt;
      for (const s of secs) {
        const on = s.w > .002, [hb, hf] = holders[s.id];
        hb.visible = hf.visible = on;
        T[s.id].groups.forEach(g => { g.visible = on; });
        if (!on) continue;
        const r = s.r, gy = -((r.top + r.height / 2) / H - .5) * 2 * hh(0);
        hb.position.y = hf.position.y = gy;
        const sr = s.stage ? s.stage.getBoundingClientRect() : r;
        const c = {
          dt: mdt, t: reduce ? 0 : t, w: s.w, p: s.p, gy, half: r.height / 2 * k, scroll: reduce ? 0 : scrollV, sk: clamp(W / H / 1.3, .62, 1),
          stage: { x: ((sr.left + sr.width / 2) / W - .5) * 2 * hw(0), y: -((sr.top + sr.height / 2) - (r.top + r.height / 2)) * k, w: sr.width * k, h: sr.height * k },
        };
        T[s.id].update(c);
      }
      fade.forEach(([m, full, th]) => { const s = secs.find(x => x.id === th); m.opacity = full * (s ? s.w : 0); });
    },
  };
}
