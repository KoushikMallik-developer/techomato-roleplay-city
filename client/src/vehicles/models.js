// The vehicles of the city. All of them are our own designs: no real model, no maker's badge.
import { M, tint, of, lerp, curve } from './mesh.js';
import { round } from './shell.js';
import { car, capOf } from './car.js';
import { more } from './cars.js';
import { orvanta, harukai } from './makers.js';
import { BIKES } from './bikes.js';
import { norvik } from './norvik.js';
import { tough } from './tough.js';
import { luxury } from './luxury.js';
import { lamp, grille, plateSpot, plateOn, engineDeck, roofWing, wheel } from './parts.js';

const on = (map, l, r = 0) => (r ? round(l, r) : l).map(([a, b]) => map(a, b));
const HATCH = { brand: 'orvanta', badges: null,
  W: 1.72, L: 3.86, R: 0.31, axle: [1.21, -1.2], prof: [[0.16, 0.92], [0.3, 0.96], [0.5, 0.982], [0.7, 0.997], [0.84, 1], [0.95, 0.988], [1.05, 0.95]], barrel: 0.026, flare: 0.024, haunch: 0.17, shoulder: [0.062, 0.04], sec: [[0, -0.03], [0.21, 0.003, 0.012], [0.5, -0.012, 0.2], [0.74, 0.007, 0.009], [0.84, -0.011, 0.03], [1, -0.028]], bonnet: { crown: 0.036, line: 0.014, wide: 0.965, ridge: 0.7 }, nose: [[0.15, -0.12], [0.235, -0.02, 0.015], [0.33, 0, 0.012], [0.47, -0.006, 0.012], [0.62, -0.038, 0.02], [0.74, -0.075, 0.012], [0.84, -0.17]], tail: [[0.18, 0.09], [0.32, 0.02], [0.48, 0], [0.62, 0.03], [0.85, 0.07], [1.0, 0.1]],
  belt: [[-1.93, 1.03], [-1.2, 1.01], [-0.2, 0.965], [0.75, 0.935], [1.2, 0.9], [1.6, 0.835], [1.93, 0.76]], sill: [[-1.93, 0.25], [-1.55, 0.2], [0, 0.17], [1.5, 0.18], [1.93, 0.2]], crease: [], rf: 0.36, rr: 0.28, bowF: 0.14, bowR: 0.08, taperF: 0.055, taperR: 0.045,
  doors: [0.73, -0.18, -0.95], sillY: 0.27, bumperY: 0.55, bumperRY: 0.56, lampBack: [1.36, 0.7], gateEdge: [0.56, -1.7], gate: [[0.78, 0], [0.8, 0.61], [0.5, 0.63], [0.5, 1]], hatch: true, handleY: 0.795,
  cab: { y0: 0.93, y1: 1.47, a0: 0.8, a1: 0.61, f0: 0.98, f1: 0.2, b0: -1.8, b1: -1.42, roof: [[-1.6, 1.43], [-1, 1.47], [-0.3, 1.485], [0.3, 1.455]], rf: 0.2, rr: 0.18, bowF: 0.14, bowR: 0.07, crown: 0.045 },
  windows: [[[0.73, 0.985], [0.24, 1.39], [-0.15, 1.42], [-0.155, 0.99]], [[-0.225, 0.992], [-0.22, 1.422], [-0.9, 1.405], [-1.0, 1.03]], [[-1.085, 1.045], [-0.985, 1.395], [-1.24, 1.345], [-1.47, 1.1], [-1.45, 1.075]]], pillars: [[[-0.15, 0.975], [-0.145, 1.42], [-0.23, 1.42], [-0.23, 0.98]], [[-0.995, 1.02], [-0.895, 1.41], [-0.99, 1.405], [-1.09, 1.035]]], screen: [[0, 0.975], [0.76, 0.98], [0.585, 1.4], [0, 1.42]], rearGlass: [[0, 1.08], [0.64, 1.08], [0.55, 1.37], [0, 1.39]],
  seatZ: [0.02, -0.92], seatY: 0.33, dashY: 0.92, mirror: [0.8, 0.96, 0.62], wheels: { R: 0.31, tw: 0.18, style: 'split', rim: 0.67 },
  face: orvanta,
  extra(k, { body, up }) { plateSpot(k, 0, 0.455, 1.945, -0.02); plateSpot(k, 0, 0.775, -1.905, 0.08, true, 0.5, 0.12); if (k.q < 2) { roofWing(k, up, body, 0.12); k.tube([[0.25, 1.49, -0.95], [0.25, 1.57, -1.06], [0.25, 1.62, -1.14]], 0.004, M.black, { seg: 5 }); } },
};

