/* The Photos page: every photo on a desk under a magnifying glass. The scrolling day and the darkroom load only when someone picks them at the bottom. */
const $ = q => document.querySelector(q), root = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)').matches, phone = () => innerWidth < innerHeight || innerWidth < 820;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;

/* the list in the page is the one place where names, times and places are written */
const PHOTOS = [...document.querySelectorAll('#sheet a')].map((a, i) => { const [time, ...rest] = a.querySelector('span').textContent.split(', '); return { i, a, id: a.dataset.id, name: a.querySelector('b').textContent, time, where: rest.join(', '), alt: a.querySelector('img').alt, src: a.getAttribute('href') }; });
const by = Object.fromEntries(PHOTOS.map(p => [p.id, p]));

/* ---------- one photo, whole ---------- */
const view = $('#view'); let open = 0;
function show(i) { open = (i + PHOTOS.length) % PHOTOS.length; const p = PHOTOS[open], im = $('#vpic'); im.src = p.src; im.alt = p.alt; $('#vname').textContent = p.name; $('#vwhere').textContent = `${p.time}, ${p.where}`; if (!view.open) view.showModal(); for (const d of [1, -1]) new Image().src = PHOTOS[(open + d + PHOTOS.length) % PHOTOS.length].src; }
const openPhoto = id => show(by[id].i);
$('#prev').onclick = () => show(open - 1); $('#next').onclick = () => show(open + 1); $('#shut').onclick = () => view.close();
view.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(open - 1); if (e.key === 'ArrowRight') show(open + 1); });
view.addEventListener('click', e => { if (e.target === view || e.target.id === 'vpic') view.close(); });
$('#sheet').addEventListener('click', e => { const a = e.target.closest('a'); if (!a || !root.classList.contains('flat') || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openPhoto(a.dataset.id); });
let sx = null; view.addEventListener('pointerdown', e => { sx = e.clientX; }); view.addEventListener('pointerup', e => { const d = sx === null ? 0 : e.clientX - sx; sx = null; if (Math.abs(d) > 60 && e.pointerType === 'touch') show(open + (d < 0 ? 1 : -1)); });

/* ---------- the desk, or one of the two extras ---------- */
const ctx = { PHOTOS, by, openPhoto, still, phone, clamp, mix, view }; let table = null, extra = null, want = '', t = 0, before = 0;
const EXTRA = { '#one-day': 'day', '#darkroom': 'room' };
async function route() {
  const go = want = EXTRA[location.hash] || ''; root.classList.toggle('extra', !!go); if (!go) { extra?.leave(); root.classList.remove('on-light'); scrollTo(0, 0); }
  try {
    if (go) { extra ||= (await import('./extra.js')).makeExtra(ctx); if (want === go) extra.enter(go); }
    else { table ||= (await import('./table.js')).makeTable($('#table'), ctx); if (!want) { table.size(); root.classList.add('ready'); } }
  } catch (e) { /* no 3D here: show the photos as a plain grid */ console.error(e); want = ''; table = null; root.classList.remove('extra', 'on-light'); root.classList.add('flat'); }
}
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, (now - before) / 1000 || .016); before = now; if (want || view.open || !table) return; t += dt; table.frame(t, dt); }
history.scrollRestoration = 'manual'; addEventListener('hashchange', route); addEventListener('resize', () => { if (!want) table?.size(); }); route(); requestAnimationFrame(frame);
