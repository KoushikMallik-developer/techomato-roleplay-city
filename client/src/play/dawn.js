// Whoever comes to the city for the first time arrives by daylight, whatever the clock of the city says. After ten minutes the sun moves on, a little faster
// than usual, until the hour is the same as for everybody else. Only the light and the clock on this one screen are different.
export const LONG = 600, RUN = 90, FROM = 8.6, TO = 13.5; // seconds of daylight, seconds to catch up, the hours it begins and ends at
// hour: of the city. since: seconds since the arrival. Returns the hour to show
export function dawn(hour, since) {
  if (!(since >= 0) || since > LONG + RUN) return hour; const own = FROM + ((TO - FROM) * Math.min(since, LONG)) / LONG; if (since <= LONG) return hour >= 7.5 && hour <= 16.5 ? hour : own;
  if (hour >= 7.5 && hour <= 16.5) return hour; const t = (since - LONG) / RUN, k = t * t * (3 - 2 * t), gap = (hour - TO + 24) % 24; return (TO + gap * k) % 24;
}
const KEY = 'tc_arrived';
export function arrived(now) { try { localStorage.setItem(KEY, String(now)); } catch { /* private window */ } return now; }
export function arrival() { try { return Number(localStorage.getItem(KEY)) || null; } catch { return null; } }
