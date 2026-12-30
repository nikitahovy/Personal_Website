import a from './a.js'; import b from './b.js'; import c from './c.js';
const GAMES = { ...a, ...b, ...c };
const none = screen => { screen.innerHTML = '<div class="d"><p class="no3d">This demo needs 3D graphics, and they’re turned off in this browser.</p></div>'; };
export function demo(p, screen) {
  try { const d = GAMES[p.id](screen, p); return { ...d, warm() { try { d.g.warm?.(); } catch (e) {} }, start() { try { d.start(); } catch (e) { d.stop(); none(screen); d.start = () => {}; } } }; }
  catch (e) { none(screen); return { start() {}, stop() {} }; }
}
