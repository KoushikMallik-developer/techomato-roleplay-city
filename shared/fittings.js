// Furniture of the public buildings. size = [width, depth, height]; the front of each piece looks towards +z. solid: 0 means people walk through or over it.
import { ITEM } from './catalog.js';
const F = (w, d, h, o = {}) => ({ size: [w, d, h], ...o });
export const FITTINGS = {
  reception: F(4.2, 0.9, 1.1), counter_long: F(3, 0.7, 1.05), seats: F(2.1, 0.6, 0.85), hbed: F(1, 2.15, 0.95), drip: F(0.4, 0.4, 1.9), monitor: F(0.5, 0.45, 1.5), medcab: F(1.2, 0.5, 2), curtain: F(0.06, 2.2, 2.2), exam: F(0.75, 1.9, 0.85), sinkunit: F(1.2, 0.6, 0.95),
  cellbed: F(0.85, 2, 0.5), bars: F(1, 0.08, 2.6), locker: F(1.5, 0.5, 1.95), table_steel: F(1.8, 0.8, 0.76), pinboard: F(2.4, 0.06, 1.3, { wall: 1 }), flagstand: F(0.4, 0.4, 2.4), officedesk: F(1.6, 0.8, 0.76), officechair: F(0.6, 0.6, 1), filing: F(0.5, 0.6, 1.3), partition: F(2, 0.06, 1.6),
  ballot: F(0.6, 0.5, 1.15), booth: F(1, 0.8, 1.7), podium: F(0.8, 0.6, 1.2), councilbench: F(3, 0.8, 0.95), rope: F(1.8, 0.1, 0.95), mayordesk: F(2.2, 1, 0.78), bookcase: F(1.6, 0.4, 2.3), painting: F(1.8, 0.05, 1.2, { wall: 1.4 }),
  hosereel: F(1, 0.4, 1.3), gearrack: F(2.4, 0.6, 1.9), workbench: F(2.4, 0.8, 0.95), toolwall: F(2.4, 0.08, 1.4, { wall: 1 }), tyres: F(0.8, 0.8, 1.1), crates: F(1.6, 1.2, 1.5), signstack: F(1.2, 0.5, 1.4), lift: F(2.6, 4.6, 0.3), partsrack: F(2.4, 0.6, 2.1),
  goods: F(2.4, 0.7, 1.9), goods_low: F(2.4, 0.9, 1), cooler: F(2.4, 0.75, 2), breadrack: F(2.4, 0.6, 1.8), till: F(2.4, 0.75, 1.05), clothesrack: F(2, 0.7, 1.5), mannequin: F(0.5, 0.5, 1.8), shoewall: F(2.4, 0.4, 2), sofaset: F(2.4, 1.6, 0.8), boxstack: F(1.4, 1, 1.3), mirror: F(1, 0.4, 2),
  teller: F(2.4, 0.9, 2), vault: F(3, 0.6, 2.8), atm: F(0.9, 0.6, 1.9), pupil: F(1.2, 1.3, 0.8), blackboard: F(3.6, 0.08, 1.4, { wall: 0.95 }), teacherdesk: F(1.6, 0.75, 0.78), globe: F(0.5, 0.5, 1.1), trophies: F(1.8, 0.4, 2), benchgym: F(2.4, 0.4, 0.45), pumpset: F(2.6, 1.6, 1.6), panelboard: F(2.6, 0.5, 2.1), generator: F(3.4, 1.8, 2),
  palm: F(0.8, 0.8, 1.9), trough: F(2.4, 0.5, 1.15), vending: F(1.05, 0.8, 1.9), watercooler: F(0.4, 0.4, 1.25), trolley: F(0.9, 0.5, 1), wheelchair: F(0.7, 0.95, 0.95), lounge: F(3.4, 2.4, 0.85), meeting: F(3.8, 2.4, 0.95), workpod: F(3.2, 1.9, 1.25), pillar: F(0.7, 0.7, 3), leaflets: F(0.8, 0.45, 1.6), baskets: F(0.6, 0.45, 0.7), showcase: F(1.8, 0.7, 1.1), barrier: F(1.4, 0.5, 1),
  poster: F(0.95, 0.04, 1.35, { wall: 1.3 }), screens: F(2.7, 0.1, 1.5, { wall: 1.45 }), wallbanner: F(1.1, 0.06, 2.1, { wall: 1.3 }), shelfwall: F(2.2, 0.3, 1.2, { wall: 1.45 }), bigclock: F(0.7, 0.08, 0.7, { wall: 2.2 }), mapwall: F(3.4, 0.06, 1.7, { wall: 1.25 }),
  totem: F(0.62, 0.45, 1.65), elevator: F(2.3, 0.3, 2.6), mailwall: F(2.4, 0.36, 1.9), scanner: F(1.1, 0.5, 2.2), gunwall: F(2.5, 0.08, 1.7, { wall: 0.9 }), ammoshelf: F(2.4, 0.6, 2), selfcheck: F(1, 0.7, 1.5), spices: F(2, 1.1, 0.95), listings: F(2.9, 0.08, 1.7, { wall: 1 }), housemodel: F(1.5, 1.5, 1.5), flatdoor: F(1.1, 0.1, 2.3, { wall: 0 }),
  seal: F(4.4, 4.4, 0.01, { flat: 1 }), doormat: F(3, 1.6, 0.02, { flat: 1 }), runner: F(2.2, 7, 0.01, { flat: 1 }), guide: F(0.14, 6, 0.01, { flat: 1 }), bay: F(4, 7.4, 0.01, { flat: 1 }), pendants: F(2.4, 0.4, 0.8, { hang: 1 }),
};
export const sizeOf = (t) => (FITTINGS[t] || ITEM[t]).size;
export const isWall = (t) => FITTINGS[t]?.wall ?? ITEM[t]?.wall;
export const isFree = (t) => { const i = FITTINGS[t] || ITEM[t]; return !!(i.flat || i.hang || i.small || i.wall !== undefined); };
