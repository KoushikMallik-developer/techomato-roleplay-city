// The vehicles of the army: a truck for soldiers and goods, an open-country car, and an armoured carrier on eight wheels. Our own designs, without the mark of any real force.
import { M, tint, of, lerp, LIGHT } from './mesh.js';
import { round } from './shell.js';
import { PART } from './openings.js';
import { derive } from './car.js';
import { grille, plateSpot } from './parts.js';
import { rect, trimmed, twin, frame, sides, bigMirror } from './heavy.js';
import { cab, cabOf, stackLamp } from './trucks.js';
import { roundLamp } from './civic.js';

export const OLIVE = { ...tint(M.paint, '#565c3c'), p: 0, r: 0.74, k: 0.04 }, DARK = { ...tint(M.paint, '#42472f'), p: 0, r: 0.8, k: 0 }, CLOTH = of(tint(M.seat, '#5b5d42'), { r: 0.95 }), IRON = tint(M.black, '#25272a'), WOOD = tint(M.dash, '#7a6547'), SAND = tint(M.seat, '#6d6a4c');
const can = (k, x, y, z, ry = 0) => k.at(x, y, z, () => { k.soft(0, 0.23, 0, 0.17, 0.44, 0.34, 0.035, DARK, 2); if (k.q) return; for (const s of [-1, 1]) { k.box(s * 0.087, 0.23, 0, 0.004, 0.02, 0.26, OLIVE); k.box(s * 0.087, 0.23, 0, 0.004, 0.3, 0.02, OLIVE); } for (const o of [-0.045, 0, 0.045]) k.tube([[o, 0.45, -0.1], [o, 0.49, -0.07], [o, 0.49, 0.05], [o, 0.45, 0.08]], 0.008, DARK, { seg: 6 }); k.cyl(0, 0.47, 0.13, 0.026, 0.04, IRON, { seg: 10 }); }, ry);
const guard = (k, x, y, z, r) => { if (k.q) return; for (const o of [-0.55, 0, 0.55]) k.tube([[x + o * r, y - r * 1.15, z - 0.02], [x + o * r, y - r * 0.9, z + 0.05], [x + o * r, y + r * 0.9, z + 0.05], [x + o * r, y + r * 1.15, z - 0.02]], 0.006, IRON, { seg: 6 }); };
const spareWheel = (k, x, y, z, R, w) => k.at(x, y, z, () => { k.lathe(0, 0, 0, [[R * 0.6, w / 2], [R * 0.93, w / 2], [R, w * 0.32], [R, -w * 0.32], [R * 0.93, -w / 2], [R * 0.62, -w / 2]].reverse(), M.tyre, { axis: 'x', seg: 32 }); for (const s of [1, -1]) k.lathe(0, 0, 0, s > 0 ? [[R * 0.62, w * 0.42], [R * 0.3, w * 0.2], [R * 0.24, w * 0.3], [0, w * 0.3]] : [[0, -w * 0.3], [R * 0.24, -w * 0.3], [R * 0.3, -w * 0.2], [R * 0.62, -w * 0.42]], OLIVE, { axis: 'x', seg: 24 }); });

