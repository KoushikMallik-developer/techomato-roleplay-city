// How each vehicle drives. The browser moves its own car with these numbers, and the server works out crashes with the same ones.
// m: weight in kg. pull: how hard it sets off, m/s². grip: 1 = a normal car tyre on dry road. cg: height of the weight.
// loose: how much the driven wheels may spin and slide, 0 = held back.
// wheels: 4, 3 (one in front) or 2. drive: which wheels push. soft: how far the body moves on its springs. tough: how well it takes a crash
import { CAR_SIZE } from './catalog.js';

const D = { wheels: 4, drive: 'f', grip: 1, brake: 1, turn: 0.6, cg: 0.52, soft: 1, gears: 5, low: 0.33, loose: 0, tough: 1, voice: 1 };
const OWN = {
  hatch: { m: 960, pull: 5, voice: 1.08 },
  sedan: { m: 1240, pull: 5.4 },
  suv: { m: 1720, pull: 5.3, cg: 0.66, soft: 1.25, drive: 'a', tough: 0.85, voice: 0.86 },
  van: { m: 1650, pull: 4.2, cg: 0.72, soft: 1.2, drive: 'r', grip: 0.94, turn: 0.62, voice: 0.84 },
  coupe: { m: 1390, pull: 7.8, cg: 0.44, soft: 0.7, drive: 'r', grip: 1.12, brake: 1.12, gears: 6, loose: 0.8, voice: 1.12 },
  police: { m: 1480, pull: 7, cg: 0.5, soft: 0.8, grip: 1.1, brake: 1.12, drive: 'a', gears: 6, tough: 0.8 },
  ambulance: { m: 2600, pull: 4.2, cg: 0.85, soft: 1.25, drive: 'r', grip: 0.95, tough: 0.8, voice: 0.8 },
  firetruck: { m: 9800, pull: 3.1, cg: 1.05, soft: 1.1, drive: 'r', grip: 0.86, brake: 0.85, gears: 6, tough: 0.45, voice: 0.56 },
  service: { m: 2700, pull: 3.6, cg: 0.85, soft: 1.2, drive: 'r', grip: 0.92, tough: 0.7, voice: 0.72 },
  utility: { m: 2700, pull: 3.6, cg: 0.85, soft: 1.2, drive: 'r', grip: 0.92, tough: 0.7, voice: 0.72 },
  courier: { m: 1650, pull: 4.4, cg: 0.72, soft: 1.2, drive: 'r', grip: 0.94, voice: 0.84 },
  gov: { m: 1300, pull: 5.2 },
  bus: { m: 9500, pull: 2.6, cg: 1.1, soft: 1.3, drive: 'r', grip: 0.84, brake: 0.78, turn: 0.8, low: 0.42, tough: 0.45, voice: 0.52 },
  taxi: { m: 1180, pull: 5.2 },
  school: { m: 960, pull: 4.6, voice: 1.08 },
  auto: { m: 420, pull: 3.4, wheels: 3, drive: 'r', cg: 0.56, soft: 1.1, grip: 0.9, brake: 0.8, turn: 0.82, gears: 4, low: 0.5, tough: 1.3, voice: 1.3 },
  scooter: { m: 185, pull: 4.4, wheels: 2, drive: 'r', cg: 0.6, grip: 0.98, brake: 0.88, turn: 0.7, gears: 1, low: 0.8, tough: 1.5, voice: 1.55 },
  bike: { m: 235, pull: 7, wheels: 2, drive: 'r', cg: 0.6, grip: 1.06, brake: 1, turn: 0.6, gears: 5, tough: 1.4, voice: 1.24 },
  minitruck: { m: 1250, pull: 3.5, cg: 0.72, soft: 1.1, drive: 'r', grip: 0.92, turn: 0.72, low: 0.42, tough: 0.95, voice: 0.92 },
  lorry: { m: 8600, pull: 2.5, cg: 1.1, soft: 1.15, drive: 'r', grip: 0.84, brake: 0.78, turn: 0.7, gears: 6, low: 0.42, tough: 0.45, voice: 0.5 },
  army_truck: { m: 7800, pull: 2.8, cg: 1.1, soft: 1.25, drive: 'a', grip: 0.88, brake: 0.8, turn: 0.68, gears: 6, low: 0.4, tough: 0.4, voice: 0.52 },
  army_jeep: { m: 1650, pull: 4.9, cg: 0.72, soft: 1.3, drive: 'a', grip: 0.98, tough: 0.7, voice: 0.82 },
};
// where the axles are, metres from the middle: [front, rear], and the distance between left and right wheels
const AXLES = { hatch: [1.3, -1.28, 1.58], school: [1.3, -1.28, 1.58], ambulance: [2, -1.75, 1.8], service: [2, -1.75, 1.8], utility: [2, -1.75, 1.8], firetruck: [2.85, -2.35, 2.1], bus: [3.05, -3, 2.1], van: [1.7, -1.5, 1.7], courier: [1.7, -1.5, 1.7] };
const made = new Map();
export function handling(type, size = CAR_SIZE[type] || [1.9, 4.6]) {
  if (made.has(type)) return made.get(type);
  const [W, L] = size, ax = AXLES[type] || [L * 0.3, -L * 0.29, W - 0.32], h = { ...D, ...OWN[type], W, L, front: ax[0], rear: ax[1], track: ax[2] };
  if (!OWN[type]) h.m = W * L * 145;
  h.I = (h.m * (W * W + L * L)) / 11; // how hard it is to spin round
  made.set(type, h); return h;
}
export const massOf = (type) => handling(type).m;
