// The open back of a pickup: rim, walls, floor and wheel boxes. low: the skin of the body
import { M, clamp } from './mesh.js';

export function openBed(k, s, low, body, zc) {
  const q = k.q, y = s.bed.y, uc = low.S(zc, 1)[0], n = [18, 9, 5][q], us = [...Array.from({ length: q ? 4 : 8 }, (_, i) => uc + ((3 - uc) * i) / (q ? 4 : 8)), ...Array.from({ length: n + 1 }, (_, i) => 3 + (2 * i) / n)], rim = us.map((u) => { const p = low.P(u, 1), m = low.shell.normal(clamp(u, 0, 4.999), 0.5), l = Math.hypot(m[0], m[2]) || 1, w = 0.075; return [p, [p[0] - (m[0] / l) * w * (u > 4.98 ? 0 : 1), p[1] + 0.004, p[2] - (m[2] / l) * w]]; }); rim.forEach((r) => { r[1][0] = Math.max(0, r[1][0]); });
  for (const m of [1, -1]) (m > 0 ? (f) => f(k) : (f) => k.mirror(f))(() => { k.net(rim.map(([a, b]) => [a, [(a[0] + b[0]) / 2, a[1] + 0.012, (a[2] + b[2]) / 2], b]), M.black, {}); k.net(rim.map(([, b]) => [b, [b[0], y, b[2]]]), body, {}); for (let i = 0; i < rim.length - 1; i++) { const a = rim[i][1], b = rim[i + 1][1]; k.quad([0, y, b[2]], [0, y, a[2]], [a[0], y, a[2]], [b[0], y, b[2]], M.black); } });
  const w = rim[0][1][0], top = rim[0][1][1]; k.quad([w, y, zc], [-w, y, zc], [-w, top + 0.02, zc], [w, top + 0.02, zc], body); if (q < 2) { k.both(() => k.soft(w - 0.13, y + 0.13, s.axle[1], 0.26, 0.26, 0.86, 0.05, M.black)); if (q === 0) for (let x = -0.55; x <= 0.56; x += 0.11) k.box(x, y + 0.006, (zc + rim[n][1][2]) / 2, 0.035, 0.012, Math.abs(zc - rim[rim.length - 1][1][2]) - 0.1, M.black); }
}