/* ---------- the truck ---------- */
const CAB = { W: 2.4, z1: 3.62, z0: 1.92, y0: 0.72, y1: 2.72, nose: [[0.7, -0.05], [1.0, 0], [1.5, 0], [1.6, -0.03], [2.5, -0.26], [2.72, -0.32]], rf: 0.13, rr: 0.05, bowF: 0.03, round: 0.09, taperF: 0.02 };
const truckFace = (k, H, m) => {
  const { sh, r, q } = H, F = r.F0, z1 = H.o.z1; void m; grille(k, sh, F, H.F(round([[0, 1.02], [0.52, 1.02], [0.52, 1.44], [0, 1.44]], [0, 0.03, 0.03, 0])), { bars: 6, y0: 1.03, y1: 1.43, x1: 0.52, w: 0.03, frame: DARK, rim: 0.02, m: DARK });
  k.soft(0.3, 0.74, z1 + 0.06, 1.52, 0.26, 0.16, 0.03, DARK, 2); if (q < 2) { for (const x of [0.36]) { k.lathe(x, 0.72, z1 + 0.14, [[0.05, 0], [0.05, 0.05], [0.03, 0.05]], IRON, { axis: 'z', seg: 14 }); k.tube([[x, 0.66, z1 + 0.15], [x, 0.6, z1 + 0.22], [x, 0.7, z1 + 0.26], [x, 0.76, z1 + 0.18]], 0.014, IRON, { seg: 8 }); }
    // lamps behind bars, and a guard in front of the grille
    k.soft(0.84, 1.16, z1 + 0.005, 0.36, 0.34, 0.06, 0.03, DARK, 2); roundLamp(k, 0.84, 1.18, z1 + 0.035, 0.1); guard(k, 0.84, 1.18, z1 + 0.06, 0.11); k.soft(1.06, 1.18, z1 - 0.02, 0.05, 0.12, 0.05, 0.012, M.left); roundLamp(k, 0.84, 0.75, z1 + 0.14, 0.05, M.day);
    k.tube([[0, 1.3, z1 + 0.12], [0.6, 1.3, z1 + 0.12], [0.64, 1.26, z1 + 0.12], [0.64, 0.86, z1 + 0.12]], 0.024, IRON, { seg: 10 }); k.tube([[0.32, 1.3, z1 + 0.12], [0.32, 0.86, z1 + 0.12]], 0.02, IRON, { seg: 8 }); k.tube([[0, 1.08, z1 + 0.12], [0.64, 1.08, z1 + 0.12]], 0.02, IRON, { seg: 8 }); } else k.box(0.84, 1.18, z1 + 0.02, 0.2, 0.2, 0.02, M.head);
};
// a canvas roof over hoops: [x, y] from one side to the other, sagging a little between the hoops
const HOOP = [[-1.215, 1.62], [-1.21, 2.45], [-1.15, 2.72], [-0.95, 2.9], [-0.5, 2.98], [0, 3.0], [0.5, 2.98], [0.95, 2.9], [1.15, 2.72], [1.21, 2.45], [1.215, 1.62]];
function canvas(k, z0, z1, n) { const rows = [], part = k.q ? 2 : 6; for (let i = 0; i <= n * part; i++) { const t = (i % part) / part, sag = 1 - 0.026 * Math.sin(Math.PI * t) ** 0.8, z = lerp(z1, z0, i / (n * part)); rows.push(HOOP.map(([x, y]) => [x * sag, y > 2.5 ? 1.62 + (y - 1.62) * (1 - (1 - sag) * 1.5) : y, z])); } const inner = rows.map((r) => r.map(([x, y, z]) => [x * 0.99, y - 0.012, z])); const flip = false; k.net(rows, CLOTH, { flip }); if (k.q < 2) k.net(inner, tint(M.seat, '#4a4b36'), { flip: !flip }); if (!k.q) { for (let i = 0; i <= n; i++) { const z = lerp(z1, z0, i / n); k.tube(HOOP.map(([x, y]) => [x * 0.975, y - 0.03, z]), 0.018, IRON, { seg: 6 }); } for (const s of [-1, 1]) for (let i = 0; i < n * 3; i++) { const z = lerp(z1, z0, (i + 0.5) / (n * 3)); k.tube([[s * 1.215, 1.68, z], [s * 1.245, 1.6, z], [s * 1.25, 1.5, z]], 0.006, WOOD, { seg: 5 }); } } }
export const armyTruck = {
  W: 2.5, L: 7.6, H: 3.06, R: 0.54, axle: [2.62, -2.02], track: 2.04, wheels: { R: 0.54, tw: 0.32, style: 'steel', rim: 0.54, cap: '#4a4f36' }, at: [[1.02, 2.62], [-1.02, 2.62], [1.02, -1.38], [-1.02, -1.38], [1.02, -2.66], [-1.02, -2.66]], eyes: [0.84, 1.18, 1.04, 1.0],
  draw(k) {
    const q = k.q, c = { ...CAB, ax: 2.62, R: 0.54, foot: 1.16, head: 2.52, win: [1.72, 2.4], doors: [[3.2, 2.06]], screen: [1.7, 2.46, 1.06], grip: 1.6, floor: 1.22, paint: OLIVE, inner: 2.3, front: truckFace, side(k, H) { if (k.q < 2) { k.soft(H.W2 - 0.1, 0.74, 2.02, 0.22, 0.05, 0.4, 0.012, IRON); k.soft(H.W2 - 0.1, 0.98, 2.0, 0.2, 0.04, 0.3, 0.012, IRON); k.soft(H.W2 + 0.004, 1.3, 3.36, 0.02, 0.07, 0.1, 0.008, M.left); } } }, { H } = cab(k, c), y = 1.16, z0 = -3.72, z1 = 1.5, l = z1 - z0, zc = (z0 + z1) / 2;
    // round hatch on the roof, exhaust and spare wheel behind the cab
    if (q < 2) { k.lathe(-0.55, 2.72, 2.72, [[0.36, 0], [0.36, 0.05], [0.3, 0.07], [0, 0.075]], DARK, { seg: 26 }); k.lathe(0.98, 1.0, 1.74, [[0.055, 0], [0.055, 1.6], [0.045, 1.6]], IRON, { seg: 12 }); k.lathe(0.98, 1.35, 1.74, [[0.09, 0], [0.09, 0.8]], M.steel, { seg: 14 }); }
    // the bed: floor, boards with ribs, the flap behind
    k.box(0, y - 0.05, zc, 2.46, 0.1, l, DARK); k.quad([1.18, y + 0.003, z1], [1.18, y + 0.003, z0], [-1.18, y + 0.003, z0], [-1.18, y + 0.003, z1], WOOD); k.soft(0, y + 0.34, z1 - 0.02, 2.44, 0.7, 0.05, 0.012, OLIVE);
    sides(k, () => { k.soft(1.215, y + 0.25, zc, 0.05, 0.5, l, 0.012, OLIVE); if (q < 2) { const n = 9; for (let i = 0; i <= n; i++) k.soft(1.243, y + 0.25, lerp(z1 - 0.06, z0 + 0.06, i / n), 0.022, 0.48, 0.07, 0.008, OLIVE); k.soft(1.243, y + 0.49, zc, 0.03, 0.05, l, 0.01, OLIVE); k.soft(1.243, y + 0.02, zc, 0.03, 0.05, l, 0.01, OLIVE);
      // benches along both sides, mud wings, boxes below
      k.soft(0.96, y + 0.42, zc, 0.4, 0.05, l - 0.3, 0.012, WOOD); for (let i = 0; i < 6; i++) k.box(0.84, y + 0.2, lerp(z1 - 0.3, z0 + 0.3, i / 5), 0.04, 0.4, 0.04, IRON); for (const z of [-0.72, -3.3]) k.soft(1.04, 0.86, z, 0.36, 0.5, 0.02, 0.006, M.rubber); k.soft(1.02, 1.115, -2.02, 0.4, 0.03, 2.6, 0.01, DARK); k.soft(1.0, 0.82, 0.55, 0.46, 0.46, 0.9, 0.03, DARK); if (!q) { k.soft(1.235, 0.82, 0.55, 0.012, 0.38, 0.8, 0.006, OLIVE); k.soft(1.245, 0.9, 0.55, 0.02, 0.03, 0.12, 0.006, IRON); } }
      k.as(PART.bumperRear, () => { k.soft(0.5, 0.78, z0 - 0.02, 1.36, 0.12, 0.12, 0.02, DARK); }); stackLamp(k, 1.02, 0.94, z0 - 0.01, 3, 0.048); });
    k.as(PART.boot, () => { k.soft(0, y + 0.25, z0 - 0.02, 2.44, 0.5, 0.05, 0.012, OLIVE); if (q < 2) { for (const x of [-1.0, -0.5, 0, 0.5, 1.0]) k.soft(x, y + 0.25, z0 - 0.05, 0.07, 0.48, 0.024, 0.008, OLIVE); for (const x of [-0.75, 0.75]) { k.tube([[x - 0.13, y + 0.05, z0 - 0.05], [x - 0.13, y + 0.02, z0 - 0.12], [x + 0.13, y + 0.02, z0 - 0.12], [x + 0.13, y + 0.05, z0 - 0.05]], 0.014, IRON, { seg: 6 }); } } });
    canvas(k, z0 + 0.04, z1, 5); if (q < 2) { k.net([HOOP.map(([x, h]) => [x, h, z1 + 0.004]), HOOP.map(([, h]) => [0, Math.max(1.62, h * 0.9), z1 + 0.004])], CLOTH, { flip: true }); k.net([HOOP.map(([x, h]) => [x, h, z1 - 0.004]), HOOP.map(([, h]) => [0, Math.max(1.62, h * 0.9), z1 - 0.004])], CLOTH, { flip: false }); k.cyl(0, 2.8, z0 + 0.0, 0.075, 1.9, CLOTH, { axis: 'x', seg: 14 }); for (const x of [-0.7, 0, 0.7]) k.lathe(x, 2.8, z0, [[0.08, -0.02], [0.08, 0.02]], WOOD, { axis: 'x', seg: 14 }); k.quad([1.17, 2.72, z0 + 0.03], [-1.17, 2.72, z0 + 0.03], [-0.9, 2.93, z0 + 0.03], [0.9, 2.93, z0 + 0.03], CLOTH); }
    if (q < 2) { spareWheel(k, -0.98, 1.0, 0.45, 0.54, 0.3); can(k, 0.7, 1.02, 1.62, 1.57); can(k, 0.3, 1.02, 1.62, 1.57); } else k.box(0, 2.0, 1.72, 2.2, 0.4, 0.3, DARK);
    frame(k, { W: 2.3, z0: -3.6, z1: 3.3, y: 0.92, axles: [[2.62, 0.54], [-1.38, 0.54], [-2.66, 0.54]], flaps: false }); twin(k, 0.68, -1.38, 0.54, 0.26); twin(k, 0.68, -2.66, 0.54, 0.26); plateSpot(k, 0, 0.74, 3.765, 0); plateSpot(k, 0, 0.93, z0 - 0.05, 0, true);
    k.hinges = { cutF: 0.9, cutR: 0.86, boot: { p: [0, y, z0 - 0.02], a: [1, 0, 0], open: -1.75 }, 1: { p: [H.x(3.2, 1.4) - 0.03, 1, 3.19], a: [0, 1, 0], open: -1.15 }, 2: { p: [-H.x(3.2, 1.4) + 0.03, 1, 3.19], a: [0, 1, 0], open: 1.15 } }; void rect; void trimmed; void bigMirror;
  },
};

