// The border the army guards: posts with watchtowers, a fence beyond the patrol track in the hills, markers along the coast,
// and the quiet places where somebody could slip through. Metres from the middle of each post, the road on +z. Looks: client/src/engine/border.js
import { ROADS, SITES, AREA, LAND, along, groundAt, roadNear, waterLevel, riverAt } from './world.js';
import { wallX, wallZ, row, one, palms, posters, lamps } from './roomkit.js';
export const OLIVE = '#5a6145';
// id of the site: its name, and what it looks out on
export const POSTS = {
  post_gate: ['Highway Checkpoint', 'hill'], post_plain: ['Rampur Border Post', 'hill'], post_ghat: ['Ghat Border Post', 'hill'], post_shikhar: ['Shikhar Border Post', 'hill'], post_pine: ['Pine Ridge Border Post', 'hill'], post_patrol: ['Patrol Hill Border Post', 'hill'],
  post_light: ['Northern Light Border Post', 'coast'], post_east: ['Swan Bay Border Post', 'coast'], post_cape: ['Cape Border Post', 'coast'], post_bay: ['Godavari Border Post', 'coast'], post_west: ['Sagar Border Post', 'coast'],
};
export const TOWER = { hill: { x: -9, z: -6, w: 4.6, top: 5.4 }, coast: { x: -6.4, z: -4, w: 4, top: 4.5 } }; // the platform one can climb to

