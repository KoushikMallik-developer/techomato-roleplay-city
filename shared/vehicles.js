// How each vehicle drives. The browser moves its own car with these numbers, and the server works out crashes with the same ones.
// m: weight in kg. pull: how hard it sets off, m/s². grip: 1 = a normal car tyre on dry road. cg: height of the weight.
// rough: how much grass, sand and mud trouble it, 0 = not at all.
// loose: how much the driven wheels may spin and slide, 0 = held back.
// wheels: 4, 3 (one in front) or 2. drive: which wheels push. soft: how far the body moves on its springs. tough: how well it takes a crash
import { CAR_SIZE } from './catalog.js';

const D = { wheels: 4, drive: 'f', grip: 1, brake: 1, turn: 0.6, cg: 0.52, soft: 1, gears: 5, low: 0.42, loose: 0, rough: 1, tough: 1, voice: 1 };
const OWN = {
  city: { m: 780, pull: 4.4, turn: 0.64, voice: 1.16, soft: 1.1 },
  eighties: { m: 650, pull: 3.8, turn: 0.66, grip: 0.9, brake: 0.86, soft: 1.25, gears: 4, voice: 1.2, tough: 1.25 },
  tall: { m: 850, pull: 4.5, cg: 0.6, soft: 1.15, turn: 0.64, voice: 1.12 },
  evhatch: { m: 1240, pull: 6.4, cg: 0.42, gears: 1, low: 0.9, voice: 2, soft: 0.9 },
  compact: { m: 1020, pull: 4.9, voice: 1.04 },
  family: { m: 1450, pull: 5.9, soft: 1.05, voice: 0.96 },
  classic: { m: 1140, pull: 3.7, drive: 'r', grip: 0.86, brake: 0.78, soft: 1.6, gears: 4, loose: 0.3, cg: 0.6, voice: 0.88, tough: 0.8 },
  mini: { m: 1190, pull: 5.2, cg: 0.6, soft: 1.1 },
  seven: { m: 1380, pull: 4.7, cg: 0.6, soft: 1.15, voice: 0.94 },
  big: { rough: 0.5, m: 2050, pull: 5, cg: 0.74, soft: 1.4, drive: 'a', grip: 0.97, tough: 0.7, voice: 0.78 },
  evsuv: { rough: 0.8, m: 1980, pull: 7, cg: 0.46, gears: 1, low: 0.9, drive: 'a', voice: 1.9, tough: 0.85 },
  micro: { m: 990, pull: 4.7, cg: 0.6, soft: 1.15, turn: 0.64, voice: 1.1 },
  grand: { rough: 0.6, m: 1980, pull: 5.4, cg: 0.7, soft: 1.2, drive: 'a', tough: 0.75, voice: 0.82 },
  offroad: { m: 1760, pull: 4.9, cg: 0.76, soft: 1.45, drive: 'a', grip: 0.94, rough: 0.35, turn: 0.64, tough: 0.7, voice: 0.8 },
  pickup: { m: 1950, pull: 5, cg: 0.66, soft: 1.25, drive: 'r', loose: 0.55, grip: 0.95, rough: 0.6, tough: 0.7, voice: 0.78 },
  hatch: { m: 960, pull: 5, voice: 1.08 },
  sedan: { m: 1180, pull: 5.8 },
  suv: { rough: 0.7, m: 1720, pull: 5.3, cg: 0.66, soft: 1.25, drive: 'a', tough: 0.85, voice: 0.86 },
  van: { m: 1650, pull: 4.2, cg: 0.72, soft: 1.2, drive: 'r', grip: 0.94, turn: 0.62, voice: 0.84 },
  falkoren: { rough: 1.1, m: 1640, pull: 7.2, cg: 0.48, soft: 0.8, drive: 'r', grip: 1.08, brake: 1.1, gears: 6, loose: 0.55, voice: 0.98 },
  arvessa: { m: 2020, pull: 6.6, cg: 0.5, soft: 1.15, drive: 'r', grip: 1.05, brake: 1.08, gears: 6, loose: 0.2, tough: 0.85, voice: 0.8 },
  harvenn: { rough: 0.8, m: 2150, pull: 6.9, cg: 0.6, soft: 0.9, drive: 'a', grip: 1.06, brake: 1.1, gears: 6, tough: 0.8, voice: 0.84 },
  orlenza: { rough: 0.65, m: 2380, pull: 6, cg: 0.68, soft: 1.2, drive: 'a', grip: 1, brake: 1.04, gears: 6, tough: 0.72, voice: 0.78 },
  strathen: { rough: 0.3, m: 2520, pull: 6, cg: 0.7, soft: 1.35, drive: 'a', grip: 0.99, brake: 1.02, gears: 6, tough: 0.68, voice: 0.74 },
  cairnor: { rough: 0.22, m: 2280, pull: 5.4, cg: 0.76, soft: 1.45, drive: 'a', grip: 0.95, gears: 6, turn: 0.64, tough: 0.65, voice: 0.76 },
  rosvanta: { rough: 1.5, m: 1580, pull: 8.6, cg: 0.42, soft: 0.65, drive: 'r', grip: 1.14, brake: 1.14, gears: 6, loose: 0.75, voice: 0.94 },
  astrelle: { rough: 1.5, m: 1620, pull: 9.2, cg: 0.42, soft: 0.65, drive: 'r', grip: 1.16, brake: 1.18, gears: 6, loose: 0.6, voice: 1.24 },
  corvanto: { rough: 1.9, m: 1480, pull: 10.4, cg: 0.36, soft: 0.5, drive: 'r', grip: 1.24, brake: 1.24, gears: 6, loose: 0.5, voice: 1.42 },
  sylphor: { rough: 1.9, m: 1280, pull: 10.2, cg: 0.36, soft: 0.5, drive: 'r', grip: 1.25, brake: 1.26, gears: 6, loose: 0.4, voice: 1.3 },
  aurenza: { rough: 2, m: 1330, pull: 11, cg: 0.35, soft: 0.45, drive: 'r', grip: 1.28, brake: 1.28, gears: 6, loose: 0.35, voice: 1.36 },
  coupe: { rough: 1.3, m: 1390, pull: 7.8, cg: 0.44, soft: 0.7, drive: 'r', grip: 1.12, brake: 1.12, gears: 6, loose: 0.8, voice: 1.12 },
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
  auto: { m: 420, pull: 5.5, wheels: 3, drive: 'r', cg: 0.56, soft: 1.1, grip: 0.9, brake: 0.8, turn: 0.82, gears: 4, low: 0.5, tough: 1.3, voice: 1.3 },
  cycle: { m: 102, pull: 2.1, wheels: 2, drive: 'r', cg: 0.7, grip: 0.9, brake: 0.62, turn: 0.72, gears: 1, low: 0.9, tough: 1.35, voice: 0 },
  scooter: { m: 185, pull: 5.1, wheels: 2, drive: 'r', cg: 0.6, grip: 0.98, brake: 0.88, turn: 0.7, gears: 1, low: 0.8, tough: 1.3, voice: 1.55 },
  bike: { m: 215, pull: 6.4, wheels: 2, drive: 'r', cg: 0.6, grip: 1.02, brake: 0.96, turn: 0.62, gears: 5, tough: 1.25, voice: 1.24 },
  cruiser: { m: 390, pull: 7.2, wheels: 2, drive: 'r', cg: 0.55, grip: 0.98, brake: 0.94, turn: 0.52, gears: 5, rough: 1.2, tough: 1.1, voice: 0.62 },
  sport: { m: 265, pull: 9.6, wheels: 2, drive: 'r', cg: 0.58, grip: 1.16, brake: 1.12, turn: 0.52, gears: 6, rough: 1.8, tough: 1.35, voice: 1.42 },
  minitruck: { m: 1250, pull: 3.5, cg: 0.72, soft: 1.1, drive: 'r', grip: 0.92, turn: 0.72, low: 0.42, tough: 0.95, voice: 0.92 },
  lorry: { m: 8600, pull: 2.5, cg: 1.1, soft: 1.15, drive: 'r', grip: 0.84, brake: 0.78, turn: 0.7, gears: 6, low: 0.42, tough: 0.45, voice: 0.5 },
  army_truck: { m: 7800, pull: 2.8, cg: 1.1, soft: 1.25, drive: 'a', grip: 0.88, brake: 0.8, turn: 0.68, gears: 6, low: 0.4, tough: 0.4, voice: 0.52 },
  army_carrier: { m: 14500, pull: 2.7, cg: 1.0, soft: 1.15, drive: 'a', grip: 0.86, brake: 0.8, turn: 0.72, gears: 6, low: 0.45, rough: 0.3, tough: 0.16, voice: 0.46 },
  police_fast: { rough: 1, m: 1820, pull: 8.2, cg: 0.47, soft: 0.78, drive: 'a', grip: 1.12, brake: 1.16, gears: 6, loose: 0.45, tough: 0.75, voice: 0.94 },
  police_bike: { m: 265, pull: 7.6, wheels: 2, drive: 'r', cg: 0.58, grip: 1.06, brake: 1.02, turn: 0.64, gears: 5, tough: 1.1, voice: 1.12 },
  police_van: { m: 2250, pull: 5, cg: 0.72, soft: 1.15, drive: 'r', grip: 0.96, turn: 0.62, tough: 0.7, voice: 0.8 },
  fib_suv: { rough: 0.35, m: 2600, pull: 7, cg: 0.66, soft: 1.15, drive: 'a', grip: 1.04, brake: 1.1, gears: 6, tough: 0.6, voice: 0.74 },
  fib_car: { m: 2100, pull: 7.6, cg: 0.49, soft: 1, drive: 'a', grip: 1.09, brake: 1.12, gears: 6, loose: 0.25, tough: 0.72, voice: 0.8 },
  doctor: { rough: 0.8, m: 2200, pull: 7.4, cg: 0.6, soft: 0.9, drive: 'a', grip: 1.07, brake: 1.12, gears: 6, tough: 0.8, voice: 0.84 },
  // boats and helicopters: how they move is in craft.js
  rowboat: { m: 110, pull: 1.1, wheels: 0, gears: 1, tough: 1, voice: 0 }, jetski: { m: 330, pull: 8, wheels: 0, gears: 1, tough: 1.1, voice: 1.3 }, boat: { m: 1500, pull: 4.6, wheels: 0, gears: 1, tough: 0.9, voice: 0.9 }, boat_police: { m: 2600, pull: 5, wheels: 0, gears: 1, tough: 0.7, voice: 0.8 },
  fishing: { m: 5200, pull: 1.9, wheels: 0, gears: 1, tough: 0.55, voice: 0.45 }, yacht: { m: 14000, pull: 1.8, wheels: 0, gears: 1, tough: 0.35, voice: 0.5 },
  helicopter: { m: 1150, pull: 7.5, wheels: 0, gears: 1, tough: 1.15, voice: 0.7 }, heli_police: { m: 1250, pull: 8, wheels: 0, gears: 1, tough: 1, voice: 0.72 }, heli_doctor: { m: 1300, pull: 8, wheels: 0, gears: 1, tough: 1, voice: 0.72 }, heli_army: { m: 5200, pull: 7, wheels: 0, gears: 1, tough: 0.6, voice: 0.5 },
  army_jeep: { rough: 0.35, m: 1850, pull: 4.9, cg: 0.72, soft: 1.3, drive: 'a', grip: 0.98, tough: 0.7, voice: 0.82 },
};
// where the axles are, metres from the middle: [front, rear], and the distance between left and right wheels
const AXLES = { police_fast: [1.55, -1.4, 1.63], police_bike: [0.66, -0.65, 0.3], police_van: [1.72, -1.5, 1.71], fib_suv: [1.56, -1.46, 1.72], fib_car: [1.68, -1.52, 1.66], doctor: [1.5, -1.42, 1.67], auto: [0.93, -0.76, 1.04], falkoren: [1.55, -1.4, 1.63], harvenn: [1.5, -1.42, 1.67], cairnor: [1.33, -1.22, 1.67], arvessa: [1.68, -1.52, 1.66], orlenza: [1.56, -1.5, 1.67], strathen: [1.56, -1.46, 1.72], rosvanta: [1.42, -1.28, 1.63], astrelle: [1.52, -1.36, 1.64], sylphor: [1.24, -1.2, 1.63], corvanto: [1.33, -1.3, 1.71], aurenza: [1.33, -1.24, 1.67], cycle: [0.575, -0.52, 0.3], scooter: [0.6, -0.64, 0.3], bike: [0.66, -0.65, 0.3], cruiser: [0.8, -0.72, 0.3], sport: [0.68, -0.68, 0.3], army_truck: [2.62, -2.02, 2.04], army_jeep: [1.2, -1.14, 1.57], army_carrier: [1.7, -1.52, 2.24], micro: [1.14, -1.08, 1.5], grand: [1.45, -1.38, 1.65], offroad: [1.2, -1.14, 1.57], pickup: [1.62, -1.58, 1.65], city: [1.11, -1.1, 1.44], school: [1.11, -1.1, 1.44], hatch: [1.21, -1.2, 1.54], tall: [1.15, -1.14, 1.46], eighties: [1.05, -1.04, 1.33], evhatch: [1.23, -1.22, 1.58], compact: [1.22, -1.14, 1.51], taxi: [1.22, -1.14, 1.51], sedan: [1.36, -1.27, 1.56], family: [1.44, -1.35, 1.59], gov: [1.44, -1.35, 1.59], classic: [1.31, -1.22, 1.53], mini: [1.21, -1.15, 1.57], suv: [1.43, -1.34, 1.66], police: [1.43, -1.34, 1.66], seven: [1.5, -1.36, 1.59], big: [1.43, -1.36, 1.66], evsuv: [1.35, -1.28, 1.6], coupe: [1.36, -1.27, 1.63], van: [1.72, -1.5, 1.71], courier: [1.72, -1.5, 1.71], ambulance: [2, -1.75, 1.8], service: [2, -1.75, 1.8], utility: [2, -1.75, 1.8], firetruck: [2.85, -2.35, 2.1], bus: [3.05, -3, 2.1] };
const LIVELY = 1.55, STICKY = 1.14; // everything with an engine on more than two wheels pulls this much harder and holds the road this much better than its numbers above say: this is a game
const made = new Map();
export function handling(type, size = CAR_SIZE[type] || [1.9, 4.6]) {
  if (made.has(type)) return made.get(type);
  const [W, L] = size, ax = AXLES[type] || [L * 0.3, -L * 0.29, W - 0.32], h = { ...D, ...OWN[type], W, L, front: ax[0], rear: ax[1], track: ax[2] }; if (h.wheels > 2) h.pull *= h.gears > 1 ? LIVELY : 1.2; if (h.voice) { h.grip *= STICKY; h.brake *= STICKY; }
  if (!OWN[type]) h.m = W * L * 145; h.stroke = 0.16 + (1 - Math.min(1, h.rough)) * 0.13; /* how far a wheel can go up, metres: more on vehicles for rough ground */
  h.I = (h.m * (W * W + L * L)) / 11; // how hard it is to spin round
  made.set(type, h); return h;
}
export const massOf = (type) => handling(type).m;
