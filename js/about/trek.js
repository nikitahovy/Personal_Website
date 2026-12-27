/* The outdoors scene: scrolling walks you from the mountains, through the pines, to a town in Italy.
   Everything is flat shapes on one 2D canvas; near layers move faster than far ones. */
const trek = document.querySelector('#trek'), canvas = document.querySelector('#land'), screen = canvas.getContext('2d'); let g = screen;
const still = matchMedia('(prefers-reduced-motion:reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const wave = (x, s) => Math.sin(x * 1.7 + s) * .5 + Math.sin(x * 3.9 + s * 2.3) * .28 + Math.sin(x * 8.3 + s * 4.1) * .12;
const INK = '#081a08', GREEN = '#0c2b0f';
document.documentElement.classList.add('land');

let stir = 0, W = 0, H = 0, T = 0, world = null, t = null, last = 0, seen = false, dirty = true;

/* a pine as stacked tiers; the lit half faces the sun */
function pine(dark, lit, x, y, h, needle) {
  const n = 5, w = h * .23, top = y - h;
  const side = (p, s) => { for (let i = 1; i <= n; i++) { const k = i / n, yy = top + h * .92 * k; p.lineTo(x + s * w * k, yy + h * .02); if (i < n) p.lineTo(x + s * w * k * .52, yy - h * .02); } };
  const down = new Path2D(); down.moveTo(x, top); side(down, 1); down.lineTo(x + w * .12, y - h * .07); down.lineTo(x + w * .12, y + h * .1); down.lineTo(x - w * .12, y + h * .1); down.lineTo(x - w * .12, y - h * .07);
  for (let i = n; i >= 1; i--) { const k = i / n, yy = top + h * .92 * k; down.lineTo(x - w * k, yy + h * .02); if (i > 1) { const k2 = (i - 1) / n; down.lineTo(x - w * k2 * .52, top + h * .92 * k2 - h * .02); } } down.closePath(); dark.addPath(down);
  const r = new Path2D(); r.moveTo(x, top); side(r, 1); r.lineTo(x + w * .2, y - h * .1); for (let i = n; i >= 1; i--) { const yy = top + h * .92 * i / n; r.lineTo(x + w * (i / n) * .42, yy - h * .05); r.lineTo(x + w * (i / n) * .12, yy - h * .12); } r.closePath(); lit.addPath(r);
  if (needle) for (let i = 1; i <= n; i++) for (let k = 0; k < 5; k++) { const yy = top + h * .92 * (i - .18 - k * .11) / n, ww = w * (i / n) * (.72 - k * .10), s = k % 2 ? 1 : -1, xx = x + s * ww * (.35 + (k * 37 % 10) / 25); needle.moveTo(xx, yy); needle.lineTo(xx + s * w * .13, yy + h * .022); }
}

function build() {
  const w = {}, R = rand(77);
  /* far peaks */
  w.peaks = []; const span = .1 * T + W, step = H * .34; let i = 0;
  for (let x = -step; x < span + step * 2; x += step * (.72 + R() * .5), i++) {
    const h = H * (.2 + R() * .19), b = H * .80, half = h * (1.05 + R() * .3), jag = [];
    for (let k = 1; k <= 7; k++) jag.push([(R() - .45) * h * .2 * (k / 4), k / 7]);
    const body = new Path2D(); body.moveTo(x - half, b); for (let k = 5; k > 0; k--) body.lineTo(x - half * k / 6 + (R() - .5) * h * .07, b - h * (1 - k / 6) + (R() - .5) * h * .05); body.lineTo(x, b - h); const right = []; for (let k = 1; k < 6; k++) right.push([x + half * k / 6 + (R() - .5) * h * .07, b - h * (1 - k / 6) + (R() - .5) * h * .05]); right.forEach(p => body.lineTo(...p)); body.lineTo(x + half, b); body.closePath();
    const lit = new Path2D(); lit.moveTo(x, b - h); right.forEach(p => lit.lineTo(...p)); lit.lineTo(x + half, b); for (const [dx, k] of jag.toReversed()) lit.lineTo(x + dx + h * .06, b - h * (1 - k)); lit.closePath();
    const snow = new Path2D(), s = .34; snow.moveTo(x, b - h); snow.lineTo(right[0][0], right[0][1]); snow.lineTo(right[1][0] - h * .02, right[1][1]); snow.lineTo(x + half * .2, b - h * .74); snow.lineTo(x + half * .13, b - h * .62); snow.lineTo(x + half * .02, b - h * .76); snow.lineTo(x - half * .09, b - h * .66); snow.lineTo(x - half * .15, b - h * .79); snow.lineTo(x - half * .22, b - h * .77); snow.closePath();
    const hatch = new Path2D(), crag = new Path2D(), shade = new Path2D();
    for (let k = 0; k < 46; k++) { const a = R(), v = .25 + R() * .75, xx = x + (a * 2 - 1) * half * v, yy = b - h * (1 - v) + h * .04, l = h * (.03 + R() * .06), s = xx < x ? -1 : 1; const p = s < 0 ? hatch : crag; p.moveTo(xx, yy); p.lineTo(xx + s * l * .55, yy + l); if (R() > .55) { p.moveTo(xx + s * l * .2, yy + l * .35); p.lineTo(xx - s * l * .12, yy + l * .95); } }
    shade.moveTo(x, b - h); for (const [dx, k] of jag) shade.lineTo(x + dx + h * .06, b - h * (1 - k)); shade.lineTo(x - half, b); shade.lineTo(x - half, b - h); shade.closePath();
    w.peaks.push({ body, lit, snow, h, hatch, crag, shade });
  }
  w.peaks.sort((a, b) => b.h - a.h);
  /* wooded hills */
  const hill = (f, base, amp, seed, size, gap, end, freq = 1) => {
    const L = { f, ground: new Path2D(), dark: new Path2D(), lit: new Path2D(), needle: new Path2D(), tuft: new Path2D(), bloom: new Path2D() }, stop = f * T + W + 60, y = x => H * (base - amp * wave(x / H * freq, seed)) + H * .6 * (end ? ease(end - H * .55, end, x) : 0);
    L.ground.moveTo(-80, H * 1.2); for (let x = -80; x <= stop; x += 12) L.ground.lineTo(x, y(x)); L.ground.lineTo(stop, H * 1.2); L.ground.closePath();
    const trees = []; for (let x = -60; x < stop; x += gap * H * (.55 + R() * .9)) { if (end && x > end - H * .46) break; trees.push([x, y(x) + size * H * .08, size * H * (.65 + R() * .6)]); }
    trees.sort((a, b) => b[2] - a[2]).forEach(p => pine(L.dark, L.lit, ...p, size > .1 ? L.needle : null));
    const z = Math.min(1.5, .55 + size * 2.4); for (let x = -60; x < stop; x += H * .016 / z * (.6 + R())) { const yy = y(x) + H * (.012 + R() * R() * .16), s = H * .0085 * z; if (yy > H * 1.02) continue; for (const a of [-.55, 0, .5]) { L.tuft.moveTo(x, yy); L.tuft.lineTo(x + a * s, yy - s * (1.1 - Math.abs(a) * .5)); } if (R() > .86) { L.bloom.moveTo(x + s * 2, yy); L.bloom.arc(x + s * 2, yy, 1.1 * z, 0, 7); } }
    L.y = y; return L;
  };
  w.far = hill(.2, .70, .035, 2, .05, .035, 0, 1.3);
  w.mid = hill(.5, .80, .04, 5, .15, .075, .5 * T + W * .12, 1.1);
  w.near = hill(.85, .985, .025, 9, .44, .27, .85 * T + W * .02, 1);
  /* the town: [x, width, wall height, wall, roof] */
  w.town = []; const walls = ['#c99a55', '#b98446', '#d6b06e', '#a8743d'], roofs = ['#a44e28', '#8f4122'];
  for (let row = 0; row < 2; row++) for (let x = -1.05 + row * .03; x < 1.3;) { const bw = .05 + R() * .055, bh = (row ? .055 : .105) + R() * .055; w.town.push([x, bw, bh, walls[Math.floor(R() * 4)], roofs[Math.floor(R() * 2)], R(), row]); x += bw; }
  w.far.cabin = .2 * T * .28 + W * (W < 760 ? .30 : .47);
  /* print texture: dots thinning out from the edge of every sky band */
  w.dots = SKY.map(([r]) => { const p = new Path2D(), RR = Math.min(H, W * 1.15), n = Math.round(150 + r * 330); for (let k = 0; k < n; k++) { const a = R() * 6.2832, d = r * RR + R() * R() * .11 * RR, s = 1 + R() * 1.3; p.rect(Math.cos(a) * d, Math.sin(a) * d, s, s); } return p; });
  w.cypress = Array.from({ length: 15 }, (_, k) => [-1.02 + k * .165 + R() * .07, .10 + R() * .075]);
  w.glints = Array.from({ length: 120 }, () => [R(), R(), R(), R()]);
  world = w;
}

const shape = (fill, draw, ink = 2) => { g.beginPath(); draw(); g.fillStyle = fill; g.fill(); if (ink) { g.lineWidth = ink; g.strokeStyle = INK; g.stroke(); } };
const poly = (...p) => () => { p.forEach((a, i) => i ? g.lineTo(...a) : g.moveTo(...a)); g.closePath(); };
const box = (x, y, w, h) => () => g.rect(x, y, w, h);

const arch = (x, y, w, h) => () => { g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h + w / 2); g.arc(x, y - h + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w / 2, y); g.closePath(); };
const line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach((a, i) => i ? g.lineTo(...a) : g.moveTo(...a)); g.stroke(); };
const clipTo = (draw, inside) => { g.save(); g.beginPath(); draw(); g.clip(); inside(); g.restore(); };
const DARK = '#3a2412', CREAM = '#ecd8a4', SHADE = 'rgba(58,32,10,.32)';

