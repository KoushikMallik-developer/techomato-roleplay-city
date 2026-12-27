// Cash, the bank account, and the card with its PIN.
import { PLACES } from './city.js';
// every cash machine: the ones along the streets once the city has them, and always the one in the bank
export const ATMS = [{ ...PLACES.bank.atm, name: 'City Bank' }, ...PLACES.atms].map((a, id) => ({ ...a, id }));
export const ATM = { r: 3.2, tries: 3, block: 15, idle: 180 }; // how near, wrong PINs before it waits, minutes it waits, seconds until it asks for the PIN again
export const CARD = { none: 0, on: 1, blocked: 2 };
// four digits. The ones everybody would try first are refused
export const pinFault = (s) => (typeof s !== 'string' || !/^\d{4}$/.test(s) ? 'A PIN has four digits' : /^(\d)\1{3}$/.test(s) || '01234567890'.includes(s) || '09876543210'.includes(s) ? 'Anybody would guess that one. Choose another.' : null);
export const nearestAtm = (x, z) => ATMS.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
