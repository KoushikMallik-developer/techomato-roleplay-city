// The army: who it watches over, where, and how its people train. The border runs along the Border Track in the hills and the Coast Track by the sea.
// Places come from the city plan, so they move with it. Nothing here is a real unit, and what happens on the range is a game of aiming.
import { PLACES, ROADS, SITES, along, roadNear } from './city.js';

const TRACKS = new Set(['Border Track', 'Coast Track']), isTrack = (r) => TRACKS.has(r.name) && !r.air;
// the nine stretches: every point of the track belongs to the nearest one
const NAMES = [['Coast', -3200, 3200], ['Salt Flats', -3800, 2100], ['Ghat', -3370, 480], ['Shikhar', -3280, -950], ['Deodar', -2550, -2330], ['Pine', -250, -3050], ['Fort', 1280, -3190], ['Ridge', 2700, -3240], ['Lighthouse', 3860, -3300]];
export const SECTORS = NAMES.map(([name], id) => ({ id, name, posts: [] }));
export const sectorOf = (x, z) => NAMES.reduce((a, [, u, v], i) => { const d = Math.hypot(u - x, v - z); return d < a[1] ? [i, d] : a; }, [0, 1e9])[0];
const EVERY = 330; // metres between two watch points
for (const r of ROADS.filter(isTrack)) { const n = Math.max(1, Math.round(r.len / EVERY)); for (let i = 0; i < n; i++) { const p = along(r, ((i + 0.5) / n) * r.len), side = 4.2; SECTORS[sectorOf(p.x, p.z)].posts.push({ x: +(p.x + p.dz * side).toFixed(1), z: +(p.z - p.dx * side).toFixed(1), y: +p.y.toFixed(2), road: r.id, s: ((i + 0.5) / n) * r.len }); } }
export const LEGS = 4, KEEP = 45; // places on one patrol, and minutes until a stretch counts as unwatched
// how well a stretch is watched: 1 just seen, 0 not for a long time
export const watchOf = (seen, now) => Math.max(0, 1 - (now - (seen || 0)) / (KEEP * 60000));

/* ---------- the border zone: what lies outside the track ---------- */
const chain = []; { // the track as one line from the coast to the lighthouse, closed around the city by corners far out at sea
  const l = ROADS.filter((r) => r.name === 'Border Track'), left = new Set(l); let at = l.reduce((a, r) => { const p = along(r, 0); return !a || p.z > a.z ? p : a; }, null);
  while (left.size) { let best = null; for (const r of left) for (const e of [0, 1]) { const p = along(r, e ? r.len : 0), d = Math.hypot(p.x - at.x, p.z - at.z); if (!best || d < best.d) best = { r, e, d }; } left.delete(best.r); const n = Math.ceil(best.r.len / 60); for (let i = 0; i <= n; i++) { const p = along(best.r, (best.e ? 1 - i / n : i / n) * best.r.len); chain.push([p.x, p.z]); at = { x: p.x, z: p.z }; } }
}
const ring = chain.length ? [...chain, [6000, chain.at(-1)[1]], [6000, 6000], [chain[0][0], 6000]] : [];
export function outside(x, z) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [u, v] = ring[j]; if (b > z !== v > z && x < ((u - a) * (z - b)) / (v - b) + a) c = !c; } return ring.length > 0 && !c; }
const FAR = { x: Math.max(...chain.map((p) => p[0]).filter((x) => x < 0), -1e9), z: Math.max(...chain.map((p) => p[1]).filter((z) => z < 0), -1e9) };
// on the wrong side, and clear of the track and its verge
export const inZone = (x, z) => (x < FAR.x || z < FAR.z) && outside(x, z) && !roadNear(x, z, 26, isTrack);
export const ZONE = { grace: 30, leave: 60, fine: 120, quiet: 600 }; // seconds: until the alarm, to walk away after a warning, between two alarms about one person

/* ---------- the base ---------- */
const A = SITES.army;
export const BASE = { x: A.x, z: A.z, w: A.w - 8, d: A.d - 8, h: A.h };
const own = (x, z) => { const c = Math.cos(BASE.h), s = Math.sin(BASE.h), a = x - BASE.x, b = z - BASE.z; return [a * c - b * s, a * s + b * c]; };
export const inBase = (x, z, m = 0) => { const [u, v] = own(x, z); return Math.abs(u) < BASE.w / 2 - m && Math.abs(v) < BASE.d / 2 - m; };
export const VISIT = { wait: 40, stay: 15, no: 5 }; // seconds until the gate opens by itself, minutes a visit lasts, minutes after a no
// the closed gate, as a solid box for whoever may not come in
export const GATE = (() => { const g = PLACES.army.gate, z = BASE.z + BASE.d / 2 + 0.3; return { x: g.x, z, c: 1, s: 0, W: 19, L: 0.5, ex: 9.5, ez: 0.4, y0: g.y - 1, y1: g.y + 6 }; })();

/* ---------- training ---------- */
export const COURSE = { start: PLACES.army.training.start, points: [...PLACES.army.training.lanes, PLACES.army.training.end], r: 2.6, max: 240 };
export const courseLength = [COURSE.start, ...COURSE.points].reduce((s, p, i, l) => (i ? s + Math.hypot(p.x - l[i - 1].x, p.z - l[i - 1].z) - (i > 1 ? 2 : 1) * COURSE.r * 0.8 : 0), 0);
export const COURSE_PASS = 60; // seconds a recruit has
export const RANGE = { shots: 10, time: 45, lane: 1.6, rings: 0.055, pass: 60, gap: 0.45, board: 1.6 }; // ring: metres from one ring to the next
export const PRIZE = { course: 60, range: 60 }; // once a day each
const wob = (n, k) => Math.sin(n * 12.9898 + k * 78.233) * 43758.5453 % 1;
// a hand is never still: how far the sight swings at a moment, in radians. The same numbers here and on the server
export function sway(seed, t, calm = 1) { const f = (k, a, b) => Math.sin(t * a + wob(seed, k) * 6.3) * b; return [(f(1, 1.7, 0.0032) + f(2, 3.1, 0.0016) + f(3, 0.7, 0.0022)) * calm, (f(4, 1.4, 0.0028) + f(5, 2.7, 0.0015) + f(6, 0.6, 0.0018)) * calm]; }
// the board of a lane at a moment: the first five shots at one that stands, then it slides from side to side
export function boardAt(lane, n, t) { const T = PLACES.army.range.targets[lane]; return { x: T.x + (n >= 5 ? Math.sin(t * 1.1) * 1.15 : 0), y: T.y + RANGE.board, z: T.z + 0.5 }; }
export const EYE = 1.52;
// one shot: where it hits the board, and what that is worth
export function hitOf(seed, lane, n, t, yaw, pitch) {
  const L = PLACES.army.range.lanes[lane], b = boardAt(lane, n, t), d = Math.abs(b.z - L.z), [a, e] = sway(seed, t), dir = Math.sign(b.z - L.z), Y = yaw + a, P = pitch + e; if (Math.cos(Y) * dir <= 0.2 || Math.abs(P) > 1) return { u: 9, v: 9, score: 0 };
  const x = L.x + Math.tan(Y) * (b.z - L.z), y = L.y + EYE + (Math.tan(P) * d) / Math.abs(Math.cos(Y)), u = x - b.x, v = y - b.y, k = Math.floor(Math.hypot(u, v) / RANGE.rings); return { u: +u.toFixed(3), v: +v.toFixed(3), score: Math.max(0, 10 - k) };
}
