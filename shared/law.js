// What the police, the FIB and the prison go by: charges, the stars of somebody wanted, how long custody may last, and life behind the wall.
import { CRIMES } from './jobs.js';
import { PLACES, SITES, toLocal } from './city.js';
import { PRISON } from './prison.js';

// what an officer who saw it can write down and what it may bring, in minutes of custody: from, to. `what` is what everybody reads
export const SHEET = {
  flee: { what: 'Fled from the police', mins: [2, 6] },
  resist: { what: 'Resisted the police', mins: [2, 5] },
  trespass: { what: 'Went into a closed place', mins: [2, 5] },
  attack: { what: 'Attacked somebody', mins: [4, 10] },
  steal: { what: 'Stole from a citizen', mins: [4, 10] },
  illegal: { what: 'Carried forbidden things', mins: [3, 12] },
};
// what the server itself has seen
const SEEN = { [CRIMES.rob.what]: [4, 8], [CRIMES.escape.what]: [2, 5] };
export const TERM = { most: 30, cells: 5, start: 1 }; // minutes: the longest custody altogether, up to where the cells of the police are enough, and the least
export const minsFor = (w) => { if (!w.jail) return null; const s = SEEN[w.what] || Object.values(SHEET).find((c) => c.what === w.what)?.mins, n = Math.ceil(w.jail / 60); return s ? [Math.min(s[0], n), Math.max(s[1], n)] : [n, n * 2]; };
// how badly somebody is wanted, from nothing to five stars
export const starsOf = (wanted = []) => { const s = wanted.reduce((n, w) => n + (w.jail || 0), 0) / 60; return !s ? 0 : s <= 2 ? 1 : s <= 5 ? 2 : s <= 10 ? 3 : s <= 18 ? 4 : 5; };

export const CUFF = { secs: 1.6, r: 3, hold: 5 * 60000, far: 14, drive: 10 * 60000, bonus: 180 }; // hold: how long somebody can be kept without a charge. drive: to the prison
export const FRISK = { secs: 4, r: 3 };

/* ---------- the prison ---------- */
const P = PLACES.prison;
// secs: how long one piece of work takes. off: what it takes off the time. share: never more than this part of the whole
export const CHORE = { secs: 6, off: 30, share: 0.5 };
export const CHORES = { laundry: { name: 'Laundry', do: 'Fold the laundry', at: P.laundry }, workshop: { name: 'Workshop', do: 'Put a shelf together', at: P.workshop }, garden: { name: 'Garden', do: 'Water the beds', at: P.garden }, kitchen: { name: 'Kitchen', do: 'Peel potatoes', at: [P.kitchen] } };
export const MEAL = { wait: 180, to: 80 };
export const LINE = { secs: 90, wait: 600 }; // a call from the prison
export const VISIT_MINS = 5;
// behind the wall: where somebody with time to serve has to be
export const behindWall = (x, z) => { const [u, v] = toLocal(SITES.prison, x, z), F = PRISON.fence; if (u > 23 && u < 37 && v > 14.2) return false; /* the lock for the vans */ return Math.abs(u) < F.x + 1 && v < F.front + 1 && v > F.back - 1; };
