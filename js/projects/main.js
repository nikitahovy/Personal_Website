import * as T from 'three';
import { DATA } from './data.js';
import { PEAKS, TRAIL, onTrail, buildLand, fogU, height, LITE, STILL, SKY, clamp, mix, ease } from './land.js';
import { buildDots } from './dots.js';
import { sculpt } from './sculpt.js';
import { demo } from './demos/index.js';

const $ = (s, r = document) => r.querySelector(s), el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; }, root = document.documentElement;

/* ---------- the page ---------- */
function stageDOM(p, side) {
  const code = p.links.map(([n, h]) => `<a class="btn alt" href="${h}" target="_blank" rel="noopener">${n}</a>`).join('') + (p.priv ? '<span class="priv">The code for this one is private.</span>' : '');
  const s = el(`<div class="stage" data-step="walk" style="--c:${p.c}">
    <div class="words"><h2${side ? ' id="sidename"' : ''}>${p.name}</h2><div class="swap">
      <div class="about"><p>${p.text}</p><ul class="tech">${p.tech.map(t => `<li>${t}</li>`).join('')}</ul><p class="links"><button class="btn try-it" type="button">Try the demo</button>${code}</p></div>
      <div class="try"><p>${p.how}</p><p class="note">A small version I made for this page${p.sample ? ', with made-up data' : ''}.</p><p class="links">${code}</p></div></div></div>
    <ol class="parts">${p.layers.map(([, b, t], i) => `<li style="--i:${i}"><b>${b}</b><span>${t}</span></li>`).join('')}</ol>
    <div class="screen" role="group" aria-label="${p.name} demo"></div></div>`);
  return { p, s, parts: [...s.querySelectorAll('.parts li')], screen: $('.screen', s), game: null, step: 'walk' };
}
const lead = PEAKS.slice(0, 6), stages = lead.map(p => { const sec = el(`<section class="peak" id="${p.id}"><div class="stick"></div></section>`), st = stageDOM(p); st.sec = sec; sec.firstChild.append(st.s); $('#peaks').append(sec); $('.try-it', st.s).onclick = () => jump(st, 'play'); return st; });
const flags = PEAKS.map(p => { const a = el(`<a class="flag${p.lead ? ' lead' : ''}" href="#${p.id}">${p.name}</a>`); $('#flags').append(a); return { a, p }; });

/* the elevation profile along the bottom */
const prof = $('#profile'), Hs = Array.from({ length: 160 }, (_, i) => onTrail(i / 159).y), hi = Math.max(...Hs), yOf = h => 92 - h / hi * 70, line = Hs.map((h, i) => `${i ? 'L' : 'M'}${(i / 159 * 1000).toFixed(1)} ${yOf(h).toFixed(1)}`).join('');
prof.innerHTML = `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d="${line}"/><path class="done" pathLength="1" stroke-dasharray="0 2" d="${line}"/></svg>` + lead.map(p => `<a href="#${p.id}" style="left:${p.at * 100}%;--y:${yOf(onTrail(p.at).y)}%" aria-label="${p.name}"><i></i><span>${p.name}</span></a>`).join('');
const done = $('.done', prof), marks = [...prof.querySelectorAll('a')];

