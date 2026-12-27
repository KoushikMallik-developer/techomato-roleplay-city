// Positions as people read them: X to the east, Y to the north, Z up, and the heading as on a compass, 0 is north and 90 east. In the code x is east, z is SOUTH
// and y is up, and a heading of 0 looks south. This is the only place that turns one into the other, so what is copied always fits when it is put back in.
const r1 = (n) => { const r = Math.round(n * 10) / 10; return Object.is(r, -0) ? 0 : r; };
export const bearing = (h) => { const d = Math.round(180 - ((h || 0) * 180) / Math.PI) % 360; return ((d % 360) + 360) % 360; };
export const fromBearing = (d) => ((180 - d) * Math.PI) / 180;
export const compass = (d) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8];
export const shown = (q) => ({ x: r1(q.x), y: r1(-q.z), z: r1(q.y || 0), d: bearing(q.h) });
// 812.4, -305.2, 14.6, 90
export const asText = (q) => { const s = shown(q); return `${s.x}, ${s.y}, ${s.z}, ${s.d}`; };
// two to four numbers: X, Y, and if known Z and the heading. null when it is anything else
export function readText(text) {
  if (typeof text !== 'string' || text.length > 80) return null; const l = text.trim().split(/[\s,;]+/).filter(Boolean); if (l.length < 2 || l.length > 4 || !l.every((s) => /^-?\d{1,5}(\.\d{1,4})?$/.test(s))) return null;
  const [x, y, z, d] = l.map(Number); return { x, z: y === 0 ? 0 : -y, ...(z !== undefined && { y: z }), ...(d !== undefined && { h: fromBearing(d) }) };
}
