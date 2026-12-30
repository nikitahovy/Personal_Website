/* Black Flash: click the first photo. Four beats, after the show: a dark beat with a red star where the hit lands,
   one pale pop, huge black bolts that snap into new shapes, then thin tendrils that whip about and pull back in.
   Everything is drawn behind the photo; nothing crosses it. The dark beat, star and pop come at most once a second, so fast clicking only throws new bolts and never strobes. */
const me = document.getElementById('me'), img = me.querySelector('img'), still = matchMedia('(prefers-reduced-motion:reduce)');
const LAST = 1650, STEP = 85;
const canvas = document.createElement('canvas'), g = canvas.getContext('2d'); canvas.id = 'flash'; canvas.setAttribute('aria-hidden', 'true'); canvas.hidden = true; document.body.append(canvas);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), out = x => 1 - (1 - clamp(x)) ** 3, soft = x => (x = clamp(x), x * x * (3 - 2 * x));
const rand = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let W = 0, H = 0, hit = null, raf = 0, popped = -1e9;

function size() { const d = Math.min(devicePixelRatio || 1, 1.5); W = document.documentElement.clientWidth; H = innerHeight; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); }

/* a strip through pts; ws is how far it reaches on each side, one number or [left, right] */
function ribbon(path, pts, ws) {
  const L = [], R = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, [wl, wr] = Array.isArray(ws[i]) ? ws[i] : [ws[i], ws[i]]; L.push([p[0] - dy / l * wl, p[1] + dx / l * wl]); R.push([p[0] + dy / l * wr, p[1] - dx / l * wr]); });
  [...L, ...R.reverse()].forEach((p, i) => i ? path.lineTo(...p) : path.moveTo(...p)); path.closePath();
}
/* jagged bolt from (x, y): few, sharp corners, fat and thin by turns, with forks */
function bolt(path, R, x, y, ang, len, w, forks = 2) {
  const n = Math.max(3, Math.round(len / 120)), c = Math.cos(ang), s = Math.sin(ang), pts = [], corner = [], fat = [];
  for (let i = 0; i <= n; i++) { const t = i / n, along = len * clamp(t + (i && i < n ? (R() - .5) * .9 / n : 0)), off = i ? (R() - .5) * Math.min(135, len * .22) * Math.min(1, t * 3) : 0; corner.push([x + c * along - s * off, y + s * along + c * off]); fat.push(i === n ? 0 : w * (.22 + R() * R() * 1.25) * (1 - t * .45)); }
  /* torn edges: each side is nicked on its own, now and then with a splinter sticking out */
  const ws = []; corner.forEach((a, i) => { if (i === n) { pts.push(a); ws.push(0); return; } const b = corner[i + 1], m = 5; for (let q = 0; q < m; q++) { const u = q / m, z = fat[i] + (fat[i + 1] - fat[i]) * u, nick = () => z * (.72 + R() * .5 + (R() > .88 ? R() * 1.1 : 0)); pts.push([a[0] + (b[0] - a[0]) * u + (R() - .5) * z * .5, a[1] + (b[1] - a[1]) * u + (R() - .5) * z * .5]); ws.push([nick(), nick()]); } });
  ribbon(path, pts, ws);
  for (let f = 0; f < forks; f++) { const p = corner[1 + Math.floor(R() * (n - 1))], side = R() > .5 ? 1 : -1; bolt(path, R, p[0], p[1], ang + side * (.45 + R() * .7), len * (.14 + R() * .2), w * .34, 0); }
}
/* where a ray from the photo's middle leaves the photo */
function rim(b, a, inset = 10) { const c = Math.cos(a), s = Math.sin(a), k = Math.min((b.w / 2 - inset) / Math.max(Math.abs(c), 1e-3), (b.h / 2 - inset) / Math.max(Math.abs(s), 1e-3)); return [b.x + c * k, b.y + s * k]; }
function tendril(path, T, b, t) {
  const age = t - T.at; if (age < 0) return; const grown = out(age / 150) * (1 - soft((age - T.hold) / T.back)), N = 64, m = Math.round(N * grown); if (m < 3) return;
  const [x0, y0] = rim(b, T.a), pts = [[x0, y0]], ws = [T.w]; let x = x0, y = y0; const tick = rand(T.seed + Math.floor(t / 55) * 13), tt = t / 1000;
  for (let i = 1; i <= m; i++) { const e = Math.min(1, i / 9), h = T.a + e * (T.curl * Math.sin(i * .105 + T.p + tt * 5.5) + .75 * Math.sin(i * .27 + T.p * 2 - tt * 9)) + (tick() - .5) * .55 * e; x += Math.cos(h) * T.len / N; y += Math.sin(h) * T.len / N; pts.push([x, y]); ws.push(T.w * (.28 + .9 * Math.abs(Math.sin(i * .21 + T.p * 3))) * Math.min(1, (m - i) / 9)); }
  ribbon(path, pts, ws);
}
function shard(path, S, b, t) {
  const age = (t - S.at) / 1000, k = 1 - age / S.life; if (age < 0 || k <= 0) return; const [x0, y0] = rim(b, S.a), d = S.v * (1 - Math.exp(-age * 3.6)), x = x0 + Math.cos(S.a + S.off) * d, y = y0 + Math.sin(S.a + S.off) * d - age * 16, r = S.r * Math.min(1, k * 1.6), turn = S.turn + age * S.spin;
  S.shape.forEach((q, i) => { const a = i / S.shape.length * 6.2832, u = Math.cos(a) * q * r * S.long, v = Math.sin(a) * q * r, X = x + u * Math.cos(turn) - v * Math.sin(turn), Y = y + u * Math.sin(turn) + v * Math.cos(turn); i ? path.lineTo(X, Y) : path.moveTo(X, Y); }); path.closePath();
}
/* black inside, hot red rim, red light around it */
function ink(path, k = 1, glow = 1) {
  g.miterLimit = 5; for (const [w, c] of [...Array.from({ length: 7 }, (_, i) => [40 - i * 5, `rgba(255,16,30,${(.035 + i * .012) * glow})`]), [5, '#f5121f'], [2, '#ff5a4c']]) { g.lineJoin = w > 5 ? 'round' : 'miter'; g.lineWidth = w * k; g.strokeStyle = c; g.stroke(path); }
  g.fillStyle = '#040001'; g.fill(path);
}