/* ---------- drawing ---------- */
const canvas = $('#gl'); let R, land, dots, ok = true;
try { R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { ok = false; }
const cam = new T.PerspectiveCamera(34, 1, .8, 700), scene = new T.Scene(); let W = 1, H = 1, tall = false, dpr = 1;
if (ok) { R.outputColorSpace = T.LinearSRGBColorSpace; R.setClearColor(new T.Color(SKY).convertLinearToSRGB(), 1); land = buildLand(R.getContext()); dots = buildDots(); scene.add(land.g, dots.g); }

const V = (x, y, z) => new T.Vector3(x, y, z);
/* a pose: where the camera is, where it looks, where on screen that lands, and how far you can see */
const P = (eye, look, sx = 0, sy = 0, fog = [46, 165]) => ({ eye, look, sx, sy, fog });
let poses = {};
function setPoses() {
  const d = tall ? Math.max(24, 9.6 / .6114 / (W / H)) : Math.max(21, 21 * 1.5 / (W / H));
  poses.start = tall ? P(V(-128, 34, 62), V(-62, 4, 0), 0, -.095, [70, 260]) : P(V(-118, 50, 92), V(-34, 2, -4), .10, .02, [90, 330]);
  poses.peak = p => P(V(p.x + 1.5, p.top + 4.6 + d * .20, p.z + d), V(p.x, p.top + 4.3, p.z), tall ? 0 : .125, tall ? -.17 : -.015, [d * 1.3, d * 6]);
  poses.parts = p => { const o = poses.peak(p); if (!tall) { const v = V(p.x, p.top + 4.3, p.z); o.eye.sub(v).multiplyScalar(W / H < 1.55 ? 1.2 : 1.1).add(v); o.sx = .055; } else o.eye.z += 1.5; return o; };
  poses.all = tall ? P(V(0, 190, 60), V(0, 0, 0), 0, 0, [900, 1000]) : P(V(0, Math.max(248, 248 * 1.7 / (W / H)), 110), V(0, 0, 2), 0, .105, [900, 1000]);
}
const mixPose = (a, b, k) => P(a.eye.clone().lerp(b.eye, k), a.look.clone().lerp(b.look, k), mix(a.sx, b.sx, k), mix(a.sy, b.sy, k), [mix(a.fog[0], b.fog[0], k), mix(a.fog[1], b.fog[1], k)]);
/* between two peaks the camera drops down to the trail and follows it */
const walk = lead.map((p, i) => { const u0 = i ? lead[i - 1].at : 0, m = onTrail(mix(u0, p.at, .55)), a = onTrail(mix(u0, p.at, .40)); return { eye: V(m.x - 9, Math.max(m.y, height(m.x - 9, m.z + 13)) + 6.2, m.z + 13), look: V(p.x, p.top * .62, p.z) }; });
function travel(i, k) {
  const a = i ? poses.peak(lead[i - 1]) : poses.start, b = poses.peak(lead[i]), w = walk[i], e = k * k * (3 - 2 * k), o = mixPose(a, b, e), h = (A, M, B) => { const u = 1 - e, c = M.clone().multiplyScalar(2).addScaledVector(A, -.5).addScaledVector(B, -.5); return A.clone().multiplyScalar(u * u).addScaledVector(c, 2 * u * e).addScaledVector(B, e * e); };
  o.eye = h(a.eye, w.eye, b.eye); o.look = h(a.look, w.look, b.look); const s = Math.sin(e * Math.PI); o.sx *= 1 - s * .8; o.sy *= 1 - s * .6; o.fog = [o.fog[0] + s * 22, o.fog[1] + s * 50]; o.eye.y = Math.max(o.eye.y, height(o.eye.x, o.eye.z) + 4.5); return o;
}
const now = { eye: V(0, 0, 0), look: V(0, 0, 0), sx: 0, sy: 0, fog: [50, 160] };
function aim(o) { cam.position.copy(o.eye); cam.lookAt(o.look); cam.setViewOffset(W, H, -o.sx * W, -o.sy * H, W, H); fogU.uFog.value.set(...o.fog); cam.updateMatrixWorld(); now.eye.copy(o.eye); now.look.copy(o.look); now.sx = o.sx; now.sy = o.sy; now.fog = [...o.fog]; }

/* ---------- where we are on the page ---------- */
let top = [], startEnd = 0, allTop = 0, listTop = 0, vh = 1;
function measure() {
  W = innerWidth; H = innerHeight; vh = H; tall = W / H < 1 || W <= 820; dpr = Math.min(devicePixelRatio || 1, 2);
  if (ok) { R.setPixelRatio(dpr * scale); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); land.trail.material.uniforms.uRes.value.set(W / 2, H / 2); land.trail.material.uniforms.uWide.value = LITE ? 1.7 : 1.9; dots.U.uPx.value = R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); dots.U.uAsp.value = W / H; }
  const y = e => e.getBoundingClientRect().top + scrollY; top = stages.map(s => y(s.sec)); allTop = y($('#all')); listTop = y($('#list')); setPoses(); dirty = 3;
}
let veil = 1, scale = 1, dirty = 3, sm = scrollY, flight = null;

