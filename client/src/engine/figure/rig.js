// Moves the bones. Movements are plain lists of turns; several can be mixed, for the whole body or only for the arms.
import * as THREE from 'three';
export function readMoves(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), I = new Int16Array(buf, 4 + n); const out = {};
  for (const [name, c] of Object.entries(h.clips)) out[name] = { name, n: c.n, dur: c.dur, loop: c.loop, speed: c.speed || 0, hit: c.hit, raw: { I, at: c.at, moving: c.moving, still: c.still }, B: h.bones.length, bones: h.bones }; return out;
}
// numbers are unpacked the first time a movement is used
export function open(c) {
  if (c.q) return c; const { I, at, moving, still } = c.raw, B = c.B, q = (c.q = new Float32Array(c.n * B * 4)), p = (c.p = new Float32Array(c.n * 3)); let o = at; const put = (e) => { const x = I[o++] / 32767, y = I[o++] / 32767, z = I[o++] / 32767; q[e] = x; q[e + 1] = y; q[e + 2] = z; q[e + 3] = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)); };
  for (const b of still) { put(b * 4); for (let i = 1; i < c.n; i++) q.copyWithin((i * B + b) * 4, b * 4, b * 4 + 4); } for (const b of moving) for (let i = 0; i < c.n; i++) put((i * B + b) * 4); for (let i = 0; i < c.n * 3; i++) p[i] = I[o++] / 16000; return c;
}
// adds a movement at time t with weight w to the pose. mask: how much each bone listens
export function sample(c, t, w, Q, P, mask) {
  open(c); const f = (c.loop ? ((t % c.dur) + c.dur) % c.dur : Math.max(0, Math.min(t, c.dur - 1e-4))) / c.dur * (c.n - 1), i = Math.min(c.n - 2, Math.floor(f)), k = f - i, B = c.B, a = i * B * 4, b = a + B * 4, q = c.q;
  for (let j = 0; j < B; j++) { const v = mask ? w * mask[j] : w; if (v < 0.001) continue; const e = j * 4, x = a + e, y = b + e; let s = q[x] * q[y] + q[x + 1] * q[y + 1] + q[x + 2] * q[y + 2] + q[x + 3] * q[y + 3] < 0 ? -k : k; const r = 1 - k, X = q[x] * r + q[y] * s, Y = q[x + 1] * r + q[y + 1] * s, Z = q[x + 2] * r + q[y + 2] * s, W = q[x + 3] * r + q[y + 3] * s; const d = Q[e] * X + Q[e + 1] * Y + Q[e + 2] * Z + Q[e + 3] * W < 0 ? -v : v; Q[e] += X * d; Q[e + 1] += Y * d; Q[e + 2] += Z * d; Q[e + 3] += W * d; }
  const v = mask ? w * mask[1] : w; for (let x = 0; x < 3; x++) P[x] += (c.p[i * 3 + x] * (1 - k) + c.p[i * 3 + 3 + x] * k) * v; return v;
}
const T4 = [0, 0, 0, 1], inv = (q) => [-q[0], -q[1], -q[2], q[3]];
const rot = (q, x, y, z, o, i) => { const [a, b, c, d] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[i] = x + d * tx + b * tz - c * ty; o[i + 1] = y + d * ty + c * tx - a * tz; o[i + 2] = z + d * tz + a * ty - b * tx; };
// the bones of one person. The matrices go straight to the graphics card
export class Bones extends THREE.Skeleton {
  constructor(parent) { super([], []); this.parent = parent; const B = (this.B = parent.length); this.size = 16; this.boneMatrices = new Float32Array(16 * 16 * 4); const t = (this.boneTexture = new THREE.DataTexture(this.boneMatrices, 16, 16, THREE.RGBAFormat, THREE.FloatType)); t.needsUpdate = true; this.off = new Float32Array(B * 3); this.wq = new Float32Array(B * 4); this.wp = new Float32Array(B * 3); this.Q = new Float32Array(B * 4); this.P = new Float32Array(3); }
  fit(joints, rest) { const { parent, off, B } = this; this.J = joints; this.R = rest; this.ri = new Float32Array(B * 4); this.leg = joints[1 * 3 + 1] / 0.9172; for (let j = 0; j < B; j++) { const p = parent[j], o = j * 3; this.ri.set(inv(rest.subarray(j * 4, j * 4 + 4)), j * 4); if (p < 0) { off[o] = off[o + 1] = off[o + 2] = 0; continue; } rot(inv(rest.subarray(p * 4, p * 4 + 4)), joints[o] - joints[p * 3], joints[o + 1] - joints[p * 3 + 1], joints[o + 2] - joints[p * 3 + 2], off, o); } }
  update() {}
  begin() { this.Q.fill(0); this.P.fill(0); }
  // where every bone is, from the mixed pose. from: only this bone and what hangs on it (it keeps the turn it has in the world)
  fk(from = -1) {
    const { Q, P, B, parent, wq, wp, off } = this, moved = from < 0 ? null : (this.moved ||= new Uint8Array(B)); if (moved) { moved.fill(0); moved[from] = 1; }
    for (let j = from < 0 ? 0 : from + 1; j < B; j++) {
      const e = j * 4, o = j * 3, p = parent[j]; if (moved) { if (!moved[p]) continue; moved[j] = 1; }
      let x = Q[e], y = Q[e + 1], z = Q[e + 2], w = Q[e + 3]; if (from < 0) { const l = Math.hypot(x, y, z, w); if (l < 1e-6) { x = y = z = 0; w = 1; } else { x /= l; y /= l; z /= l; w /= l; } Q[e] = x; Q[e + 1] = y; Q[e + 2] = z; Q[e + 3] = w; }
      if (p < 0) { wq[e] = x; wq[e + 1] = y; wq[e + 2] = z; wq[e + 3] = w; wp[o] = wp[o + 1] = wp[o + 2] = 0; continue; }
      const f = p * 4, a = wq[f], b = wq[f + 1], c = wq[f + 2], d = wq[f + 3]; wq[e] = d * x + a * w + b * z - c * y; wq[e + 1] = d * y - a * z + b * w + c * x; wq[e + 2] = d * z + a * y - b * x + c * w; wq[e + 3] = d * w - a * x - b * y - c * z;
      T4[0] = a; T4[1] = b; T4[2] = c; T4[3] = d; if (j === 1) rot(T4, P[0] * this.leg, P[1] * this.leg, P[2] * this.leg, wp, o); else rot(T4, off[o], off[o + 1], off[o + 2], wp, o); wp[o] += wp[p * 3]; wp[o + 1] += wp[p * 3 + 1]; wp[o + 2] += wp[p * 3 + 2];
    }
  }
  // turns bone j, and all that hangs on it, by the quaternion r of the person's own space
  spin(j, x, y, z, w) { const q = this.wq, e = j * 4, a = q[e], b = q[e + 1], c = q[e + 2], d = q[e + 3]; q[e] = w * a + x * d + y * c - z * b; q[e + 1] = w * b - x * c + y * d + z * a; q[e + 2] = w * c + x * b - y * a + z * d; q[e + 3] = w * d - x * a - y * b - z * c; this.fk(j); }
  about(j, x, y, z, a) { const s = Math.sin(a / 2); this.spin(j, x * s, y * s, z * s, Math.cos(a / 2)); }
  // turns bone j until its child k lies in the direction (x, y, z)
  aim(j, k, x, y, z) {
    const p = this.wp, a = j * 3, b = k * 3; let ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]; const l = Math.hypot(ux, uy, uz) || 1, m = Math.hypot(x, y, z) || 1; ux /= l; uy /= l; uz /= l; x /= m; y /= m; z /= m; const w = 1 + ux * x + uy * y + uz * z; if (w < 1e-4) return; const cx = uy * z - uz * y, cy = uz * x - ux * z, cz = ux * y - uy * x, n = Math.hypot(cx, cy, cz, w); this.spin(j, cx / n, cy / n, cz / n, w / n);
  }
  // two bones (thigh and shin, or the arm) reach for a point; (px, py, pz): where the knee or the elbow looks. k: how far to go there
  reach(a, b, c, tx, ty, tz, px, py, pz, k = 1) {
    const p = this.wp, A = a * 3, M = b * 3, C = c * 3, hx = p[A], hy = p[A + 1], hz = p[A + 2]; if (k < 1) { tx = p[C] + (tx - p[C]) * k; ty = p[C + 1] + (ty - p[C + 1]) * k; tz = p[C + 2] + (tz - p[C + 2]) * k; } const la = Math.hypot(p[M] - hx, p[M + 1] - hy, p[M + 2] - hz), lb = Math.hypot(p[C] - p[M], p[C + 1] - p[M + 1], p[C + 2] - p[M + 2]); let dx = tx - hx, dy = ty - hy, dz = tz - hz; const far = Math.hypot(dx, dy, dz) || 1e-6, L = Math.min(Math.max(far, Math.abs(la - lb) + 0.02), (la + lb) * 0.999); dx /= far; dy /= far; dz /= far;
    const dot = px * dx + py * dy + pz * dz; px -= dx * dot; py -= dy * dot; pz -= dz * dot; const n = Math.hypot(px, py, pz) || 1, x = (la * la - lb * lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, la * la - x * x)) / n; this.aim(a, b, dx * x + px * h, dy * x + py * h, dz * x + pz * h); this.aim(b, c, hx + dx * L - p[M], hy + dy * L - p[M + 1], hz + dz * L - p[M + 2]);
  }
  // sets the turn of bone j in the person's own space
  put(j, x, y, z, w) { const e = j * 4; this.wq[e] = x; this.wq[e + 1] = y; this.wq[e + 2] = z; this.wq[e + 3] = w; this.fk(j); }
  // the numbers for the graphics card
  done() {
    const { B, wq, wp, J, ri, boneMatrices: M } = this;
    for (let j = 0; j < B; j++) {
      const e = j * 4, o = j * 3, a = wq[e], b = wq[e + 1], c = wq[e + 2], d = wq[e + 3], X = ri[e], Y = ri[e + 1], Z = ri[e + 2], W = ri[e + 3], i = d * X + a * W + b * Z - c * Y, k = d * Y - a * Z + b * W + c * X, m = d * Z + a * Y - b * X + c * W, n = d * W - a * X - b * Y - c * Z, h = j * 16;
      const m0 = 1 - 2 * (k * k + m * m), m1 = 2 * (i * k + m * n), m2 = 2 * (i * m - k * n), m4 = 2 * (i * k - m * n), m5 = 1 - 2 * (i * i + m * m), m6 = 2 * (k * m + i * n), m8 = 2 * (i * m + k * n), m9 = 2 * (k * m - i * n), m10 = 1 - 2 * (i * i + k * k), jx = J[o], jy = J[o + 1], jz = J[o + 2];
      M[h] = m0; M[h + 1] = m1; M[h + 2] = m2; M[h + 3] = 0; M[h + 4] = m4; M[h + 5] = m5; M[h + 6] = m6; M[h + 7] = 0; M[h + 8] = m8; M[h + 9] = m9; M[h + 10] = m10; M[h + 11] = 0; M[h + 12] = wp[o] - (m0 * jx + m4 * jy + m8 * jz); M[h + 13] = wp[o + 1] - (m1 * jx + m5 * jy + m9 * jz); M[h + 14] = wp[o + 2] - (m2 * jx + m6 * jy + m10 * jz); M[h + 15] = 1;
    }
    this.boneTexture.needsUpdate = true;
  }
  finish() { this.fk(); this.done(); }
  dispose() { this.boneTexture?.dispose(); this.boneTexture = null; }
}
