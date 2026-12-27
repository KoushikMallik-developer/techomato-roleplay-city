// Vehicles of the city's services: fire engine, works truck, and the town bus. Our own designs.
import { M, tint, of, lerp, clamp, LIGHT } from './mesh.js';
import { arc, round } from './shell.js';
import { PART } from './openings.js';
import { lamp, grille, plateSpot, wheelhouse, seat } from './parts.js';
import { hull, rect, footline, door, bigMirror, wipers, frame, shutter, trimmed, twin, flash, cabin, sides, L2, INNER } from './heavy.js';

const coat = (h, o = {}) => ({ ...tint(M.paint, h), p: 0, r: 0.34, ...o }), REFLECT = (h) => of(tint(M.gloss, h), { r: 0.28, k: 0.4 });
// an outline of a door from its front edge to its back edge. Above a wheel [z, y, r] its foot follows the arch
export function doorway(za, zb, y0, y1, w = null) { const o = []; if (!w) o.push([za, y0], [zb, y0]); else { const [c, h, r] = w, d = y0 > h ? Math.sqrt(Math.max(0, r * r - (y0 - h) ** 2)) : r, up = (z) => (Math.abs(z - c) < d ? h + Math.sqrt(Math.max(0, r * r - (z - c) ** 2)) : y0), Z = [...L2(za, zb, 26), c + d, c - d].filter((z) => z <= za + 1e-9 && z >= zb - 1e-9).sort((a, b) => b - a); for (const z of Z) o.push([z, Math.max(y0, up(z))]); } const n = Math.ceil((y1 - y0) / 0.05), e = o[o.length - 1][1], s = o[0][1]; return [...o, ...L2(e, y1, n).slice(1).map((y) => [zb, y]), ...L2(y1, s, n).slice(0, -1).map((y) => [za, y])]; }
// the lower edge of the skin, up and around the first door, where that door ends in the wheel arch
function around(k, c, wheel) { const [a, b] = c.doors[0], [z, h, r] = wheel, n = k.q ? 6 : 24, all = footline(c.z1 - 0.3, c.z0 + 0.1, c.y0, [wheel], n), d = doorway(a, b, c.foot, c.head, wheel); if (Math.abs(a - z) >= r) return { foot: all, first: false }; const end = z - Math.sqrt(Math.max(0, r * r - (c.foot - h) ** 2)); return { first: true, foot: [...all.filter(([x, y]) => x > a + 1e-6 && (x > z || y >= h)), d[0], ...d.slice(d.findIndex((p) => p[0] === b)).reverse(), ...all.filter(([x, y]) => x < z && y < c.foot - 1e-6)].filter((p, i, l) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 1e-5), end }; }
const near = (k) => k.q === 0 && !k.lite;
// the cab of a truck with its engine below: shared by all bigger work vehicles
export const cabOf = (c) => ({ round: 0.13, rf: 0.24, rr: 0.07, bowF: 0.09, ...c });
export function cab(k, c) {
  const q = k.q, H = hull(k, cabOf(c)), W2 = c.W / 2, ra = c.R + 0.1, wheel = [c.ax, c.R, ra], win = c.win, doors = c.doors.map(([a, b]) => ({ a, b, out: doorway(a, b, c.foot, c.head, wheel), win: round([[a - 0.07 - (a === c.doors[0][0] ? 0 : 0), win[0]], [b + 0.08, win[0]], [b + 0.08, win[1]], [a - 0.07 - (a === c.doors[0][0] ? 0.17 : 0), win[1]]], 0.05, 4) })), screen = [[0, c.screen[0]], [c.screen[2] - 0.02, c.screen[0]], [c.screen[2], c.screen[0] + 0.03], [c.screen[2] - 0.05, c.screen[1] - 0.03], [c.screen[2] - 0.08, c.screen[1]], [0, c.screen[1]]], body = c.paint;
  k.plates ||= []; sides(k, (m) => {
    const face = (k) => k.as(PART.bumperFront, () => c.front(k, H, m)); H.look(face);
    const f = around(k, c, wheel); H.skin(body, { foot: f.foot, screen, holes: doors.slice(f.first ? 1 : 0).map((d) => d.out) });
    H.draw(face); H.pane(screen, H.r.F0, PART.screen); doors.forEach((d, i) => door(k, H, d.out, d.win, 1 + i * 2 + (m > 0 ? 0 : 1), c.doorPaint || body, { grip: [d.b + 0.2, c.grip] })); if (q < 2) { wheelhouse(k, (z, y) => H.x(z, Math.max(c.y0 + 0.01, y)), c.R, c.ax, ra, 0.5, c.y0 + 0.01); bigMirror(k, H.x(c.doors[0][0], win[0]) - 0.02, win[0] + 0.1, c.doors[0][0] + 0.06, m > 0 ? PART.mirrorLeft : PART.mirrorRight, M.black, 0.5); }
    // the lip of the wheel arch, and a step below the door
    if (q === 0) { const a = footline(c.ax + 1, c.ax - 1, c.y0, [wheel], 24).slice(1, -1); k.tube(a.map(([z, y]) => H.at(z, y, 0.004)), 0.02, M.black, { seg: 8 }); } c.side?.(k, H, m, doors);
  });
  H.roof(c.roofPaint || body, 0.04); wipers(k, (x, y) => { const p = H.sh.point(...H.r.F0(Math.abs(x), y), 0.02); return [p[0] * Math.sign(x || 1), p[1], p[2]]; }, c.screen[0], [[-0.1, -0.95, 0.06], [0.75, -0.05, 0.06]]);
  cabin(k, { W: c.inner ?? c.W, y: c.floor, z: c.dashZ ?? c.z1 - 0.24, dashY: c.screen[0] - 0.02, bench: c.bench ?? null, back: c.z0 + 0.05 }); return { H, doors };
}
const hinge = (H, z, m) => ({ p: [m * (H.x(z, 1) - 0.03), 1, z - 0.012], a: [0, 1, 0], open: -m * 1.2 });
const RED3 = [[M.tail, 0], [M.brake, 1], [M.left, 2], [M.back, 3]];
// a tall tail lamp of round lenses
export function stackLamp(k, x, y, z, n = 3, r = 0.062) { k.as(k.tag, () => { const l = [M.brake, M.left, M.tail, M.back].slice(0, n); k.soft(x, y + (n - 1) * r * 1.15, z + 0.012, r * 2.7, n * r * 2.35 + 0.04, 0.035, 0.02, M.black); l.forEach((m, i) => { const Y = y + i * r * 2.3; k.lathe(x, Y, z - 0.006, [[r * 1.08, 0], [r * 1.06, -0.012], [r * 0.94, -0.014], [r * 0.9, -0.004]].reverse(), M.chrome, { axis: 'z', seg: 24 }); k.lathe(x, Y, z - 0.006, [[r * 0.92, -0.004], [r * 0.7, -0.016], [0, -0.02]].reverse(), m, { axis: 'z', seg: 24 }); }); }); }