/* what a peak shows, given how many screens you have scrolled into it */
const T1 = { rise: [.45, 1.15], look: 1.0, split: [1.7, 2.3], parts: 2.12, flat: [3.0, 3.42], play: 3.36 };
const stateAt = u => ({ rise: clamp((u - T1.rise[0]) / (T1.rise[1] - T1.rise[0])), split: clamp((u - T1.split[0]) / (T1.split[1] - T1.split[0])), flat: clamp((u - T1.flat[0]) / (T1.flat[1] - T1.flat[0])) });
const stepAt = u => u > T1.play ? 'play' : u > T1.parts && u < T1.flat[0] + .08 ? 'parts' : u > T1.look && u < T1.split[0] + .35 ? 'look' : u > T1.look ? 'look' : 'walk';
function setStep(st, step) {
  if (st.step === step) return; st.step = step; st.s.dataset.step = step;
  if (step === 'play') { st.game ??= demo(st.p, st.screen); st.game.start(); } else st.game?.stop();
}
function jump(st, step) { if (st === side) return go(step); const i = stages.indexOf(st), u = { look: 1.35, parts: 2.6, play: 3.75 }[step]; scrollTo({ top: top[i] + u * vh, behavior: 'instant' }); }

/* ---------- projects off the trail open over the map ---------- */
const box = $('#side'), tabs = [...$('#tabs').children]; let side = null, sv = { rise: 0, split: 0, flat: 0 }, want = 'look';
let from = null;
function open(p) { if (!box.open) from = { e: document.activeElement, y: scrollY }; side = stageDOM(p, true); $('#sidestage').replaceWith(side.s); side.s.id = 'sidestage'; $('.try-it', side.s).onclick = () => go('play'); sv = { rise: 0, split: 0, flat: 0 }; root.classList.add('away'); if (!box.open) box.showModal(); fly(poses.peak(p), 2.1); if (ok) dots.show(p); want = 'walk'; go('look', 1500); if (!ok) { side.game = demo(p, side.screen); side.game.start(); } }
let goT = 0; function go(step, wait = 0) { clearTimeout(goT); goT = setTimeout(() => { want = step; }, STILL ? 0 : wait); tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.to === step)); dirty = 3; }
tabs.forEach(b => b.onclick = () => go(b.dataset.to)); $('#close').onclick = () => box.close();
box.addEventListener('close', () => { if (box.open) return; side?.game?.stop(); side = null; root.classList.remove('away'); if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  /* back to the same spot in the list, with the keyboard where it was */
  if (from) { const e = from.e, back = () => { if (!box.open && (!document.activeElement || document.activeElement === document.body)) e?.focus?.({ preventScroll: true }); }; back(); setTimeout(back, 1900); scrollTo({ top: from.y, behavior: 'instant' }); from = null; } fly(null, 1.6); });
function fly(to, secs) { if (STILL || !ok) { dirty = 3; return; } flight = { from: { eye: now.eye.clone(), look: now.look.clone(), sx: now.sx, sy: now.sy, fog: [...now.fog] }, to, t: 0, secs }; dirty = 3; }

function follow(hash) {
  const p = PEAKS.find(p => '#' + p.id === hash); if (!p) return false;
  if (p.lead) { if (box.open) box.close(); jump(stages[p.i], 'look'); } else open(p); return true;
}
addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (!a) return; const h = a.getAttribute('href'); if (follow(h)) { e.preventDefault(); history.replaceState(null, '', h); } else if ($(h)) { e.preventDefault(); scrollTo({ top: h === '#start' || h === '#main' ? 0 : $(h).getBoundingClientRect().top + scrollY, behavior: 'instant' }); } });
addEventListener('hashchange', () => follow(location.hash));
/* the mountains can be clicked too, not only their names */
const nearFlag = e => shown && !box.open && !e.target.closest?.('a,button') ? flags.filter(f => f.a.classList.contains('in')).map(f => [Math.hypot(f.x - e.clientX, (f.y + 22 - e.clientY) * 1.1), f]).filter(a => a[0] < 62).sort((a, b) => a[0] - b[0])[0]?.[1] : null; let overFlag = null;
addEventListener('pointermove', e => { const f = nearFlag(e); if (f === overFlag) return; overFlag?.a.classList.remove('near'); overFlag = f; f?.a.classList.add('near'); root.style.cursor = f ? 'pointer' : ''; });
addEventListener('click', e => { const f = nearFlag(e); if (f) { overFlag?.a.classList.remove('near'); overFlag = null; root.style.cursor = ''; follow('#' + f.p.id); } });

