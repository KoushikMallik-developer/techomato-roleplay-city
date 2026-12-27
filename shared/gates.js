// The gateway of every district: an arch over one of its roads with the name on it, so everybody knows where they are.
// Its two feet stand on the pavement and are solid; street furniture keeps clear of them.
import { ROADS, DISTRICT_NAMES, along, surface, districtAt, hash2, padAt, AREA } from './world.js';
import { lanesOf } from './lanes.js';

const STYLE = { Rajpath: 'stone', 'Chandni Garden': 'stone', 'Ashoka Park': 'stone', 'Lakshmi Colony': 'stone', 'Sunder Vihar': 'stone', 'Tulsi Heights': 'stone', 'Lotus Bank': 'white', 'Airport City': 'white', 'Garden City': 'white', Riverside: 'white', Marina: 'neon', 'Palm Beach': 'neon', 'Silver Bay': 'neon', 'Sunrise Point': 'neon', 'Kamal Nagar': 'neon', 'Old Harbour': 'iron', Westgate: 'iron', 'Mango Grove': 'iron', 'Green Park': 'iron', Lakeside: 'iron', 'Orchard Valley': 'iron', 'Neem Creek': 'iron' }; // all others: timber
export const REACH = 0.95; // from the kerb to the middle of a foot
export const avoid = []; // places that must stay free: [x, z, how far], filled by city.js with bus stops, cash machines and the ways into public places
let list = null, cells = null; const S = {};
export function gates() {
  if (list) return list; list = []; cells = new Map(); const by = new Map(DISTRICT_NAMES.map((n) => [n, []])); for (const r of ROADS) if (!r.air && ['avenue', 'street'].includes(r.kind) && r.walk > 2.3 && r.len > 60) by.get(districtAt(r.mid[0], r.mid[1]))?.push(r);
  for (const [name, roads] of by) {
    const mx = roads.reduce((a, r) => a + r.mid[0], 0) / roads.length, mz = roads.reduce((a, r) => a + r.mid[1], 0) / roads.length; roads.sort((a, b) => (b.kind === 'avenue') - (a.kind === 'avenue') || Math.hypot(a.mid[0] - mx, a.mid[1] - mz) - Math.hypot(b.mid[0] - mx, b.mid[1] - mz)); let got = null;
    for (const r of roads) { const l = lanesOf(r), a = (r.t0 || 0) + 15, b = r.len - (r.t1 || 0) - 15, off = r.half + REACH; for (let s = a; s < b && !got; s += 5) {
      if (r.decks.some((d) => s > d[0] - 12 && s < d[1] + 12) || l.zebra.some((z) => Math.abs(z - s) < 8)) continue; const p = along(r, s), q = along(r, s - 5), e = along(r, s + 5); if (districtAt(p.x, p.z) !== name || q.dx * e.dx + q.dz * e.dz < 0.985 || Math.abs(e.y - q.y) > 0.7) continue; const h = Math.atan2(p.dx, p.dz), g = { name, style: STYLE[name] || 'timber', x: p.x, z: p.z, y: p.y, h, r: r.id, s, off, feet: [] };
      const ok = [1, -1].every((w) => { const x = p.x + p.dz * off * w, z = p.z - p.dx * off * w; surface(x, z, p.y + 1.5, S); if (S.kind !== 'pave' || S.deck) return false; g.feet.push({ x, z, y: S.y }); return !gateway(x, z) && avoid.every((q) => Math.hypot(q[0] - x, q[1] - z) > q[2]); }); if (ok) got = g; } if (got) break; }
    if (got) { list.push(got); for (const f of got.feet) { const k = `${Math.round(f.x / AREA)},${Math.round(f.z / AREA)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ ...f, h: got.h }); } }
  }
  return list;
}
// feet that stand in this square; and whether a place keeps clear of all of them
export const feetIn = (i, j) => { gates(); return cells.get(`${i},${j}`) || []; };
export function clearOf(i, j) { const l = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) l.push(...feetIn(i + a, j + b)); const near = l.length ? gates().filter((g) => Math.abs(g.x - i * AREA) < AREA * 1.6 && Math.abs(g.z - j * AREA) < AREA * 1.6) : []; return (p, r = 1.6) => l.every((f) => Math.hypot(f.x - p.x, f.z - p.z) > r) && (!p.strip || near.every((g) => Math.hypot(g.x - p.x, g.z - p.z) > 24)); }
// is a door, a drive or a garden gate behind this place?
function gateway(x, z) { for (let a = 0; a < 8; a++) { const p = padAt(x + Math.cos(a * 0.785) * 4.2, z + Math.sin(a * 0.785) * 4.2); if (!p) continue; const c = Math.cos(p.h), s = Math.sin(p.h), u = Math.abs((x - p.x) * c - (z - p.z) * s); if (p.carpark ? u < 6 : u < p.w / 2 - (p.t === 'house' ? 0.9 : p.t === 'plot' ? p.w / 2 - 3 : 1.6)) return true; } return false; }