function cabin(x, y, s) {
  shape('#7a4a24', box(x - s * .3, y - s * .34, s * .6, s * .36), 1.5); for (let k = 1; k < 5; k++) line('rgba(30,16,6,.6)', 1, [x - s * .3, y - s * .34 + k * s * .07], [x + s * .3, y - s * .34 + k * s * .07]);
  shape('#5c3519', box(x + s * .12, y - s * .72, s * .09, s * .3), 1.5); shape('#8f4122', poly([x - s * .4, y - s * .32], [x + s * .4, y - s * .32], [x + s * .22, y - s * .62], [x - s * .22, y - s * .62]), 1.5);
  shape('#ffe7a0', box(x - s * .2, y - s * .24, s * .13, s * .12), 1.5); shape('#2c170a', box(x + s * .05, y - s * .24, s * .12, s * .26), 1);
}

function town(cx, by, u) {
  const X = v => cx + v * u, Y = v => by - v * u, R = rand(4242), fine = Math.max(1, .0018 * u);
  const bricks = (x, y, w, h, c, n) => { for (let k = 0; k < n; k++) { g.fillStyle = c; g.fillRect(X(x + R() * w * .92), Y(y + R() * h), (.006 + R() * .008) * u, .0028 * u); } };
  const tiles = (x0, x1, y0, y1, c = 'rgba(60,20,8,.5)') => { const n = Math.round((x1 - x0) / .0085); for (let k = 1; k < n; k++) line(c, fine * .8, [X(x0 + (x1 - x0) * k / n), Y(y0)], [X(x0 + (x1 - x0) * (.5 + (k / n - .5) * .86)), Y(y1)]); };
  const dome = (x0, x1, y0, y1, top) => () => { const m = (x0 + x1) / 2, h = y1 - y0; g.moveTo(X(x0), Y(y0)); g.bezierCurveTo(X(x0), Y(y0 + h * .55), X(m - (m - x0) * .52), Y(y0 + h * .9), X(m - top), Y(y1)); g.lineTo(X(m + top), Y(y1)); g.bezierCurveTo(X(m + (m - x0) * .52), Y(y0 + h * .9), X(x1), Y(y0 + h * .55), X(x1), Y(y0)); g.closePath(); };
  const ribbed = (x0, x1, y0, y1, top, c, dark, ribs, courses, w = 2) => { const D = dome(x0, x1, y0, y1, top), m = (x0 + x1) / 2, r = (x1 - x0) / 2, h = y1 - y0; shape(c, D, w); clipTo(D, () => { shape(dark, () => { g.moveTo(X(x0 - .02), Y(y0)); g.lineTo(X(m - r * .42), Y(y0)); g.quadraticCurveTo(X(m - r * .45), Y(y0 + h * .62), X(m - top * .3), Y(y1)); g.lineTo(X(x0 - .02), Y(y1)); g.closePath(); }, 0);
      g.strokeStyle = 'rgba(70,24,8,.42)'; g.lineWidth = fine; for (let k = 1; k < courses; k++) { const y = Y(y0 + h * k / courses); g.beginPath(); g.moveTo(X(x0), y - r * .10 * u); g.quadraticCurveTo(X(m), y + r * .12 * u, X(x1), y - r * .10 * u); g.stroke(); for (let b = 0; b < 9; b++) { const bx = X(x0 + (x1 - x0) * ((b + (k % 2) * .5) / 9)); line('rgba(70,24,8,.3)', fine * .8, [bx, y], [bx, y - h * u / courses]); } }
      g.strokeStyle = '#f0dcab'; g.lineWidth = Math.max(1.4, .0062 * u); for (const a of ribs) { g.beginPath(); g.moveTo(X(m + a * r), Y(y0)); g.quadraticCurveTo(X(m + a * r), Y(y0 + h * .62), X(m + a * top * 1.1), Y(y1)); g.stroke(); } }); g.beginPath(); D(); g.strokeStyle = INK; g.lineWidth = w; g.stroke(); };
  const oculus = (x, y, r) => { shape(CREAM, () => g.arc(X(x), Y(y), r * 1.5 * u, 0, 7), fine); shape(DARK, () => g.arc(X(x), Y(y), r * u, 0, 7), 0); line('#8a6a34', fine, [X(x - r), Y(y)], [X(x + r), Y(y)]); line('#8a6a34', fine, [X(x), Y(y - r)], [X(x), Y(y + r)]); };
  const cypress = ([x, h]) => { const D = () => { g.moveTo(X(x), Y(h)); g.bezierCurveTo(X(x + .024), Y(h * .6), X(x + .022), Y(h * .15), X(x + .006), Y(.0)); g.lineTo(X(x - .006), Y(0)); g.bezierCurveTo(X(x - .022), Y(h * .15), X(x - .024), Y(h * .6), X(x), Y(h)); g.closePath(); }; shape('#1c3f1a', D, 1.5); clipTo(D, () => { shape('#386226', box(X(x + .003), Y(h), .03 * u, h * u), 0); for (let k = 0; k < 12; k++) { const yy = h * (.1 + k * .07), s = k % 2 ? 1 : -1; line('rgba(8,26,8,.55)', fine, [X(x + s * .002), Y(yy)], [X(x + s * .011), Y(yy + .016)]); } }); };

  /* bell tower: marble panels, paired windows, corbelled top */
  const tx = -.27, tw = .085; shape('#dcbc7e', box(X(tx), Y(.43), tw * u, .43 * u));
  for (let k = 0; k < 5; k++) { const y0 = .06 + k * .074; for (const a of [.012, .049]) { g.lineWidth = fine; g.strokeStyle = k % 2 ? '#a65a38' : '#5f7f42'; g.strokeRect(X(tx + a), Y(y0 + .058), .024 * u, .05 * u); } for (const a of [.030, .055]) { shape(CREAM, arch(X(tx + a), Y(y0 + .006), .017 * u, .049 * u), fine); shape(DARK, arch(X(tx + a), Y(y0 + .008), .011 * u, .043 * u), 0); } shape(CREAM, box(X(tx - .004), Y(y0 + .068), (tw + .008) * u, .007 * u), 1); }
  g.fillStyle = SHADE; g.fillRect(X(tx), Y(.43), .026 * u, .43 * u); shape('#e6cb91', box(X(tx - .01), Y(.447), .105 * u, .021 * u)); for (let k = 0; k < 9; k++) { g.fillStyle = DARK; g.fillRect(X(tx - .005 + k * .0112), Y(.432), .005 * u, .007 * u); } for (let k = 0; k < 8; k++) shape('#e6cb91', box(X(tx - .009 + k * .0133), Y(.456), .008 * u, .01 * u), 1);
  /* cathedral nave */
  shape('#d8b673', box(X(-.17), Y(.2), .22 * u, .2 * u)); for (let k = 0; k < 5; k++) { shape('#e6cb91', box(X(-.166 + k * .042), Y(.2), .009 * u, .2 * u), 1); if (k < 4) { oculus(-.139 + k * .042, .168, .0075); g.strokeStyle = '#5f7f42'; g.lineWidth = fine; g.strokeRect(X(-.153 + k * .042), Y(.148), .026 * u, .034 * u); } } line('#5f7f42', fine * 1.4, [X(-.17), Y(.19)], [X(.05), Y(.19)]);
  shape('#b0552c', poly([X(-.18), Y(.2)], [X(.05), Y(.2)], [X(.05), Y(.245)], [X(-.165), Y(.245)])); tiles(-.176, .05, .2, .245); line('#f0dcab', fine * 1.6, [X(-.165), Y(.245)], [X(.04), Y(.245)]);
  /* drum */
  shape('#dcbc7e', poly([X(-.005), Y(.12)], [X(-.005), Y(.29)], [X(.265), Y(.29)], [X(.265), Y(.12)])); for (const a of [.075, .185]) line(CREAM, fine * 3, [X(a), Y(.12)], [X(a), Y(.285)]);
  for (const [a, b] of [[.005, .066], [.084, .176], [.194, .256]]) { g.strokeStyle = '#5f7f42'; g.lineWidth = fine * 1.5; g.strokeRect(X(a), Y(.272), (b - a) * u, .058 * u); g.strokeStyle = '#a65a38'; g.lineWidth = fine; g.strokeRect(X(a + .006), Y(.266), (b - a - .012) * u, .046 * u); oculus((a + b) / 2, .243, .0125); }
  g.fillStyle = SHADE; g.fillRect(X(-.005), Y(.29), .078 * u, .17 * u); shape(CREAM, box(X(-.012), Y(.296), .285 * u, .013 * u), 1.5); for (let k = 0; k < 24; k++) { g.fillStyle = DARK; g.fillRect(X(-.008 + k * .0117), Y(.293), .0045 * u, .007 * u); }
  ribbed(-.012, .272, .296, .525, .02, '#c4602f', '#8f3f1f', [-.74, -.26, .26, .74], 15);
  for (const [a, b] of [[.045, .35], [.13, .35], [.215, .35], [.13, .42], [.08, .41], [.18, .41]]) shape(DARK, () => g.arc(X(a), Y(b), .0042 * u, 0, 7), 0);
  shape('#ecd49c', box(X(.108), Y(.572), .044 * u, .049 * u)); for (const a of [.117, .13, .143]) shape(DARK, arch(X(a), Y(.53), .007 * u, .034 * u), 0); shape(CREAM, box(X(.103), Y(.575), .054 * u, .006 * u), 1); shape('#c4602f', poly([X(.107), Y(.575)], [X(.153), Y(.575)], [X(.13), Y(.612)])); line('#f0dcab', fine, [X(.13), Y(.61)], [X(.13), Y(.577)]); shape('#f4c84e', () => g.arc(X(.13), Y(.618), .0072 * u, 0, 7), 1.5); line('#f4c84e', fine * 1.5, [X(.13), Y(.626)], [X(.13), Y(.645)]); line('#f4c84e', fine * 1.5, [X(.124), Y(.638)], [X(.136), Y(.638)]);
  /* the half domes round its foot */
  for (const [a, b] of [[-.04, .07], [.19, .30]]) { shape('#d8b673', box(X(a), Y(.15), (b - a) * u, .15 * u), 1.5); ribbed(a - .004, b + .004, .15, .205, .006, '#c4602f', '#8f3f1f', [-.5, 0, .5], 5, 1.5); for (let k = 0; k < 3; k++) shape(DARK, arch(X(a + .022 + k * .033), Y(.10), .012 * u, .034 * u), 0); }
  /* town hall tower: battlements and a clock */
  shape('#b98446', box(X(-.62), Y(.33), .06 * u, .33 * u)); bricks(-.618, .02, .056, .30, 'rgba(90,52,20,.5)', 60); g.fillStyle = SHADE; g.fillRect(X(-.62), Y(.33), .02 * u, .33 * u); for (const a of [.27, .20]) shape(DARK, arch(X(-.59), Y(a), .011 * u, .03 * u), 0);
  shape('#c99a55', box(X(-.632), Y(.37), .084 * u, .045 * u)); for (let k = 0; k < 6; k++) shape(DARK, arch(X(-.624 + k * .0136), Y(.326), .009 * u, .013 * u), 0); for (let k = 0; k < 6; k++) shape('#c99a55', box(X(-.632 + k * .0152), Y(.382), .008 * u, .013 * u), 1); shape(CREAM, () => g.arc(X(-.59), Y(.352), .012 * u, 0, 7), 1.5); line(INK, fine, [X(-.59), Y(.361)], [X(-.59), Y(.352)], [X(-.584), Y(.352)]);
  shape('#b98446', box(X(-.612), Y(.425), .044 * u, .05 * u)); for (const a of [-.601, -.579]) shape(DARK, arch(X(a), Y(.382), .011 * u, .032 * u), 0); for (let k = 0; k < 4; k++) shape('#b98446', box(X(-.614 + k * .0132), Y(.434), .007 * u, .01 * u), 1); shape('#7d3a1e', poly([X(-.612), Y(.425)], [X(-.568), Y(.425)], [X(-.59), Y(.478)])); tiles(-.61, -.57, .425, .45); line('#f4c84e', fine * 1.5, [X(-.59), Y(.478)], [X(-.59), Y(.505)]);
  /* a white domed church, like the one on the Grand Canal */
  shape('#cfcb9f', box(X(-1.0), Y(.17), .2 * u, .17 * u)); for (let k = 0; k < 6; k++) { shape('#e5e0b8', box(X(-.996 + k * .0375), Y(.17), .007 * u, .17 * u), 1); if (k < 5) shape(DARK, arch(X(-.974 + k * .0375), Y(.10), .013 * u, .045 * u), 0); } shape('#e5e0b8', box(X(-1.008), Y(.18), .216 * u, .012 * u), 1.5); shape('#cfcb9f', box(X(-.965), Y(.225), .13 * u, .045 * u)); for (let k = 0; k < 5; k++) shape(DARK, arch(X(-.949 + k * .0245), Y(.187), .01 * u, .026 * u), 0);
  for (const a of [-.975, -.825]) { g.strokeStyle = '#e5e0b8'; g.lineWidth = fine * 3; g.beginPath(); g.arc(X(a), Y(.196), .013 * u, 0, 5); g.stroke(); } ribbed(-.968, -.832, .225, .335, .014, '#b9bf93', '#87946a', [-.7, -.25, .25, .7], 7); shape('#e5e0b8', box(X(-.913), Y(.365), .026 * u, .03 * u), 1.5); shape('#87946a', poly([X(-.916), Y(.365)], [X(-.884), Y(.365)], [X(-.9), Y(.392)]), 1.5);
  /* Venice's bell tower */
  shape('#b4582f', box(X(.72), Y(.37), .07 * u, .37 * u)); bricks(.722, .02, .066, .33, 'rgba(80,26,10,.45)', 70); for (const a of [.734, .748, .762, .776]) line('rgba(80,26,10,.65)', fine * 1.4, [X(a), Y(.02)], [X(a), Y(.35)]); g.fillStyle = 'rgba(60,18,8,.38)'; g.fillRect(X(.72), Y(.37), .025 * u, .37 * u);
  shape('#e6cb91', box(X(.712), Y(.42), .086 * u, .055 * u)); for (let k = 0; k < 4; k++) shape(DARK, arch(X(.727 + k * .0187), Y(.373), .012 * u, .036 * u), 0); shape(CREAM, box(X(.708), Y(.425), .094 * u, .007 * u), 1); shape('#b4582f', box(X(.72), Y(.445), .07 * u, .02 * u), 1.5); shape('#3f6b34', poly([X(.716), Y(.445)], [X(.794), Y(.445)], [X(.755), Y(.55)])); shape('#2c5026', poly([X(.716), Y(.445)], [X(.742), Y(.445)], [X(.755), Y(.55)]), 0); for (const a of [.465, .485, .505]) line('rgba(8,26,8,.45)', fine, [X(.755 - (.55 - a) * .371), Y(a)], [X(.755 + (.55 - a) * .371), Y(a)]); shape('#f4c84e', () => g.arc(X(.755), Y(.558), .007 * u, 0, 7), 1.5);

  /* houses, back row then front row, with cypresses between them */
  const shut = ['#3f6b34', '#8f4122', '#4d6e27', '#6b4a22']; let mid = false;
  for (const [x, w, h, wall, roof, r, row] of world.town) {
    if (row && !mid) { mid = true; world.cypress.forEach(cypress); }
    shape(wall, box(X(x), Y(h), w * u, h * u), 1.5); g.fillStyle = SHADE; g.fillRect(X(x), Y(h), w * u * .30, h * u); g.fillStyle = 'rgba(58,32,10,.42)'; g.fillRect(X(x), Y(h), w * u, .006 * u); bricks(x + .004, .01, w - .012, h - .03, 'rgba(110,64,24,.5)', 7);
    if (r > .45) { const cxx = x + w * (.2 + r * .5); shape(wall, box(X(cxx), Y(h + .042), .011 * u, .03 * u), 1); shape(roof, box(X(cxx - .003), Y(h + .046), .017 * u, .005 * u), 1); }
    shape(roof, poly([X(x - .005), Y(h)], [X(x + w + .005), Y(h)], [X(x + w - .008), Y(h + .024)], [X(x + .008), Y(h + .024)]), 1.5); tiles(x - .003, x + w + .003, h, h + .024); line('rgba(255,214,150,.55)', fine, [X(x + .009), Y(h + .0225)], [X(x + w - .009), Y(h + .0225)]);
    const n = w > .075 ? 3 : 2, floors = row ? (h > .078 ? 2 : 1) : 2, s = shut[Math.floor(r * 97) % 4];
    for (let b = 0; b < floors; b++) { const wy = h - .017 - b * .036; if (b) line('rgba(255,232,180,.4)', fine, [X(x), Y(wy + .008)], [X(x + w), Y(wy + .008)]);
      for (let a = 0; a < n; a++) { const wx = x + w * (a + .5) / n, lit = (r * 97 + a * 3.7 + b * 5.1) % 1 > .45, top = Y(wy), hh = .018 * u; g.fillStyle = CREAM; g.fillRect(X(wx - .0062), top - fine, .0124 * u, hh + fine * 2.5); g.fillStyle = lit ? '#ffe7a0' : '#4a3214'; g.fillRect(X(wx - .0045), top, .009 * u, hh); line(lit ? '#b98446' : '#241505', fine * .8, [X(wx), top], [X(wx), top + hh]); line(lit ? '#b98446' : '#241505', fine * .8, [X(wx - .0045), top + hh * .5], [X(wx + .0045), top + hh * .5]);
        if ((r * 31 + a) % 1 > .3) for (const k of [-.0118, .0062]) { g.fillStyle = s; g.fillRect(X(wx + k), top, .0056 * u, hh); for (let l = 1; l < 4; l++) line('rgba(10,24,8,.5)', fine * .6, [X(wx + k), top + hh * l / 4], [X(wx + k + .0056), top + hh * l / 4]); }
        if ((r * 53 + a * 1.7 + b) % 1 > .74) { g.fillStyle = '#5c3519'; g.fillRect(X(wx - .009), top + hh + fine, .018 * u, .0045 * u); for (let f = 0; f < 5; f++) { g.fillStyle = f % 2 ? '#d8472b' : '#4d8a34'; g.beginPath(); g.arc(X(wx - .007 + f * .0035), top + hh, .0024 * u, 0, 7); g.fill(); } } } }
    if (row) { const dx = x + w * (r > .5 ? .28 : .7); shape(CREAM, arch(X(dx), Y(0), .019 * u, .034 * u), 1); shape(s, arch(X(dx), Y(0), .013 * u, .029 * u), 1); if (r > .68) { const ax = x + w * (r > .5 ? .68 : .3), aw = .034, c = r > .84 ? '#a4391f' : '#4d6e27'; for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? CREAM : c; g.beginPath(); g.moveTo(X(ax - aw / 2 + aw * k / 6 + .002), Y(.034)); g.lineTo(X(ax - aw / 2 + aw * (k + 1) / 6), Y(.034)); g.lineTo(X(ax - aw / 2 + aw * (k + 1) / 6), Y(.022)); g.lineTo(X(ax - aw / 2 + aw * k / 6), Y(.022)); g.fill(); } g.fillStyle = DARK; g.fillRect(X(ax - aw * .4), Y(.022), aw * .8 * u, .022 * u); } }
    else if (r > .72) { const y = h - .064, a = X(x + .004), b = X(x + w - .004); g.strokeStyle = INK; g.lineWidth = fine; g.beginPath(); g.moveTo(a, Y(y)); g.quadraticCurveTo((a + b) / 2, Y(y - .008), b, Y(y)); g.stroke(); }
  }
  /* quay: stone blocks, steps, lamps, moored skiffs */
  shape('#a98d58', box(X(-1.12), Y(.004), 2.5 * u, .034 * u), 1.5); g.fillStyle = CREAM; g.fillRect(X(-1.12), Y(.004), 2.5 * u, .006 * u); for (let row = 0; row < 3; row++) { line('rgba(58,36,14,.6)', fine, [X(-1.12), Y(-.004 - row * .009)], [X(1.38), Y(-.004 - row * .009)]); for (let x = -1.12 + row * .013; x < 1.38; x += .03 + R() * .02) line('rgba(58,36,14,.6)', fine, [X(x), Y(-.004 - row * .009)], [X(x), Y(-.013 - row * .009)]); }
  for (const x of [-.72, -.2, .36, .62]) { for (let k = 0; k < 4; k++) shape(k % 2 ? '#c9ae74' : '#d9c08a', box(X(x), Y(.002 - k * .008), (.05 + k * .008) * u, .008 * u), 1); }
  for (let x = -.98; x < 1.3; x += .19) { line(INK, fine * 2.2, [X(x), Y(.004)], [X(x), Y(.052)]); g.fillStyle = 'rgba(255,231,160,.28)'; g.beginPath(); g.arc(X(x), Y(.057), .017 * u, 0, 7); g.fill(); shape('#ffe7a0', () => g.arc(X(x), Y(.057), .0065 * u, 0, 7), 1.5); }
  for (const [x, c] of [[-.5, '#a4391f'], [.02, '#4d6e27'], [.5, '#c99a55'], [.92, '#a4391f']]) { shape(c, () => { g.moveTo(X(x - .04), Y(-.022)); g.quadraticCurveTo(X(x), Y(-.03), X(x + .045), Y(-.018)); g.lineTo(X(x + .034), Y(-.038)); g.lineTo(X(x - .03), Y(-.038)); g.closePath(); }, 1.5); line(CREAM, fine * 1.3, [X(x - .035), Y(-.026)], [X(x + .038), Y(-.024)]); }
}
/* painted once per window size; every frame just places the picture, and its reflection in slices */
let still_ = null;
function paintTown(u) { const d = canvas.width / W, w = 2.56 * u, up = .67 * u, h = up + .05 * u, c = document.createElement('canvas'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.lineJoin = g.lineCap = 'round'; town(1.14 * u, up, u); g = screen; still_ = { c, u, w, h, up, d }; }
function placeTown(cx, by, u, s) {
  if (!still_ || still_.u !== u) paintTown(u); const { c, w, h, up, d } = still_, x = cx - 1.14 * u;
  /* thin slices of the mirrored town, each pushed around by passing waves; scrolling stirs it up */
  const n = 54, H0 = .60 * u, hh = H0 / n, foot = by + .034 * u, amp = 1 + stir * 2.6;
  for (let k = 0; k < n; k++) { const a = k / n, dy = foot + a * H0 * .44 + Math.sin(s * 2.3 - k * .5) * 2.2 * a, sy = up - H0 * (k + 1) / n + Math.sin(s * 1.9 - k * .42 + t * 50) * hh * 1.1; if (dy > H) break;
    const off = (Math.sin(s * 2.6 - k * .58 + t * 90) * (1.4 + k * .20) + Math.sin(s * 1.5 + k * 1.31 - t * 40) * (.8 + k * .12)) * amp; g.globalAlpha = clamp(.33 + .17 * Math.sin(s * 2.1 - k * .74 + t * 70) - a * .16, .05, 1);
    g.save(); g.translate(0, dy + hh * .44); g.scale(1, -1); g.drawImage(c, 0, Math.max(0, sy * d), c.width, hh * d, x + off, 0, w, hh * .44 + .7); g.restore(); } g.globalAlpha = 1;
  g.drawImage(c, x, by - up, w, h);
}

function boat(x, y, u, s) {
  g.save(); g.translate(x, y + Math.sin(s * 1.1) * 3); g.rotate(Math.sin(s * .8) * .012);
  for (const [px, h] of [[-.40, .2], [-.34, .26], [.42, .23]]) { shape('#e9d9ae', box(px * u, -h * u, .013 * u, (h + .1) * u), 1.5); g.fillStyle = '#a4391f'; for (let k = 0; k < 5; k++) g.fillRect(px * u + 1, (-h + .02 + k * .045) * u, .013 * u - 2, .02 * u); }
  shape('#0d160c', () => { g.moveTo(-.33 * u, -.085 * u); g.quadraticCurveTo(-.27 * u, .03 * u, -.08 * u, .035 * u); g.lineTo(.12 * u, .035 * u); g.quadraticCurveTo(.3 * u, .025 * u, .36 * u, -.12 * u); g.lineTo(.385 * u, -.12 * u); g.lineTo(.375 * u, -.10 * u); g.quadraticCurveTo(.31 * u, .0, .16 * u, -.002 * u); g.lineTo(-.1 * u, -.002 * u); g.quadraticCurveTo(-.25 * u, -.005 * u, -.33 * u, -.085 * u); }, 0); g.strokeStyle = '#6d8a3d'; g.lineWidth = 1.5; g.stroke();
  shape('#a4391f', () => { g.moveTo(-.07 * u, -.002 * u); g.quadraticCurveTo(-.05 * u, -.045 * u, -.01 * u, -.04 * u); g.lineTo(.07 * u, -.002 * u); g.closePath(); }, 1.5); g.strokeStyle = '#d9b452'; g.lineWidth = 2; g.beginPath(); g.moveTo(-.25 * u, -.012 * u); g.quadraticCurveTo(0, .02 * u, .27 * u, -.014 * u); g.stroke();
  g.lineWidth = 1.5; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo((.352 - k * .008) * u, (-.105 + k * .017) * u); g.lineTo((.378 - k * .008) * u, (-.102 + k * .017) * u); g.stroke(); }
  shape('#7d2a16', box(-.13 * u, -.028 * u, .035 * u, .028 * u), 1.5); shape('#d9b452', box(.09 * u, -.022 * u, .05 * u, .02 * u), 1); line('#c9a56a', Math.max(2, .008 * u), [-.27 * u, -.17 * u], [-.12 * u, .10 * u]); shape('#c9a56a', poly([-.128 * u, .072 * u], [-.108 * u, .064 * u], [-.082 * u, .125 * u], [-.10 * u, .13 * u]), 1.5);
  for (let k = 0; k < 9; k++) { g.fillStyle = '#d9b452'; g.beginPath(); g.arc((-.2 + k * .05) * u, (.008 + .008 * Math.sin(k / 8 * 3.14)) * u, .0035 * u, 0, 7); g.fill(); }
  g.restore();
}

