/* Two extras behind the Photos page: a day you scroll through, and a darkroom where six raw photos develop. */
import { makeDay, STOPS, LENGTH, HAND, clamp, mix, ease } from './day.js';
import { makeRoom } from './room.js';

export function makeExtra({ PHOTOS, by, openPhoto, still, phone, view }) {
const $ = q => document.querySelector(q), root = document.documentElement;

/* ---------- the day ---------- */
const cv = $('#day'), stage = $('#daystage'), sect = { day: $('#daylight'), room: $('#dark') };
const day = makeDay(cv, { still, phone });
if (!day) throw Error('This needs WebGL 2');

let vh = 1, vw = 1, room = null, on = false; const ROOM = 11.95, END = LENGTH + ROOM;
function layout() {
  vw = stage.clientWidth; vh = stage.clientHeight; sect.day.style.height = LENGTH * vh + 'px'; sect.room.style.height = ROOM * vh + 'px'; day.size(vw, vh); /* dots keep clear of the words */ ['.bar .mark', '.bar nav', '.intro p', '.intro .links'].forEach((q, i) => { const b = $(q).getBoundingClientRect(), top = i < 2 ? 0 : scrollY; day.mark.set(b.width ? [b.x + b.width / 2, b.y + b.height / 2 + top, b.width / 2 + 4, b.height / 2 - (i < 2 ? 8 : 0)] : [-999, -999, 0, 0], i * 4); }); room?.size(vw, vh); drawRail(); tagsFor = -1;
}

/* the clock: digits roll while the light changes, and stop on the minute each photo was taken */
const clock = $('#clock'), cap = $('#cap'), label = cap.querySelector('p'), tags = $('#tags'); let told = '', capFor = -1, tagsFor = -1, swapT = 0;
const say = m => { m = Math.round(m) % 1440; const h = Math.floor(m / 60), k = h % 12 || 12, t = `${k}:${String(m % 60).padStart(2, '0')}`; return [t, h < 12 ? 'AM' : 'PM']; };
function tick(m) { const [t, ap] = say(m); if (told === t + ap) return; told = t + ap; clock.innerHTML = [...t].map((c, i) => `<i${c === ':' ? ' class=c' : i === 0 && t.length > 4 ? ' class=one' : ''}>${c}</i>`).join('') + `<small>${ap}</small>`; }
function caption(i) { if (i === capFor) return; const first = capFor < 0; capFor = i; clearTimeout(swapT); label.classList.add('swap'); swapT = setTimeout(() => { const S = STOPS[i], one = S.p.length === 1 && by[S.p[0]]; $('#name').textContent = one ? one.name : ''; $('#where').textContent = one ? one.where : ''; label.classList.remove('swap'); }, first ? 0 : 240); }
function tagDraw(i, on) {
  const S = STOPS[i]; if (tagsFor !== i) { tagsFor = i; tags.innerHTML = S.p.length < 2 ? '' : S.p.map(id => `<p><b>${by[id].name}</b><span>${by[id].time}, ${by[id].where}</span></p>`).join(''); }
  [...tags.children].forEach((e, k) => { const b = day.rects[k]; if (!b) return; e.style.transform = `translate(${b[0]}px,${b[1] + (b[1] < 10 ? 74 : 14)}px)`; e.style.maxWidth = b[2] + 'px'; e.classList.toggle('in', on); });
}

/* ---------- the strip: one slice of every photo, in order ---------- */
const rail = $('#rail'), rc = rail.querySelector('canvas'), mark = rail.querySelector('i'), tip = rail.querySelector('output'), range = rail.querySelector('input'); let slices = [];
function drawRail() {
  const w = rail.clientWidth, h = rail.clientHeight, d = Math.min(2, devicePixelRatio || 1), g = rc.getContext('2d'); if (!w) return; rc.width = w * d; rc.height = h * d; g.scale(d, d);
  const roomW = Math.max(30, w * .07), dayW = w - roomW; let x = 0; slices = [];
  STOPS.forEach((S, i) => { const sw = S.w / LENGTH * dayW, n = S.p.length; S.p.forEach((id, k) => { const a = x + sw * k / n, b = sw / n, im = day.pics[id].bmp; if (im) { const s = Math.max(h / im.height * 1.25, b / im.width), cw = b / s, ch = h / s; g.drawImage(im, clamp(im.width * .5 - cw / 2, 0, im.width - cw), im.height * .42 - ch / 2, cw, ch, a, 0, b + .6, h); } else { g.fillStyle = '#2a2e28'; g.fillRect(a, 0, b + .6, h); } }); slices.push({ x0: x, x1: x + sw, y0: S.from, y1: S.from + S.w, i }); x += sw; });
  const r = g.createLinearGradient(x, 0, x + roomW, 0); r.addColorStop(0, '#120302'); r.addColorStop(.5, '#c81f0c'); r.addColorStop(1, '#3a0703'); g.fillStyle = r; g.fillRect(x, 0, roomW + 1, h); slices.push({ x0: x, x1: x + roomW, y0: LENGTH, y1: LENGTH + ROOM, name: 'The darkroom' }); x += roomW;
}
const toX = s => { const k = slices.find(k => s < k.y1) || slices.at(-1); return k ? mix(k.x0, k.x1, clamp((s - k.y0) / (k.y1 - k.y0))) : 0; }, atX = x => { const k = slices.find(k => x < k.x1) || slices.at(-1); return [k, mix(k.y0, k.y1, clamp((x - k.x0) / (k.x1 - k.x0)))]; };
range.addEventListener('input', () => { const [, s] = atX(range.value / 1000 * rail.clientWidth); scrollTo({ top: s * vh, behavior: 'instant' }); });
/* arrow keys step from photo to photo */
range.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); const s = scrollY / vh, i = slices.findIndex(k => s < k.y1 - .01), k = slices[clamp((i < 0 ? slices.length - 1 : i) + d, 0, slices.length - 1)]; scrollTo({ top: rest(k) * vh, behavior: 'instant' }); });
const rest = k => k.i === 0 ? 1.35 : k.y0 + Math.min(.12, (k.y1 - k.y0) / 2);
const name = k => k.name || `${STOPS[k.i].p.map(id => by[id].name).join(', ')}, ${say(STOPS[k.i].at).join(' ')}`;
rail.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const x = clamp(e.clientX - rail.getBoundingClientRect().left, 0, rail.clientWidth), [k] = atX(x); tip.textContent = name(k); const half = tip.offsetWidth / 2; tip.style.left = clamp(x, half, rail.clientWidth - half) + 'px'; tip.classList.add('in'); }); rail.addEventListener('pointerleave', () => tip.classList.remove('in'));

