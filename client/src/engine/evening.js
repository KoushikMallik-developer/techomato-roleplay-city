// What makes the evening: strings of lamps over the shopping streets, porch lights at the homes, cinemas with running lights, a soft glow around every lamp.
// Nothing here is a real light: bright shapes and soft patches cost nothing, and no shader has to be built anew.
import * as THREE from 'three';
import { hash2, SHOPS, ROADS, districtAt, near, along, AREA, LAND } from '../../../shared/world.js';
import { shopKind } from '../../../shared/city.js';
import { letters } from './materials.js';
import { WELCOME } from '../../../shared/welcome.js';
import { picture, POSTER } from './murals.js';

const X = Math.PI / 2, M = () => new THREE.Matrix4(), WARM = '#ffae4a', UV = [[0, 0], [1, 0], [1, 1], [0, 1]], PARTY = ['#ff6a4a', '#ffc24a', '#5ad0ff', '#7dff9a', '#ff7ad0'], bulb = new THREE.OctahedronGeometry(0.06, 0).scale(1, 1.35, 1);
export const stain = (k, x, y, z, w, d, c) => k.quad('pool', [x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], c, UV);
const shine = (k, x, y, z, w, h, c) => k.quad('pool', [x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], c, UV);
// a string of lamps from a to b that hangs through
export function string(k, a, b, sag, colours = null, gap = 0.75) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(4, Math.round(L / (k.lite ? gap * 2 : gap))); let q = null; for (let i = 0; i <= n; i++) { const t = i / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; if (q) { k.quad('metal', q, p, [p[0], p[1] + 0.02, p[2]], [q[0], q[1] + 0.02, q[2]], '#15171a'); k.quad('metal', p, q, [q[0], q[1] + 0.02, q[2]], [p[0], p[1] + 0.02, p[2]], '#15171a'); } if (i && i < n) k.geo('glow', bulb, colours ? colours[i % colours.length] : WARM, M().setPosition(p[0], p[1] - 0.1, p[2])); q = p; } }
// the square in front of the hotel: posts with strings of lamps between them, and a wall that says welcome
export function welcome(k, i, j) {
  const S = WELCOME.site; if (Math.round(S.x / AREA) !== i || Math.round(S.z / AREA) !== j) return; k.at(S.x, S.y + LAND, S.z, S.h); const P = WELCOME.posts, top = 5.4;
  for (const [x, z] of P) { k.cyl('metal', x, 0, z, 0.16, 0.12, 0.5, '#22262a', 10); k.cyl('metal', x, 0.5, z, 0.07, 0.055, top - 0.4, '#22262a', 8); k.geo('metal', bulb.clone().scale(2, 2, 2), '#c9a24a', M().setPosition(x, top + 0.16, z)); }
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]]) string(k, [P[a][0], top, P[a][1]], [P[b][0], top, P[b][1]], a + 2 === b ? 0.5 : 0.8);
  const w = WELCOME.sign; k.box('wall_stone', w.x, -0.3, w.z, w.w, w.h + 0.2, w.d, '#e4dac6', 'b'); k.box('wall_stone', w.x, w.h - 0.1, w.z, w.w + 0.24, 0.12, w.d + 0.2, '#cfc4b2'); for (const s of [1, -1]) k.at2(w.x, w.z + s * (w.d / 2 + 0.02), s > 0 ? 0 : Math.PI, () => { const l = letters('WELCOME', { face: 'fine' }), H = 0.72, W = Math.min(w.w - 0.8, H * l.ratio); k.quad('letters', [-W / 2, 0.24, 0], [W / 2, 0.24, 0], [W / 2, 0.24 + H, 0], [-W / 2, 0.24 + H, 0], '#8c3b2e', [[l.u0, l.v0], [l.u1, l.v0], [l.u1, l.v1], [l.u0, l.v1]]); }); stain(k, w.x, 0.07, w.z + 1.4, 9, 6, '#6e7030'); stain(k, -4, 0.09, 13, 24, 30, '#a87a4a'); stain(k, -20, 0.07, 13, 20, 26, '#4c5224'); stain(k, 9, 0.09, 10, 9, 22, '#7a5a38');
}
// between two lamps that stand across from each other, where there are shops on the avenue
export function festoons(k, side, shops) {
  k.at(0, 0, 0); const l = side.lamps.filter((p) => p.big); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < Math.min(l.length, i + 3); j++) { const p = l[i], q = l[j], d = Math.hypot(p.x - q.x, p.z - q.z); if (d < 12 || d > 18.5 || Math.cos(p.h) * Math.cos(q.h) + Math.sin(p.h) * Math.sin(q.h) > -0.9) continue; const n = shops.filter((s) => Math.hypot(s.x - p.x, s.z - p.z) < 34).length; if (n < 2) continue; const D = districtAt(p.x, p.z), gay = /Chandni|Kamal|Old Harbour|Palm|Marina|Mango/.test(D), a = [p.x, p.y + 7.2, p.z], b = [q.x, q.y + 7.2, q.z]; string(k, a, b, 0.9, gay ? PARTY : null); if (!k.lite && gay) { string(k, [a[0], a[1] - 0.8, a[2]], b, 1.5, PARTY); } }
}
// the light of the street lamps along a whole road, brighter under each pair and never quite gone between them
export function* ribbon(k, i, j, lite) {
  k.at(0, 0, 0); let n = 0; const seen = new Set(), half = AREA / 2, O = {}; for (const { r } of near(i, j).segs) {
    if (seen.has(r) || !['avenue', 'street', 'highway'].includes(r.kind)) continue; seen.add(r); const a = (r.t0 || 0) + 5, b = r.len - (r.t1 || 0) - 5, big = r.kind !== 'street', m = b > a ? Math.floor((b - a) / (big ? 34 : 38)) + 1 : 1, gap = Math.max(12, (b - a) / m), c = big ? '#cfa577' : '#8f7450', W = r.half + (r.walk > 1.5 ? r.walk : 1), part = lite ? 2 : 4;
    const at = (s, o, up) => { along(r, s, O); return [O.x + O.dz * o, O.y + up, O.z - O.dx * o]; }, v = (o) => 0.5 + (o / W) * 0.46, u = (s) => { const f = (s - a) / gap - 0.5; return 0.5 + Math.abs(f - Math.round(f)) * 0.62; }, strips = r.walk > 1.5 ? [[-W, -r.half, LAND + 0.03], [-r.half, r.half, 0.045], [r.half, W, LAND + 0.03]] : [[-r.half, r.half, 0.045]];
    for (let q = Math.floor(-a / gap * part); ; q++) { const s = Math.max(0, a + (q / part) * gap), e = Math.min(r.len, a + ((q + 1) / part) * gap); if (s >= r.len) break; if (e <= s) continue; along(r, (s + e) / 2, O); if (Math.abs(O.x - i * AREA) > half || Math.abs(O.z - j * AREA) > half) continue; const us = u(s), ue = u(e); for (const [o1, o2, up] of strips) k.quad('pool', at(s, o2, up), at(s, o1, up), at(e, o1, up), at(e, o2, up), c, [[us, v(o2)], [us, v(o1)], [ue, v(o1)], [ue, v(o2)]]); if (++n % 8 === 0) yield; }
  }
}
// lamp beside the door, a warm patch on the porch and on the wall, light over the garage
export function porch(k, p, Y) {
  k.turn(p); k.at(p.x, 0.12, p.z); const r = hash2(Math.round(p.x), Math.round(p.z), 751); if (r > 0.86) { k.turn(null); return; } const f = Y.porch ? Y.porch[1] : Y.face, up = Y.porch ? Y.porch[4] : 0.05, x = Y.door + (Y.door > (Y.drive[0] + Y.drive[2]) / 2 ? 0.95 : -0.95);
  k.box('metal', x, up + 1.95, f + 0.09, 0.05, 0.05, 0.16, '#22262a'); k.cyl('glow', x, up + 1.72, f + 0.18, 0.06, 0.09, 0.24, '#ffd89a', k.lite ? 5 : 8); k.cyl('metal', x, up + 1.96, f + 0.18, 0.12, 0.03, 0.08, '#22262a', k.lite ? 5 : 8); shine(k, x, up + 1.75, f + 0.07, 3, 3, '#c98a48'); stain(k, Y.door, up + 0.04, f + 1.2, 4.6, 3.6, '#d9984e'); if (Y.porch) stain(k, Y.door, 0.05, Y.porch[3] + 1.4, 4, 3.4, '#8a6034');
  if (r < 0.5) stain(k, (Y.drive[0] + Y.drive[2]) / 2, 0.06, Y.drive[1] + 2.1, Math.min(6, Y.drive[2] - Y.drive[0] + 2), 4.6, '#a8804e'); k.turn(null); k.at(0, 0, 0);
}
/* ---------- cinemas ---------- */
const FILMS = [['THE TARA', 'THE LAST MANGO', 7], ['CHITRA', 'MONSOON AT PLATFORM NINE', 4], ['REGENT', 'THE LAST MANGO', 7], ['NEEL MAHAL', 'KITE RUNNERS OF KAMAL LANE', 6], ['PALM SCREEN', 'ONE CUP BEFORE SUNRISE', 7], ['HARBOUR HALL', 'THE LIGHTHOUSE COOK', 4]];
let halls = null; // one old house front on an avenue in some districts
const hallOf = (p) => { if (!halls) { halls = new Map(); const want = ['Rajpath', 'Lakeside', 'Marina', 'Kamal Nagar', 'Palm Beach', 'Old Harbour']; for (const s of SHOPS) { const d = want.indexOf(districtAt(s.x, s.z)); if (d < 0 || [...halls.values()].includes(d) || ROADS[s.road].kind !== 'avenue' || s.w < 15 || s.w > 34 || !['loft', 'main'].includes(shopKind(s))) continue; halls.set(s, d); } } return halls.get(p); };
export const cinemas = () => { hallOf(null); return [...halls.keys()]; };
const text = (k, m, t, x, y, z, w, h, c, face) => { const l = letters(t, { face }), H = Math.min(h, w / l.ratio), W = H * l.ratio; k.quad(m, [x - W / 2, y - H / 2, z], [x + W / 2, y - H / 2, z], [x + W / 2, y + H / 2, z], [x - W / 2, y + H / 2, z], c, [[l.u0, l.v0], [l.u1, l.v0], [l.u1, l.v1], [l.u0, l.v1]]); };
// lamps that run along the edge of something: from a to b, on a face that looks along n
export function chase(k, a, b, n, size = 0.09, gap = 0.3, i0 = 0) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), N = Math.max(1, Math.round(L / gap)), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L], u = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]]; for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], v = (s, q) => [c[0] + (d[0] * s + u[0] * q) * size, c[1] + (d[1] * s + u[1] * q) * size, c[2] + (d[2] * s + u[2] * q) * size], e = (((i + i0) % 4) + 0.5) / 4; k.quad('bulbs', v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), '#ffe0a0', [[e, 0.5], [e, 0.5], [e, 0.5], [e, 0.5]]); } }
export function cinema(k, p) {
  const h = hallOf(p); if (h === undefined) return; const [name, film, poster] = FILMS[h], red = ['#8a1f24', '#1f4f5a', '#7a2f5a', '#a8481f', '#1f5a6a', '#2f3f6a'][h], z = p.d / 2 - 0.62, w = Math.min(12, p.w - 3), D = 2.6; k.turn(p); k.at(p.x, 0.12, p.z);
  // the canopy with its white boards on three sides
  k.box('gloss', 0, 3.75, z + D / 2, w, 1.75, D, red, 'n'); k.box('metal', 0, 3.62, z + D / 2, w + 0.2, 0.14, D + 0.12, '#d9b45a', 'n'); k.box('metal', 0, 5.48, z + D / 2, w + 0.2, 0.14, D + 0.12, '#d9b45a', 'n'); k.box('glow', 0, 3.98, z + D + 0.01, w - 0.9, 1.25, 0.06, '#fff6e2', 'n'); text(k, 'letters', 'NOW SHOWING', 0, 4.98, z + D + 0.06, w - 2, 0.3, '#a8241c', 'tall'); text(k, 'letters', film, 0, 4.42, z + D + 0.06, w - 1.4, 0.72, '#1b1f24', 'heavy');
  for (const s of [-1, 1]) k.at2((s * w) / 2, z + D / 2, s * X, () => { k.box('glow', 0, 3.98, 0.02, D - 0.6, 1.25, 0.04, '#fff6e2', 'n'); text(k, 'letters', name, 0, 4.6, 0.06, D - 0.8, 0.6, '#1b1f24', 'heavy'); chase(k, [-D / 2, 3.85, 0.07], [D / 2, 3.85, 0.07], [0, 0, 1]); chase(k, [-D / 2, 5.36, 0.07], [D / 2, 5.36, 0.07], [0, 0, 1], 0.09, 0.3, 2); });
  chase(k, [-w / 2, 3.85, z + D + 0.05], [w / 2, 3.85, z + D + 0.05], [0, 0, 1]); chase(k, [w / 2, 5.36, z + D + 0.05], [-w / 2, 5.36, z + D + 0.05], [0, 0, 1]); for (let r = 0; r < (k.lite ? 1 : 4); r++) chase(k, [w / 2 - 0.3, 3.6, z + 0.5 + r * 0.6], [-w / 2 + 0.3, 3.6, z + 0.5 + r * 0.6], [0, -1, 0], 0.1, 0.55, r); stain(k, 0, 0.06, z + 2, w + 6, 9, '#ffc070'); shine(k, 0, 4.7, z + D + 0.25, w + 5, 6, '#a86a38');
  // the tall sign over the roof line
  const N = name.replace('THE ', ''), n = N.length, H = n * 1.05 + 0.8, y0 = 6.2, sx = -w / 2 + 0.8; k.box('gloss', sx, y0, z + 1, 0.4, H, 1.5, red); k.box('metal', sx, y0 + H, z + 1, 0.5, 0.16, 1.6, '#d9b45a'); k.geo('metal', new THREE.SphereGeometry(0.42, k.lite ? 8 : 16, 8), '#d9b45a', M().setPosition(sx, y0 + H + 0.5, z + 1)); for (const s of [-1, 1]) k.at2(sx + s * 0.21, z + 1, s * X, () => { [...N].forEach((c, i) => text(k, 'bright', c, 0, y0 + H - 0.9 - i * 1.05, 0.01, 1, 0.98, '#ffe6a8', 'heavy')); chase(k, [-0.66, y0, 0.02], [-0.66, y0 + H, 0.02], [0, 0, 1], 0.075, 0.28); chase(k, [0.66, y0 + H, 0.02], [0.66, y0, 0.02], [0, 0, 1], 0.075, 0.28); }); for (const y of [y0 + 0.4, y0 + H - 0.4]) k.box('metal', sx, y, z + 0.12, 0.12, 0.12, 0.6, '#2a2d31');
  // what is on, in frames beside the doors
  for (const [s, q] of [[-1, poster], [1, 4 + ((poster + 1) % 4)]]) { const x = s * (w / 2 - 1.1); k.box('metal', x, 0.75, z + 0.1, 1.5, 1.5, 0.12, '#d9b45a'); picture(k, x, 0.83, z + 0.17, 1.34, 1.34, POSTER[q - 4], 'poster'); } k.turn(null); k.at(0, 0, 0);
}
/* ---------- a soft glow around the lamps ---------- */
export class Halos {
  constructor(root, mats, lite) {
    this.u = { uNight: mats.sky.night, uH: { value: 700 } }; this.g = new THREE.BufferGeometry(); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: 'attribute vec4 tone; uniform float uNight, uH; varying vec3 vT; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); float d = -v.z; vT = tone.rgb * uNight * (1.0 - smoothstep(170.0, 230.0, d)); v.xyz *= 1.0 - 0.4 / max(d, 1.0); gl_Position = uNight < 0.03 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v; gl_PointSize = min(uH * tone.a / max(d, 1.0), 260.0); }', fragmentShader: 'varying vec3 vT; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = max(0.0, 1.0 - d); gl_FragColor = vec4(vT * (a * a * a * 0.55 + a * a * a * a * a * a * 0.9), 1.0); }' });
    this.mesh = new THREE.Points(this.g, m); this.mesh.frustumCulled = false; this.mesh.name = 'halos'; root.add(this.mesh); this.lite = lite;
  }
  // list: [{ x, y, z, big, h }]
  set(list) { const n = list.length, p = new Float32Array(n * 3), t = new Float32Array(n * 4); list.forEach((l, i) => { const o = l.big ? 2.5 : 0; p.set([l.x + Math.cos(l.h) * o, l.y + (l.big ? 8.5 : 4.4), l.z - Math.sin(l.h) * o], i * 3); t.set(l.big ? [0.95, 0.72, 0.42, 3.4] : [1, 0.7, 0.36, 2.2], i * 4); }); this.g.dispose(); this.g = this.mesh.geometry = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.g.setAttribute('tone', new THREE.BufferAttribute(t, 4)); }
  // h: height of the picture in dots, fov: the angle of the camera
  look(cam, h) { this.u.uH.value = h / (2 * Math.tan((cam.fov * Math.PI) / 360)); this.mesh.visible = this.u.uNight.value > 0.03; }
}