function strike(cx, cy) {
  const r = me.getBoundingClientRect(), seed = Math.floor(Math.random() * 1e6), R = rand(seed), now = performance.now(), small = W0() <= 760, k = small ? .62 : 1;
  hit = { at: now, seed, u: (cx - r.left) / r.width, v: (cy - r.top) / r.height, k, pop: now - popped > 1100, tilt: (R() > .5 ? -1 : 1) * (.35 + R() * .4),
    tendrils: Array.from({ length: small ? 7 : 9 }, (_, i, a) => ({ a: (i + R() * .8) / (small ? 7 : 9) * 6.2832, seed: seed + i * 31, p: R() * 6.28, curl: 1.5 + R() * 1.5, len: (380 + R() * 380) * k, w: (2 + R() * 4.2) * (small ? .8 : 1), at: 230 + R() * 260, hold: 170 + R() * 330, back: 260 + R() * 330 })),
    shards: Array.from({ length: small ? 26 : 42 }, () => ({ a: R() * 6.2832, off: (R() - .5) * .9, v: (70 + R() * 330) * k, r: (2 + R() * R() * R() * 26) * (small ? .8 : 1), long: 1.2 + R() * R() * 4, turn: R() * 6.28, spin: (R() - .5) * 5, at: 90 + R() * 170, life: .55 + R() * .85, shape: Array.from({ length: 5 + Math.floor(R() * 3) }, () => .3 + R() * .95) })),
    flecks: Array.from({ length: small ? 22 : 40 }, () => ({ a: R() * 6.2832, off: (R() - .5) * .7, v: (120 + R() * 480) * k, l: 3 + R() * 13, at: 80 + R() * 120, life: .35 + R() * .6 })) };
  if (hit.pop) popped = now; else hit.at -= 62; me.dispatchEvent(new Event('blackflash')); size(); canvas.hidden = false; if (!raf) raf = requestAnimationFrame(draw);
}
const W0 = () => document.documentElement.clientWidth;

