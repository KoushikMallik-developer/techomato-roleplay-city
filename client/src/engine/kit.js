// Builds big static meshes out of simple shapes. Everything of one material ends up in one mesh, so a whole block draws in a few calls.
// Texture coordinates are in metres, so bricks and planks keep their real size on every wall.
import * as THREE from 'three';

const col = new THREE.Color();
export class Kit {
  constructor() { this.parts = new Map(); this.ox = 0; this.oy = 0; this.oz = 0; this.c = 1; this.s = 0; }
  // where the next shapes go: position and turn around the vertical
  at(x, y, z, ry = 0) { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(ry); this.s = Math.sin(ry); return this; }
  part(mat) { let p = this.parts.get(mat); if (!p) this.parts.set(mat, (p = { pos: [], nor: [], uv: [], col: [], idx: [] })); return p; }
  v(p, x, y, z, nx, ny, nz, u, w, r, g, b) {
    p.pos.push(this.ox + x * this.c + z * this.s, this.oy + y, this.oz - x * this.s + z * this.c);
    p.nor.push(nx * this.c + nz * this.s, ny, -nx * this.s + nz * this.c); p.uv.push(u, w); p.col.push(r, g, b);
  }
  // four corners anticlockwise seen from outside
  quad(mat, a, b, c, d, color = '#ffffff', uv = null) {
    const p = this.part(mat), n = p.pos.length / 3; col.set(color);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    let t = uv;
    if (!t) { const f = Math.abs(ny) > 0.95 ? (q) => [q[0] + this.ox, -(q[2] + this.oz)] : (() => { const h = Math.hypot(nz, nx) || 1, tx = nz / h, tz = -nx / h, sy = Math.sqrt(Math.max(0.01, 1 - ny * ny)); return (q) => [q[0] * tx + q[2] * tz + this.ox + this.oz, q[1] / sy]; })(); t = [f(a), f(b), f(c), f(d)]; }
    [a, b, c, d].forEach((q, i) => this.v(p, q[0], q[1], q[2], nx, ny, nz, t[i][0], t[i][1], col.r, col.g, col.b));
    p.idx.push(n, n + 1, n + 2, n, n + 2, n + 3); return this;
  }
  tri(mat, a, b, c, color) { const p = this.part(mat), k = p.idx.length; this.quad(mat, a, b, c, c, color); p.idx.length = k + 3; return this; }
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
    const p = this.part(mat), n = p.pos.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, q = new THREE.Vector3(), k = new THREE.Vector3(), nm = m && new THREE.Matrix3().getNormalMatrix(m); col.set(color);
    for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i); k.fromBufferAttribute(N, i); if (m) { q.applyMatrix4(m); k.applyMatrix3(nm).normalize(); } this.v(p, q.x, q.y, q.z, k.x, k.y, k.z, U ? U.getX(i) : 0, U ? U.getY(i) : 0, col.r, col.g, col.b); }
    if (g.index) for (let i = 0; i < g.index.count; i++) p.idx.push(n + g.index.getX(i)); else for (let i = 0; i < P.count; i++) p.idx.push(n + i);
    return this;
  }
  cyl(mat, x, y, z, r0, r1, h, color, seg = 10, m = null) { const g = new THREE.CylinderGeometry(r1, r0, h, seg); const t = new THREE.Matrix4().makeTranslation(x, y + h / 2, z); return this.geo(mat, g, color, m ? m.clone().multiply(t) : t); }
  // rounded box for furniture and vehicles
  soft(mat, x, y, z, w, h, d, r, color, ry = 0, seg = 3) { const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y + h / 2, z); return this.geo(mat, roundBox(w, h, d, r, seg), color, m); }
  build(mats, { cast = true, receive = true, noCast = [] } = {}) {
    const g = new THREE.Group();
    for (const [name, p] of this.parts) {
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3)); b.setIndex(p.idx);
      const m = new THREE.Mesh(b, mats.get(name)); m.name = name; m.castShadow = cast && !noCast.includes(name); m.receiveShadow = receive; g.add(m);
    }
    return g;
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
