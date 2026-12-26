// The city's own traffic: cars that keep their lane, stop at red lights and for people, and are the same for every player.
import { P, LANE, SIDE, nodePos, signal, hash2, ROAD_HALF } from '../shared/city.js';

const STYLES = ['sedan', 'hatch', 'sedan', 'suv', 'van', 'coupe', 'hatch', 'sedan'];
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // +x, +z, -x, -z
const STOP = ROAD_HALF + 4.2; // where cars wait, from the junction centre
const heading = (d) => Math.atan2(DIRS[d][0], DIRS[d][1]);
// left of the direction of travel, on the driving side
const side = (d) => [DIRS[d][1] * SIDE * LANE, -DIRS[d][0] * SIDE * LANE];

export class Traffic {
  constructor(broken) { this.cars = []; this.broken = broken; this.next = 1; }
  resize(count, rings) {
    this.rings = rings;
    while (this.cars.length < count) this.cars.push(this.fresh({ id: this.next++, style: STYLES[this.next % STYLES.length], color: Math.floor(Math.random() * 12) }));
    if (this.cars.length > count) this.cars = this.cars.filter((c, i) => i < count || c.flag);
  }
  ok(a, b) { const R = this.rings; return a >= -R - 1 && a <= R && b >= -R - 1 && b <= R; }
  fresh(c) {
    const R = this.rings;
    for (;;) {
      const a = Math.floor(Math.random() * (2 * R + 2)) - R - 1, b = Math.floor(Math.random() * (2 * R + 2)) - R - 1, d = Math.floor(Math.random() * 4);
      if (!this.ok(a + DIRS[d][0], b + DIRS[d][1])) continue;
      Object.assign(c, { a, b, d, s: STOP + Math.random() * (P - 2 * STOP), v: 6, turn: null, wait: 0, vmax: 9.5 + hash2(c.id, 1) * 3, flag: c.flag || 0 });
      this.pick(c); this.pose(c);
      if (!this.cars.some((o) => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 14)) return c;
    }
  }
  // the way out of the junction ahead: straight on, the easy turn, sometimes across
  pick(c) {
    const a = c.a + DIRS[c.d][0], b = c.b + DIRS[c.d][1], easy = (c.d + (SIDE > 0 ? 3 : 1)) % 4, across = (easy + 2) % 4;
    const opts = [[c.d, 6], [easy, 3], [across, 1.4]].filter(([d]) => this.ok(a + DIRS[d][0], b + DIRS[d][1]));
    let r = Math.random() * opts.reduce((s, o) => s + o[1], 0);
    c.nd = (opts.find((o) => (r -= o[1]) <= 0) || opts[0] || [(c.d + 2) % 4])[0];
  }
  pose(c) {
    if (!c.turn) { const [ox, oz] = side(c.d); c.x = nodePos(c.a) + DIRS[c.d][0] * c.s + ox; c.z = nodePos(c.b) + DIRS[c.d][1] * c.s + oz; c.h = heading(c.d); return; }
    const { p0, p1, p2, len } = c.turn, u = Math.min(1, c.s / len), q = 1 - u;
    c.x = q * q * p0[0] + 2 * q * u * p1[0] + u * u * p2[0]; c.z = q * q * p0[1] + 2 * q * u * p1[1] + u * u * p2[1];
    const tx = 2 * q * (p1[0] - p0[0]) + 2 * u * (p2[0] - p1[0]), tz = 2 * q * (p1[1] - p0[1]) + 2 * u * (p2[1] - p1[1]);
    if (tx || tz) c.h = Math.atan2(tx, tz);
  }
  light(a, b, d, t) { return this.broken.has(`${a},${b}`) ? 'b' : signal(a, b, d % 2 ? 'z' : 'x', t); }
  // obstacles: [{x, z, r}] people and players' cars
  step(dt, t, obstacles) {
    for (const c of this.cars) {
      let want = c.vmax * (c.flag === 1 ? 1.75 : 1);
      if (c.flag === 2) want = 0; // pulled over by the police
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      let gap = 60;
      for (const o of this.cars) {
        if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
        const f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx), same = Math.cos(o.h - c.h);
        if (f > 0 && f < 28 && s < 1.9 && (same > 0.2 || (f < 9 && (same > -0.6 || c.turn) && o.id < c.id))) gap = Math.min(gap, f - 5.4);
      }
      for (const o of obstacles) { const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue; const f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); if (f > 0 && f < 26 && s < 1.3 + o.r) gap = Math.min(gap, f - 3 - o.r); }
      if (!c.turn) {
        const left = P - STOP - c.s; // to the stop line
        const na = c.a + DIRS[c.d][0], nb = c.b + DIRS[c.d][1], L = this.light(na, nb, c.d, t);
        if (left > -0.5 && left < 40) {
          if (c.nd !== c.d) want = Math.min(want, 5 + Math.max(0, left) * 0.35);
          const across = c.nd === (c.d + (SIDE > 0 ? 1 : 3)) % 4 && this.cars.some((o) => !o.turn && o.d === (c.d + 2) % 4 && o.a + DIRS[o.d][0] === na && o.b + DIRS[o.d][1] === nb && o.s > P - STOP - 18 && o.v > 2);
          const stop = c.flag === 1 ? false : L === 'r' || (L === 'y' && left > 9) || (L === 'b' && c.wait < 2.5) || (across && left < 6);
          if (stop) { gap = Math.min(gap, left); if (L === 'b' && left < 2) c.wait += dt; }
        }
      } else want = Math.min(want, 6.5 * (c.flag === 1 ? 1.4 : 1));
      if (gap < 40) want = Math.min(want, gap <= 0.4 ? 0 : Math.sqrt(2 * 3.4 * gap) * 0.9);
      c.v += Math.max(-9 * dt, Math.min(3.2 * dt, want - c.v)); if (c.v < 0.05) c.v = 0;
      c.stuck = c.v < 0.3 && c.flag !== 2 ? (c.stuck || 0) + dt : 0;
      if (c.stuck > 70 && !c.flag) { this.fresh(c); c.stuck = 0; continue; }
      c.s += c.v * dt;
      if (!c.turn && c.s >= P - STOP) {
        const a = c.a + DIRS[c.d][0], b = c.b + DIRS[c.d][1], X = nodePos(a), Z = nodePos(b), [o0, o1] = side(c.d), [n0, n1] = side(c.nd), D = DIRS[c.d], N = DIRS[c.nd];
        const p0 = [X - D[0] * STOP + o0, Z - D[1] * STOP + o1], p2 = [X + N[0] * STOP + n0, Z + N[1] * STOP + n1];
        const p1 = c.nd === c.d ? [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2] : D[0] ? [p2[0], p0[1]] : [p0[0], p2[1]];
        const len = c.nd === c.d ? Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) : (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) + Math.hypot(p2[0] - p0[0], p2[1] - p0[1])) / 2;
        c.s -= P - STOP; c.turn = { p0, p1, p2, len: Math.max(1, len), a, b }; c.wait = 0;
      } else if (c.turn && c.s >= c.turn.len) { c.s = STOP + c.s - c.turn.len; c.a = c.turn.a; c.b = c.turn.b; c.d = c.nd; c.turn = null; this.pick(c); }
      this.pose(c);
    }
  }
}
