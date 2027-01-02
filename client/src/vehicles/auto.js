// The auto-rickshaw: three small wheels, open sides, a cloth top. Everything about it is our own.
import { M, tint, of, LIGHT } from './mesh.js';
import { round } from './shell.js';
import { hull, sides, rect, footline, L2 } from './heavy.js';
import { PART } from './openings.js';
import { roundLamp } from './civic.js';
import { stackLamp } from './trucks.js';
import { grille, wheelhouse, plateSpot } from './parts.js';
import { badge } from './badges.js';

const CLOTH = { ...tint(M.black, '#17181a'), r: 0.92 }, IRON = tint(M.iron, '#2b2d30'), SEAT = tint(M.seat, '#5c2420'), FLOOR = tint(M.rubber, '#26282b'), TUBE = tint(M.gloss, '#1c1e21'), P = M.paint, LINEN = tint(M.lining, '#b9b09a');
const R = 0.215, ZF = 0.93, ZR = -0.76, X = 0.52, Y0 = 0.3;
const SHAPE = { W: 1.3, z1: 1.14, z0: -1.3, y0: Y0, y1: 1.66, nose: [[Y0, -0.12], [0.44, -0.02], [0.62, 0], [0.86, -0.045], [1.0, -0.1], [1.52, -0.36], [1.66, -0.46]], tail: [[Y0, 0.12], [0.44, 0.02], [0.95, 0], [1.3, 0.05], [1.66, 0.2]], prof: [[Y0, 0.94], [0.5, 0.985], [0.9, 1], [1.3, 0.97], [1.66, 0.88]], rf: 0.46, rr: 0.2, bowF: 0.16, bowR: 0.05, taperF: 0.26, round: 0.13 };
export const auto1 = {
  W: 1.3, L: 2.62, H: 1.72, R, axle: [ZF, ZR], track: 1.04, wheels: { R, tw: 0.115, style: 'steel', rim: 0.56, cap: '#c9ccd0' }, at: [[0, ZF], [X, ZR], [-X, ZR]], eyes: [0, 0.72, 0.36, 0.72], cap: null, dials: null,
  // for the figures: the driver in the middle in front, three on the bench. [x, y, z] of the seat, hands and feet
  sits: { drive: { seat: [0, 0.555, 0.12], hand: [0.27, 0.985, 0.52], foot: [0.17, 0.4, 0.52], lean: 0.06 }, rest: [[0.3, 0.62, -0.62], [-0.3, 0.62, -0.62], [0, 0.62, -0.62]], floor: 0.36, reach: 0.44 },
  draw(k) {
    const q = k.q, H = hull(k, SHAPE), ax = [[ZR, R, R + 0.055]], foot = footline(0.9, -1.1, Y0, ax, q ? 6 : 22), screen = [[0, 0.99], [0.4, 0.99], [0.45, 1.03], [0.42, 1.42], [0.38, 1.47], [0, 1.47]], rear = [[0, 1.12], [0.36, 1.12], [0.4, 1.16], [0.38, 1.34], [0.34, 1.38], [0, 1.38]];
    const doorway = round([[0.6, 0.42], [0.02, 0.42], [-0.3, 0.44], [-0.42, 0.8], [-0.42, 1.5], [0.38, 1.5], [0.52, 0.98]], [0.07, 0.02, 0.1, 0.06, 0.07, 0.08, 0.06], 4), F = H.r.F0, B = H.r.R;
    const looks = (k) => { const { sh } = H; // engine slots behind, a small mouth in front
      grille(k, sh, B, H.R(round([[0, 0.5], [0.4, 0.5], [0.4, 0.68], [0, 0.68]], [0, 0.03, 0.03, 0])), { bars: 4, y0: 0.5, y1: 0.68, x1: 0.4, frame: null, m: IRON, w: 0.02 }); grille(k, sh, F, H.F(round([[0, 0.45], [0.13, 0.45], [0.16, 0.54], [0, 0.55]], [0, 0.02, 0.02, 0])), { bars: 2, y0: 0.45, y1: 0.55, x1: 0.16, frame: null, m: IRON }); };
    sides(k, () => {
      H.look(looks); H.skin(P, { foot, screen, rear, holes: [doorway], back: LINEN }); H.draw(looks); H.pane(screen, F, PART.screen, M.glass, 0.03); if (q < 2) H.pane(rear, B, PART.rearGlass, M.glass, 0.03, H.sh.path(rear, 0.3, ([x, y]) => B(x, y)));
      // the cloth: over the doorway, down the back, with its seams
      const cloth = (l) => H.sh.panel(k, H.S(l), CLOTH, { gap: 0, fold: q ? 0 : 0.016, off: 0.017, side: CLOTH }); cloth([[0.36, 1.515], [-0.44, 1.515], [-0.44, 1.585], [0.3, 1.585]]);
      const run = (l, f) => H.sh.path(l, 0.2, f), side = ([z, y]) => H.r.S(z, y), back = ([x, y]) => B(x, y); H.sh.panel(k, [...run([[-0.44, 1.585], [-0.44, 0.93], [-1.0, 0.93]], side), ...run([[0.5, 0.93], [0.001, 0.93]], back), [5, B(0, 0.93)[1]], [5, B(0, 1.585)[1]], ...run([[0.001, 1.585], [0.46, 1.585]], back), ...run([[-0.98, 1.585], [-0.46, 1.585]], side)], CLOTH, { gap: 0, fold: q ? 0 : 0.016, off: 0.017, side: CLOTH, holes: [H.sh.path(rear.map(([x, y]) => [x && x + 0.025, y < 1.3 ? y - 0.025 : y + 0.025]), 0.3, ([x, y]) => B(x, y))] });
      if (q === 2) return; if (q === 0) for (const y of [0.95, 1.5]) k.tube([[-0.46, y], [-0.75, y], [-1.0, y]].map(([z, h]) => H.at(z, h, 0.019)), 0.005, tint(CLOTH, '#3a3c40'), { seg: 5 });
      // a strip of light metal and a rubber edge around the doorway
      k.tube([...doorway, doorway[0]].map(([z, y]) => H.at(z, y, 0.004)), 0.011, TUBE, { seg: 7, cap: false }); H.on(rect(-0.45, 0.8, -1.02, 0.826), M.chrome, 0.006, 0.004);
      wheelhouse(k, (z, y) => H.x(z, Math.max(Y0 + 0.01, y)), R, ZR, R + 0.055, 0.2, Y0 + 0.01); if (q === 0) k.tube(footline(-0.4, -1.08, Y0, [[ZR, R, R + 0.055]], 20).slice(1, -1).map(([z, y]) => H.at(z, y, 0.003)), 0.012, TUBE, { seg: 6 });
      // blinkers, mirrors on thin arms, tail lamps
      { const p = H.sh.point(...F(0.3, 0.86), 0.004); k.soft(p[0], p[1], p[2], 0.07, 0.045, 0.04, 0.014, M.left, 3); } stackLamp(k, 0.5, 0.8, H.o.z0 + 0.0, 3, 0.036); { const a = H.sh.point(...F(0.44, 1.02), 0.005); k.as(k.flip ? PART.mirrorRight : PART.mirrorLeft, () => { k.tube([a, [a[0] + 0.1, a[1] + 0.1, a[2] + 0.02], [a[0] + 0.16, a[1] + 0.12, a[2] + 0.02]], 0.007, M.black, { seg: 6 }); k.soft(a[0] + 0.2, a[1] + 0.13, a[2] + 0.02, 0.13, 0.09, 0.035, 0.016, M.black, 3); k.box(a[0] + 0.2, a[1] + 0.13, a[2] + 0.0015, 0.105, 0.066, 0.003, M.mirror); }); }
      // rails for holding on, and the bar beside the driver
      k.tube([[0.44, 1.0, -0.2], [0.44, 1.0, -0.16], [0.44, 0.5, -0.16]], 0.013, M.steel, { seg: 8 });
    });
    H.roof(CLOTH, 0.045, LINEN); if (q === 0) for (const z of [-0.9, -0.45, 0, 0.4]) k.tube(L2(-0.34, 0.34, 8).map((x) => [x, H.top(x, z) - 0.004, z]), 0.008, tint(CLOTH, '#2a2b2e'), { seg: 5 });
    // the round lamp on the apron, the badge under it, the guard over the front wheel
    { const p = H.sh.point(...F(0.0001, 0.76), 0.0); if (q < 2) { k.lathe(0, 0.76, p[2] - 0.05, [[0.1, 0], [0.1, 0.05], [0.088, 0.075]], P, { axis: 'z', seg: 28 }); roundLamp(k, 0, 0.76, p[2] + 0.03, 0.078); } else k.box(0, 0.76, p[2] + 0.02, 0.15, 0.15, 0.02, M.head); } sides(k, () => badge('vajrak', 0.62, 0.028, 0.006)(k, { sh: H.sh, F, R: B }));
    k.net(L2(0.05, 3.0, q === 2 ? 5 : 16).map((a) => L2(-1, 1, q === 2 ? 2 : 6).map((t) => { const r = R + 0.032 - 0.02 * t * t; return [t * 0.085, R + Math.sin(a) * r, ZF + Math.cos(a) * r]; })), TUBE, { flip: true }); if (q < 2) k.net(L2(0.05, 3.0, 16).map((a) => L2(-1, 1, 4).map((t) => { const r = R + 0.027 - 0.02 * t * t; return [t * 0.084, R + Math.sin(a) * r, ZF + Math.cos(a) * r]; })), M.dark); if (q < 2) for (const s of [-1, 1]) k.tube([[s * 0.075, R, ZF], [s * 0.085, R + 0.16, ZF - 0.05], [s * 0.04, R + 0.3, ZF - 0.1]], 0.016, IRON, { seg: 8 });
    // floor, underside, engine below the bench
    const plan = (a, b, y, d) => L2(a, b, q ? 5 : 12).map((z) => { const x = H.x(z, Y0 + 0.02) - d; return [[-x, y, z], [x, y, z]]; }); k.net(plan(-0.42, 0.84, Y0 + 0.006, 0.012), M.dark, { flip: true }); k.net(plan(0.84, -0.42, Y0 + 0.006, 0.012), M.dark, { flip: true }); k.box(0, Y0 + 0.02, -0.78, 0.76, 0.03, 0.78, M.dark); if (q === 2) return; k.net(plan(0.84, -0.42, Y0 + 0.05, 0.02), FLOOR, { flip: true }); k.net(plan(-0.42, 0.84, Y0 + 0.05, 0.02), FLOOR, { flip: true }); if (q === 0) for (let i = -5; i <= 5; i++) k.box(i * 0.1, Y0 + 0.053, 0.2, 0.03, 0.006, 1.1, tint(M.rubber, '#33363a')); k.cyl(0, 0.24, -0.98, 0.09, 0.42, IRON, { axis: 'x', seg: 16 }); k.tube([[0.3, 0.27, -1.0], [0.34, 0.25, -1.14], [0.34, 0.25, -1.24]], 0.022, M.steel, { seg: 9 }); for (const s of [-1, 1]) k.tube([[s * 0.2, 0.3, -0.42], [s * X * 0.9, R, ZR]], 0.028, IRON, { seg: 8 });
    // the bench for three, the driver's saddle, the wall between them with a rail
    k.soft(0, 0.5, -0.66, 1.08, 0.22, 0.46, 0.05, SEAT, 3); k.at(0, 0.62, -0.92, () => { k.soft(0, 0.24, 0, 1.08, 0.5, 0.11, 0.05, SEAT, 3); if (q === 0) for (let i = -3; i <= 3; i++) k.soft(i * 0.15, 0.26, 0.052, 0.012, 0.4, 0.012, 0.005, tint(SEAT, '#40110f')); }, 0, -0.16); k.soft(0, 0.46, 0.1, 0.4, 0.2, 0.36, 0.04, IRON); k.soft(0, 0.565, 0.1, 0.46, 0.09, 0.38, 0.04, SEAT, 3); k.at(0, 0.62, -0.1, () => k.soft(0, 0.16, 0, 0.42, 0.24, 0.06, 0.03, SEAT, 3), 0, -0.1);
    k.tube([[-0.46, 0.4, -0.19], [-0.46, 0.96, -0.19], [0.46, 0.96, -0.19], [0.46, 0.4, -0.19]], 0.013, M.steel, { seg: 8 });
    // the handlebar with its cowl, the dial, and the meter beside it
    k.tube([[0, 0.42, 0.78], [0, 0.96, 0.62]], 0.026, IRON, { seg: 10 }); k.soft(0, 0.98, 0.61, 0.24, 0.1, 0.13, 0.04, TUBE, 3); k.both(() => { k.tube([[0.08, 0.985, 0.61], [0.2, 0.995, 0.57], [0.36, 0.985, 0.49]], 0.012, M.steel, { seg: 8 }); k.tube([[0.25, 0.992, 0.55], [0.37, 0.984, 0.485]], 0.018, M.black, { seg: 9 }); if (q === 0) k.tube([[0.2, 0.985, 0.6], [0.34, 0.972, 0.55]], 0.006, M.steel, { seg: 5 }); }); k.lathe(0, 1.035, 0.585, [[0.045, 0], [0.043, 0.008], [0, 0.009]], of(M.gloss, { c: [190, 214, 220], l: LIGHT.cabin }), { seg: 20 });
    k.soft(0.24, 1.1, 0.6, 0.13, 0.17, 0.11, 0.02, tint(M.gloss, '#d9a41c'), 2); k.box(0.24, 1.125, 0.544, 0.09, 0.04, 0.002, of(M.gloss, { c: [235, 60, 40], l: LIGHT.cabin }));
    plateSpot(k, 0, 0.36, 1.12, -0.04, false, 0.3, 0.09); plateSpot(k, 0, 0.42, -1.3, 0, true, 0.3, 0.13);
  },
};
