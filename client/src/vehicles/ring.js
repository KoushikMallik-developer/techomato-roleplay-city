// A closed skin around a vehicle at every height: front, corner, side, corner, back. One half is described, the other is its mirror image.
// u: 0 middle of the front .. 1 .. 2 corner .. 3 side .. 4 corner .. 5 middle of the back. v: 0 lower edge .. 1 upper edge, which bends inwards.
import { clamp, lerp, smooth } from './mesh.js';
import { Shell } from './shell.js';

const V1 = 0.84, HALF = Math.PI / 2, fn = (f) => (typeof f === 'function' ? f : () => f);
export function ring({ a, front, back, rf = 0.3, rr = 0.25, bowF = 0.12, bowR = 0.06, taperF = 0.08, taperR = 0.05, reachF = 1, reachR = 1, top, bot, round = 0.05, bend = 1.25, more = null, sec = null, zs = [], us = null, vs = null, ends = null, step = 0.22, slant = false }) {
  const A = fn(a), Zf = fn(front), Zr = fn(back), Top = fn(top), Bot = fn(bot), Rf = fn(rf), Rr = fn(rr), Rd = fn(round), mid = (Top(0) + Bot(0)) / 2, F0 = Zf(mid), B0 = Zr(mid);
  const along = (F0, B0) => (u) => (u <= 1 ? F0 : u >= 4 ? B0 : u < 2 ? F0 - Rf(mid) * (1 - Math.cos((u - 1) * HALF)) : u > 3 ? B0 + Rr(mid) * (1 - Math.sin((u - 3) * HALF)) : lerp(F0 - Rf(mid), B0 + Rr(mid), u - 2)), near = along(F0, B0);
  // slant: the front leans so much that its foot stands elsewhere than its middle (a windscreen), so the foot has places of its own
  const Bz = slant ? along(Zf(Bot(F0)), Zr(Bot(B0))) : near, bow = slant ? (u) => (u < 2 ? bowF * (u / 2) ** 2 : u < 3 ? bowF * (3 - u) ** 2 : 0) : () => 0, foot = (u) => Bot(Bz(u) - bow(u));
  const sinB = Math.sin(bend), high = (u, v) => { const z = near(u), t = Top(z), b = foot(u), round = Rd(z); if (v <= V1) return [b + ((t - round - b) * v) / V1, 0]; const q = ((Math.min(v, 1.02) - V1) / (1 - V1)) * bend; return [t - round + (round * Math.sin(q)) / sinB, round * (1 - Math.cos(q))]; };
  const flat = (u, y, inn, v = 0.5) => {
    const w = A(y) - inn, f = Zf(y) - inn, b = Zr(y) + inn, p = Rf(y), q = Rr(y); let x, z; const t = u;
    if (t <= 1) { x = t * (w - p); z = f; } else if (t <= 2) { const e = (t - 1) * HALF; x = w - p + p * Math.sin(e); z = f - p + p * Math.cos(e); } else if (t <= 3) { x = w; z = lerp(f - p, b + q, t - 2); } else if (t <= 4) { const e = (t - 3) * HALF; x = w - q + q * Math.cos(e); z = b + q - q * Math.sin(e); } else { x = (5 - t) * (w - q); z = b; }
    const k = Math.abs(x) / w, zf = smooth(f - p - reachF, f - p, z), zr = smooth(b + q + reachR, b + q, z); x *= 1 - taperF * zf * zf - taperR * zr * zr; z -= bowF * k * k * zf; z += bowR * k * k * zr; if (sec) x += sec(Math.min(v, 1)) * smooth(0.5, 0.94, k) * (x < 0 ? -1 : 1); if (more) { const d = more(z, y, k, t); x += d[0] * (x < 0 ? -1 : 1); z += d[1]; } return [x, y, z];
  };
  const P = (u, v) => { const s = u < 0 || u > 5 ? -1 : 1, t = u < 0 ? -u : u > 5 ? 10 - u : u, [y, inn] = high(t, v), p = flat(t, y, inn, v); p[0] *= s; return p; };
  const vOf = (u, y) => { const z = near(u), t = Top(z), b = foot(u), round = Rd(z); if (y <= t - round) return clamp(((y - b) / Math.max(1e-4, t - round - b)) * V1, -0.05, V1); const s = clamp(((y - t + round) / round) * sinB, 0, sinB); return V1 + (Math.asin(s) / bend) * (1 - V1); };
  const S0 = (z, y) => { const f = Zf(y), b = Zr(y), p = Rf(y), q = Rr(y); const u = z > f - p ? 1 + Math.acos(clamp((z - f + p) / p, 0, 1)) / HALF : z < b + q ? 3 + Math.asin(clamp((b + q - z) / q, 0, 1)) / HALF : 2 + (f - p - z) / (f - p - b - q); return [u, vOf(u, y)]; };
  // the drawing is made in real metres, so the bend of the plan is taken back out
  const S = (z, y) => { let g = z, r = S0(g, y); for (let i = 0; i < 4; i++) { const e = z - flat(r[0], y, 0)[2]; if (Math.abs(e) < 5e-4) break; g += e; r = S0(g, y); } return r; };
  const F0u = (x, y) => { const w = A(y), p = Rf(y), u = x <= w - p ? x / (w - p) : 1 + Math.asin(clamp((x - w + p) / p, 0, 1)) / HALF; return [u, vOf(u, y)]; };
  const F = (x, y) => { if (x <= 0) return F0u(0, y); let g = x, r = F0u(g, y); for (let i = 0; i < 3; i++) { g += x - flat(r[0], y, 0, r[1])[0]; r = F0u(Math.max(0.0005, g), y); } return r; };
  const R = (x, y) => { const w = A(y), q = Rr(y), u = x <= w - q ? 5 - x / (w - q) : 3 + Math.acos(clamp((x - w + q) / q, 0, 1)) / HALF; return [u, vOf(u, y)]; };
  const n = Math.max(2, Math.round((F0 - B0) / step)), U = us || [0.33, 0.66, 1, 1.17, 1.33, 1.5, 1.67, 1.83, 2, ...Array.from({ length: n - 1 }, (_, i) => 2 + (i + 1) / n), 3, 3.17, 3.33, 3.5, 3.67, 3.83, 4, 4.33, 4.66].concat(zs.map((z) => 2 + (F0 - Rf(mid) - z) / (F0 - Rf(mid) - B0 - Rr(mid))).filter((u) => u > 2.01 && u < 2.99)), V = vs || [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, V1, 0.88, 0.92, 0.96];
  for (const l of [U, V]) { l.sort((a, b) => a - b); for (let i = l.length - 1; i > 0; i--) if (l[i] - l[i - 1] < 0.004) l.splice(i, 1); }
  // the edges of the nose are only cut at the front, those of the tail at the back
  const all = ends && ends.map((l) => [...V, ...l].sort((a, b) => a - b)), shell = new Shell(P, { us: U, vs: all ? (u) => all[u < 2.03 ? 0 : u > 2.97 ? 2 : 1] : V, ends: [0, 5] }); const m = shell.normal(2.5, 0.4); if (m[0] < 0) shell.out = -1; return { shell, P, S, F, R, S0, F0: F0u, V1, near, top: Top, bot: Bot };
}
// how high a lid is arched on its way from one end (0) to the other (1)
export const arch = (w) => { const k = 2 * Math.min(1, Math.max(0, w)) - 1; return 1 - k * k; };
// a net that fills the opening between four edges: back and front are lines for x from -1 to 1, side(w) is the edge on +x from the back (0) to the front (1)
export function lid({ back, front, side, bump = () => 0, us, ws }) {
  const P = (u, w) => { const b = back(u), f = front(u), r = side(w), l = [-r[0], r[1], r[2]], b0 = back(-1), b1 = back(1), f0 = front(-1), f1 = front(1), s = (u + 1) / 2, o = [0, 0, 0]; for (let i = 0; i < 3; i++) o[i] = (1 - w) * b[i] + w * f[i] + (1 - s) * l[i] + s * r[i] - ((1 - s) * (1 - w) * b0[i] + s * (1 - w) * b1[i] + (1 - s) * w * f0[i] + s * w * f1[i]); o[1] += bump(u, w); return o; };
  const shell = new Shell(P, { us: us || [-0.94, -0.84, -0.7, -0.5, -0.25, 0, 0.25, 0.5, 0.7, 0.84, 0.94], vs: ws || [0.06, 0.16, 0.3, 0.45, 0.6, 0.75, 0.88, 0.95] }); if (shell.normal(0.1, 0.5)[1] < 0) shell.out = -1; return { shell, P };
}