/* ---------- the ground of a post ---------- */
export function postPlan({ B, T, Pv, Pr, Lawn, Bed, S, decks, site }) {
  const [name, kind] = POSTS[site.id], hill = kind === 'hill', t = TOWER[kind], W = site.w / 2, D = site.d / 2, n = Math.ceil(t.top / 0.17), dy = t.top / n, run = 0.31, z0 = t.z + t.w / 2, R = 0.75, side = (x0, z0, x1, z1, h, o) => S(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), h, o);
  Pv(0, 0, site.w - 1, site.d - 1, hill ? 'road' : 'pave_slab'); if (hill) Pv(6.4, -6, 15, 12, 'pave_slab');
  // the watchtower: a platform with a roof, and a straight stair up to it
  Pr('ltower', t.x, t.z, 0, { v: kind, top: t.top, w: t.w, n, run }); decks.push({ x0: t.x - t.w / 2, x1: t.x + t.w / 2, z0: t.z - t.w / 2, z1: t.z + t.w / 2, y: LAND + t.top });
  for (let i = 0; i < n; i++) decks.push({ x0: t.x - R, x1: t.x + R, z0: z0 + (n - 1 - i) * run - 0.02, z1: z0 + (n - i) * run, y: LAND + (i + 1) * dy });
  const end = z0 + n * run; for (const s of [-1, 1]) { for (let i = 0; i < n; i += 6) { const a = z0 + Math.max(0, n - i - 6) * run, b = z0 + (n - i) * run; side(t.x + s * R, a, t.x + s * (R + 0.12), b, (Math.min(n, i + 6)) * dy + 1.05); } for (const q of [-1, 1]) side(t.x + s * (t.w / 2 - 0.25), t.z + q * (t.w / 2 - 0.25), t.x + s * t.w / 2, t.z + q * t.w / 2, t.top); side(t.x + s * t.w / 2, t.z - t.w / 2, t.x + s * (t.w / 2 - 0.12), t.z + t.w / 2, t.top + 1.1, { y0: LAND + t.top - 0.2 }); side(t.x + s * R, z0 - 0.12, t.x + s * t.w / 2, z0, t.top + 1.1, { y0: LAND + t.top - 0.2 }); } side(t.x - t.w / 2, t.z - t.w / 2, t.x + t.w / 2, t.z - t.w / 2 + 0.12, t.top + 1.1, { y0: LAND + t.top - 0.2 });
  // the hut
  const hx = hill ? 7.4 : 5.4, hz = hill ? -7.4 : -4.6; B('borderhut', hx, hz, hill ? 11 : 9.4, 7, 1, { room: 'borderhut', sign: name.toUpperCase(), mat: hill ? 'timber_planks' : 'wall_plaster_white', fh: 3.4, accent: hill ? OLIVE : '#2f5f8a', kind });
  // a net all round, open to the road
  const net = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), v = x0 === x1; Pr('pfence', (x0 + x1) / 2, (z0 + z1) / 2, v ? 1 : 0, { w: l }); S(Math.min(x0, x1) - (v ? 0.12 : 0.2), Math.min(z0, z1) - (v ? 0.2 : 0.12), Math.max(x0, x1) + (v ? 0.12 : 0.2), Math.max(z0, z1) + (v ? 0.2 : 0.12), 4); };
  net(-W + 0.7, -D + 0.7, W - 0.7, -D + 0.7); for (const s of [-1, 1]) { net(s * (W - 0.7), -D + 0.7, s * (W - 0.7), D - 0.7); net(s * (W - 0.7), D - 0.7, s * 4.4, D - 0.7); Pr('guardpole', s * 4.2, D - 0.7, 0); S(s * 4.2 - 0.2, D - 0.9, s * 4.2 + 0.2, D - 0.5, 4); if (hill) { Pr('sandbags', s * 6.6, D - 2, 0, { w: 3.6 }); S(s * 6.6 - 1.8, D - 2.4, s * 6.6 + 1.8, D - 1.6, 1, { low: true }); } }
  Pr('liftbar', 0, D - 0.9, 0); Pr('postsign', hill ? 9.6 : 7.4, D - 0.2, 0, { name, kind }); Pr('flag', 3.2, D - 4.4); S(3, D - 4.6, 3.4, D - 4.2, 8);
  Pr('shine', 0, D - 5, 0, { w: site.w - 3, d: 11 }); Pr('floodlight', W - 2, D - 2.4, 0, { v: Math.atan2(-W, -D) }); Pr('bordermast', hill ? 13 : 9.2, -D + 2.4, 0); S((hill ? 13 : 9.2) - 0.6, -D + 1.8, (hill ? 13 : 9.2) + 0.6, -D + 3, 12);
  if (hill) {
    Pr('parked', 6.4, 3.4, 1, { v: 'army_jeep', c: 4 }); S(4.4, 2.4, 8.4, 4.4, 1.7); Pr('armycrates', 12.4, 6, 1); S(11.7, 3.6, 13.1, 8.2, 1.5); Pr('drums', -W + 2.2, -D + 9.4, 0); S(-W + 0.9, -D + 8, -W + 3.5, -D + 10.8, 1.9); Pr('gunpost', -12, 8.6, 0); S(-14.2, 6.5, -9.8, 10.7, 1.1, { low: true }); Pr('stain', 6.4, 3.4, 0, { w: 2.6 }); Pr('bench', 2, -2.4, 0);
    if (site.id === 'post_gate') { const z = D + 15.2; Pr('checkroof', 0, z, 0); for (const s of [-1, 1]) for (const x of [-5, 5]) S(x - 0.35, z + s * 13.75 - 0.35, x + 0.35, z + s * 13.75 + 0.35, 6.4); }
  } else { Pr('rescueboat', 5.6, 3.8, 1); S(2.6, 2.7, 8.6, 4.9, 1.7); Bed(-9, 7, 3, 1.6); T(9, 1, 0.7, 0); Pr('ringpost', 1.4, -1, 0); S(1.2, -1.2, 1.6, -0.8, 2); Pr('bench', -2.4, -6.8, 0); }
}
const borderhut = () => ({
  h: 3, front: [[-4, -1.6, 0.95, 2.4], [1.7, 4, 0.95, 2.4]], door: { x: 0, w: 1.6, h: 2.3 }, floor: 'floor_slab', tone: '#b9b6a6', wall: ['wall_plaster_white', '#e9e6da'], trim: '#5a6145', wains: ['timber_planks', '#8a8a68'], ceil: 'beams', zones: [['floor_carpet_wool', '#7f8a62', -2.6, 0.8, 3.4, 4.2]], walls: [],
  items: [one('radiodesk', 0.4, -2.7), one('officechair', 0.4, -1.7, 2), one('screens', 0.4, -3.3), one('filing', 2, -2.9), one('locker', -3.4, -3), one('bunk', 3.9, -0.5), one('footlocker', 4.1, 1.2, 3), one('gunwall', -4.42, -0.5, 1), one('mapwall', 4.44, 2, 3), one('table_cafe_round', -2.6, 0.9), one('chair_shell_stacking', -1.7, 0.9, 3), one('chair_shell_stacking', -3.5, 0.9, 1), one('pinboard', -1.9, -3.3), one('bigclock', 2.6, -3.3), one('watercooler', 3, 2.9, 2), one('plant_floor_tall', -4, 2.8)],
  lamps: lamps([-2, 2], [0]), signs: [], spots: { duty: [0.4, -0.8], lockers: [-3.4, -1.9] },
});
export const BORDERROOMS = { borderhut };

