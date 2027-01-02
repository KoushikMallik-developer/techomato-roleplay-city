// Petrol and charge. Every vehicle with an engine has a level from 0 to 100. It falls with the way driven, on the server only.
import { CAR_SPEC, isTwo } from './catalog.js';
import { handling } from './vehicles.js';

// use: how fast it goes down, in percent of the usual. 0 switches the whole thing off, and nobody sees a gauge
// fuelPrice: a litre, chargePrice: a kWh
export const FUEL_CONF = { fuelUse: [0, 300], fuelPrice: [1, 30], chargePrice: [1, 30] };
export const FUEL = { warn: 15, last: 5, reserve: 5, again: 3600e3 }; // reserve: with this much every vehicle comes out of the garage, so that nobody is left without a way to the pump. Once in `again` milliseconds for each, or putting away and taking out would be free driving
// 'petrol', 'electric', or 'none' for what one pedals
export const energyOf = (type) => CAR_SPEC[type]?.fuel || 'petrol';
// metres on a full tank at an easy pace: about an hour behind the wheel
export const rangeOf = (type) => (energyOf(type) === 'none' ? Infinity : energyOf(type) === 'electric' ? 72000 : isTwo(type) ? 66000 : CAR_SPEC[type].for === 'air' ? 110000 : CAR_SPEC[type].for === 'boat' ? CAR_SPEC[type].vmax * 2400 : CAR_SPEC[type].vmax < 25 ? 36000 : handling(type).m > 5000 ? 90000 : 80000);
// driving flat out costs up to twice as much. v in m/s
export const thirst = (type, v) => { const k = Math.abs(v) / CAR_SPEC[type].vmax; return 1 + Math.max(0, Math.min(1, (k - 0.6) / 0.4)); };
// how many percent d metres take
export const burnt = (type, d, v = 0, use = 100) => (energyOf(type) === 'none' ? 0 : ((d / rangeOf(type)) * 100 * thirst(type, v) * use) / 100);
// what goes in when it is empty, for the price: litres, or kWh
export const unitOf = (type) => (energyOf(type) === 'electric' ? 'kWh' : 'litres');
export const holdsOf = (type) => { const e = energyOf(type), m = handling(type).m; return e === 'none' ? 0 : e === 'electric' ? Math.round(18 + m / 45) : isTwo(type) ? (type === 'scooter' ? 6 : 14) : m > 5000 ? 180 : Math.round((22 + m / 55) / 5) * 5; };