/* ---------- the open-country car: the platform of the Vajrak off-roader in plain olive ---------- */
export const armyJeep = (OFF) => derive(OFF, [1, 1, 1], {
  paint: OLIVE, roofColor: CLOTH, mirrorColor: IRON, cladding: IRON, seat: SAND, badges: null, wheels: { ...OFF.wheels, style: 'steel', rim: 0.52, cap: '#4a4f36' },
  extra(k, o) {
    OFF.extra(k, o); if (o.q === 2) return; const T = 1.84;
    // brush guard with a winch, a snorkel, a rack with cans and a net, aerials
    k.as(PART.bumperFront, () => { k.tube([[-0.72, 0.56, 2.02], [-0.72, 0.98, 2.08], [-0.6, 1.04, 2.08], [0.6, 1.04, 2.08], [0.72, 0.98, 2.08], [0.72, 0.56, 2.02]], 0.026, IRON, { seg: 10 }); for (const x of [-0.36, 0, 0.36]) k.tube([[x, 0.62, 2.07], [x, 1.03, 2.08]], 0.018, IRON, { seg: 8 }); k.tube([[-0.72, 0.8, 2.07], [0.72, 0.8, 2.07]], 0.02, IRON, { seg: 8 }); k.cyl(0, 0.64, 2.06, 0.06, 0.42, M.steel, { axis: 'x', seg: 16 }); for (const x of [-0.25, 0.25]) k.soft(x, 0.64, 2.05, 0.09, 0.17, 0.17, 0.02, IRON); });
    k.tube([[-0.93, 1.05, 1.2], [-0.95, 1.14, 1.0], [-0.95, 1.2, 0.8], [-0.88, 1.72, 0.56], [-0.86, 1.9, 0.5]], 0.034, IRON, { seg: 10 }); k.at(-0.86, 1.94, 0.52, () => k.soft(0, 0, 0, 0.11, 0.1, 0.14, 0.03, IRON), 0, 0);
    k.tube([[-0.68, T + 0.1, 0.24], [0.68, T + 0.1, 0.24], [0.68, T + 0.1, -1.62], [-0.68, T + 0.1, -1.62], [-0.68, T + 0.1, 0.24]], 0.018, IRON, { seg: 8 }); for (const z of [0.1, -0.5, -1.1, -1.5]) k.tube([[-0.68, T + 0.04, z], [0.68, T + 0.04, z]], 0.012, IRON, { seg: 6 }); for (const x of [-0.68, 0.68]) for (const z of [0.2, -0.7, -1.56]) k.cyl(x, T + 0.02, z, 0.013, 0.16, IRON, { seg: 6 }); can(k, 0.48, T + 0.05, -0.1); can(k, 0.26, T + 0.05, -0.1); k.at(-0.2, T + 0.14, -1.1, () => k.soft(0, 0, 0, 0.8, 0.2, 0.36, 0.08, CLOTH, 3)); k.at(-0.28, T + 0.12, -0.35, () => k.soft(0, 0, 0, 0.42, 0.16, 0.6, 0.02, DARK));
    for (const [x, h] of [[-0.7, 1.0], [0.7, 0.7]]) { k.cyl(x, 1.22, -1.9, 0.03, 0.08, IRON, { seg: 10 }); k.cyl(x, 1.25 + h / 2, -1.9, 0.0045, h, M.black, { seg: 5 }); } if (o.q === 0) { k.at(0.955, 0.86, -0.02, () => { k.box(0, 0, 0, 0.015, 0.03, 0.9, WOOD); k.soft(0, 0, -0.52, 0.02, 0.17, 0.2, 0.02, IRON); }); }
  },
});