/* ---------- the fence in the hills ---------- */
const OFF = 9.5, STEP = 6, H = 2.7, O = {};
// a place beyond the fence where the net has been cut or a stream runs under it: near which post, how far along the track, its name
const HOLES = [[306, 700, 'Dry Creek Gap'], [307, 420, 'Goat Path'], [308, 640, 'Fallen Pine'], [308, 1620, 'Eagle Rock'], [309, 1500, 'Fog Pass'], [309, 3300, 'Old Quarry Gap'], [310, 560, 'Fern Hollow'], [311, 1500, 'Last Ridge']];
const COVES = [[-4230, 3238, 'Far West Cove'], [-2730, 3334, 'Runway Beach'], [-1530, 3298, 'Shell Cove'], [2718, 1402, 'Reed Landing'], [3486, 142, 'Swan Cove'], [3546, -1790, 'Cape Landing'], [3750, -2930, 'Lighthouse Rocks'], [4086, -3338, 'Far North Cove']];
let F = null; // heights are only looked up for what is near: the ground of a square takes a moment to work out
function build() {
  if (F) return F; F = { cells: new Map(), spots: [], landings: COVES.map(([x, z, name], i) => ({ id: `l${i + 1}`, name, kind: 'coast', x, z, h: 0 })), signs: [] }; const track = ROADS.filter((r) => r.name === 'Border Track').sort((a, b) => a.id - b.id), first = track[0].id;
  const put = (o) => { const k = `${Math.round(o.x / AREA)},${Math.round(o.z / AREA)}`; if (!F.cells.has(k)) F.cells.set(k, []); F.cells.get(k).push(o); };
  const posts = Object.values(SITES).filter((s) => POSTS[s.id]), holes = HOLES.map(([id, s, name]) => ({ id: id - 306 + first, s, name })); let far = 0, n = 0;
  for (const r of track) {
    const cnt = Math.round(r.len / STEP), pts = []; for (let i = 0; i <= cnt; i++) { along(r, (r.len * i) / cnt, O); pts.push([O.x + O.dz * OFF, O.z - O.dx * OFF, Math.atan2(O.dx, O.dz), (r.len * i) / cnt, O.x, O.z]); }
    for (const g of posts) { let b = null; for (const p of pts) { const d = Math.hypot(p[4] - g.x, p[5] - g.z); if (d < 34 && (!b || d < b.d)) b = { d, p }; } if (b) { g.way = { x: b.p[0], z: b.p[1], h: b.p[2] - Math.PI / 2 }; } }
    for (let i = 0; i < cnt; i++) {
      const [ax, az, , s] = pts[i], [bx, bz] = pts[i + 1], x = (ax + bx) / 2, z = (az + bz) / 2, w = Math.hypot(bx - ax, bz - az); far += STEP; if (w < 1.2 || w > 14) continue;
      const own = (r) => r.name === 'Border Track', q = roadNear(x, z, 30, own), e = roadNear(x, z, 30, (r) => !own(r)); if ((q && q.d < OFF - 2.5) || (e && e.d < e.r.half + e.r.walk + w / 2 + 1)) continue; if (waterLevel(x, z) !== null || riverAt(x, z)?.d < 3) continue; if (posts.some((g) => g.way && Math.hypot(g.way.x - x, g.way.z - z) < 4.4)) continue;
      const hole = holes.find((e) => e.id === r.id && Math.abs(e.s - s - STEP / 2) < STEP / 2); if (hole) { const h = Math.atan2(x - pts[i][4], z - pts[i][5]), X = x + Math.sin(h) * 26, Z = z + Math.cos(h) * 26; F.landings.push({ id: `l${F.landings.length + 1}`, name: hole.name, kind: 'hill', x: X, z: Z, h, gap: { x, z } }); continue; }
      const o = { t: 'net', x, z, h: Math.atan2(-(bz - az), bx - ax), w, n, ends: [ax, az, bx, bz] }; if (n % 75 === 37) { o.id = `f${F.spots.length + 1}`; o.kind = 'fence'; } else if (n % 15 === 7) { o.t = 'lamp'; if (n % 90 === 67) { o.id = `f${F.spots.length + 1}`; o.kind = 'lamp'; } } else if (n % 15 === 0) o.sign = true; n++;
      // where somebody stands to mend it: on the side of the track
      if (o.id) { const h = Math.atan2(pts[i][4] - x, pts[i][5] - z), X = x + Math.sin(h) * 1.6, Z = z + Math.cos(h) * 1.6; F.spots.push(Object.assign(o, { at: { x: X, z: Z, h: h + Math.PI } })); } put(o);
    }
  }
  return F;
}
const high = (o) => { o.y ??= groundAt(o.x, o.z); return o; };
export function fenceIn(i, j) { const l = build().cells.get(`${i},${j}`) || []; for (const o of l) if (o.y0 === undefined) { o.y0 = groundAt(o.ends[0], o.ends[1]); o.y1 = groundAt(o.ends[2], o.ends[3]); } return l; }
// places where a piece of the fence or a lamp can be broken and mended. broken goes through setFence()
export const fenceSpots = () => build().spots.map((o) => ({ id: o.id, kind: o.kind, ...high(o.at), broken: !!o.broken }));
export const landings = () => build().landings.map(high);
// the ones in one square, and the ways through the fence there
export const landingsIn = (i, j) => build().landings.filter((p) => Math.round(p.x / AREA) === i && Math.round(p.z / AREA) === j).map(high);
export const waysIn = (i, j) => borderPosts().filter((p) => p.way && Math.round(p.way.x / AREA) === i && Math.round(p.way.z / AREA) === j).map((p) => high(p.way));
const told = new Set(); export const onFence = (f) => { told.add(f); return () => told.delete(f); };
export function setFence(id, broken) { const o = build().spots.find((q) => q.id === id); if (!o || !!o.broken === !!broken) return !!o; o.broken = !!broken; if (o.box) o.box.gone = o.kind === 'fence' && o.broken; for (const f of told) f(Math.round(o.x / AREA), Math.round(o.z / AREA), o); return true; }
// what stops people and cars. A box for each piece, a little longer than the piece so that no gap stays between two
export const fenceSolid = (i, j) => fenceIn(i, j).map((o) => { const b = { x: o.x, z: o.z, h: o.h, W: o.w + 0.3, L: 0.16, y0: Math.min(o.y0, o.y1) - 1, y1: Math.max(o.y0, o.y1) + H }; if (o.id) { b.gone = o.kind === 'fence' && !!o.broken; o.box = b; } return b; });
export const FENCE_H = H;
export function borderPosts() { build(); return Object.values(SITES).filter((s) => POSTS[s.id]); }