/* ---------- pointer ---------- */
{
  const go = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, c = day.cur; if (!c.to) { c.x = x; c.y = y; } c.tx = x; c.ty = y; c.to = 1; day.wipe(x, y); day.dirty = true; };
  stage.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') go(e); }); $('#intro').addEventListener('pointermove', e => { if (e.pointerType !== 'touch') go(e); });
  const out = () => { day.cur.to = 0; day.lift(); }; stage.addEventListener('pointerleave', out);
  /* on a phone the swipe that scrolls the page also wipes the glass */
  sect.day.addEventListener('touchmove', e => go(e.touches[0]), { passive: true }); sect.day.addEventListener('touchend', out);
  cv.addEventListener('click', e => { if (scrollY < vh * .8) return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, S = STOPS[day.i], k = day.rects.findIndex(b => x >= b[0] && x < b[0] + b[2] && y >= b[1] && y < b[1] + b[3]); openPhoto(S.p[Math.max(0, k)]); });
}

/* ---------- links inside the page ---------- */
$('#morning').addEventListener('click', () => { if (still) scrollTo({ top: 1.4 * vh, behavior: 'instant' }); else glide(1.4 * vh, 2600); });
let gliding = 0; function glide(y, ms) { const a = scrollY, t0 = performance.now(), id = ++gliding; const f = t => { if (id !== gliding) return; const k = clamp((t - t0) / ms); scrollTo({ top: mix(a, y, k * k * (3 - 2 * k)), behavior: 'instant' }); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); } for (const n of ['wheel', 'touchstart', 'keydown']) addEventListener(n, () => { gliding++; }, { passive: true });