/* ---------- every frame ---------- */
const cur = { x: 9, y: 9, on: 0, to: 0 }; addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; cur.x = e.clientX / innerWidth * 2 - 1; cur.y = 1 - e.clientY / innerHeight * 2; cur.to = 1; dirty = 3; }); document.addEventListener('pointerleave', () => { cur.to = 0; });
const v3 = V(0, 0, 0), a3 = V(0, 0, 0), b3 = V(0, 0, 0), c3 = V(0, 0, 0); let last = 0, slow = 0, idleQ = [], shown = '';
const place = (x, y, z) => v3.set((x / W) * 2 - 1, 1 - (y / H) * 2, z).unproject(cam);
function screenRect(st) { const r = st.screen, s = st.s; return [s.offsetLeft + r.offsetLeft, r.offsetTop, r.offsetWidth, r.offsetHeight]; }

function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (ms - last) / 1000 || .016); last = ms; const t = ms / 1000;
  const y = scrollY, d = y - sm; if (Math.abs(d) > vh * 2.2 && !side) { sm = y; fly(null, 1.7); } else sm = Math.abs(d) < .3 || STILL ? y : sm + d * (1 - Math.exp(-dt * 11));
  /* which part of the page */
  let pose, st = null, s = { rise: 0, split: 0, flat: 0 }, gone = 0, mode = 'start';
  if (side) { mode = 'side'; st = side; const k = dt / 1.25, step = (a, b, r = 1) => a < b ? Math.min(b, a + k * r) : Math.max(b, a - k * r * 1.5); if (STILL) sv = { rise: 1, split: +(want !== 'look'), flat: +(want === 'play') }; else { const R1 = want === 'walk' ? 0 : 1, S1 = want === 'parts' || want === 'play' ? 1 : 0, F1 = want === 'play' ? 1 : 0; sv.rise = step(sv.rise, R1, .72); if (sv.rise > .9 && (S1 || sv.flat <= 0)) sv.split = step(sv.split, S1, want === 'play' ? 1.6 : 1); if (sv.split > .98 || !F1) sv.flat = step(sv.flat, F1, 1.5); } s = sv; pose = poses.peak(st.p); setStep(st, sv.flat > .92 ? 'play' : sv.split > .72 && sv.flat < .1 ? 'parts' : sv.rise > .72 && sv.split < .5 ? 'look' : 'walk'); }
  else if (sm < top[0] - .75 * vh) { const k = ease(vh * .45, top[0] + vh * 1.0, sm); pose = travel(0, k); }
  else if (sm < allTop - vh * .75) {
    let i = 0; while (i < 5 && sm > top[i + 1] - .75 * vh) i++; st = stages[i]; mode = 'peak'; const u = (sm - top[i]) / vh; s = stateAt(u);
    const from = i ? top[i] - .75 * vh : vh * .45; pose = travel(i, i ? clamp((sm - from) / (top[i] + vh * 1.0 - from)) : ease(from, top[0] + vh * 1.0, sm)); gone = mix(i ? lead[i - 1].at : 0, lead[i].at, clamp((sm - from) / (top[i] + vh * .95 - from)));
    stages.forEach((o, j) => setStep(o, j === i ? stepAt(u) : sm > top[j] ? 'play' : 'walk')); if (i && u < .3) setStep(stages[i - 1], 'play');
  } else { mode = 'all'; const k = ease(allTop - vh * .75, allTop + vh * .5, sm); pose = mixPose(poses.peak(lead[5]), poses.all, k); gone = 1; if (sm > allTop + vh * .1) setStep(stages[5], 'walk'); }
  if (mode === 'start') { stages.forEach(o => setStep(o, 'walk')); gone = lead[0].at * clamp((sm - vh * .5) / (vh * 1.4)); }
  if (st && s.split > 0) pose = mixPose(pose, poses.parts(st.p), ease(0, 1, s.split));
  /* long jumps fly straight there instead of racing along the whole trail */
  if (flight) { flight.t += dt / flight.secs; const k = clamp(flight.t), e = k * k * k * (k * (k * 6 - 15) + 10), f = mixPose(flight.from, pose, e), far = flight.from.eye.distanceTo(pose.eye), s1 = Math.sin(e * Math.PI); f.eye.y += s1 * Math.min(46, far * .26); f.eye.z += s1 * Math.min(30, far * .16); f.fog = [f.fog[0] + s1 * far * .7, f.fog[1] + s1 * far * 1.6]; pose = f; if (k >= 1) flight = null; if (!side) s = { rise: s.rise * ease(.55, 1, k), split: s.split * ease(.7, 1, k), flat: s.flat * ease(.75, 1, k) }; dirty = 2; }
  $('.intro').classList.toggle('gone', sm > vh * .55 || !!flight && sm > vh * .3); const onTrailNow = mode === 'peak' || (mode === 'start' && sm > vh * .6); prof.classList.toggle('in', onTrailNow);
  if (!ok) return;
  /* skip drawing when nothing on the canvas can be seen to change */
  const hidden = !side && sm > listTop + vh * .1, busy = Math.abs(d) > .3 || flight || side && (s.flat < 1) || (st && s.rise > 0 && s.flat < 1) || Math.abs(cur.on - cur.to) > .01; if (busy) dirty = 3; if (hidden || dirty <= 0) { if (hidden) { dirty = 3; if (shown) { shown = ''; flags.forEach(f => f.a.classList.remove('in')); } } pump(); return; } dirty--;

  { const w = R.domElement.width, h = R.domElement.height, on = mode === 'all' ? 0 : mode === 'start' ? 1 - .7 * ease(vh * .4, vh, sm) * (1 - s.rise) : st && st.step !== 'walk' ? 1 : .3; veil += (on - veil) * (STILL ? 1 : Math.min(1, dt * 5)); if (Math.abs(on - veil) > .01) dirty = 3; const u = land.mat.uniforms.uVeil.value; if (tall) u.set(h * .30, h * .56, veil * .95, 1); else u.set(w * .17, w * .52, veil * .9, 0); }
  aim(pose); cur.on += (cur.to - cur.on) * Math.min(1, dt * 6); dots.U.uCur.value.set(cur.x, cur.y, STILL ? 0 : cur.on); land.mat.uniforms.uT.value = STILL ? 0 : t; land.trail.material.uniforms.uGone.value = gone;
  if (st) { dots.show(st.p); dots.g.visible = s.rise > 0; dots.pose(s, STILL ? 0 : t, STILL ? -.45 : -.42 + Math.sin(t * .38) * .34, tall); land.mat.uniforms.uHot.value.set(st.p.x, st.p.z, 11, ease(0, .4, s.rise));
    if (s.flat > 0) { const [x, y2, w, h] = screenRect(st), z = .985; a3.copy(place(x + w / 2, y2 + h / 2, z)); b3.copy(place(x + w, y2 + h / 2, z)); c3.copy(place(x + w / 2, y2, z)); const f = 14 / a3.distanceTo(cam.position), sc = p => p.sub(cam.position).multiplyScalar(f).add(cam.position); sc(a3); sc(b3); sc(c3); dots.U.uC.value.copy(a3); dots.U.uX.value.copy(b3.sub(a3)).multiplyScalar(2); dots.U.uY.value.copy(c3.sub(a3)).multiplyScalar(2); }
    if (st.step === 'parts') { if (tall) { const L = st.parts.length, k = side ? Math.floor(t / 2.6) % L : clamp(Math.floor((((sm - top[stages.indexOf(st)]) / vh) - T1.parts) / (T1.flat[0] - T1.parts) * L), 0, L - 1); st.parts.forEach((li, i) => li.classList.toggle('on', i === k)); dots.slabs.forEach((b, i) => { b.edge.opacity *= i === k ? 1.25 : .4; }); }
      else { const x0 = Math.max(...st.parts.map((_, i) => (dots.edgeOf(i, v3).project(cam).x + 1) / 2 * W)), X = Math.min(x0 + 58, W - st.parts[0].offsetWidth - 14); let low = -1e9, push = 0; const at = st.parts.map((li, i) => { dots.edgeOf(i, v3).project(cam); const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H - 13, yy = Math.max(y, low); push = Math.max(push, yy - y); low = yy + li.offsetHeight + 22; return [x, yy]; });
        st.parts.forEach((li, i) => { li.style.transform = `translate(${X.toFixed(1)}px,${(at[i][1] - push / 2).toFixed(1)}px)`; li.style.setProperty('--lead', Math.max(0, X - at[i][0] - 14).toFixed(0) + 'px'); }); } }
  } else { dots.g.visible = false; land.mat.uniforms.uHot.value.w = 0; }

  /* names */
  const some = mode === 'start' && sm < vh * .75 && !flight, every = mode === 'all' && !tall && sm > allTop + vh * .15 && !flight, key = some ? 'some' : every ? 'every' : ''; if (key !== shown) { shown = key; flags.forEach(f => f.a.classList.toggle('in', every || some && !!f.p.lead)); }
  if (key) { const seen = [], edge = every ? $('#list').getBoundingClientRect().top : 1e9; for (const f of flags) { if (!every && !f.p.lead) continue; v3.set(f.p.x, f.p.top + .6, f.p.z).project(cam); const x = (v3.x + 1) / 2 * W, yy = (1 - v3.y) / 2 * H; if (some) f.a.classList.toggle('in', x > (tall ? 30 : W * .3) && x < W - 40 && yy > (tall ? 100 : 70)); else f.a.classList.toggle('in', yy < edge - 6); f.x = x; f.y = yy; f.n = 0; f.w ||= f.a.offsetWidth; seen.push(f); }
    /* names that would touch slide apart, their markers stay on the peak */
    for (let r = 0; r < 4; r++) for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) { const a = seen[i], b = seen[j]; if (Math.abs(a.y - b.y) > 21) continue; const over = (a.w + b.w) / 2 - 12 - Math.abs(a.x + a.n - b.x - b.n); if (over > 0) { const d = Math.sign(a.x - b.x) || 1; a.n = clamp(a.n + d * over / 2, -46, 46); b.n = clamp(b.n - d * over / 2, -46, 46); } }
    for (const f of seen) { const lim = clamp(f.x + f.n, f.w / 2, W - f.w / 2) - f.x; f.a.style.transform = `translate(${(f.x + lim).toFixed(1)}px,${f.y.toFixed(1)}px) translate(-50%,-100%)`; f.a.style.setProperty('--n', -lim.toFixed(1) + 'px'); } }
  done.style.strokeDasharray = `${gone.toFixed(4)} 2`; marks.forEach((m, i) => m.classList.toggle('on', !!st && st.p === lead[i] && s.rise > .2));
  R.render(scene, cam);
  /* if the machine can't keep up, draw a little less sharply */
  if (dt > .024 && !flight) slow++; else slow = Math.max(0, slow - .4); if (slow > 45 && scale > .6) { scale *= .82; slow = 0; measure(); }
  pump();
}
/* prepare the next shapes in spare moments */
let pumpAt = 0; function pump() { const n = performance.now(); if (idleQ.length && n - pumpAt > 260 && !flight && Math.abs(scrollY - sm) < 2) { pumpAt = n; const job = idleQ.shift(); if (typeof job === 'function') job(); else sculpt(job); } }

addEventListener('resize', measure); addEventListener('scroll', () => { dirty = 3; }, { passive: true }); document.fonts?.ready.then(() => { flags.forEach(f => { f.w = 0; }); measure(); }); new ResizeObserver(() => { dirty = 3; }).observe(document.body);
history.scrollRestoration = 'manual';
if (!ok) { root.classList.add('nogl'); measure(); stages.forEach(st => { st.game = demo(st.p, st.screen); st.game.start(); }); if (!follow(location.hash)) scrollTo(0, 0); }
else { measure(); sculpt(lead[0]); idleQ = [...lead.slice(1), ...LITE ? [] : stages.map(st => () => { st.game ??= demo(st.p, st.screen); st.game.warm(); })]; requestAnimationFrame(frame); if (location.hash) setTimeout(() => follow(location.hash), 60); }
if (location.hostname === 'localhost') window.__t = { scene, stages, PEAKS, dots, land, cam, R, sculpt, get s() { return { sm, top, allTop, listTop, vh, scale, side, sv }; }, jump, open, go, poses, aim };