/* ---------- the family saloon ---------- */
const SEDAN = { brand: 'harukai', badges: null,
  W: 1.76, L: 4.46, R: 0.325, axle: [1.36, -1.27], prof: HATCH.prof, nose: [[0.15, -0.12], [0.235, -0.02, 0.015], [0.33, 0, 0.012], [0.46, -0.004, 0.012], [0.62, -0.03, 0.02], [0.725, -0.055, 0.012], [0.84, -0.15]], tail: [[0.18, 0.1], [0.32, 0.02], [0.48, 0], [0.66, 0.02], [0.9, 0.05], [1.02, 0.1]],
  belt: [[-2.23, 0.97], [-1.6, 1.01], [-1, 1.0], [0, 0.96], [0.8, 0.93], [1.4, 0.88], [1.85, 0.81], [2.23, 0.74]], sill: [[-2.23, 0.27], [-1.7, 0.2], [0, 0.17], [1.7, 0.18], [2.23, 0.2]], barrel: 0.03, flare: 0.026, haunch: 0.18, shoulder: [0.06, 0.036], sec: HATCH.sec, bonnet: { crown: 0.034, line: 0.013, wide: 0.97, ridge: 0.68 }, crease: [], rf: 0.38, rr: 0.3, bowF: 0.16, bowR: 0.1, taperF: 0.05, taperR: 0.05,
  doors: [0.84, -0.12, -0.96], sillY: 0.26, bumperY: 0.56, bumperRY: 0.6, lampBack: [1.56, 0.69], gateEdge: [0.5, -2.0], gate: [[0.68, 0], [0.655, 1]], hatch: false, handleY: 0.81, handles: 'chrome', chromeBelt: true, sillPaint: true,
  cab: { y0: 0.94, y1: 1.45, a0: 0.8, a1: 0.6, f0: 1.06, f1: 0.26, b0: -1.62, b1: -0.92, roof: [[-1.5, 1.38], [-0.9, 1.43], [-0.3, 1.455], [0.3, 1.43]], rf: 0.2, rr: 0.22, bowF: 0.15, bowR: 0.1, crown: 0.04 },
  windows: [[[0.8, 0.985], [0.28, 1.365], [-0.09, 1.4], [-0.095, 0.99]], [[-0.165, 0.995], [-0.16, 1.4], [-0.72, 1.36], [-1.2, 1.07], [-1.18, 1.03]]], pillars: [[[-0.09, 0.98], [-0.085, 1.4], [-0.17, 1.4], [-0.17, 0.985]]], screen: [[0, 0.965], [0.76, 0.97], [0.575, 1.375], [0, 1.395]], rearGlass: [[0, 1.04], [0.66, 1.045], [0.53, 1.335], [0, 1.36]],
  seatZ: [0.08, -0.85], seatY: 0.33, dashY: 0.92, mirror: [0.81, 0.955, 0.7], wheels: { R: 0.325, tw: 0.2, style: 'blade', rim: 0.7 }, seat: M.beige, shelfZ: -1.35,
  face: harukai,
  extra(k, { q, body }) { plateSpot(k, 0, 0.42, 2.245, -0.02); plateSpot(k, 0, 0.755, -2.2, 0.04, true); if (q < 2) {  k.box(0, 1.005, -1.5, 0.3, 0.02, 0.03, M.brake); } },
};
/* ---------- the big off-road family car ---------- */
const SUV = {
  W: 1.86, L: 4.62, R: 0.37, gapA: 0.065, axle: [1.4, -1.33], prof: [[0.25, 0.92], [0.4, 0.97], [0.6, 0.99], [0.85, 1], [1.05, 0.995], [1.2, 0.97]], nose: [[0.25, -0.13], [0.35, -0.025, 0.018], [0.47, 0, 0.012], [0.63, -0.004, 0.01], [0.88, -0.026, 0.02], [0.97, -0.05, 0.012], [1.1, -0.16]], tail: [[0.26, 0.12], [0.39, 0.025, 0.015], [0.5, 0, 0.012], [0.7, 0.003, 0.01], [0.73, 0.028, 0.008], [1.0, 0.035, 0.02], [1.2, 0.08]],
  belt: [[-2.31, 1.17], [-1.4, 1.14], [0, 1.11], [0.8, 1.1], [1.4, 1.07], [2, 1.03], [2.31, 0.98]], sill: [[-2.31, 0.36], [-1.8, 0.29], [0, 0.27], [1.8, 0.28], [2.31, 0.32]], barrel: 0.022, haunch: 0.17, sec: [[0, -0.03], [0.18, 0.003, 0.012], [0.5, -0.012, 0.2], [0.76, 0.006, 0.008], [0.84, -0.012, 0.03], [1, -0.028]], bonnet: { crown: 0.03, line: 0.016, wide: 0.97, ridge: 0.72 }, crease: [], rf: 0.3, rr: 0.26, bowF: 0.12, bowR: 0.06, taperF: 0.035, taperR: 0.03, flare: 0.024, shoulder: [0.06, 0.034], clad: 0.055,
  doors: [0.84, -0.12, -1.02], sillY: 0.38, bumperY: 0.7, bumperRY: 0.72, lampBack: [1.72, 0.86], gateEdge: [0.68, -2.16], gate: null, hatch: true, handleY: 0.93, chromeBelt: true, privacy: true,
  cab: { y0: 1.1, y1: 1.72, a0: 0.86, a1: 0.7, f0: 1.0, f1: 0.4, b0: -2.2, b1: -2.02, roof: [[-2, 1.7], [-1, 1.735], [0, 1.735], [0.4, 1.7]], rf: 0.18, rr: 0.18, bowF: 0.13, bowR: 0.05, crown: 0.035 }, ribs: 0.012,
  windows: [[[0.78, 1.145], [0.4, 1.62], [-0.09, 1.66], [-0.09, 1.145]], [[-0.17, 1.145], [-0.17, 1.66], [-0.98, 1.66], [-1.02, 1.145]], [[-1.12, 1.15], [-1.08, 1.655], [-1.82, 1.63], [-1.96, 1.18]]], pillars: [[[-0.085, 1.13], [-0.085, 1.665], [-0.175, 1.665], [-0.175, 1.13]], [[-1.015, 1.13], [-0.975, 1.665], [-1.085, 1.665], [-1.125, 1.13]]], screen: [[0, 1.13], [0.81, 1.135], [0.68, 1.65], [0, 1.67]], rearGlass: [[0, 1.24], [0.74, 1.24], [0.66, 1.62], [0, 1.635]],
  seatZ: [0.1, -0.82], seatY: 0.5, dashY: 1.08, mirror: [0.88, 1.12, 0.68], wheels: { R: 0.37, tw: 0.235, style: 'five', rim: 0.62 },
  face(k, { sh, F, S, R, q, plastic }) {
    lamp(k, sh, on(F, round([[0.5, 0.84], [0.8, 0.855], [0.8, 0.965], [0.52, 0.955]], 0.02)), { bulbs: [{ at: F(0.59, 0.9), r: 0.036, m: M.head }, { at: F(0.7, 0.905), r: 0.036, m: M.head }], strips: [{ at: [F(0.515, 0.85), F(0.79, 0.862), F(0.79, 0.872), F(0.518, 0.862)], m: M.day }] }); lamp(k, sh, [S(1.97, 0.87), S(1.8, 0.9), S(1.8, 0.94), S(1.97, 0.955)], { strips: [{ at: [S(1.95, 0.89), S(1.83, 0.91), S(1.83, 0.93), S(1.95, 0.94)], m: M.left }], proud: 0.01 });
    grille(k, sh, F, on(F, round([[0, 0.7], [0.4, 0.7], [0.47, 0.76], [0.47, 0.96], [0, 0.965]], [0, 0.03, 0.03, 0.02, 0])), { bars: 2, net: true, y0: 0.7, y1: 0.96, x1: 0.46, m: M.gloss, w: 0.04, rim: 0.016 });
    sh.panel(k, on(F, round([[0, 0.3], [0.7, 0.33], [0.78, 0.44], [0.66, 0.6], [0.4, 0.64], [0, 0.64]], [0, 0.03, 0.04, 0.04, 0.03, 0])), plastic, { gap: 0, fold: q ? 0 : 0.012, off: 0.012, side: plastic }); grille(k, sh, F, on(F, [[0, 0.44], [0.44, 0.44], [0.47, 0.6], [0, 0.6]]), { bars: 3, y0: 0.44, y1: 0.6, x1: 0.46, frame: null, w: 0.012 }); sh.panel(k, on(F, round([[0, 0.33], [0.38, 0.33], [0.42, 0.41], [0, 0.41]], [0, 0.02, 0.02, 0])), M.alloy, { gap: 0, fold: q ? 0 : 0.01, off: 0.024, side: M.alloy });
    lamp(k, sh, on(F, round([[0.58, 0.47], [0.7, 0.48], [0.7, 0.57], [0.6, 0.57]], 0.02)), { bulbs: [{ at: F(0.645, 0.522), r: 0.03, m: M.head }], proud: 0.03 });
    lamp(k, sh, [R(0.68, 0.78), R(0.8, 0.78), S(-2.1, 0.8), S(-2.12, 1.14), R(0.8, 1.13), R(0.7, 1.13)], { tray: tint(M.gloss, '#3a0608'), cover: M.redglass, strips: [{ at: [R(0.7, 1.0), R(0.8, 1.0), S(-2.13, 1.0), S(-2.13, 1.12), R(0.8, 1.115), R(0.71, 1.115)], m: M.tail }, { at: [R(0.69, 0.9), R(0.8, 0.9), S(-2.13, 0.9), S(-2.13, 0.985), R(0.8, 0.985), R(0.7, 0.985)], m: M.brake }, { at: [R(0.69, 0.845), R(0.8, 0.845), R(0.8, 0.89), R(0.69, 0.89)], m: M.left }, { at: [R(0.69, 0.79), R(0.8, 0.79), R(0.8, 0.835), R(0.69, 0.835)], m: M.back }] });
    sh.panel(k, on(R, round([[0, 0.38], [0.76, 0.4], [0.82, 0.56], [0.7, 0.62], [0, 0.62]], [0, 0.03, 0.03, 0.03, 0])), plastic, { gap: 0, fold: q ? 0 : 0.012, off: 0.012, side: plastic }); sh.panel(k, on(R, round([[0, 0.4], [0.34, 0.4], [0.38, 0.48], [0, 0.48]], [0, 0.02, 0.02, 0])), M.alloy, { gap: 0, fold: 0, off: 0.022 }); sh.panel(k, on(R, [[0, 1.0], [0.45, 1.0], [0.45, 1.018], [0, 1.018]]), M.chrome, { gap: 0, fold: q ? 0 : 0.01, off: 0.012, side: M.chrome });
  },
  extra(k, { q, body, up }) { plateSpot(k, 0, 0.525, 2.335, 0); plateSpot(k, 0, 0.9, -2.32, 0.03, true); if (q < 2) { k.both(() => { const rail = [[0.62, 1.725, 0.1], [0.635, 1.785, 0.0], [0.64, 1.8, -0.9], [0.63, 1.775, -1.65], [0.61, 1.715, -1.78]]; k.tube(rail, 0.016, M.steel, { seg: 8 }); }); roofWing(k, up, body, 0.13);  } },
};
/* ---------- a super car of our own ---------- */
const SUPER = { cap: null, upward: true, mid: { tub: { y: 0.24, z0: 1.12, z1: 1.86, w: 0.44 }, engine: { z0: -0.86, z1: -2.04, w: 0.68, y: 0.67 } }, brand: 'kestria', badges: [[0.52, 0.026, 0.012], [0.82, 0.03, 0.014]],
  W: 1.98, L: 4.56, R: 0.345, gapA: 0.045, axle: [1.3, -1.28], prof: [[0.08, 0.9], [0.2, 0.96], [0.35, 0.975], [0.55, 0.99], [0.7, 1], [0.85, 0.985], [0.95, 0.95]], nose: [[0.08, -0.04], [0.16, 0], [0.26, -0.015], [0.36, -0.08], [0.46, -0.2]], tail: [[0.12, 0.16], [0.3, 0.06], [0.5, 0.01], [0.68, 0], [0.8, 0.02], [0.92, 0.09]],
  belt: [[-2.28, 0.86], [-1.8, 0.875], [-1.28, 0.88], [-0.6, 0.82], [0.2, 0.765], [0.9, 0.79], [1.36, 0.795], [1.7, 0.71], [2.05, 0.55], [2.28, 0.42]], sill: [[-2.28, 0.2], [-1.7, 0.12], [0, 0.1], [1.9, 0.1], [2.28, 0.11]], crease: [[0.63, -0.07, 0.018, 0.09, 0.26]], rf: 0.5, rr: 0.36, bowF: 0.17, bowR: 0.14, taperF: 0.045, taperR: 0.04, flare: 0.035, shoulder: 0.075,
  doors: [0.86, -0.42], sillY: 0.2, bumperY: 0.4, bumperRY: 0.5, lampBack: [1.86, 0.53], gateEdge: [0.72, -2.0], hatch: false, handleY: 0.72, lipTrim: false,
  bonnet: { crown: 0.03, line: 0.028, wide: 0.86 }, boot: { crown: 0.03, lip: 0.035 }, cowlY: 0.02,
  cab: { y0: 0.76, y1: 1.15, a0: 0.79, a1: 0.52, f0: 1.02, f1: 0.14, b0: -2.0, b1: -0.62, roof: [[-1.7, 0.9], [-1.1, 1.0], [-0.6, 1.1], [-0.2, 1.145], [0.02, 1.15], [0.3, 1.13]], rf: [0.28, 0.13], rr: [0.3, 0.14], bowF: 0.24, bowR: 0.1, arcF: 0.06, arcB: 0.02, crown: 0.035, round: 0.06 },
  windows: [[[0.74, 0.8], [0.2, 1.06], [-0.2, 1.09], [-0.55, 1.04], [-0.86, 0.92], [-0.5, 0.86]]], windowR: 0.06, screen: [[0, 0.79], [0.76, 0.8], [0.54, 1.095], [0, 1.11]], rearGlass: [[0, 0.95], [0.5, 0.94], [0.44, 1.07], [0, 1.09]],
  seatZ: [-0.05], seatY: 0.13, dashY: 0.74, fin: null, mirror: [0.73, 0.82, 0.5], mirrorColor: M.gloss, wheels: { R: 0.345, tw: 0.26, style: 'split', rim: 0.76, cap: '#3a3d42' }, seat: tint(M.seat, '#5a1a1c'), cladding: M.gloss,
  face(k, { sh, F, S, R, q, body }) {
    const flat = { gap: 0, fold: 0 }; lamp(k, sh, [F(0.58, 0.385), F(0.78, 0.425), S(1.98, 0.505), S(1.76, 0.64), S(1.84, 0.62), F(0.82, 0.49), F(0.62, 0.422)], { bulbs: [{ at: F(0.74, 0.44), r: 0.019, m: M.head }, { at: F(0.82, 0.47), r: 0.019, m: M.head }, { at: S(1.97, 0.545), r: 0.019, m: M.head }], strips: [{ at: [F(0.595, 0.39), F(0.7, 0.411), F(0.78, 0.43), F(0.86, 0.455), F(0.86, 0.466), F(0.78, 0.44), F(0.7, 0.421), F(0.602, 0.401)], m: M.day }], proud: 0.01 });
    sh.panel(k, on(F, round([[0, 0.17], [0.42, 0.17], [0.5, 0.25], [0.36, 0.29], [0, 0.27]], [0, 0.02, 0.02, 0.02, 0])), M.dark, { ...flat, off: 0.003 }); grille(k, sh, F, on(F, round([[0.0, 0.17], [0.42, 0.17], [0.5, 0.25], [0.36, 0.29], [0, 0.27]], [0, 0.02, 0.02, 0.02, 0])), { frame: M.gloss, net: true, y0: 0.17, y1: 0.28, x1: 0.48, rim: 0.01 });
    sh.panel(k, on(F, round([[0.58, 0.17], [0.9, 0.19], [0.92, 0.36], [0.7, 0.33]], 0.03)), M.dark, { ...flat, off: 0.003 }); if (q === 0) for (const y of [0.22, 0.27]) sh.panel(k, [F(0.63, y), F(0.9, y + 0.02), F(0.9, y + 0.034), F(0.64, y + 0.012)], M.gloss, { gap: 0, fold: 0.01, off: 0.014, side: M.gloss }); sh.panel(k, on(F, [[0, 0.1], [0.7, 0.1], [0.92, 0.12], [0.92, 0.15], [0.7, 0.13], [0, 0.13]]), M.gloss, { gap: 0, fold: q ? 0 : 0.03, off: 0.04, side: M.gloss });
    // air for the engine behind the door, and a blade below it
    sh.panel(k, round([[-0.46, 0.4], [-0.84, 0.44], [-0.98, 0.68], [-0.72, 0.7], [-0.52, 0.58]], [0.05, 0.05, 0.03, 0.04, 0.05]).map(([z, y]) => S(z, y)), M.dark, { ...flat, off: 0.004 }); sh.panel(k, [S(-0.7, 0.72), S(-0.99, 0.7), S(-1.0, 0.715), S(-0.7, 0.74)], body, { gap: 0, fold: q ? 0 : 0.03, off: 0.03, side: body }); sh.panel(k, [S(0.7, 0.24), S(-0.42, 0.33), S(-0.5, 0.56), S(-0.46, 0.57), S(-0.36, 0.36), S(0.7, 0.262)], M.gloss, { gap: 0, fold: q ? 0 : 0.03, off: 0.03, side: M.gloss }); sh.panel(k, [S(0.95, 0.12), S(-0.85, 0.12), S(-0.85, 0.2), S(0.95, 0.17)], M.gloss, { gap: 0, fold: q ? 0 : 0.04, off: 0.035, side: M.gloss });
    // the tail: dark mesh, one thin line of light, two pipes
    sh.panel(k, on(R, round([[0, 0.52], [0.78, 0.55], [0.86, 0.66], [0.8, 0.78], [0, 0.78]], [0, 0.03, 0.03, 0.03, 0])), M.dark, { ...flat, off: 0.003 }); if (q === 0) for (let y = 0.56; y < 0.7; y += 0.024) sh.panel(k, [R(0, y), R(0.76, y + 0.02), R(0.76, y + 0.028), R(0, y + 0.008)], M.gloss, { ...flat, off: 0.008 }); sh.panel(k, [R(0, 0.728), R(0.6, 0.732), R(0.84, 0.7), S(-2.02, 0.7), S(-2.02, 0.718), R(0.85, 0.722), R(0.6, 0.752), R(0, 0.746)], M.tail, { ...flat, off: 0.012 }); sh.panel(k, [R(0.6, 0.755), R(0.8, 0.735), R(0.82, 0.75), R(0.6, 0.77)], M.brake, { ...flat, off: 0.012 }); sh.panel(k, [R(0.62, 0.7), R(0.8, 0.68), R(0.8, 0.692), R(0.62, 0.714)], M.left, { ...flat, off: 0.012 });
    sh.panel(k, on(R, round([[0, 0.22], [0.8, 0.24], [0.88, 0.4], [0.6, 0.44], [0, 0.42]], [0, 0.03, 0.04, 0.04, 0])), M.gloss, { gap: 0, fold: q ? 0 : 0.02, off: 0.02, side: M.gloss }); if (q < 2) for (const x of [0.12, 0.3, 0.48, 0.66]) k.plate([[-1.95, 0.17], [-2.17, 0.21], [-2.17, 0.3], [-1.95, 0.3]], 'zy', x - 0.008, x + 0.008, M.gloss);
  },
  extra(k, c) { plateOn(k, c.low, 0.315, 0.64); engineDeck(k, c); },
};
// where people sit: the driver on the right with both hands on the wheel, the others by the doors they came in through. Heads stay below the roof
const sitsOf = (s) => {
  const floor = curve(s.sill)(0) + 0.14, roof = top(s) - 0.02, [a, b] = s.seatZ, fit = (want) => { const c = (roof - want - 0.27) / 0.86, lean = c >= 0.995 ? 0.1 : Math.acos(Math.max(0.775, c)); return { y: Math.min(want, roof - 0.27 - 0.86 * Math.cos(lean)), lean, on: Math.max(0, lean - 0.2) * 0.3 }; }, f = fit(s.seatY + 0.13), r = fit(s.seatY + 0.13 - (s.rearDrop || 0));
  const wheel = [0.165, (s.dashY ?? s.cab.y0 - 0.04) + 0.02, s.cab.f0 - 0.75 - f.on * 0.4], zf = a - 0.03 + f.on, zr = b - 0.02 + r.on;
  return { wheel: true, drive: { seat: [-0.36, f.y, zf], hand: wheel, foot: [0.1, floor, a + 0.68], lean: -f.lean }, rest: [[0.36, f.y, zf, -f.lean], ...(b === undefined ? [] : [0.42, -0.42, 0].map((x) => [x, r.y, zr, -r.lean]))], floor, reach: 0.5 };
};
const top = (s) => Math.max(...s.cab.roof.map((r) => r[1])) + (s.cab.crown || 0), four = (s, more) => ({ draw: (k) => car(k, s), kit: (k, kit) => car(k, s, kit), L: s.L, W: s.W, H: top(s), wheels: s.wheels, axle: s.axle, eyes: s.eyes, cap: capOf(s), dials: [-0.36, (s.dashY ?? s.cab.y0 - 0.04) + 0.047, s.cab.f0 - 0.5745], track: s.W - s.wheels.tw + (s.stance ?? 0), sits: sitsOf(s), ...more });
const first = more({ HATCH, SEDAN, SUV });
export const SHAPES = { hatch: HATCH, sedan: SEDAN, suv: norvik(SUV), super: SUPER, ...first, ...tough({ SUV, big: first.big }), ...luxury({ SEDAN, SUV, SUPER }) };
import { kits } from './kits.js';
import { engine1 } from './trucks.js';
import { armyTruck, armyJeep, armyCarrier } from './army.js';
import { auto1 } from './auto.js';
import { HELIS } from './helis.js';
import { BOATS } from './boats.js';
import { bus1, ambulance1, works } from './civic.js';
SHAPES.scout = armyJeep(SHAPES.offroad);
export const BUILD = Object.fromEntries(Object.entries(SHAPES).map(([n, s]) => [n, four(s)]));
Object.assign(BUILD, { troop: armyTruck, eight: armyCarrier, engine: engine1, coach: bus1, auto: auto1, ward: ambulance1, service_body: works('road'), utility_body: works('lift') });
Object.assign(BUILD, BIKES, HELIS, BOATS); Object.assign(BUILD, kits(BUILD));
