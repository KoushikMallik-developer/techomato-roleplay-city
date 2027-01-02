// The trunk of every vehicle: how much fits in, where one stands to open it, and why the police may look into one.
import { CAR_SIZE } from './catalog.js';
import { bootOf } from './harm.js';
// things that fit in. The city staff can make all of them bigger or smaller together
export const SPACE = {
  eighties: 26, city: 26, micro: 28, hatch: 30, tall: 30, compact: 36, evhatch: 26, sedan: 40, mini: 42, van: 150, classic: 34, seven: 36, suv: 50, family: 46, evsuv: 48, offroad: 40, pickup: 100, big: 60, grand: 56, coupe: 15, super: 8,
  auto: 8, falkoren: 42, harvenn: 50, cairnor: 52, arvessa: 48, orlenza: 60, strathen: 64, rosvanta: 14, astrelle: 16, sylphor: 7, corvanto: 8, aurenza: 6,
  police_fast: 42, police_van: 60, police_bike: 24, fib_suv: 64, fib_car: 48, doctor: 50,
  scooter: 5, bike: 3, cruiser: 10, sport: 2, cycle: 2, truck: 300, helicopter: 30, heli_police: 36, heli_doctor: 40, heli_army: 90, rowboat: 6, jetski: 3, boat: 20, boat_police: 30, fishing: 80, yacht: 100,
};
export const ORG_SPACE = 200; // one store for all vehicles of a service
export const spaceOf = (type, percent = 100) => Math.round(((SPACE[type] ?? 30) * percent) / 100);
export const REACH = 1.9; // metres from the back of the vehicle
export const TAKE_RANK = 1; // on a plain job beginners put things into the store of the vehicles, and do not take any
export const LOG_DAYS = 14;
// the middle of the back edge of a vehicle, or of the front edge where the boot is there
export function rearOf(v) { const l = ((CAR_SIZE[v.type]?.[1] || 4.6) / 2 + 0.25) * (bootOf(v.type) === 4 ? -1 : 1); return { x: v.x - Math.sin(v.h) * l, z: v.z - Math.cos(v.h) * l, y: v.y || 0 }; }
// how far somebody is from the side of a vehicle that points to h
export function besideCar(v, q) { const [w, l] = CAR_SIZE[v.type] || [1.9, 4.6], x = q.x - v.x, z = q.z - v.z, s = Math.sin(v.h), c = Math.cos(v.h); return Math.hypot(Math.max(0, Math.abs(x * c - z * s) - w / 2), Math.max(0, Math.abs(x * s + z * c) - l / 2)); }
export const SEARCH = { wanted: 'Its driver or owner is wanted', yes: 'The owner said yes', order: 'By order of a senior officer' };
export const SEARCH_TIME = 180000, ASK_TIME = 30000;