/* ---------- the armoured carrier ---------- */
// the armour as flat plates between cross-sections. Each: [z, belly, lower corner, below the side box, its widest line, edge of the roof] as [x, y]
export const slant = (z, t, off = 0) => { const y = lerp(1.3, 2.06, t), x = lerp(1.34, 1.035, t); return [x + off * 0.93, y + off * 0.37, z]; };
const HULL = [[3.58, [0.62, 1.02], [0.86, 1.04], [0.92, 1.12], [1.02, 1.2], [0.94, 1.27]], [2.92, [0.66, 0.62], [0.9, 0.68], [0.9, 1.2], [1.34, 1.3], [1.06, 1.62]], [1.72, [0.66, 0.56], [0.9, 0.62], [0.9, 1.2], [1.34, 1.3], [1.03, 2.02]], [-3.18, [0.66, 0.56], [0.9, 0.62], [0.9, 1.2], [1.34, 1.3], [1.03, 2.1]], [-3.52, [0.66, 0.8], [0.88, 0.84], [0.88, 1.2], [1.28, 1.3], [1.0, 2.06]]];
const AX = [2.36, 1.04, -0.86, -2.18];
export const armyCarrier = {
  W: 2.7, L: 7.2, H: 2.5, R: 0.55, axle: [1.7, -1.52], track: 2.24, wheels: { R: 0.55, tw: 0.32, style: 'steel', rim: 0.52, cap: '#4a4f36' }, at: AX.flatMap((z) => [[1.12, z], [-1.12, z]]), eyes: [0.8, 1.36, 0.98, 1.2], plated: true,
  draw(k) {
    const q = k.q, at = (i, j, m = 1) => [HULL[i][j + 1][0] * m, HULL[i][j + 1][1], HULL[i][0]], LAST = HULL.length - 1, RX = 0.78, RY = [0.86, 1.94];
    sides(k, () => {
      for (let i = 0; i < LAST; i++) { for (let j = 0; j < 4; j++) k.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), j < 2 ? DARK : OLIVE); const c = [0, HULL[i][5][1], HULL[i][0]], d = [0, HULL[i + 1][5][1], HULL[i + 1][0]]; k.quad(at(i, 4), at(i + 1, 4), d, c, OLIVE); k.quad([0, HULL[i + 1][1][1], HULL[i + 1][0]], at(i + 1, 0), at(i, 0), [0, HULL[i][1][1], HULL[i][0]], DARK); }
      // the blunt nose, and the back with the opening for the ramp
      const f = HULL[0]; k.quad([0, f[1][1], f[0]], at(0, 0), at(0, 4), [0, f[5][1], f[0]], OLIVE); k.tri(at(0, 0), at(0, 1), at(0, 4), OLIVE); k.tri(at(0, 1), at(0, 2), at(0, 4), OLIVE); k.tri(at(0, 2), at(0, 3), at(0, 4), OLIVE);
      const Z = HULL[LAST][0], b = (x, y) => [x, y, Z]; k.quad(b(1.0, 2.06), b(RX, RY[1]), b(0, RY[1]), b(0, 2.06), OLIVE); k.quad(b(0.88, 1.2), b(RX, 1.2), b(RX, RY[1]), b(1.0, 2.06), OLIVE); k.tri(b(1.28, 1.3), b(0.88, 1.2), b(1.0, 2.06), OLIVE); k.quad(b(0.88, 0.84), b(RX, RY[0]), b(RX, 1.2), b(0.88, 1.2), OLIVE); k.quad(b(RX, RY[0]), b(0.88, 0.84), b(0.66, 0.8), b(0, RY[0]), DARK); k.tri(b(0, RY[0]), b(0.66, 0.8), b(0, 0.8), DARK);
      if (q === 2) return; const line = (j, r = 0.013) => k.tube(HULL.map((_, i) => at(i, j)), r, OLIVE, { seg: 6 }); line(3, 0.02); line(4, 0.016); if (!q) for (const i of [1, 2, 3, 4]) k.tube([at(i, 3), at(i, 4), [0, HULL[i][5][1], HULL[i][0]]], 0.011, OLIVE, { seg: 6 });
      // plates bolted onto the slanting side, with a gap between them
      const on = slant; for (const [a, c] of [[1.62, 0.72], [0.66, -0.24], [-0.3, -1.2], [-1.26, -2.16], [-2.22, -3.1]]) { const P = [on(a, 0.1, 0.035), on(c, 0.1, 0.035), on(c, 0.9, 0.035), on(a, 0.9, 0.035)], I = [on(a, 0.1), on(c, 0.1), on(c, 0.9), on(a, 0.9)]; k.quad(...P, OLIVE); for (let i = 0; i < 4; i++) k.quad(P[i], I[i], I[(i + 1) % 4], P[(i + 1) % 4], DARK); if (!q) for (const [z, t] of [[a - 0.06, 0.18], [c + 0.06, 0.18], [a - 0.06, 0.82], [c + 0.06, 0.82]]) { const p = on(z, t, 0.04); k.soft(p[0], p[1], p[2], 0.02, 0.03, 0.03, 0.008, DARK, 1); } }
      // wings above the wheels, steps, tools, a tow rope
      k.soft(1.13, 1.22, 0.1, 0.42, 0.03, 6.2, 0.012, DARK); for (const z of [3.02, 0.12, -2.86]) k.soft(1.14, 0.96, z, 0.36, 0.42, 0.018, 0.006, M.rubber); if (!q) { for (const z of [0.24, -0.02]) k.soft(1.22, 0.78, z - 0.02, 0.16, 0.03, 0.18, 0.008, IRON); }
      // lamps in guarded boxes on the glacis
      k.soft(0.8, 1.36, 3.24, 0.36, 0.24, 0.24, 0.03, DARK, 2); roundLamp(k, 0.73, 1.37, 3.365, 0.078); k.soft(0.9, 1.37, 3.37, 0.07, 0.13, 0.03, 0.012, M.left); guard(k, 0.73, 1.37, 3.39, 0.09); stackLamp(k, 1.0, 1.36, HULL[LAST][0] - 0.01, 2, 0.05); k.lathe(0.55, 0.98, 3.56, [[0.05, 0], [0.05, 0.05], [0.03, 0.05]], IRON, { axis: 'z', seg: 12 });
      // thick glass of the driver and commander, under the lid of each
      for (const [x, w] of [[0.55, 0.34]]) { k.at(x, 1.83, 2.3, () => { k.soft(0, 0, 0, w + 0.1, 0.19, 0.16, 0.02, DARK); k.box(0, 0.005, 0.082, w, 0.11, 0.004, M.gloss); }, 0, -0.32); k.at(x + 0.36, 1.86, 2.02, () => { k.soft(0, 0, 0, 0.14, 0.17, 0.2, 0.02, DARK); k.box(0.01, 0.0, 0.102, 0.1, 0.1, 0.004, M.gloss); }, 0.7); }
      k.soft(0.55, 2.03, 1.42, 0.78, 0.05, 0.78, 0.02, DARK); k.lathe(0.55, 2.05, 1.42, [[0.33, 0], [0.33, 0.02], [0.29, 0.02], [0.29, -0.12]], OLIVE, { seg: 24 }); k.lathe(0.55, 1.95, 1.42, [[0.29, 0], [0, 0]], M.dark, { seg: 24 });
      k.as(k.flip ? PART.frontRight : PART.frontLeft, () => { k.lathe(0.55, 2.075, 1.42, [[0.35, 0], [0.35, 0.03], [0.3, 0.05], [0, 0.058]], OLIVE, { seg: 26 }); k.lathe(0.55, 2.07, 1.42, [[0, 0], [0.35, 0]], DARK, { seg: 26 }); if (!q) k.tube([[0.45, 2.12, 1.58], [0.45, 2.17, 1.6], [0.65, 2.17, 1.6], [0.65, 2.12, 1.58]], 0.01, IRON, { seg: 6 }); });
      // mirrors, long lids over the soldiers, aerials
      k.as(k.flip ? PART.mirrorRight : PART.mirrorLeft, () => { k.tube([[1.02, 1.72, 2.62], [1.18, 1.86, 2.66], [1.22, 2.0, 2.66]], 0.011, IRON, { seg: 6 }); k.soft(1.22, 2.06, 2.66, 0.2, 0.26, 0.05, 0.02, IRON); k.box(1.22, 2.06, 2.633, 0.16, 0.21, 0.003, M.mirror); }); k.soft(0.47, 2.09, -1.75, 0.66, 0.05, 1.7, 0.02, OLIVE); if (!q) for (const z of [-1.1, -1.75, -2.4]) { k.soft(0.83, 2.12, z, 0.06, 0.04, 0.16, 0.01, IRON); } k.cyl(0.9, 2.14, -2.95, 0.035, 0.1, IRON, { seg: 10 }); k.cyl(0.9, 2.14 + 0.2, -2.95, 0.012, 0.3, IRON, { seg: 8 });
    });
    // the ramp: drops down behind, with a small door drawn into it
    const Z = HULL[LAST][0]; k.as(PART.boot, () => { k.soft(0, (RY[0] + RY[1]) / 2, Z - 0.012, RX * 2 + 0.03, RY[1] - RY[0] + 0.03, 0.07, 0.015, OLIVE); if (q < 2) { k.soft(0, 1.42, Z - 0.035, 0.74, 0.86, 0.02, 0.01, OLIVE); k.soft(0.27, 1.42, Z - 0.055, 0.05, 0.16, 0.03, 0.01, IRON); k.soft(0, 1.68, Z - 0.05, 0.22, 0.09, 0.02, 0.01, M.gloss); for (const x of [-0.6, 0.6]) k.soft(x, 0.98, Z - 0.04, 0.12, 0.1, 0.05, 0.015, IRON); for (let i = 0; i < 6; i++) k.box(0, 0.98 + i * 0.16, Z + 0.027, RX * 1.7, 0.02, 0.012, DARK); } });
    if (q < 2) { k.hide(() => { const y = 0.88, W = tint(M.gloss, '#d9d8c8'), x = 0.86, a = 0.7, b = Z + 0.03; k.quad([x, y, a], [x, y, b], [-x, y, b], [-x, y, a], IRON); k.quad([x, 2.02, a], [-x, 2.02, a], [-x, 2.02, b], [x, 2.02, b], W); k.quad([-x, y, a], [x, y, a], [x, 2.02, a], [-x, 2.02, a], W); sides(k, () => { k.quad([x, y, a], [x, 2.02, a], [x, 2.02, b], [x, y, b], W); k.soft(0.62, y + 0.42, (a + b) / 2, 0.42, 0.08, a - b - 0.4, 0.02, SAND); k.soft(0.8, y + 0.78, (a + b) / 2, 0.07, 0.42, a - b - 0.4, 0.02, SAND); for (let i = 0; i < 4; i++) k.soft(0.755, y + 0.78, lerp(a - 0.6, b + 0.6, i / 3), 0.02, 0.4, 0.05, 0.006, IRON); }); k.soft(0, 2.0, -1.6, 0.14, 0.02, 2, 0.006, of(M.back, { c: [240, 236, 222], l: LIGHT.cabin })); });
      // a board on the glacis, the engine grille on the right, a net on the roof, cans behind
      k.at(0, 1.47, 3.1, () => { k.soft(0, 0, 0, 1.06, 0.03, 0.4, 0.01, DARK); for (const s of [-0.3, 0.3]) k.soft(s, 0.02, 0, 0.05, 0.02, 0.38, 0.006, OLIVE); }, 0, 0.485); k.soft(-0.3, 2.06, 0.48, 1.05, 0.04, 0.72, 0.015, DARK); if (!q) for (let i = 0; i < 9; i++) k.at(-0.3, 2.085, 0.76 - i * 0.07, () => k.box(0, 0, 0, 0.98, 0.008, 0.05, IRON), 0, 0.5); k.at(0.52, 2.17, 0.45, () => k.soft(0, 0, 0, 0.42, 0.2, 0.9, 0.09, CLOTH, 3)); for (const z of [0.2, 0.7]) k.lathe(0.52, 2.17, z, [[0.13, -0.015], [0.13, 0.015]], WOOD, { axis: 'z', seg: 12 }); can(k, 0.0, 2.08, -0.35, 1.57); can(k, -0.4, 2.08, -0.35, 1.57); k.cyl(0.9, 2.75, -2.95, 0.006, 0.5, M.black, { seg: 5 }); if (!q) { k.tube([[-1.3, 1.36, 1.9], [-1.33, 1.38, 1.2], [-1.33, 1.38, -1.4], [-1.3, 1.36, -2.0]].map(([x, y, z]) => [x - 0.03, y, z]), 0.014, M.steel, { seg: 6 }); } }
    frame(k, { W: 1.9, z0: -3.2, z1: 2.9, y: 0.66, axles: AX.map((z) => [z, 0.55]), flaps: false }); plateSpot(k, 0, 1.12, 3.585, 0); plateSpot(k, -0.42, 1.99, Z - 0.012, 0, true);
    k.hinges = { cutF: 0.6, cutR: 0.6, boot: { p: [0, RY[0], Z], a: [1, 0, 0], open: -1.95 }, 1: { p: [0.55, 2.08, 1.08], a: [1, 0, 0], open: -1.9 }, 2: { p: [-0.55, 2.08, 1.08], a: [1, 0, 0], open: -1.9 } };
  },
};
export const TROOP_HULLS = [cabOf(CAB)];
