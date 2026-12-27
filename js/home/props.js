/* The three project previews. Each is a small 3D object printed with the same dots as the hand.
   They are drawn about 1 unit tall around (0, 0) and scaled to fit by engine.js. */
window.INK_PROPS = (T, light, neg, frag) => {
  const rnd = s => { let a = s; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };
  const crisp = { value: 0 }; /* 0 = loose grains, 1 = clean dots */
  /* tone lifts (+) or sinks (-) a surface: high reads as the top ink, low leaves the second ink showing */
  const mat = tone => new T.ShaderMaterial({
    glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { uL: light, uNeg: neg, uCrisp: crisp, uTone: { value: tone } },
    vertexShader: `#ifdef USE_INSTANCING
        in float aT;
      #endif
      out float vT; out vec3 vN; out vec3 vW; out float vH; out float vD; out float vK; uniform float uCrisp;
      void main(){
        #ifdef USE_INSTANCING
          mat4 m=modelMatrix*instanceMatrix; vT=aT;
        #else
          mat4 m=modelMatrix; vT=0.;
        #endif
        vec4 w=m*vec4(position,1.); vW=w.xyz; vN=mat3(m)*normal; vec4 v=viewMatrix*w; vD=-v.z; vH=uCrisp; vK=-1.; gl_Position=projectionMatrix*v; }`,
    fragmentShader: frag.replace('line,1.);', 'max(line,smoothstep(.8,1.2,vT)),.5);').replace('uniform float uNeg;', 'uniform float uNeg,uTone; in float vT;').replace('sky*.42+.03,0.,1.)', 'sky*.42+.03+uTone+vT,0.,1.)')
  });
  const box = new T.BoxGeometry(1, 1, 1), M = new T.Object3D();
  const put = (mesh, i, x, y, z, sx, sy, sz, rx = 0, ry = 0) => { M.position.set(x, y, z); M.scale.set(sx, sy, sz); M.rotation.set(rx, ry, 0); M.updateMatrix(); mesh.setMatrixAt(i, M.matrix); };
  /* a set of blocks; each can be a touch lighter or darker than the rest */
  const blocks = (n, tone, vary = () => 0) => { const b = box.clone(); b.setAttribute('aT', new T.InstancedBufferAttribute(Float32Array.from({ length: n }, vary), 1)); const m = loose(new T.InstancedMesh(b, mat(tone), n)); m.instanceMatrix.setUsage(T.DynamicDrawUsage); return m; };
  const loose = o => { o.frustumCulled = false; return o; };

  /* game engine: a voxel house that gets a hole blown in it, then rebuilds */
  const house = (() => {
    const g = new T.Group(), spin = new T.Group(), c = 1 / 9.6, wall = [], roof = [], r = rnd(7), w = 7, d = 6, tall = 4; g.add(spin);
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) {
      for (let y = 0; y < tall; y++) if (x === 0 || z === 0 || x === w - 1 || z === d - 1) {
        const door = z === d - 1 && x === 1 && y < 2, pane = (z === d - 1 && (x === 3 || x === 5) && y === 2) || (x === w - 1 && z === 2 && y === 2);
        if (!door && !pane) wall.push([x, y, z]);
      }
    }
    for (let k = 0; k < 3; k++) for (let x = -1; x <= w; x++) for (let z = -1 + k; z <= d - k; z++) if (z === -1 + k || z === d - k || x === -1 || x === w) roof.push([x, tall + k, z]);
    for (let x = -1; x <= w; x++) for (const z of [2, 3]) roof.push([x, tall + 3, z]);
    /* a solid dark core, so doors, windows and the hole read as openings */
    const core = blocks(4, -2); g.children[0].add(core); const fill = (i, y, z0, z1, x0, x1, h) => put(core, i, 0, (y + (h - 1) / 2 - 3.4) * c, ((z0 + z1) / 2 - (d - 1) / 2) * c, (x1 - x0) * c, h * c, (z1 - z0) * c);
    fill(0, 0, .5, d - 1.5, .5, w - 1.5, tall); for (let k = 0; k < 3; k++) fill(k + 1, tall + k, -.5 + k, d - .5 - k, -.5, w - .5, 1);
    const hit = [w - .6, 4.2, d - .6], parts = [[wall, .16], [roof, -.3]].map(([list, tone]) => {
      const mesh = blocks(list.length, tone, () => (r() - .5) * .34); spin.add(mesh);
      return { mesh, bits: list.map(p => { const q = [p[0] - hit[0], p[1] - hit[1], p[2] - hit[2]], l = Math.hypot(...q), s = 3.2 + r() * 4.2; return { p, out: l < 3, v: [s * (.45 + r() * .75), 2 + r() * 6.5, -s * (.3 + r() * .45)], a: r() * 6, back: .1 + r() * .5 }; }) };
    });
    return { g, wide: 1.25, tick(t, still) {
      spin.rotation.set(.32, -.62 + (still ? 0 : Math.sin(t * .5) * .16), 0);
      const T0 = 4.6, k = still ? .42 : t % T0, boom = still ? .42 : k - .55; /* a beat of calm, then it goes */
      for (const { mesh, bits } of parts) {
        bits.forEach((b, i) => {
          let x = b.p[0], y = b.p[1], z = b.p[2], rx = 0, s = .92;
          if (b.out && boom > 0) {
            const home = Math.min(1, Math.max(0, (boom - 2.7 - b.back) / .6)), h = home * home * (3 - 2 * home), f = Math.min(boom, 1.5);
            const fx = x + b.v[0] * f, fy = Math.max(-.2, y + b.v[1] * f - 13 * f * f), fz = z + b.v[2] * f;
            x = fx + (x - fx) * h; y = fy + (y - fy) * h; z = fz + (z - fz) * h; rx = b.a * Math.min(boom, .9) * (1 - h);
          }
          put(mesh, i, (x - (w - 1) / 2) * c, (y - 3.4) * c, (z - (d - 1) / 2) * c, s * c, s * c, s * c, rx, rx * .7);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    } };
  })();

  /* PolyFollow: candles that keep arriving */
  const chart = (() => {
    const g = new T.Group(), n = 9, r = rnd(41), data = [], up = blocks(n * 2, .3), down = blocks(n * 2, -.5); g.add(up, down);
    let v = .3; for (let i = 0; i < 40; i++) { const o = v, aim = .5 - Math.cos(i / 40 * Math.PI * 8) * .3; v = Math.min(.9, Math.max(.1, aim + (r() - .5) * .3)); if (Math.abs(v - o) < .13) v = o + (o > .5 ? -.13 : .13); data.push([o, v, Math.min(1, Math.max(o, v) + .04 + r() * .1), Math.max(0, Math.min(o, v) - .04 - r() * .1)]); }
    return { g, wide: 2, tick(t, still) {
      g.rotation.set(.08, -.34, 0); const f = still ? 4 : 1 + t * 1.1, first = Math.floor(f), slide = f - first, w = .22;
      for (let i = 0; i < n; i++) {
        const [o, c, hi, lo] = data[(first + i) % data.length], on = c > o ? up : down, off = c > o ? down : up, x = (i - slide - (n - 2) / 2) * w;
        const grow = i === n - 1 ? slide : i === 0 ? 1 - slide : 1, a = Math.min(o, c), h = Math.max(.02, Math.abs(c - o)), s = grow * grow * (3 - 2 * grow);
        put(on, i * 2, x, a + h / 2 - .5, 0, w * .74 * s + 1e-5, h * s + 1e-5, w * .7 * s + 1e-5); put(on, i * 2 + 1, x, (hi + lo) / 2 - .5, 0, w * .16 * s + 1e-5, (hi - lo) * s + 1e-5, w * .16 * s + 1e-5);
        put(off, i * 2, 0, 0, 0, 0, 0, 0); put(off, i * 2 + 1, 0, 0, 0, 0, 0, 0);
      }
      up.instanceMatrix.needsUpdate = down.instanceMatrix.needsUpdate = true;
    } };
  })();

  /* NeuralStat: a football that breaks into a query, which stacks up into a chart, then becomes the ball again */
  const ball = (() => {
    const g = new T.Group(), tilt = new T.Group(), roll = new T.Group(); g.add(tilt); tilt.add(roll);
    const L = .8, R = .46, rad = x => R * Math.pow(Math.max(0, 1 - (x / L) ** 2), .82);
    const skin = (a, b, lift, tone) => { const p = []; for (let i = 0; i <= 40; i++) { const x = a + (b - a) * i / 40; p.push(new T.Vector2(rad(x) + lift, x)); } const m = loose(new T.Mesh(new T.LatheGeometry(p, 56), mat(tone))); m.rotation.z = -Math.PI / 2; roll.add(m); };
    skin(-L, L, 0, -.36); skin(-.55, -.45, .006, .5); skin(.45, .55, .006, .5);
    const lace = (x, len, wide, up) => { const m = loose(new T.Mesh(box, mat(.75))); m.scale.set(len, .03, wide); m.position.set(x, rad(x) + up, 0); roll.add(m); };
    for (let i = -3; i <= 3; i++) lace(i * .085, .036, .2, .018); for (let i = -4; i < 4; i++) lace((i + .5) * .07, .074, .036, .012);

    /* 5 x 7 letters, one number per row */
    const FONT = { S: [15, 16, 16, 14, 1, 1, 30], E: [31, 16, 16, 30, 16, 16, 31], L: [16, 16, 16, 16, 16, 16, 31], C: [14, 17, 16, 16, 16, 17, 14], T: [31, 4, 4, 4, 4, 4, 4], Y: [17, 17, 10, 4, 4, 4, 4], D: [30, 17, 17, 17, 17, 17, 30], F: [31, 16, 16, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], O: [14, 17, 17, 17, 17, 17, 14], M: [17, 27, 21, 21, 17, 17, 17], P: [30, 17, 17, 30, 16, 16, 16], A: [14, 17, 17, 31, 17, 17, 17], W: [17, 17, 17, 21, 21, 27, 17], H: [17, 17, 17, 31, 17, 17, 17], '=': [0, 0, 31, 0, 31, 0, 0], 1: [4, 12, 4, 4, 4, 4, 14] };
    const COLS = 59, ROWS = 27, code = [], bars = [], r = rnd(19), byCol = (a, b) => a[0] - b[0] || a[1] - b[1];
    ['SELECT YDS', 'FROM PLAYS', 'WHERE TD=1'].forEach((line, n) => [...line].forEach((ch, i) => (FONT[ch] || []).forEach((row, y) => { for (let x = 0; x < 5; x++) if (row >> (4 - x) & 1) code.push([i * 6 + x - (COLS - 1) / 2, (ROWS - 1) / 2 - n * 10 - y, 1.4]); })));
    const N = code.length, shape = [.34, .52, .44, .7, 1, .8, .6], wide = 4, step = 8, sum = shape.reduce((a, b) => a + b); let left = N;
    shape.forEach((h, b) => { const n = b === shape.length - 1 ? left : Math.round(N * h / sum); left -= n; for (let k = 0; k < n; k++) bars.push([(b - 3) * step + k % wide - 1.5, Math.floor(k / wide) - (ROWS - 1) / 2, h === 1 ? 1.4 : -.12]); });
    code.sort(byCol); bars.sort(byCol);
    /* the same number of tiles, spread evenly over the ball */
    let area = 0; const skinSum = [0]; for (let i = 0; i < 200; i++) { area += 2 * Math.PI * rad(-L + (i + .5) / 200 * 2 * L) * 2 * L / 200; skinSum.push(area); }
    const tile = Math.sqrt(area / N) * 1.12, Z = new T.Vector3(0, 0, 1), tiles = [];
    for (let i = 0, k = 0; i < N; i++) { const want = (i + .5) / N * area; while (skinSum[k + 1] < want) k++; const x = -L + (k + (want - skinSum[k]) / (skinSum[k + 1] - skinSum[k])) / 200 * 2 * L, a = i * 2.39996, p = new T.Vector3(x, rad(x) * Math.cos(a), rad(x) * Math.sin(a)), q = new T.Quaternion().setFromUnitVectors(Z, new T.Vector3(x * .33, p.y, p.z).normalize());
      tiles.push({ p, q, tone: Math.abs(Math.abs(x) - .5) < .055 ? .5 : p.y > rad(x) * .975 && Math.abs(x) < .28 ? .75 : -.36, w: [r() - .5, r() - .5, r()], late: r() * .12 }); }
    const bits = blocks(N, 0), aT = bits.geometry.attributes.aT, A = new T.Vector3(), B = new T.Vector3(), spin = new T.Quaternion(), turned = new T.Quaternion(), face = new T.Quaternion(), E = new T.Euler(), at = [0, 0, 0]; aT.setUsage(T.DynamicDrawUsage); g.add(bits);
    const ease = v => { v = Math.min(1, Math.max(0, v)); return v * v * v * (v * (v * 6 - 15) + 10); }, LOOP = 9.6;
    return { g, wide: 1.6, tick(t, still, room = 1.6) {
      tilt.rotation.set(0, -.35 + (still ? 0 : Math.sin(t * .8) * .16), .36 + (still ? 0 : Math.sin(t * 1.1) * .05)); roll.rotation.x = still ? 1 : .5 + t * 1.5;
      const k = still ? 3 : t % LOOP, cell = Math.min(room / COLS, .98 / ROWS), pop = Math.min(ease((k - .6) / .22), 1 - ease((k - 9.1) / .22));
      tilt.visible = k < .82 || k > 9.1; bits.visible = pop > 0; if (!bits.visible) return;
      spin.copy(tilt.quaternion).multiply(roll.quaternion); face.setFromEuler(E.set(still ? 0 : Math.sin(t * .9) * .05, still ? 0 : Math.sin(t * .7) * .13, 0));
      for (let i = 0; i < N; i++) {
        const b = tiles[i], along = i / N * .5 + b.late;
        /* how far along each move this tile is: ball to code, code to chart, chart to ball */
        const m1 = ease((k - .85 - along) / .65), m2 = ease((k - 4.5 - along) / .65), m3 = ease((k - 7.8 - along) / .65), fly = Math.sin(Math.PI * m1) + Math.sin(Math.PI * m2) * .5 + Math.sin(Math.PI * m3);
        const c = code[i], d = bars[i], flat = m1 * (1 - m3);
        A.copy(b.p).applyQuaternion(spin); B.set((c[0] + (d[0] - c[0]) * m2) * cell, (c[1] + (d[1] - c[1]) * m2) * cell, 0).applyQuaternion(face); A.lerp(B, flat);
        A.x += b.w[0] * fly * .3; A.y += b.w[1] * fly * .34; A.z += b.w[2] * fly * .5;
        const s = (tile + (cell * (1.02 - .1 * m2) - tile) * flat) * pop + 1e-5;
        M.position.copy(A); M.quaternion.copy(turned.copy(spin).multiply(b.q)).slerp(face, flat); M.scale.set(s, s, s * (1 - .55 * (1 - flat))); M.updateMatrix(); bits.setMatrixAt(i, M.matrix);
        at[0] = b.tone; at[1] = c[2]; at[2] = d[2]; aT.array[i] = at[0] + (at[1] + (at[2] - at[1]) * m2 - at[0]) * flat;
      }
      bits.instanceMatrix.needsUpdate = aT.needsUpdate = true;
    } };
  })();

  return { crisp, list: [house, chart, ball] };
};