const SKY = [[1.5, '#123614'], [1.18, '#1b431a'], [.9, '#2d5620'], [.66, '#4d6e27'], [.46, '#7f8a33'], [.3, '#b99f43'], [.185, '#e3bb58']];
function draw(s) {
  const w = world, R = Math.min(H, W * 1.15), sx = W * mix(.74, .62, t), sy = H * (W < 760 ? mix(.58, .68, t) : mix(.44, .60, t));
  g.fillStyle = GREEN; g.fillRect(0, 0, W, H);
  for (const [r, c] of SKY) { g.fillStyle = c; g.beginPath(); g.arc(sx, sy, r * R, 0, 7); g.fill(); }
  g.save(); g.translate(sx, sy); w.dots.forEach((p, i) => { g.fillStyle = SKY[i][1]; g.fill(p); }); g.restore();
  g.fillStyle = '#fff0bd'; g.beginPath(); g.arc(sx, sy, .088 * R, 0, 7); g.fill();
  /* flat clouds crossing the sun */
  for (const [x, y, len, c, v] of [[.2, .455, .5, '#5d7a2c', 5], [.75, .40, .42, '#93973a', 8], [.5, .50, .36, '#cdab4b', 11]]) { const L = len * R, xx = ((x * W + s * v - t * W * .12 + L) % (W + L * 2)) - L, yy = y * H; g.fillStyle = c; g.beginPath(); g.roundRect(xx, yy, L, .012 * R, 99); g.roundRect(xx + L * .22, yy - .011 * R, L * .44, .014 * R, 99); g.roundRect(xx + L * .5, yy + .01 * R, L * .4, .01 * R, 99); g.fill(); }
  /* birds */
  g.strokeStyle = INK; g.lineWidth = 2; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = (i * 37 % 11) / 11, bx = ((W * .5 + i * 26 + a * 20 + s * 14) % (W * 1.3)) - W * .1, by = H * (.40 + a * .05) + Math.sin(s * .7 + i) * 5, f = Math.sin(s * 6 + i * 1.9) * 4, z = 7 + a * 4; g.beginPath(); g.moveTo(bx - z, by - f); g.quadraticCurveTo(bx - z * .4, by - 3, bx, by); g.quadraticCurveTo(bx + z * .4, by - 3, bx + z, by - f); g.stroke(); }

  g.save(); g.translate(-.1 * T * t, 0); for (const p of w.peaks) { g.fillStyle = '#35552a'; g.fill(p.body); g.fillStyle = '#6d8a3d'; g.fill(p.lit); g.fillStyle = '#eee6b4'; g.fill(p.snow); g.save(); g.clip(p.body); g.lineWidth = 1.5; g.strokeStyle = 'rgba(10,30,10,.5)'; g.stroke(p.hatch); g.strokeStyle = 'rgba(40,64,24,.55)'; g.stroke(p.crag); g.restore(); g.save(); g.clip(p.snow); g.fillStyle = '#eee6b4'; g.fill(p.snow); g.fillStyle = '#b4bd8a'; g.fill(p.shade); g.restore(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(p.body); } g.restore();
  const mist = (y, h, c, v) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 4; i++) { const L = W * .7, x = ((i * W * .52 + s * v - t * W * .3) % (W + L) + W + L) % (W + L) - L; g.roundRect(x, y * H + (i % 2) * h * H * .9, L, h * H, 99); } g.fill(); };
  const layer = (L, ground, dark, lit) => { g.save(); g.translate(-L.f * T * t, 0); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(L.dark); g.stroke(L.ground); g.fillStyle = dark; g.fill(L.dark); g.fillStyle = lit; g.fill(L.lit); g.lineWidth = 1.4; g.strokeStyle = lit; g.globalAlpha = .75; g.stroke(L.needle); g.globalAlpha = 1; g.fillStyle = ground; g.fill(L.ground); g.strokeStyle = lit; g.lineWidth = 1.5; g.globalAlpha = .8; g.stroke(L.tuft); g.globalAlpha = 1; g.fillStyle = '#e3cf83'; g.fill(L.bloom); if (L.cabin) cabin(L.cabin, L.y(L.cabin) + H * .012, H * .1); g.restore(); };
  mist(.655, .016, 'rgba(214,205,130,.42)', 6);
  layer(w.far, '#2f5423', '#2a4d20', '#4c7230');

  /* the town over the river */
  const u = Math.min(H * .78, W * 1.25), river = H * .80, tx = .42 * T * (1 - t) + W * .6;
  if (tx < W + u * 1.2) {
    g.fillStyle = '#143a17'; g.fillRect(0, river, W, H); g.fillStyle = INK; g.fillRect(0, river - 1, W, 4); g.fillStyle = '#1d4a1c'; g.fillRect(0, river + H * .02, W, H * .03); placeTown(tx, river, u, s);
    /* light on the water: it slides past with the river as you scroll and catches fire under the sun */
    const span = W * 1.5; for (const [a, b, c, d] of w.glints) { const near = .35 + b * .75, yy = river + H * .045 + b * b * H * .165 + Math.sin(s * 1.3 + a * 30) * 2.5, x = (((a * span * 7.3 - t * T * .62 * near - s * (7 + d * 12)) % span) + span) % span - W * .25, wob = Math.sin(s * (2.2 + d * 2) + a * 40);
      const sun = clamp(1 - Math.abs(x - sx) / (W * (.09 + b * .15))), len = (16 + d * 58) * (.5 + b) * (.55 + .45 * wob) * (1 + stir * .7); g.globalAlpha = sun > .02 ? .35 + .65 * Math.min(1, sun * 2.2) : .55; g.fillStyle = sun > .02 ? (d > .5 ? '#ffe9a8' : '#d9b452') : '#3b6a2a'; g.beginPath(); g.roundRect(x - len / 2, yy, Math.max(0, len), 2 + b * 2.5, 9); g.fill(); } g.globalAlpha = 1;
    /* slow swells crossing the river */
    g.lineWidth = 2; g.strokeStyle = 'rgba(120,150,70,.30)'; for (let k = 0; k < 7; k++) { const p = (k / 7 + s * .035 + t * .9) % 1, yy = river + H * (.05 + p * p * .17); g.globalAlpha = Math.sin(p * 3.14); g.beginPath(); for (let x = -20; x <= W + 20; x += 16) { const y2 = yy + Math.sin(x / (46 + p * 50) + s * 1.7 + k * 2) * (1.5 + p * 4 + stir * 3), gap = Math.sin(x / (120 + k * 9) + k * 3 + t * 30 - s * .5) > .15; gap ? g.lineTo(x, y2) : g.moveTo(x, y2); } g.stroke(); } g.globalAlpha = 1;
    boat(W * mix(.42, .36, t) + .62 * T * (1 - t), H * .915, Math.min(H * .62, W * .95), s);
  }
  layer(w.mid, '#17391a', '#173817', '#2f5a24'); mist(.86, .014, `rgba(160,180,100,${.2 * (1 - ease(.35, .6, t))})`, 12);
  layer(w.near, '#0a210b', '#0b230c', '#174016');
  const f = g.createLinearGradient(0, H * .88, 0, H); f.addColorStop(0, 'rgba(12,43,15,0)'); f.addColorStop(1, GREEN); g.fillStyle = f; g.fillRect(0, H * .88, W, H * .12 + 1);
}

function size() { W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return; const d = Math.min(devicePixelRatio || 1, W * H > 1.6e6 ? 1.5 : 2); canvas.width = W * d; canvas.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); g.lineJoin = 'round'; T = 3.5 * Math.max(W, H * .8); build(); dirty = true; }
addEventListener('resize', size); addEventListener('scroll', () => dirty = true, { passive: true }); size();
new IntersectionObserver(e => { const on = e.at(-1).isIntersecting; if (on && !seen) { seen = true; last = 0; requestAnimationFrame(frame); } seen = on; }, { rootMargin: '80px' }).observe(trek);
function frame(now) {
  if (!seen) return; requestAnimationFrame(frame); const calm = still.matches; if (calm && !dirty) return; dirty = false;
  const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; const r = trek.getBoundingClientRect(), goal = clamp(-r.top / (r.height - H)); stir = calm ? 0 : mix(stir, clamp(Math.abs(goal - (t ?? goal)) * 9), 1 - Math.exp(-dt * 5)); t = t === null || calm || !dt ? goal : mix(t, goal, 1 - Math.exp(-dt * 9)); draw(calm ? 3 : now / 1000);
}
