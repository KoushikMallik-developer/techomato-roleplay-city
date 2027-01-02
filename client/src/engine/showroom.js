// The looks of Marine Drive Motors: a glass hall under one long white roof, pools beside the way in, the canopy where cars are handed over, and what stands inside.
// Where things stand is in shared/showroom.js. Name and design are our own.
import * as THREE from 'three';
import { CAR_COLORS } from '../../../shared/catalog.js';
import { letters } from './materials.js';
import { M4, band, doors } from './facade.js';
import { bar } from './army.js';
const PI = Math.PI, W = '#f4f3ef', BRONZE = '#8d6a3c', NIGHT = '#24272b', STONE = '#3a3d41', G = '#9aa1a6';
const text = (k, t, x, y, z, w, h, c = W, mat = 'bright') => { const l = letters(t, { face: 'heavy' }), H = Math.min(h, w / l.ratio), a = (H * l.ratio) / 2; k.quad(mat, [x - a, y - H / 2, z], [x + a, y - H / 2, z], [x + a, y + H / 2, z], [x - a, y + H / 2, z], c, [[l.u0, l.v0], [l.u1, l.v0], [l.u1, l.v1], [l.u0, l.v1]]); };
// a roof like a wing: thick in the middle, a thin edge all round, warm wood below with small lamps and a line of light along the edge
function wing(k, x0, x1, z0, z1, y, { rise = 1, edge = 0.16, inset = 3.4, lamps = [], top = W } = {}) {
  const a = [x0 + inset, x1 - inset, z0 + inset, z1 - inset], Y = y + edge, T = y + edge + rise, q = (p, n, m, r) => k.quad('gloss', p, n, m, r, top);
  k.quad('timber_planks', [x0 + 0.3, y, z0 + 0.3], [x1 - 0.3, y, z0 + 0.3], [x1 - 0.3, y, z1 - 0.3], [x0 + 0.3, y, z1 - 0.3], '#c99a68'); k.box('gloss', (x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, edge, z1 - z0, top, 't');
  q([x0, Y, z1], [x1, Y, z1], [a[1], T, a[3]], [a[0], T, a[3]]); q([x1, Y, z0], [x0, Y, z0], [a[0], T, a[2]], [a[1], T, a[2]]); q([x1, Y, z1], [x1, Y, z0], [a[1], T, a[2]], [a[1], T, a[3]]); q([x0, Y, z0], [x0, Y, z1], [a[0], T, a[3]], [a[0], T, a[2]]); q([a[0], T, a[3]], [a[1], T, a[3]], [a[1], T, a[2]], [a[0], T, a[2]]);
  k.quad('timber_planks', [x0 + 0.3, y - 0.012, z1 - 0.3], [x0 + 0.3, y - 0.012, z0 + 0.3], [x1 - 0.3, y - 0.012, z0 + 0.3], [x1 - 0.3, y - 0.012, z1 - 0.3], '#c99a68'); for (const [x, z, w, d] of [[(x0 + x1) / 2, z1 - 0.34, x1 - x0 - 0.7, 0.07], [x0 + 0.34, (z0 + z1) / 2, 0.07, z1 - z0 - 0.7], [x1 - 0.34, (z0 + z1) / 2, 0.07, z1 - z0 - 0.7]]) k.box('glow', x, y - 0.04, z, w, 0.03, d, '#ffe9c4'); for (const [x, z] of lamps) k.box('glow', x, y - 0.035, z, 0.24, 0.025, 0.24, '#fff3dc');
}
export const SHOW_STYLE = {
  luxshow(k, b) {
    const H = 6.2, z = b.d / 2, w = b.w / 2, d = b.inside.door, n = 16, st = b.w / n; k.box('wall_stone', 0, 0, 0, b.w - 0.04, H, b.d - 0.04, STONE, 'sb'); band(k, b, 'floor_stone', 0, 0.3, 0.1, '#55595e');
    // three closed sides: dark stone in long joints, with bronze fins in front of the longer ones
    for (const [r, l, o] of [[PI / 2, b.d, w], [-PI / 2, b.d, w], [PI, b.w, z]]) k.at2(0, 0, r, () => { for (const y of [1.5, 3, 4.5]) k.box('paint', 0, y, o + 0.01, l, 0.035, 0.03, '#1d1f22', 'n'); const m = Math.round(l / (k.lite ? 2 : 0.75)); for (let i = 0; i <= m; i++) { const x = -l / 2 + (i * l) / m; if (r !== PI || Math.abs(x) > 6) k.box('metal', x, 0.3, o + 0.16, 0.07, H - 0.3, 0.26, BRONZE, 'nb'); } if (r === PI) { for (const x of [-3, 3]) { k.box('paint', x, 0.1, o + 0.03, 2.2, 2.6, 0.08, NIGHT, 'n'); k.box('metal', x + 0.8, 1.2, o + 0.1, 0.05, 0.3, 0.06, G); } for (const x of [-5, 0, 5]) k.box('glow', x, 3.3, o + 0.06, 0.5, 0.12, 0.12, '#ffe9c4'); } });
    // the front: panes six metres high between slim fins
    for (let i = 0; i < n; i++) { const a = -w + st * i, c = a + st, m = (a + c) / 2, half = d.w / 2; if (Math.abs(m) < st) { const e = a < -0.01 ? [a, -half] : [half, c]; if (e[1] - e[0] > 0.05) k.quad('pane', [e[0], 0.1, z], [e[1], 0.1, z], [e[1], H, z], [e[0], H, z]); k.quad('pane', [Math.max(-half, a), d.h, z], [Math.min(half, c), d.h, z], [Math.min(half, c), H, z], [Math.max(-half, a), H, z]); } else k.quad('pane', [a, 0.1, z], [c, 0.1, z], [c, H, z], [a, H, z]); if (Math.abs(a) > half) k.box('metal', a, 0, z + 0.06, 0.06, H, 0.34, NIGHT, 'tb'); } k.box('metal', w, 0, z + 0.06, 0.06, H, 0.34, NIGHT, 'tb'); k.box('metal', 0, 0, z, b.w, 0.1, 0.26, NIGHT, 'b');
    // the way in: a frame of bronze around the doors
    doors(k, b, 0, z, d.w, d.h, NIGHT); for (const s of [-1, 1]) k.box('metal', s * (d.w / 2 + 0.3), 0, z + 0.7, 0.36, 4.5, 1.7, BRONZE, 'b'); k.box('metal', 0, 4.2, z + 0.7, d.w + 0.96, 0.36, 1.7, BRONZE); k.box('glow', 0, 4.17, z + 0.7, d.w, 0.03, 0.2, '#fff3dc');
    const lamps = []; for (let x = -w + 2; x < w; x += 4) for (const q of [z + 1.6, z + 3.8]) lamps.push([x, q]); wing(k, -w - 2.2, w + 2.2, -z - 1, z + 5.4, H, { rise: 1.3, inset: 4.4, lamps });
    // the upper storey for machines, set back
    k.box('metal', 0, H + 1.4, -4, 22, 1.5, 8, '#4a4f55', 'b'); for (let i = 0; i < (k.lite ? 11 : 30); i++) k.box('metal', -10.9 + (i * 21.8) / (k.lite ? 10 : 29), H + 1.4, 0.04, 0.08, 1.5, 0.14, '#363a3f', 'nb');
    return [{ x: 0, y: H + 1.35, z: z + 3.3, h: 1.35, color: b.accent }];
  },
};
export const SHOW = {
  slimpost(k) { k.cyl('metal', 0, 0, 0, 0.2, 0.2, 0.05, NIGHT, 16); k.cyl('metal', 0, 0.05, 0, 0.13, 0.13, 6.1, BRONZE, 14); },
  mirrorpool(k, p) { const w = p.w, d = p.d; for (const s of [-1, 1]) { k.box('floor_stone', 0, 0, s * (d / 2 - 0.2), w, 0.42, 0.4, '#54585d', 'b'); k.box('floor_stone', s * (w / 2 - 0.2), 0, 0, 0.4, 0.42, d - 0.8, '#54585d', 'b'); k.box('glow', 0, 0.36, s * (d / 2 - 0.41), w - 0.9, 0.03, 0.02, '#bfe9f2'); } k.quad('paint', [-w / 2 + 0.4, 0.14, d / 2 - 0.4], [w / 2 - 0.4, 0.14, d / 2 - 0.4], [w / 2 - 0.4, 0.14, -d / 2 + 0.4], [-w / 2 + 0.4, 0.14, -d / 2 + 0.4], '#12262c'); k.quad('glassy', [-w / 2 + 0.4, 0.34, d / 2 - 0.4], [w / 2 - 0.4, 0.34, d / 2 - 0.4], [w / 2 - 0.4, 0.34, -d / 2 + 0.4], [-w / 2 + 0.4, 0.34, -d / 2 + 0.4], '#1c3a44');
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 2.7; k.cyl('floor_stone', x, 0.1, 0, 0.3, 0.3, 0.3, '#54585d', 14); k.cyl('ceramic', x, 0.4, 0, 0.03, 0.012, 0.55, '#dff1f5', 6); k.geo('ceramic', new THREE.SphereGeometry(0.09, 8, 6), '#dff1f5', M4(x, 0.95, 0)); } },
  plinth(k) { k.box('floor_stone', 0, 0, 0, 6, 0.3, 3.6, '#54585d', 'b'); k.box('gloss', 0, 0.3, 0, 5.8, 0.03, 3.4, '#1d1f22', 'b'); for (const s of [-1, 1]) k.box('glow', 0, 0.22, s * 1.81, 5.6, 0.04, 0.02, '#ffe9c4'); },
  // the car on the plinth stands along the street
  plinthcar(k, p, view, g) { if (!view?.cars) return; const c = view.cars.still(p.v, CAR_COLORS[p.c]); c.position.set(p.x, 0.12 + 0.34, p.z); c.rotation.y = PI / 2; g.add(c); },
  luxpylon(k, p) { k.box('floor_stone', 0, 0, 0, 1.5, 0.4, 0.9, '#54585d', 'b'); k.box('gloss', 0, 0.4, 0, 1.3, 7.4, 0.5, NIGHT, 'b'); k.box('metal', 0.69, 0.4, 0, 0.1, 7.4, 0.56, p.c); for (const r of [0, PI]) k.at2(0, 0, r, () => { ['MARINE', 'DRIVE', 'MOTORS'].forEach((t, i) => text(k, t, 0, 6.9 - i * 0.5, 0.262, 1.1, 0.34)); k.box('glow', 0, 5.3, 0.25, 1, 0.03, 0.02, '#ffcf87'); text(k, 'NEW CARS', 0, 4.8, 0.262, 1, 0.24, '#e9d3ae'); text(k, 'TEST DRIVES', 0, 4.4, 0.262, 1, 0.24, '#e9d3ae'); }); },
  handover(k, p) { for (const x of [-4.1, 4.1]) for (const z of [-5, 5]) k.cyl('metal', x, 0, z, 0.11, 0.11, 3.7, BRONZE, 12); wing(k, -4.9, 4.9, -6, 6, 3.7, { rise: 0.5, inset: 1.6, lamps: [[-2, -3], [2, -3], [-2, 0], [2, 0], [-2, 3], [2, 3]] });
    k.geo('gloss', new THREE.CylinderGeometry(3, 3, 0.05, 48), '#3a3e43', M4(0, 0.06, 0)); k.geo('glow', new THREE.RingGeometry(3.02, 3.1, 48).rotateX(-PI / 2), '#ffe9c4', M4(0, 0.09, 0)); k.box('wall_walnut', 0, 0, -5.4, 7.6, 3.1, 0.24, '#b98d68', 'b'); text(k, 'YOUR NEW CAR', 0, 2.1, -5.27, 5, 0.5, '#ffe9c4'); for (const x of [-3, 3]) { k.soft('floor_stone', x, 0, -4.7, 0.7, 0.6, 0.7, 0.05, '#54585d'); k.geo('paint', new THREE.SphereGeometry(0.5, 12, 9), '#4c7a3f', M4(x, 0.95, -4.7)); } },
};
const swatch = ['#b3271e', '#d8d9da', '#1d1f22', '#2563b8', '#6d7378', '#c9a24a', '#174a20', '#7a1f2b', '#f4f3ef', '#3a5f7a', '#d9621e', '#4a3a2e'];
const rim = (k, x, y, z, i) => { const r = 0.44, c = ['#c9ced2', '#2a2d31', '#b58a4a', '#9aa1a6'][i % 4], n = [5, 10, 7, 6][i % 4]; k.geo('metal', new THREE.TorusGeometry(r, 0.035, 8, 30), c, M4(x, y, z)); k.geo('paint', new THREE.TorusGeometry(r + 0.07, 0.075, 8, 30), '#17181a', M4(x, y, z - 0.03)); k.geo('metal', new THREE.CylinderGeometry(0.09, 0.09, 0.07, 14).rotateX(PI / 2), c, M4(x, y, z)); for (let q = 0; q < n; q++) { const a = (q / n) * PI * 2; bar(k, 'metal', [x + Math.cos(a) * 0.08, y + Math.sin(a) * 0.08, z + 0.01], [x + Math.cos(a) * r, y + Math.sin(a) * r, z - 0.01], n > 7 ? 0.014 : 0.026, c, 5); } };
export const SHOW_FIT = {
  turntable(k) { k.geo('gloss', new THREE.CylinderGeometry(3.05, 3.1, 0.05, 56), '#2f3338', M4(0, 0.03, 0)); k.geo('lampOn', new THREE.RingGeometry(3.1, 3.15, 56).rotateX(-PI / 2), '#ffe9c4', M4(0, 0.03, 0)); k.geo('metal', new THREE.RingGeometry(2.5, 2.53, 56).rotateX(-PI / 2), BRONZE, M4(0, 0.057, 0)); },
  specstand(k) { k.cyl('metal', 0, 0, 0, 0.2, 0.2, 0.02, NIGHT, 20); k.cyl('metal', 0, 0.02, -0.02, 0.022, 0.022, 1, BRONZE, 8); const m = new THREE.Matrix4().makeRotationX(-0.7).setPosition(0, 1.1, 0.02); k.geo('gloss', new THREE.BoxGeometry(0.46, 0.34, 0.025), NIGHT, m); k.geo('screen', new THREE.PlaneGeometry(0.42, 0.3), '#dfeaf0', new THREE.Matrix4().makeRotationX(-0.7).setPosition(0, 1.112, 0.03)); },
  // a table of stone with samples of paint and leather
  configtable(k) { k.box('wall_walnut', 0, 0, 0, 1.9, 0.86, 0.8, '#b98d68', 'b'); k.soft('floor_stone', 0, 0.86, 0, 2.6, 0.08, 1.3, 0.02, '#e9e7e2'); for (let i = 0; i < 12; i++) k.soft('gloss', -1.05 + (i % 6) * 0.2, 0.94, -0.22 + Math.floor(i / 6) * 0.3, 0.16, 0.02, 0.24, 0.006, swatch[i]); for (let i = 0; i < 4; i++) k.soft('fabric_linen', 0.42 + (i % 2) * 0.42, 0.94, -0.26 + Math.floor(i / 2) * 0.42, 0.36, 0.03, 0.36, 0.01, ['#7a4a2e', '#2a2d31', '#c9a57e', '#e6dfd0'][i]); k.soft('gloss', 1.06, 0.94, 0.42, 0.34, 0.015, 0.24, 0.006, NIGHT); },
  // small bonnets in every colour
  colourwall(k) { k.box('paint', 0, 0, 0, 4.6, 2.3, 0.05, NIGHT); for (let i = 0; i < 12; i++) k.geo('gloss', new THREE.SphereGeometry(0.34, 18, 10, 0, PI).scale(0.95, 1.1, 0.34), swatch[i], M4(-1.9 + (i % 6) * 0.76, 0.66 + Math.floor(i / 6) * 1, 0.03)); k.box('lampOn', 0, 2.26, 0.07, 4.4, 0.03, 0.05, '#fff0d2'); },
  rimwall(k) { k.box('paint', 0, 0, 0, 4.6, 2.3, 0.05, NIGHT); for (let i = 0; i < 8; i++) rim(k, -1.68 + (i % 4) * 1.12, 0.62 + Math.floor(i / 4) * 1.08, 0.12, i); k.box('lampOn', 0, 2.26, 0.07, 4.4, 0.03, 0.05, '#fff0d2'); },
};