/* ---------- every frame ---------- */
const bar = $('.bar'); let lifted = 0, sm = 0, before = 0, t = 0, born = 0, slow = 0, near = 0;
function frame(now) {
  if (!on) return; requestAnimationFrame(frame); const dt = Math.min(.05, (now - before) / 1000 || .016), gap = now - before; before = now; if (view.open) return; if (!still) t += dt; near ||= now;
  const target = scrollY / vh; sm = still || Math.abs(target - sm) > 1.4 ? target : sm + (target - sm) * Math.min(1, dt * 11); if (Math.abs(target - sm) < .0004) sm = target;
  const inDay = sm < LENGTH, inRoom = target > LENGTH - .9 && target < END;
  if (inDay) {
    if (day.dotsIn && !born) born = now; day.form = still ? 1 : clamp((now - born) / 2300) * (born ? 1 : 0);
    if (!still || day.dirty || target !== sm || day.shownAt !== sm || day.hot) { day.draw(sm, t, dt); day.shownAt = sm; }
    const S = STOPS[day.i], N = STOPS[day.i + 1], cur = day.go > .55 && N ? day.i + 1 : day.i; tick(N ? mix(S.at, N.at, ease(.12, .9, day.go)) : mix(S.at, 1440, ease(S.w - .75, S.w - .15, sm - S.from))); caption(cur); tagDraw(cur, cur === day.i ? day.go < .3 && sm > .5 : day.go > .85); cap.classList.toggle('in', sm > .95 && sm < LENGTH - .12);
    $('#intro').style.opacity = 1 - ease(.12, .62, sm); $('#intro').style.visibility = sm > .7 ? 'hidden' : 'visible';
    /* if the computer can't keep up, draw a little smaller */
    if (!still && now - near > 3500) { slow = gap > 24 ? slow + 1 : Math.max(0, slow - .5); if (slow > 45 && day.scale > .55) { day.scale *= .82; slow = 0; day.size(vw, vh); } }
  }
  if (inRoom) room?.frame(sm - LENGTH, t, dt);
  root.classList.toggle('on-light', (inDay && STOPS[day.i].ink === 'dark' && day.go < .5) || (inRoom && !inDay && room?.lit));
  /* the menu leaves with the darkroom, so it never lies across the photos or the green */
  const off = Math.max(0, target - END + 1); if (off !== lifted) { lifted = off; bar.style.transform = off ? `translateY(${-off * vh}px)` : ''; }
  rail.classList.toggle('in', target > .7 && target < END - .45); mark.style.transform = `translateX(${toX(target)}px)`; if (document.activeElement !== range || !range.matches(':active')) range.value = toX(target) / Math.max(1, rail.clientWidth) * 1000;
  const k = slices.find(k => target < k.y1); if (k && range.dataset.at !== name(k)) { range.dataset.at = name(k); range.setAttribute('aria-valuetext', name(k)); }
}

(async () => { const ids = STOPS.flatMap(s => s.p); await day.small('fog'); let n = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (ids.length) { await day.small(ids.shift()).catch(() => { }); if (++n % 4 === 0) drawRail(); } })); drawRail(); })();
addEventListener('resize', () => { if (!on || (stage.clientWidth === vw && Math.abs(stage.clientHeight - vh) <= 2)) return; const k = scrollY / vh; layout(); scrollTo({ top: k * vh, behavior: 'instant' }); });
const openRoom = () => { if (room) return; room = makeRoom($('#room'), { PHOTOS, by, openPhoto, still, phone, clamp, mix, ease, ROOM }); room.size(vw, vh); };
return {
  enter(which) { on = true; layout(); scrollTo({ top: which === 'room' ? (LENGTH + .9) * vh : 0, behavior: 'instant' }); sm = scrollY / vh; before = performance.now(); if (which === 'room') openRoom(); else setTimeout(openRoom, 1500); requestAnimationFrame(frame); },
  leave() { on = false; gliding++; lifted = 0; bar.style.transform = ''; rail.classList.remove('in'); },
  get parts() { return { day, room }; },
};
}
