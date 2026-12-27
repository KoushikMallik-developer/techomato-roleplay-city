import { Refused } from '../bank.js';
export const need = (ok, why) => { if (!ok) throw new Refused(why); };
// people in another dimension are out of reach, however close they stand
export const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z); // whatever dimension they are in
export const dist = (a, b) => ((a.dim || 0) === (b.dim || 0) ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity);
// the same for people who have to stand on the same level: not on a bridge above, or in the street below
export const level = (a, b) => a.y === undefined || b.y === undefined || Math.abs(a.y - b.y) < 6;
export const r2 = (v) => Math.round(v * 100) / 100;
export const pickOf = (a) => a[Math.floor(Math.random() * a.length)];
export const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
// text a citizen typed: one line, no hidden characters
export const line = (s, max) => String(s ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().normalize('NFC').slice(0, max);
export const para = (s, max) => String(s ?? '').replace(/\r/g, '').replace(/[^\n\P{Cc}]|\p{Cf}/gu, ' ').trim().normalize('NFC').slice(0, max);
export const whole = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b;
export { Refused };
// free to take part in something: not hurt, held, or busy
export function free(p) { need(!p.downed, 'You are hurt'); need(!(p.jail > 0) && !p.cuffed && !(p.labour > 0) && !p.escort, 'Not right now'); need(!p.car, 'Get out of the car first'); need(!p.task, 'Finish your task first'); need(!p.test, 'Finish your driving test first'); }
