/* What every demo is built from: a panel, a few controls, a canvas that keeps itself sharp, and a loop that only runs while you can see it. */
export const INK = { text: '#f1f4df', soft: '#bccbaa', dim: '#4d6b4c', line: 'rgba(241,244,223,.2)', bg: '#081f0b', org: '#e87a2c', blue: '#4f9fd6' };
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function make(setup) {
  return (screen, p) => {
    const root = h(`<div class="d" data-id="${p.id}"></div>`); screen.replaceChildren(root); const timers = new Set(), K = { root, p, acc: p.c, on: false,
      add(html, to = root) { const e = typeof html === 'string' ? h(html) : html; to.append(e); return e; },
      btn(label, fn, to = root, cls = '') { const b = h(`<button type="button" class="k ${cls}">${label}</button>`); b.onclick = () => fn(b); to.append(b); return b; },
      range(label, o, fn, to = root) { const e = h(`<label class="rg"><span>${label}<output></output></span><input type="range" min="${o.min}" max="${o.max}" step="${o.step || 1}" value="${o.value}"></label>`), i = e.querySelector('input'), out = e.querySelector('output'), show = () => { i.style.setProperty('--v', (i.value - o.min) / (o.max - o.min) * 100 + '%'); out.textContent = o.say ? o.say(+i.value) : i.value; }; i.oninput = () => { show(); fn(+i.value); }; show(); to.append(e); e.set = v => { i.value = v; show(); }; e.val = () => +i.value; return e; },
      canvas(to, cls = '') { const c = document.createElement('canvas'); c.className = cls; to.append(c); const g = { c, x: c.getContext('2d'), w: 0, h: 0, at: e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * g.w / r.width, (e.clientY - r.top) * g.h / r.height]; } }, fit = () => { const w = c.clientWidth, hh = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !hh || (w === g.w && hh === g.h)) return; g.w = w; g.h = hh; c.width = w * d; c.height = hh * d; g.x.setTransform(d, 0, 0, d, 0, 0); g.size?.(w, hh); K.draw?.(); }; new ResizeObserver(fit).observe(c); g.fit = fit; queueMicrotask(fit); return g; },
      later(fn, ms) { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; }, clear() { timers.forEach(clearTimeout); timers.clear(); },
      /* keep a list in a new order and let the rows slide there */
      order(list, els) { const a = new Map(els.map(e => [e, e.getBoundingClientRect().top])); els.forEach((e, i) => { if (list.children[i] !== e) list.insertBefore(e, list.children[i] || null); }); if (still) return; const k = list.getBoundingClientRect().height / (list.offsetHeight || 1) || 1; els.forEach(e => { const d = (a.get(e) - e.getBoundingClientRect().top) / k; if (Math.abs(d) > 1) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1)' }); }); } };
    const g = setup(K) || {}; let raf = 0, last = 0; const tick = ms => { raf = requestAnimationFrame(tick); const dt = Math.min(.034, (ms - last) / 1000 || .016); last = ms; g.frame(dt, ms / 1000); };
    return { start() { if (K.on) return; K.on = true; g.start?.(); if (g.frame) { last = performance.now(); raf = requestAnimationFrame(tick); } }, stop() { if (!K.on) return; K.on = false; cancelAnimationFrame(raf); g.stop?.(); }, g, K };
  };
}