/* ---------- the fire engine ---------- */
const FIRE = coat('#b01c16'), WHITE = coat('#f1efe9'), YEL = REFLECT('#e9d21c'), ALU = tint(M.alloy, '#a4a9ae'), GEAR = tint(M.black, '#2a2c30');
const fireFront = (k, H, m) => {
  const { sh, r, q } = H, F = (x, y) => r.F0(x, y), S = r.S, on = (l) => l.map(([x, y]) => F(x, y)), z1 = H.o.z1;
  sh.panel(k, [F(0, 1.42), ...H.F([[0.001, 1.42], [1.05, 1.42]]).slice(1), S(z1 - 0.34, 1.42), S(z1 - 0.36, 1.58), ...H.F([[1.05, 1.58], [0.001, 1.58]]), F(0, 1.58)], WHITE, { gap: 0, fold: 0, off: 0.003 });
  // the grille: a black field with four strong bars, and the emblem place in the middle
  grille(k, sh, F, H.F(round([[0, 0.98], [0.66, 0.98], [0.74, 1.32], [0, 1.34]], [0, 0.05, 0.06, 0])), { bars: 4, y0: 0.99, y1: 1.33, x1: 0.7, w: 0.034, frame: M.chrome, rim: 0.022, m: M.chrome }); if (q < 2) { const p = sh.point(...F(0.0001, 1.16), 0.03); k.lathe(p[0], p[1], p[2], [[0.085, -0.01], [0.085, 0.012], [0.07, 0.02], [0, 0.022]], tint(M.gloss, '#c79a2a'), { axis: 'z', seg: 24 }); }
  // steel bumper with lamps let into it
  k.soft(0.3, 0.66, z1 - 0.02, 1.52, 0.4, 0.2, 0.05, WHITE, 3); if (q < 2) k.soft(0.3, 0.875, z1 - 0.02, 0.62, 0.02, 0.18, 0.006, GEAR); k.at(H.W2 - 0.14, 0.66, z1 - 0.13, () => k.soft(0, 0, 0, 0.32, 0.4, 0.26, 0.06, WHITE, 3), 0.62);
  const lampAt = (x, y, R, mm) => { k.lathe(x, y, z1 + 0.08, [[R * 1.12, -0.01], [R * 1.12, 0.012], [R * 1.0, 0.014], [R * 0.95, 0.0]], M.chrome, { axis: 'z', seg: 26 }); k.lathe(x, y, z1 + 0.08, [[R * 0.97, 0.0], [R * 0.8, 0.018], [0, 0.026]], mm, { axis: 'z', seg: 26 }); if (q === 0) k.lathe(x, y, z1 + 0.105, [[R * 0.42, 0.0], [R * 0.36, 0.006], [0, 0.008]], M.reflector, { axis: 'z', seg: 18 }); };
  if (q === 2) { k.box(0.8, 0.7, z1 + 0.085, 0.4, 0.16, 0.02, M.head); return; } k.soft(0.79, 0.68, z1 + 0.07, 0.5, 0.21, 0.04, 0.05, M.black, 3); lampAt(0.68, 0.68, 0.078, M.head); lampAt(0.88, 0.68, 0.078, M.head); k.soft(1.0, 0.68, z1 + 0.09, 0.05, 0.12, 0.03, 0.012, M.left); k.soft(0.25, 0.6, z1 + 0.082, 0.16, 0.06, 0.02, 0.01, of(M.tail, { c: [24, 74, 235], l: LIGHT.blue }));
};
const FIRE_CAB = { W: 2.44, z1: 4.1, z0: 1.42, y0: 0.62, y1: 2.86, nose: [[0.6, 0], [1.5, -0.01], [2.6, -0.14], [2.86, -0.2]] }, FIRE_BODY = { W: 2.5, z1: 1.34, z0: -4.12, y0: 0.62, y1: 2.92, rf: 0.05, rr: 0.05, round: 0.05, bowF: 0, taperF: 0 };
export const FIRE_HULLS = [cabOf(FIRE_CAB), FIRE_BODY];
export const engine1 = {
  W: 2.5, L: 8.4, H: 3.4, R: 0.52, axle: [2.85, -2.35], track: 2.12, wheels: { R: 0.52, tw: 0.3, style: 'dish', rim: 0.56, cap: '#c9ccd0' }, eyes: [0.78, 0.68, 1.02, 1.1],
  draw(k) {
    const q = k.q, c = { ...FIRE_CAB, ax: 2.85, R: 0.52, foot: 0.9, head: 2.6, win: [1.66, 2.5], doors: [[3.72, 2.76], [2.68, 1.56]], screen: [1.66, 2.58, 1.06], grip: 1.52, floor: 1.12, bench: 1.86, paint: FIRE, roofPaint: WHITE, front: fireFront,
      side(k, H, m, doors) { // the white band and the yellow line run over the doors
        const part = (z) => (z < 3.72 && z > 2.72 ? 1 : z <= 2.72 && z > 1.56 ? 3 : 0), band = (y0, y1, mm, off) => { for (const [a, b] of [[3.86, 3.725], [3.715, 2.765], [2.675, 1.565], [1.555, 1.46]]) k.as(part((a + b) / 2) ? part((a + b) / 2) + (m > 0 ? 0 : 1) : 0, () => H.on(rect(a, y0, b, y1), mm, off)); H.line([2.72, y0], [2.72, y1], 0.02, FIRE); }; band(1.42, 1.58, WHITE, 0.006); band(1.33, 1.4, YEL, 0.006); if (k.q < 2) { k.soft(H.W2 - 0.12, 0.72, 1.86, 0.2, 0.05, 0.62, 0.015, GEAR); k.soft(H.W2 - 0.12, 0.72, 3.6, 0.2, 0.05, 0.3, 0.015, GEAR); k.tube([[H.W2 + 0.012, 1.15, 1.5], [H.W2 + 0.05, 1.2, 1.5], [H.W2 + 0.05, 2.2, 1.5], [H.W2 + 0.012, 2.25, 1.5]], 0.014, M.chrome, { seg: 8 }); }
        k.box(H.W2 + 0.004, 0.86, 3.92, 0.02, 0.07, 0.1, M.left); } }, { H } = cab(k, c);
    /* the body with its lockers */
    const B = hull(k, FIRE_BODY), wheel = [-2.35, 0.52, 0.64], lockers = [[1.18, 0.8, 0.02, 2.42], [-0.12, 0.8, -1.54, 2.42], [-1.66, 1.28, -3.02, 2.42], [-3.12, 0.8, -3.96, 2.42]], back = rect(-0.0, 0.95, 0.72, 2.3);
    sides(k, (m) => {
      B.skin(FIRE, { foot: footline(1.2, -4.0, 0.62, [wheel], q ? 6 : 24), rear: [[0, 1.0], [0.62, 1.0], [0.62, 2.3], [0, 2.3]], holes: q === 2 ? [] : lockers.map((l) => rect(...l)) });
      for (const l of lockers) { trimmed(k, B, rect(...l), ALU, 0.028); shutter(k, B, l, PART.bonnet); } shutter(k, B, [0, 1.0, 0.62, 2.3], PART.boot, ALU, (x, y) => B.r.R(x, y)); trimmed(k, B, [[0, 1.0], [0.62, 1.0], [0.62, 2.3], [0, 2.3]], ALU, 0.03, (l) => B.sh.path(l, 0.3, ([x, y]) => B.r.R(x, y)).concat([]));
      B.on(rect(1.3, 2.52, -4.08, 2.8), WHITE); B.on(rect(1.3, 0.655, -1.68, 0.74), YEL); B.on(rect(-3.02, 0.655, -4.08, 0.74), YEL); if (q < 2) wheelhouse(k, (z, y) => B.x(z, Math.max(0.63, y)), 0.52, -2.35, 0.64, 0.75, 0.63);
      if (q === 0) { const a = footline(-1.6, -3.1, 0.62, [wheel], 24).slice(1, -1); k.tube(a.map(([z, y]) => B.at(z, y, 0.004)), 0.022, M.black, { seg: 8 }); for (const z of [1.1, -0.04, -1.58, -3.06, -4.0]) k.soft(1.262, 2.86, z, 0.02, 0.05, 0.12, 0.008, z % 2 ? of(M.tail, { c: [24, 74, 235], l: LIGHT.blue }) : M.left); }
      // the back: red and yellow slopes, lamps in a column, a ladder up to the roof on one side
      if (q < 2) { const n = 7; for (let i = 0; i < n; i++) { const y = 0.98 + i * 0.2, P = (x, y) => B.r.R(x, y); B.sh.panel(k, [P(0.7, y), P(0.92, y + 0.14), P(0.92, y + 0.24), P(0.7, y + 0.1)], YEL, { gap: 0, fold: 0, off: 0.003 }); } stackLamp(k, 1.07, 1.02, -4.12, 4, 0.07); k.soft(1.07, 2.52, -4.13, 0.2, 0.12, 0.04, 0.02, of(M.tail, { c: [24, 74, 235], l: LIGHT.blue })); }
      if (q < 2) k.hide(() => gear(k, B)); if (q === 0) for (const y of [0.7]) k.as(PART.bumperRear, () => k.soft(0.62, y - 0.06, -4.16, 1.24, 0.12, 0.2, 0.03, GEAR)); else k.box(0.6, 0.66, -4.14, 1.2, 0.14, 0.14, GEAR);
    }); if (q < 2) { k.mirror(() => { for (const x of [0.76, 0.98]) k.tube([[x, 1.0, -4.2], [x, 2.98, -4.2], [x, 3.06, -4.1], [x, 3.0, -3.98]], 0.018, ALU, { seg: 8 }); for (let i = 0; i < 7; i++) k.tube([[0.76, 1.1 + i * 0.29, -4.2], [0.98, 1.1 + i * 0.29, -4.2]], 0.013, ALU, { seg: 6 }); }); }
    B.roof(tint(M.alloy, '#8f959b'), 0.01, null);
    /* on the roof: ladder in its rack, hose reel, water gun, rails */
    if (q < 2) {
      const y = 3.1; for (const x of [0.26, 0.72]) { k.box(x, y, -1.5, 0.05, 0.09, 5.1, ALU); k.box(x * 0.86 + 0.07, y + 0.12, -1.35, 0.045, 0.08, 4.6, ALU); } for (let i = 0; i < 16; i++) k.cyl(0.49, y, -3.9 + i * 0.32, 0.017, 0.46, ALU, { axis: 'x', seg: 8 }); for (const z of [-3.6, 0.7]) { k.box(0.49, 2.98, z, 0.7, 0.05, 0.08, GEAR); for (const x of [0.17, 0.81]) k.box(x, 3.06, z, 0.03, 0.2, 0.06, GEAR); }
      sides(k, () => { k.tube([[1.17, 2.92, 1.22], [1.17, 3.1, 1.2], [1.17, 3.1, -3.95], [1.17, 2.92, -3.98]], 0.02, ALU, { seg: 8 }); for (const z of [0, -1.3, -2.6]) k.cyl(1.17, 3.0, z, 0.016, 0.2, ALU, { seg: 8 }); });
      k.at(-0.55, 2.94, -0.1, () => { k.cyl(0, 0.1, 0, 0.17, 0.12, FIRE, { seg: 22 }); k.cyl(0, 0.24, 0, 0.06, 0.2, M.steel, { seg: 14 }); k.at(0, 0.36, 0, () => { k.lathe(0, 0, 0.3, [[0.055, -0.36], [0.05, 0.0], [0.066, 0.24], [0.085, 0.3], [0.06, 0.3], [0, 0.26]], FIRE, { axis: 'z', seg: 18 }); k.tube([[-0.1, 0.02, -0.06], [-0.13, 0.03, -0.3], [0.13, 0.03, -0.3], [0.1, 0.02, -0.06]], 0.012, M.black, { seg: 6 }); }, 0, -0.18); });
      k.at(-0.55, 3.12, -2.2, () => { k.lathe(0, 0, 0, [[0.0, -0.34], [0.26, -0.34], [0.26, -0.31], [0.12, -0.3], [0.12, 0.3], [0.26, 0.31], [0.26, 0.34], [0, 0.34]], FIRE, { axis: 'x', seg: 26 }); for (let i = 0; i < 9; i++) k.lathe(-0.26 + i * 0.065, 0, 0, Array.from({ length: k.lite ? 4 : 8 }, (_, j) => { const a = (j / (k.lite ? 3 : 7)) * Math.PI; return [0.19 + Math.sin(a) * 0.036, -Math.cos(a) * 0.034]; }), tint(M.rubber, '#c8a42a'), { axis: 'x', seg: 26 }); for (const x of [-0.37, 0.37]) k.plate([[-0.12, -0.2], [0.12, -0.2], [0.04, 0.06], [-0.04, 0.06]], 'zy', x - 0.01, x + 0.01, GEAR); });
    } else { k.box(0.49, 3.1, -1.5, 0.6, 0.12, 5, ALU); }
    flash(k, 2.86, 3.2, 1.7); if (q < 2) { flash(k, 2.93, -3.86, 0.5); for (const x of [-0.98, 0.98]) k.at(x, 2.9, 2.5, () => k.lathe(0, 0.06, 0, [[0.03, -0.24], [0.035, 0.1], [0.075, 0.24], [0.082, 0.24], [0.04, 0.09]], M.chrome, { axis: 'z', seg: 18 })); }
    frame(k, { W: 2.3, z0: -4.0, z1: 3.9, y: 0.72, axles: [[2.85, 0.52], [-2.35, 0.52]], tank: null });
    twin(k, 0.72, -2.35, 0.52, 0.28); plateSpot(k, 0, 0.62, 4.185, 0); plateSpot(k, 0, 0.86, -4.13, 0, true);
    k.hinges = { bonnet: { roll: 2.42 }, boot: { roll: 2.3 }, cutF: 0.88, cutR: 0.76, 1: hinge(H, 3.72, 1), 2: hinge(H, 3.72, -1), 3: hinge(H, 2.68, 1), 4: hinge(H, 2.68, -1) };
  },
};
// what lies behind the shutters: shelves, hoses, bottles and tools
function gear(k, B) {
  const box = tint(M.dash, '#7d8186'), x0 = 0.62, x1 = B.W2 - 0.04; { const a = -4.1, b = -3.3; k.quad([0, 1, b], [0.6, 1, b], [0.6, 2.3, b], [0, 2.3, b], box, null); k.quad([0.6, 1, b], [0, 1, b], [0, 2.3, b], [0.6, 2.3, b], box); k.quad([0.6, 1, a], [0.6, 1, b], [0.6, 2.3, b], [0.6, 2.3, a], box); k.quad([0.6, 1, b], [0.6, 1, a], [0.6, 2.3, a], [0.6, 2.3, b], box); k.quad([0, 1, a], [0.6, 1, a], [0.6, 1, b], [0, 1, b], box); k.quad([0.6, 1, a], [0, 1, a], [0, 1, b], [0.6, 1, b], box); k.quad([0, 2.29, b], [0.6, 2.29, b], [0.6, 2.29, a], [0, 2.29, a], of(M.back, { c: [236, 238, 232], l: LIGHT.cabin })); if (!k.q) { k.lathe(0.3, 1.5, -3.6, [[0, -0.3], [0.2, -0.28], [0.2, 0.2], [0, 0.22]].reverse(), tint(M.steel, '#a9aeb3'), { axis: 'z', seg: 20 }); k.cyl(0.3, 1.5, -3.86, 0.09, 0.1, tint(M.alloy, '#b8402c'), { axis: 'z', seg: 16 }); k.soft(0.3, 2.02, -3.7, 0.42, 0.24, 0.5, 0.03, tint(M.gloss, '#d9a41c')); } } for (const [z0, y0, z1, y1] of [[1.18, 0.8, 0.02, 2.42], [-0.12, 0.8, -1.54, 2.42], [-1.66, 1.28, -3.02, 2.42], [-3.12, 0.8, -3.96, 2.42]]) { const zc = (z0 + z1) / 2, d = z0 - z1, w = x1 - x0; k.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], box); k.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], box); k.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], box); k.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], box); k.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], of(M.back, { c: [236, 238, 232], l: LIGHT.cabin })); const mid = lerp(y0, y1, 0.5); k.box((x0 + x1) / 2, mid, zc, w - 0.04, 0.025, d - 0.02, ALU);
    const n = Math.max(2, Math.floor(d / 0.34)); if (k.q) { k.box(x1 - 0.2, y0 + 0.17, zc, 0.2, 0.3, d * 0.8, tint(M.seat, '#b8402c')); k.box(x1 - 0.22, mid + 0.17, zc, 0.3, 0.3, d * 0.8, tint(M.gloss, '#d9a41c')); continue; } for (let i = 0; i < n; i++) { const z = lerp(z0, z1, (i + 0.5) / n); k.cyl(x1 - 0.2, y0 + 0.17, z, 0.15, 0.09, tint(M.seat, i % 2 ? '#d8cfb4' : '#b8402c'), { axis: 'z', seg: 20 }); k.cyl(x1 - 0.2, y0 + 0.17, z, 0.05, 0.1, M.steel, { axis: 'z', seg: 12 }); if (i % 2) { k.cyl(x1 - 0.2, mid + 0.24, z, 0.075, 0.4, FIRE, { seg: 14 }); k.cyl(x1 - 0.2, mid + 0.47, z, 0.03, 0.07, M.black, { seg: 8 }); } else k.soft(x1 - 0.22, mid + 0.15, z, 0.3, 0.26, 0.24, 0.03, tint(M.gloss, '#d9a41c')); } }
}
