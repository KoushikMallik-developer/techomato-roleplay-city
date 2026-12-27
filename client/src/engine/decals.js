// What time leaves on streets and pavements: cracks, tar, mended patches, covers, drains, tyre marks, stains, fallen leaves.
// All are cut from one picture (assets/tex/decals.webp, made by tests/visual/decals.js) and drawn at once for a whole square.
import { lanesOf } from '../../../shared/lanes.js';
import { near, along, surface, hash2, LAND, AREA } from '../../../shared/world.js';

const CELL = { crack: 0, tar: 1, dark: 2, pale: 3, cover: 4, drain: 5, oil: 6, skid: 7, leaves: 8, drift: 9, gum: 10, foot: 11, wet: 12, plate: 13, litter: 14, worn: 15, bike: 16, ahead: 17, right: 18, left: 19, trench: 20, mend: 21, chalk: 22, slow: 23 }, S = {}, O = {};
export const uvOf = (n, turn = 0) => { const u = (n % 4) / 4 + 0.003, v = 1 - (Math.floor(n / 4) + 1) / 6 + 0.002, w = 0.244, t = 1 / 6 - 0.004, q = [[u, v], [u + w, v], [u + w, v + t], [u, v + t]]; return turn ? [...q.slice(turn), ...q.slice(0, turn)] : q; };
const UV = Object.fromEntries(Object.entries(CELL).map(([k, n]) => [k, [0, 1, 2, 3].map((t) => uvOf(n, t))]));
export function* decals(k, i, j, side, lite) {
  k.at(0, 0, 0); const at = near(i, j), half = AREA / 2, seen = new Set(); let n = 0;
  const here = (x, z) => Math.abs(x - i * AREA) <= half && Math.abs(z - j * AREA) <= half, high = (x, z, y) => { surface(x, z, y + 1.2, S); return S.y + 0.012; };
  // a picture w along the road and d across it. a: turned by this much
  const lay = (cell, x, z, y, h, w, d, c = '#ffffff', turn = 0) => { const C = Math.cos(h), N = Math.sin(h), p = (u, v) => { const X = x + u * C + v * N, Z = z - u * N + v * C; return [X, high(X, Z, y), Z]; }; k.quad('decal', p(-w / 2, d / 2), p(w / 2, d / 2), p(w / 2, -d / 2), p(-w / 2, -d / 2), c, UV[cell][turn]); };
  for (const { r } of at.segs) {
    if (seen.has(r) || r.kind === 'dirt') continue; seen.add(r); const a = (r.t0 || 0) + 2, b = r.len - (r.t1 || 0) - 2, old = 0.55 + hash2(r.id, 1, 701) * 0.75, town = r.walk > 1.5, { median, bike, zebra } = lanesOf(r), R = (q, m) => hash2(r.id * 7 + q, m, 702), W = r.half;
    const spot = (s, off) => { along(r, s, O); return [O.x + O.dz * off, O.z - O.dx * off, O.y, Math.atan2(-O.dz, O.dx)]; };
    // arrows before a junction with traffic lights: the inner lane turns right, the outer one goes on or left. Traffic keeps left
    if (r.kind === 'avenue' && b - a > 60) for (const [n, way] of [[r.b, 1], [r.a, -1]]) if (n?.arms?.length > 2) for (const d of b - a > 110 ? [11, 27] : [11]) for (const [cell, f] of [['right', 0.27], ['left', 0.74]]) { const [x, z, y, h] = spot(way > 0 ? b + 2 - d : a - 2 + d, way * W * f); if (here(x, z)) lay(cell, x, z, y, h + (way < 0 ? Math.PI : 0), 4.6, 1.9); }
    if (bike) for (let s = a + 10; s < b - 8; s += 42) for (const w of [1, -1]) { const [x, z, y, h] = spot(s, w * (W - 0.74)); if (here(x, z)) lay('bike', x, z, y, h + (w < 0 ? Math.PI : 0), 1.9, 1.1); }
    for (const s of zebra) if (r.kind === 'street') for (const w of [1, -1]) { const [x, z, y, h] = spot(s - w * 9, w * W * (bike ? 0.36 : 0.5)); if (here(x, z)) lay('slow', x, z, y, h + (w < 0 ? Math.PI : 0), 3.4, 1.9); }
    // children have been drawing with chalk
    if (!lite && r.kind !== 'avenue' && r.walk > 1.5 && b - a > 40 && R(1, 9) < 0.3 && at.houses.length > 2) { const w = R(2, 9) < 0.5 ? 1 : -1, [x, z, y, h] = spot(a + (b - a) * (0.3 + R(3, 9) * 0.4), w * (W - 1.5)); if (here(x, z)) lay('chalk', x, z, y, h, 3.6, 1.3); }
    // where wheels run the road is darker and smoother
    if (!lite) { const lanes = r.lanes || 1, lw = W / lanes; for (let s = a; s < b; s += 9) { along(r, s + 4.5, O); if (!here(O.x, O.z)) continue; const e = Math.min(b, s + 9), p = along(r, s, {}), q = along(r, e, {}); for (const w of [1, -1]) for (let l = 0; l < Math.min(2, lanes); l++) for (const o of [-0.85, 0.85]) { const m = w * (lw * (l + 0.5) + o), P = (c, off) => { const X = c.x + c.dz * off, Z = c.z - c.dx * off; return [X, c.y + 0.012, Z]; }; k.quad('decal', P(p, m + 0.42), P(q, m + 0.42), P(q, m - 0.42), P(p, m - 0.42), '#ffffff', UV.worn[0]); } if (++n % 6 === 0) yield; } }
    for (let q = 0, s = a + 3; s < b - 3; s += 6.5, q++) {
      along(r, s, O); if (!here(O.x, O.z)) continue; const g = R(q, 1), off = (R(q, 2) * 2 - 1) * (W - 1.4), [x, z, y, h] = spot(s, off), t = Math.floor(R(q, 3) * 4); if (++n % 8 === 0) yield;
      if (g < 0.2 * old) lay('crack', x, z, y, h + R(q, 4) * 6, 3.4, 3.4, '#ffffff', t); else if (g < 0.36 * old) lay('tar', x, z, y, h, 6.4, 3); else if (g < 0.5 * old) { const f = R(q, 5); if (f < 0.3) lay('trench', x, z, y, h + (f < 0.12 ? Math.PI / 2 : 0), 5 + R(q, 6) * 4, 1.5); else lay(f < 0.6 ? 'mend' : f < 0.75 ? 'dark' : 'pale', x, z, y, h + (R(q, 9) - 0.5) * 0.2, 1.8 + R(q, 6) * 3, 1.5 + R(q, 7) * 1.4, '#ffffff', t); } else if (g < 0.57 * old && !lite) lay('oil', x, z, y, h + g * 9, 1.7, 1.7); else if (g > 0.86 && town) lay('cover', ...spot(s, W > 5 ? W * 0.26 * (g > 0.93 ? 1 : -1) : 0), 0.82, 0.82);
      if (town && q % 4 === 1) for (const w of [1, -1]) { const [X, Z, Y, H] = spot(s + 2, w * (W - 0.34)); if (here(X, Z)) lay('drain', X, Z, Y, H, 0.95, 0.95); }
      // on the pavement
      if (r.walk > 1.5) for (const w of [1, -1]) { const o = R(q * 2 + (w > 0 ? 1 : 0), 8), m = w * (W + 0.5 + o * (r.walk - 1)), [X, Z, Y, H] = spot(s + o * 4, m); surface(X, Z, Y + 1, S); if (S.kind !== 'pave') continue; if (o < 0.42) lay('gum', X, Z, Y + LAND, H, 1.9, 1.9, '#ffffff', t); else if (o < 0.5) lay('plate', X, Z, Y + LAND, H, 0.62, 0.62); else if (o < 0.58 && !lite && at.shops.length) lay('litter', X, Z, Y + LAND, H + o * 9, 1.3, 1.3); else if (o > 0.86) lay('crack', X, Z, Y + LAND, H + o * 40, 1.7, 1.7, '#ffffff', t); }
    }
    for (const [s, w] of [[a + 7, 1], [b - 7, -1]]) if (R(9, w + 5) < 0.4 * old && b - a > 30) { const [x, z, y, h] = spot(s, w * W * 0.45); if (here(x, z)) lay('skid', x, z, y, h + (w < 0 ? Math.PI : 0), 7, 3.4); }
  }
  // leaves under the trees, thicker in the gutter
  for (const t of side.trees) { const g = hash2(Math.round(t.x * 3), Math.round(t.z * 3), 703); if (g > 0.75) continue; lay('leaves', t.x, t.z, t.y, g * 40, 3.4 + g * 2, 3.4 + g * 2, '#ffffff'); if (g < 0.4) { surface(t.x, t.z, t.y + 1, S); lay('leaves', t.x + Math.cos(g * 50) * 2.4, t.z + Math.sin(g * 50) * 2.4, t.y, g * 90, 3, 3); } if (++n % 8 === 0) yield; }
}