function draw(now) {
  const t = Math.max(0, now - hit.at); g.clearRect(0, 0, W, H);
  if (t > LAST) { hit = null; raf = 0; canvas.hidden = true; img.style.transform = ''; return; }
  raf = requestAnimationFrame(draw);
  /* the photo takes the hit: pressed in, thrown back, settling */
  const S = rand(hit.seed + Math.floor(t / 32) * 7), amp = t < 62 ? 0 : 13 * hit.k * (1 - clamp((t - 62) / 420)) ** 2, scale = t < 62 ? 1 - .035 * out(t / 40) : 1 + .03 * (1 - out((t - 62) / 300)); img.style.transform = t < 520 ? `translate(${((S() - .5) * 2 * amp).toFixed(1)}px,${((S() - .5) * 2 * amp).toFixed(1)}px) scale(${scale.toFixed(4)})` : '';
  const r = img.getBoundingClientRect(), b = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }, x = r.left + r.width * hit.u, y = r.top + r.height * hit.v, far = Math.hypot(W, H), k = hit.k;

  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.roundRect(r.left, r.top, r.width, r.height, 22); g.clip('evenodd');
  const dark = !hit.pop ? 0 : t < 62 ? .74 : .50 * soft((t - 90) / 130) * (1 - soft((t - 240) / 620)); if (dark > .004) { g.fillStyle = `rgba(4,0,2,${dark})`; g.fillRect(0, 0, W, H); }
  if (t < 62) { /* the star where it lands */
    const R = rand(hit.seed + 5), star = new Path2D(), grow = .55 + .45 * out(t / 50); for (let i = 0; i < 7; i++) { const a = hit.tilt + i / 7 * 6.2832 + (R() - .5) * .6, l = far * (.22 + R() * .42) * grow, c = Math.cos(a), q = Math.sin(a), bend = (R() - .5) * l * .10, w = 62 * k; ribbon(star, [0, .2, .42, .66, 1].map((v, n) => [x + c * l * v - q * bend * [0, 1, -.6, .8, 0][n], y + q * l * v + c * bend * [0, 1, -.6, .8, 0][n]]), [w, w * (.55 + R() * .3), w * (.35 + R() * .3), w * (.12 + R() * .2), 0]); }
    g.miterLimit = 5; for (const [w, c] of [...Array.from({ length: 8 }, (_, i) => [58 - i * 7, 'rgba(255,16,30,.08)']), [4, '#ff1620']]) { g.lineJoin = w > 5 ? 'round' : 'miter'; g.lineWidth = w * k; g.strokeStyle = c; g.stroke(star); } g.fillStyle = '#ff2a2c'; g.fill(star);
  } else {
    if (hit.pop && t < 250) { const a = .97 * (1 - soft((t - 80) / 170)), c = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, far * .72); c.addColorStop(0, `rgba(255,246,242,${a})`); c.addColorStop(.45, `rgba(255,240,236,${a * .94})`); c.addColorStop(1, `rgba(255,196,186,${a * .5})`); g.fillStyle = c; g.fillRect(0, 0, W, H); }
    /* huge bolts; each step is a new drawing, thinning as it is held */
    const n = Math.floor((t - 62) / STEP), held = (t - 62) / STEP - n; if (n < 7) { const R = rand(hit.seed + 101 + n * 977), p = new Path2D(), w = [46, 38, 34, 24, 17, 11, 7][n] * k * (1 - held * .32), count = [1, 2, 3, 3, 2, 2, 1][n];
      for (let i = 0; i < count; i++) { const a = hit.tilt + (n ? i / count * 3.1416 + (R() - .5) * .9 : 0); for (const back of [0, 3.1416]) if (!n || R() > .18) bolt(p, R, x, y, a + back + (R() - .5) * .25, far * (n < 4 ? .62 + R() * .4 : .30 + R() * .3), w * (i ? .62 : 1), n ? 3 : 2); }
      ink(p, Math.max(.55, k)); }
    const p = new Path2D(); hit.tendrils.forEach(T => tendril(p, T, b, t)); ink(p, .62, 1);
    const s = new Path2D(); hit.shards.forEach(q => shard(s, q, b, t)); ink(s, .34, 1.1);
    g.lineCap = 'round'; g.strokeStyle = '#ff2430'; for (const f of hit.flecks) { const age = (t - f.at) / 1000, m = 1 - age / f.life; if (age < 0 || m <= 0) continue; const [fx, fy] = rim(b, f.a), d = f.v * (1 - Math.exp(-age * 4)), c = Math.cos(f.a + f.off), q = Math.sin(f.a + f.off), X = fx + c * d, Y = fy + q * d; g.lineWidth = 2.2 * m; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + c * f.l * m, Y + q * f.l * m); g.stroke(); }
  }
  g.restore();
}
addEventListener('resize', () => { if (hit) size(); });
me.addEventListener('click', e => { if (!still.matches) strike(e.clientX, e.clientY); });
