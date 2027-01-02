// Touch and game controllers. Both end up as the same few things the keyboard gives: a direction, a look, and buttons.
import { ITEM } from '../../shared/catalog.js';
import { state, set } from './store.js';
import { KICK_OK } from './game.js';
import { answer } from './asked.js';

export const how = (h) => { if (state.how === h) return; document.body?.classList.toggle('touch', h === 'touch'); document.body?.classList.toggle('pad', h === 'pad'); set({ how: h }); slim(); };
// a small window gets the small arrangement of the play screen, whatever it is steered with
// so little room that the play screen stacks what else stands side by side: a very small phone, a notch, or the largest text. Counted in rem, like the styles (base.css)
export const tight = (w, h, size = 1, notch = 0) => { const rem = Math.min(40, Math.max(14, Math.min(h * 0.0148, w * 0.00834))) * size; return (w - notch) / rem < (h > w ? 24 : 55); };
const notch = () => { try { const d = document.createElement('i'); d.style.cssText = 'position:fixed;visibility:hidden;padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px)'; document.body.append(d); const c = getComputedStyle(d), n = (parseFloat(c.paddingLeft) || 0) + (parseFloat(c.paddingRight) || 0); d.remove(); return n; } catch { return 0; } };
const textSize = () => Math.min(1.3, Math.max(0.9, Number(localStorage.getItem('tc_text')) || 1));
export const slim = () => { const w = window.innerWidth, h = window.innerHeight, on = state.how === 'touch' || w < 940 || h < 540; document.body?.classList.toggle('slim', on); document.body?.classList.toggle('tight', on && tight(w, h, textSize(), notch())); if (on !== state.slim) set({ slim: on }); };
// text size and calm: chosen in Settings, kept in this browser
export const SIZES = [[0.9, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Largest']];
export function comfort() { document.documentElement.style.setProperty('--textsize', textSize()); slim(); document.body?.classList.toggle('calm', localStorage.getItem('tc_calm') === 'on'); }
export const coarse = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches && !globalThis.matchMedia('(any-pointer: fine)').matches;
const DRAWN = new Set(['floor', 'wall', 'roof']);

// fingers on the city itself: one looks around, two zoom. On your plot: tap to place or choose, draw with one, move the view with two
export function touch(game, c) {
  const at = new Map(); let mode = null, pair = null; const aim = (t) => { const b = game.build; b.over = true; b.mouse.set((t.clientX / game.w) * 2 - 1, 1 - (t.clientY / game.h) * 2); b.update(game.cam); };
  const span = () => { const [a, b] = [...at.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  const start = (e) => { e.preventDefault(); how('touch'); game.sound.start(); if (state.typing) document.activeElement?.blur?.(); for (const t of e.changedTouches) at.set(t.identifier, { x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t: performance.now() }); if (at.size === 2) { if (mode === 'draw') game.build.drag = null; mode = 'pair'; pair = span(); } else if (at.size === 1) mode = 'tap'; };
  const move = (e) => {
    e.preventDefault(); for (const t of e.changedTouches) {
      const p = at.get(t.identifier); if (!p) continue; const dx = t.clientX - p.x, dy = t.clientY - p.y; p.x = t.clientX; p.y = t.clientY; if (mode === 'pair') continue; const b = game.build;
      if (mode === 'tap' && Math.hypot(p.x - p.x0, p.y - p.y0) > 9) { mode = b && b.tool && DRAWN.has(ITEM[b.tool].kind) ? 'draw' : 'look'; if (mode === 'draw') { aim({ clientX: p.x0, clientY: p.y0 }); b.down(game.cam); } }
      if (mode === 'draw' && b) aim(t); else if (mode === 'look') game.look(dx * (b ? 1 : 1.9), dy * (b ? 1 : 1.7));
    }
    if (mode === 'pair' && at.size >= 2) { const q = span(), b = game.build, k = pair.d / Math.max(20, q.d); if (b) { b.dist = Math.max(7, Math.min(60, b.dist * k)); b.pan(q.x - pair.x, q.y - pair.y); let a = q.a - pair.a; if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; b.yaw += a; } else game.dist = Math.max(1.6, Math.min(11, game.dist * k)); pair = q; }
  };
  const end = (e) => {
    e.preventDefault(); for (const t of e.changedTouches) {
      const p = at.get(t.identifier); at.delete(t.identifier); if (!p || e.type === 'touchcancel') { if (mode === 'draw' && game.build) game.build.drag = null; continue; } const b = game.build;
      if (mode === 'draw' && b) { aim(t); b.up(); } else if (mode === 'tap' && performance.now() - p.t < 600) { if (b) { aim(t); if (b.moving || (b.tool && !DRAWN.has(ITEM[b.tool].kind))) b.pin(); else { b.down(game.cam); b.up(); } } else if (KICK_OK()) game.kick(); }
    }
    if (!at.size) mode = null;
  };
  const on = [['touchstart', start], ['touchmove', move], ['touchend', end], ['touchcancel', end]]; for (const [n, f] of on) c.addEventListener(n, f, { passive: false }); return () => { for (const [n, f] of on) c.removeEventListener(n, f); };
}

// the standard layout of a browser gamepad
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, BACK = 8, START = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
export const GLYPH = { E: 'A', F: 'X', G: 'LB', B: 'Back', J: 'Menu', K: 'Menu', I: 'Menu', M: 'Menu', L: 'Menu', C: 'Menu', V: 'Menu', P: 'Menu', X: 'Menu', H: 'Menu', T: 'LB', Enter: 'Menu', Esc: 'B', R: 'X' };
const dead = (v, d = 0.16) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));
const REACH = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], canvas.pick';
// where the cross on the controller goes next: the nearest thing you can press in that direction
export function nextFocus(list, from, dx, dy) {
  if (!from) return list[0]?.el; let best = null, cost = 1e9; for (const q of list) { if (q.el === from.el) continue; const x = q.x - from.x, y = q.y - from.y, ahead = x * dx + y * dy, side = Math.abs(x * dy) + Math.abs(y * dx); if (ahead < 4) continue; const c = ahead + side * 2.4; if (c < cost) { cost = c; best = q.el; } } return best;
}
import { pad as chart } from './map/pad.js';
export class Pad {
  // the map: the left stick moves it, the right one and the triggers go closer, A takes what is in the middle, X goes back to you. The cross still walks over the buttons
  steer(m, p, dt, hit, v, [lx, ly, , ry], now) {
    const c = m.chart; if (lx || ly) { c.pan(-lx * dt * 900, -ly * dt * 900); this.focus = false; } const z = v(RT) - v(LT) - ry; if (Math.abs(z) > 0.05) c.zoom(Math.exp(z * dt * 2.2), c.w / 2, c.h / 2, true); if (hit(X)) m.home?.(); if (!hit(A) || this.focus) { if (lx || ly) { this.was = now; return true; } return false; } m.tap?.(); this.was = now; return true;
  }
  constructor(game) { this.g = game; this.was = []; this.again = 0; }
  // the controller shakes: a blow at once, and while driving what the wheels do, ten times a second
  shake(strong, weak, ms) { if (state.how !== 'pad') return; const m = this.read()?.vibrationActuator; try { m?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => {}); } catch { /* not every controller can */ } }
  thud(v) { this.shake(v / 14, v / 9, 140 + Math.min(260, v * 16)); this.thudAt = performance.now() + 220; if (state.how === 'touch') try { navigator.vibrate?.(Math.min(140, v * 9)); } catch { /* not every phone can */ } }
  feel(d) { const t = performance.now(); if (t < (this.thudAt || 0) || t < (this.feltAt || 0)) return; this.feltAt = t + 100; const off = d.air ? 0 : d.wheels.reduce((n, w) => n + (['grass', 'dirt', 'gravel', 'sand'].includes(w.kind) ? 1 : 0), 0) / d.wheels.length, v = Math.min(1, d.speed / 16), a = off * v * 0.34, b = d.skid * v * 0.4 + (d.gas > 0.1 ? d.rpm * 0.05 : 0); if (a + b > 0.05) this.shake(a, b, 130); }
  read() { let l = []; try { l = [...(navigator.getGamepads?.() || [])]; } catch { /* the page may not be allowed to */ } return l.find((p) => p?.connected && p.buttons.length >= 10) || null; }
  root() { return document.querySelector('.veil .panel, .veil .tablet, .veil .device') || document.querySelector('.knock section') || document.querySelector('.build') || document.querySelector('.gate'); }
  spots(root) { return [...root.querySelectorAll(REACH)].map((el) => { const r = el.getBoundingClientRect(); return { el, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; }).filter((q) => q.w > 0); }
  go(dx, dy) { const root = this.root(); if (!root) return; const l = this.spots(root), a = document.activeElement, from = l.find((q) => q.el === a), el = nextFocus(l, from, dx, dy); if (el) { el.focus(); el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); this.focus = true; } else if (from?.el.type === 'range') from.el[dx > 0 ? 'stepUp' : 'stepDown'](); }
  press() { const a = document.activeElement; if (!a || a === document.body || !a.matches?.(REACH)) return false; if (a.type === 'range') return true; a.click(); if (a.matches('input:not([type=checkbox]):not([type=radio]), textarea')) a.focus(); return true; }
  shut() { const x = document.querySelector('.veil .x, .tablet .tbar button, .device .dhead .dbtn, .device .dbar'); if (x) x.click(); else set({ panel: null, target: null, desk: null, deskDone: null }); }
  update(dt) {
    const p = this.read(), g = this.g, s = g.stick; if (!p) { if (this.on) { this.on = false; Object.assign(s, { x: 0, y: 0, gas: null }); if (state.how === 'pad') how('keys'); } return; }
    const v = (i) => p.buttons[i]?.value ?? 0, now = p.buttons.map((b) => b.pressed), hit = (i) => now[i] && !this.was[i], off = (i) => !now[i] && this.was[i], [lx, ly, rx, ry] = [0, 1, 2, 3].map((i) => dead(p.axes[i] || 0)), used = now.some(Boolean) || lx || ly || rx || ry; this.on = true;
    if (used && state.how !== 'pad') { how('pad'); g.sound.start(); } if (state.how !== 'pad') { this.was = now; return; }
    const open = !!(state.panel || state.me?.downed), b = g.build; if (open && chart.chart && state.panel === 'map') { if (this.steer(chart, p, dt, hit, v, [lx, ly, rx, ry], now)) return; } const cross = [[UP, 0, -1], [DOWN, 0, 1], [LEFT, -1, 0], [RIGHT, 1, 0]].find(([i]) => now[i]), t = performance.now();
    if (open || b) { const lean = open && !cross && Math.max(Math.abs(lx), Math.abs(ly)) > 0.6 ? (Math.abs(lx) > Math.abs(ly) ? [0, Math.sign(lx), 0] : [0, 0, Math.sign(ly)]) : null, c = cross || lean; if (!c) this.again = 0; else if (t > this.again) { this.go(c[1], c[2]); this.again = t + (this.again ? 150 : 340); } }
    if (open) { Object.assign(s, { x: 0, y: 0, gas: null }); if (g.booth) { if (rx) g.booth.spin(rx * dt * 3); const z = v(RT) - v(LT); if (Math.abs(z) > 0.05) g.booth.closer(Math.exp(-z * dt * 1.5)); } if (ry) { const q = document.querySelector('.veil .body, .device .dview, .device .bubbles, .device .dhome, .tablet .tfile, .tablet .tlist, .tablet .tview'); if (q) q.scrollTop += ry * dt * 900; } if (hit(A)) this.press(); if (hit(START) && state.me?.downed && !state.panel) set({ panel: 'settings', target: null }); else if (hit(B) || hit(START)) this.shut(); }
    else if (b) {
      if (lx || ly || rx || ry) this.focus = false; b.over = true; b.mouse.set(0, 0.12); b.pan(-lx * dt * 620, -ly * dt * 620); if (rx || ry) b.turn(rx * dt * 420, ry * dt * 300); if (v(RT) > 0.1) b.zoom(-1 * v(RT)); if (v(LT) > 0.1) b.zoom(v(LT));
      if (hit(A)) { if (this.focus) this.press(); else b.down(g.cam); } if (off(A) && !this.focus) b.up(); if (hit(X)) b.key('KeyR'); if (hit(Y)) { if (b.sel) b.move(); } if (hit(B)) { if (!b.key('Escape')) g.closeBuild(); } if (hit(LB)) b.key('PageDown'); if (hit(RB)) b.key('PageUp'); if (hit(BACK)) g.closeBuild();
    } else {
      s.x = lx; s.y = -ly; s.gas = g.ride ? v(RT) - v(LT) || null : null; if (g.army.aim) { if (rx || ry || lx || ly) g.look((rx || lx) * dt * 520, (ry || ly) * dt * 420); if (hit(A) || hit(RT) || hit(RB)) g.army.fire(); if (hit(B) || hit(X)) g.army.stop(); if (hit(START)) set({ panel: 'menu', target: null }); this.was = now; return; } if (rx || ry) g.look(rx * dt * 1150, ry * dt * 820); const key = (i, code) => { if (hit(i)) g.key(code, true); if (off(i)) g.key(code, false); };
      key(A, 'KeyE'); key(X, 'KeyF'); if (!g.ride) key(Y, 'Space'); else key(B, 'Space'); if (hit(LB) && state.car?.seat === 0 && !g.voice.on) g.key('KeyG', true); else if (g.voice.on) key(LB, 'KeyT'); if (hit(RB)) { if (KICK_OK()) g.kick(); else if (g.ride) g.key('KeyU', true); else if (state.near?.part) g.key('KeyY', true); else g.key('KeyN', true); } if (hit(BACK)) g.key('KeyB', true); if (hit(START)) set({ panel: 'menu', target: null });
      if (state.asked.length && (hit(LEFT) || hit(RIGHT))) { answer(g, hit(RIGHT)); this.was = now; return; }
      if (hit(UP)) set({ panel: 'map', target: null }); if (hit(DOWN)) set({ panel: 'phone', target: null }); if (hit(LEFT)) set({ panel: 'jobs', target: null }); if (hit(RIGHT)) set({ panel: 'bag', target: null });
    }
    this.was = now;
  }
}
