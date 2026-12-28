// Builds big static meshes out of simple shapes. Everything of one material ends up in one mesh, so a whole block draws in a few calls.
// Texture coordinates are in metres, so bricks and planks keep their real size on every wall.
import * as THREE from 'three';

const NM = new THREE.Matrix3(), names = new Map(); // colours by name, already in linear light
const tint = (c) => { if (c.isColor) return c; let q = names.get(c); if (!q) { if (names.size > 4000) names.clear(); names.set(c, (q = new THREE.Color(c))); } return q; };
// one material's shapes, in arrays that double when they are full. Plain lists would leave a lot of rubbish behind, and cleaning that up stops the picture
class Part {
  constructor() { this.cv = 256; this.ci = 384; this.nv = 0; this.ni = 0; this.pos = new Float32Array(768); this.nor = new Float32Array(768); this.uv = new Float32Array(512); this.col = new Float32Array(768); this.idx = new Uint32Array(384); }
  room(v, i) {
    if (this.nv + v > this.cv) { while (this.nv + v > this.cv) this.cv *= 2; for (const [k, n] of [['pos', 3], ['nor', 3], ['uv', 2], ['col', 3]]) { const a = new Float32Array(this.cv * n); a.set(this[k]); this[k] = a; } }
    if (this.ni + i > this.ci) { while (this.ni + i > this.ci) this.ci *= 2; const a = new Uint32Array(this.ci); a.set(this.idx); this.idx = a; }
  }
  geometry() {
    const b = new THREE.BufferGeometry(), n = this.nv; b.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3)); b.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 3), 3)); b.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2)); b.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, n * 3), 3));
    b.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni), 1)); b.computeBoundingSphere(); return b;
  }
}
// thin poles and pipes get fewer sides, since nobody can count them, and each shape is made once
const slim = (r, seg) => (r <= 0.03 ? Math.min(seg, 5) : r <= 0.07 ? Math.min(seg, 6) : r <= 0.14 ? Math.min(seg, 8) : seg), tubes = new Map();
const tube = (a, b, h, seg) => { const key = `${a},${b},${h},${seg}`; let g = tubes.get(key); if (!g) { if (tubes.size > 600) tubes.clear(); tubes.set(key, (g = new THREE.CylinderGeometry(a, b, h, seg))); } return g; };
export class Kit {
  constructor() { this.parts = new Map(); this.ox = 0; this.oy = 0; this.oz = 0; this.c = 1; this.s = 0; }
  // where the next shapes go: position and turn around the vertical
  at(x, y, z, ry = 0) { const t = this.t; if (t) { const a = x - t.x, b = z - t.z; x = t.x + a * t.c + b * t.s; z = t.z - a * t.s + b * t.c; y += t.y; ry += t.h; } this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(ry); this.s = Math.sin(ry); return this; }
  // draws something in a frame of its own: (x, z) of the present one, turned by ry
  at2(x, z, ry, fn) { const { ox, oz, c, s } = this, a = Math.cos(ry), b = Math.sin(ry); this.ox = ox + x * c + z * s; this.oz = oz - x * s + z * c; this.c = a * c - b * s; this.s = b * c + a * s; fn(); this.ox = ox; this.oz = oz; this.c = c; this.s = s; }
  // everything from now on is turned by h around the point (x, z) and stands y higher. Without a place: back to normal
  turn(p) { this.t = p ? { x: p.x, z: p.z, y: p.y || 0, h: p.h || 0, c: Math.cos(p.h || 0), s: Math.sin(p.h || 0) } : null; return this.at(0, 0, 0); }
  part(mat) { let p = this.parts.get(mat); if (!p) this.parts.set(mat, (p = new Part())); return p; }
  v(p, x, y, z, nx, ny, nz, u, w, r, g, b) {
    const n = p.nv++, i = n * 3, c = this.c, s = this.s; p.pos[i] = this.ox + x * c + z * s; p.pos[i + 1] = this.oy + y; p.pos[i + 2] = this.oz - x * s + z * c;
    p.nor[i] = nx * c + nz * s; p.nor[i + 1] = ny; p.nor[i + 2] = -nx * s + nz * c; p.uv[n * 2] = u; p.uv[n * 2 + 1] = w; p.col[i] = r; p.col[i + 1] = g; p.col[i + 2] = b;
  }
  // four corners anticlockwise seen from outside
  quad(mat, a, b, c, d, color = '#ffffff', uv = null) {
    const p = this.part(mat); p.room(4, 6); const n = p.nv, q = tint(color);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    const flat = Math.abs(ny) > 0.95, h = Math.sqrt(nz * nz + nx * nx) || 1, tx = nz / h, tz = -nx / h, sy = Math.sqrt(Math.max(0.01, 1 - ny * ny));
    for (let i = 0; i < 4; i++) { const e = i === 0 ? a : i === 1 ? b : i === 2 ? c : d; let u, w; if (uv) { u = uv[i][0]; w = uv[i][1]; } else if (flat) { u = e[0] + this.ox; w = -(e[2] + this.oz); } else { u = e[0] * tx + e[2] * tz + this.ox + this.oz; w = e[1] / sy; } this.v(p, e[0], e[1], e[2], nx, ny, nz, u, w, q.r, q.g, q.b); }
    const k = p.ni, I = p.idx; I[k] = n; I[k + 1] = n + 1; I[k + 2] = n + 2; I[k + 3] = n; I[k + 4] = n + 2; I[k + 5] = n + 3; p.ni += 6; return this;
  }
  tri(mat, a, b, c, color) { this.quad(mat, a, b, c, c, color); this.part(mat).ni -= 3; return this; }
  // box standing on y, centred on x and z. skip = letters of faces to leave out: t b n s e w (n = -z, s = +z)
  box(mat, x, y, z, w, h, d, color, skip = '') {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, g = y + h;
    if (!skip.includes('s')) this.quad(mat, [a, y, f], [b, y, f], [b, g, f], [a, g, f], color);
    if (!skip.includes('n')) this.quad(mat, [b, y, e], [a, y, e], [a, g, e], [b, g, e], color);
    if (!skip.includes('e')) this.quad(mat, [b, y, f], [b, y, e], [b, g, e], [b, g, f], color);
    if (!skip.includes('w')) this.quad(mat, [a, y, e], [a, y, f], [a, g, f], [a, g, e], color);
    if (!skip.includes('t')) this.quad(mat, [a, g, f], [b, g, f], [b, g, e], [a, g, e], color);
    if (!skip.includes('b')) this.quad(mat, [a, y, e], [b, y, e], [b, y, f], [a, y, f], color);
    return this;
  }
  // add any three.js geometry, optionally turned and moved first
  geo(mat, g, color = '#ffffff', m = null) {
    const p = this.part(mat), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, S = g.attributes.color?.array, pa = P.array, na = N.array, c = tint(color), e = m ? m.elements : null, w = m ? NM.getNormalMatrix(m).elements : null, k = g.index ? g.index.count : P.count; p.room(P.count, k); const n = p.nv;
    for (let i = 0; i < P.count; i++) {
      let x = pa[i * 3], y = pa[i * 3 + 1], z = pa[i * 3 + 2], nx = na[i * 3], ny = na[i * 3 + 1], nz = na[i * 3 + 2];
      if (e) { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13]; z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; y = Y; const A = w[0] * nx + w[3] * ny + w[6] * nz, B = w[1] * nx + w[4] * ny + w[7] * nz, C = w[2] * nx + w[5] * ny + w[8] * nz, l = Math.sqrt(A * A + B * B + C * C) || 1; nx = A / l; ny = B / l; nz = C / l; }
      this.v(p, x, y, z, nx, ny, nz, U ? U.array[i * 2] : 0, U ? U.array[i * 2 + 1] : 0, S ? S[i * 3] : c.r, S ? S[i * 3 + 1] : c.g, S ? S[i * 3 + 2] : c.b);
    }
    const I = p.idx, f = p.ni; if (g.index) { const a = g.index.array; for (let i = 0; i < k; i++) I[f + i] = n + a[i]; } else for (let i = 0; i < k; i++) I[f + i] = n + i; p.ni += k; return this;
  }
  cyl(mat, x, y, z, r0, r1, h, color, seg = 10, m = null) { const g = tube(r1, r0, h, slim(Math.max(r0, r1), seg)); const t = new THREE.Matrix4().makeTranslation(x, y + h / 2, z); return this.geo(mat, g, color, m ? m.clone().multiply(t) : t); }
  // rounded box for furniture and vehicles
  soft(mat, x, y, z, w, h, d, r, color, ry = 0, seg = r <= 0.035 ? 1 : r <= 0.08 ? 2 : 3) { const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y + h / 2, z); return this.geo(mat, roundBox(w, h, d, r, seg), color, m); }
  build(mats, o) { const g = new THREE.Group(); for (const m of this.pieces(mats, o)) g.add(m); return g; }
  // the same, one mesh at a time
  *pieces(mats, { cast = true, receive = true, noCast = [] } = {}) {
    for (const [name, p] of this.parts) {
      if (!p.nv) continue; const b = p.geometry();
      const m = new THREE.Mesh(b, mats.get(name)); m.name = name; m.castShadow = cast && !noCast.includes(name); m.receiveShadow = receive; this.parts.delete(name); yield m;
    }
  }
}
const rb = new Map();
export function roundBox(w, h, d, r, seg = 3) {
  const key = [w, h, d, r, seg].map((v) => v.toFixed(3)).join(); if (rb.has(key)) return rb.get(key);
  r = Math.min(r, w / 2, h / 2, d / 2) - 1e-4; const n = 2 * seg + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, p = new THREE.Vector3(), q = new THREE.Vector3(), half = [w / 2 - r, h / 2 - r, d / 2 - r];
  const f = (t, H) => { const k = Math.round((t + 0.5) * n); const s = k <= seg ? -1 : 1, i = k <= seg ? k : k - seg - 1, a = (s < 0 ? (1 - i / seg) : i / seg); return [s * H, s * a]; };
  for (let i = 0; i < P.count; i++) {
    const c = [P.getX(i), P.getY(i), P.getZ(i)].map((t, k) => f(t, half[k])); q.set(c[0][1], c[1][1], c[2][1]);
    const ax = Math.abs(N.getX(i)) > 0.5 ? 0 : Math.abs(N.getY(i)) > 0.5 ? 1 : 2; const o = q.toArray(); // spread the corner grid evenly over the sphere octant
    const t = o.map((v, k) => (k === ax ? Math.sign([N.getX(i), N.getY(i), N.getZ(i)][k]) : Math.tan((v * Math.PI) / 4))); q.set(...t).normalize();
    p.set(c[0][0], c[1][0], c[2][0]).addScaledVector(q, r); P.setXYZ(i, p.x, p.y, p.z); N.setXYZ(i, q.x, q.y, q.z);
    U.setXY(i, ax === 0 ? p.z : p.x, ax === 1 ? p.z : p.y);
  }
  rb.set(key, g); return g;
}
