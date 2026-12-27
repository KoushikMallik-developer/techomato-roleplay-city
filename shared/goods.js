// What shops sell and what citizens carry. cost = wholesale, price = what the city's own shop asks.
import { CRASH, strength } from './harm.js';
import { ITEM } from './catalog.js';
export const DYES = ['#a8432f', '#24476b', '#2f5d3a', '#e8e4da', '#1e1f23', '#c58a1c', '#6b2d4e', '#7f9bb0', '#d98ca0', '#5a4a42'];
export const DYE_NAMES = ['Red', 'Navy', 'Green', 'White', 'Black', 'Mustard', 'Plum', 'Sky blue', 'Pink', 'Brown'];
const G = (kind, name, cost, price, o = {}) => ({ kind, name, cost, price, ...o });
const FURN = ['sofa_three_seat', 'chair_arm_modern', 'chair_lounge_midcentury', 'table_coffee_round', 'tv', 'table_dining', 'chair_dining', 'fridge', 'bed_double', 'wardrobe', 'computer', 'lamp_floor', 'plant_floor_tall', 'rug_large', 'outdoor_table_set', 'bathtub'];
export const GOODS = {
  bread: G('food', 'Fresh bread', 5, 9, { food: 25 }), sandwich: G('food', 'Sandwich', 9, 16, { food: 40 }), curry: G('food', 'Rice and curry', 16, 28, { food: 65, drink: 10 }), fruit: G('food', 'Fruit', 5, 10, { food: 15, drink: 12 }), cake: G('food', 'Cake', 7, 13, { food: 20 }),
  water: G('food', 'Water', 3, 6, { drink: 40 }), juice: G('food', 'Orange juice', 6, 11, { drink: 45, food: 5 }), coffee: G('food', 'Coffee', 5, 10, { drink: 25 }), bandage: G('food', 'First aid kit', 14, 26, { hp: 35 }),
  medikit: G('aid', 'Medikit', 60, 120, { note: 'Brings someone who is knocked out back to their feet. Stand next to them and hold E.' }), // only City Hospital sells it
  cap: G('clothes', 'Cap', 25, 45, { wear: 'h' }), beanie: G('clothes', 'Wool hat', 22, 40, { wear: 'h' }), sunhat: G('clothes', 'Sun hat', 32, 58, { wear: 'h' }), headphones: G('clothes', 'Headphones', 60, 110, { wear: 'h' }),
  shades: G('clothes', 'Sunglasses', 38, 70, { wear: 'e' }), glasses: G('clothes', 'Glasses', 30, 55, { wear: 'e' }), backpack: G('clothes', 'Backpack', 70, 130, { wear: 'b' }), satchel: G('clothes', 'Shoulder bag', 55, 100, { wear: 'b' }),
  ...Object.fromEntries(DYES.flatMap((_, i) => [[`top${i}`, G('clothes', `${DYE_NAMES[i]} top`, 35, 65, { wear: 't', dye: i })], [`legs${i}`, G('clothes', `${DYE_NAMES[i]} trousers`, 30, 55, { wear: 'l', dye: i })]])),
  repairkit: G('repair', 'Repair kit', 45, 85, {}), paint: G('repair', 'Car paint', 60, 115, {}), polish: G('repair', 'Tyres and oil', 25, 48, {}),
  ...Object.fromEntries(FURN.map((t) => [`piece_${t}`, G('furniture', ITEM[t].name, Math.round(ITEM[t].price * 0.5), Math.round(ITEM[t].price * 0.85), { piece: t })])),
};
export const SHOP_KINDS = { food: { name: 'Food and drink', blurb: 'Everyone gets hungry, so something always sells.' }, clothes: { name: 'Clothes', blurb: 'Colours, hats, glasses and bags.' }, furniture: { name: 'Furniture', blurb: 'Cheaper than the city catalogue, for people who build.' }, repair: { name: 'Car parts', blurb: 'Repair kits and paint for drivers.' } };
export const goodsOf = (kind) => Object.keys(GOODS).filter((g) => GOODS[g].kind === kind);
// the city's own shops, while nobody rents them
export const COOP = ['food', 'food', 'furniture', 'clothes', 'food', 'repair'];
export const RENT = 240; // for a day
export const MAX_DAYS = 14, SHELF_MAX = 60, CARRY = 24, BAG = 16;
export const carryOf = (wear) => CARRY + (wear?.b ? BAG : 0);
export const priceRange = (g) => [Math.ceil(GOODS[g].cost * 0.6), Math.round(GOODS[g].price * 1.5)];
export const WEAR = { t: 'Top', l: 'Trousers', h: 'Hat', e: 'Glasses', b: 'Bag' };
export const wearOf = (k) => GOODS[k]?.wear;

/* ---------- body and car ---------- */
export const NEEDS = { food: 100 / 3600, drink: 100 / 2700, start: 80 }; // how much goes each second: an hour without food, 45 minutes without water
export const WEARS = 1 / 1400; // a car loses one point of 100 every 1.4 km
export const slowOf = (cond, weak) => Math.max(0.45, strength(cond, weak ? { ...CRASH, weak } : CRASH)); // top speed of a worn car. Whether its engine still runs: strength() in harm.js

/* ---------- bank, water and power ---------- */
export const BANK = { rate: 0.01, cap: 50000, loanFee: 0.05, loanBase: 1500, loanJob: 60, loanMax: 20000, back: 0.2, room: 100000 };
export const loanLimit = (jobs) => Math.min(BANK.loanMax, BANK.loanBase + BANK.loanJob * jobs);
export const BILL = { base: 4, piece: 0.05, off: 300 }; // for a home, once each city day while its owner is in the city
export const billFor = (pieces) => (pieces ? Math.round(BILL.base + BILL.piece * pieces) : 0);
