// The ground itself: fields, hills and mountains, streets with their kerbs and corners, bridges, flyovers and water.
// All of it is worked out from shared/world.js, one square of 96 metres at a time.
import * as THREE from 'three';
import { AREA, LAND, STEP, N, BULB, KINDS, netSlowly, near, along, groundAt, waterAt, waterLevel, riverAt, lakeAt, toSea, toHills, landUse, padAt, hash2, roadNear, PILLAR, pillarsOf, pillarGap, rails } from '../../../shared/world.js';
import { noise } from '../../../shared/terrain.js';
import { lanesOf, MEDIAN } from '../../../shared/lanes.js';
import { parkAt } from '../../../shared/parks.js';

const KERB = '#c9c5bb', WALK = '#ffffff', YELLOW = '#e3b23a', WHITE = '#eceae2', CONC = '#c3bfb5', HWAY = '#dcd8ce', TAR = '#b4b6bd';
const ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- what the ground looks like ---------- */
// one material for all open land: grass, dry earth, sand, rock and the paving of the town, mixed by the numbers in `mixes`
export function landMaterial(mats) {
  if (mats.land) return mats.land; const m = (mats.land = new THREE.MeshStandardMaterial({ map: mats.texture('grass_c.webp', 1, true), normalMap: mats.plain ? null : mats.texture('grass_n.webp', 1), vertexColors: true, roughness: 1 })); m.normalScale?.setScalar(0.6);
  const earth = mats.texture('wall_plaster_clay_c.webp', 3, true), slabs = mats.texture('paving_c.webp', 2.4, true), grit = mats.texture('road_c.webp', 1, true);
  m.onBeforeCompile = (s) => {
    s.uniforms.tEarth = { value: earth }; s.uniforms.tPave = { value: slabs }; s.uniforms.tGrit = { value: grit }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mixes; varying vec4 vMix; varying vec3 vLand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = mixes; vLand = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tEarth, tPave, tGrit; varying vec4 vMix; varying vec3 vLand;').replace('#include <map_fragment>', `
      vec2 at = vLand.xz * vec2(1.0, -1.0); float away = length(vLand - cameraPosition), wide = smoothstep(12.0, 90.0, away);
      vec3 g1 = texture2D(map, at * 0.21).rgb, g2 = texture2D(map, at * 0.037 + 0.3).rgb; float patchy = dot(texture2D(tEarth, at * 0.011).rgb, vec3(0.333));
      vec3 land = mix(g1, g2, 0.35 + 0.4 * wide) * (0.78 + 0.5 * patchy); vec3 e = texture2D(tEarth, at * 0.23).rgb * mix(vec3(1.0), texture2D(tEarth, at * 0.031).rgb * 1.6, 0.5);
      vec2 rq = mat2(0.8, 0.6, -0.6, 0.8) * vec2(vLand.x + vLand.z * 0.7, vLand.y * 1.3 + vLand.z * 0.25); float r1 = texture2D(tEarth, rq * 0.013).g, r2 = texture2D(tEarth, rq.yx * 0.061 + 0.4).g, r3 = texture2D(tEarth, rq * 0.31).g, bed = texture2D(tEarth, vec2(vLand.y * 0.045 + r1 * 0.5, 0.37)).g;
      vec3 rockC = mix(vec3(0.15, 0.14, 0.125), vec3(0.36, 0.335, 0.3), clamp((r1 * 0.9 + r2 * 0.8 + bed * 0.7 + r3 * 0.5) * 1.5 - 1.05, 0.0, 1.0)); float c1 = texture2D(tGrit, rq * 0.047).g, c2 = texture2D(tGrit, rq.yx * 0.19 + 0.2).g, crag = texture2D(tEarth, rq * 0.11, 3.0).g * 2.2 + texture2D(tGrit, rq.yx * 0.055, 3.5).g * 9.0 + texture2D(tGrit, rq * 0.016, 2.5).g * 16.0; rockC *= mix(1.0, 0.62 + clamp(c1 * 2.4 + c2 * 1.2 + bed * 0.4, 0.0, 0.75), 1.0 - 0.75 * wide);
      float dry = min(vMix.x, 1.0), wetE = clamp(vMix.x - 1.0, 0.0, 1.0), grain = clamp(texture2D(map, at * 0.55).g * 3.4, 0.0, 1.0); vec3 grits = texture2D(tGrit, at * 0.31).rgb; dry = mix(smoothstep(grain * 0.72, grain * 0.72 + 0.28, dry), dry, wide); vec3 soil = mix(vec3(dot(e, vec3(0.34))), e, 0.62) * mix(1.0, 0.45 + clamp(grits.g * 6.0, 0.0, 1.5), smoothstep(0.35, 0.9, vMix.x) * (1.0 - 0.7 * wide)); land = mix(land, soil * vec3(1.12, 1.0, 0.82) * (1.0 - 0.6 * wetE), dry); land = mix(land, e * vec3(1.5, 1.42, 1.22), vMix.y); land = mix(land, rockC, vMix.z);
      land = mix(vec3(dot(land, vec3(0.3, 0.59, 0.11))), land, 0.8) * vec3(1.18, 1.1, 1.1); land = mix(land, texture2D(tPave, at * 0.41667).rgb * (0.82 + 0.3 * patchy), vMix.w); diffuseColor.rgb *= land;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.55, clamp(vMix.x - 1.0, 0.0, 1.0));').replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/vNormalMapUv/g, '(vLand.xz * 0.21)').replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - vMix.w);') + `
      if (vMix.z > 0.04) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), n0 = normalize(vNormal), a1 = cross(sy, n0), a2 = cross(n0, sx); float dd = dot(sx, a1), hx = dFdx(crag) * 0.36, hy = dFdy(crag) * 0.36; vec3 gr = sign(dd) * (hx * a1 + hy * a2); normal = normalize(mix(normal, normalize(abs(dd) * n0 - gr), vMix.z * (1.0 - 0.7 * wide))); }`);
  }; m.customProgramCacheKey = () => 'land'; m.defines = { ...m.defines }; return m;
}
const GREEN = [new THREE.Color('#c3da93'), new THREE.Color('#b0ca80'), new THREE.Color('#d5e2a4')], WOOD = new THREE.Color('#92a672'), FIELD = [new THREE.Color('#d6cd92'), new THREE.Color('#b4c97e'), new THREE.Color('#c6c08a'), new THREE.Color('#9fb96c')], HEDGE = new THREE.Color('#7f9a5a'), t1 = new THREE.Color(), PALE = new THREE.Color('#ffffff'), SNOW = new THREE.Color('#ffffff'), t0 = new THREE.Color();
// colour and mixture of a place: c gets the tint, o gets [earth, sand, rock, paving]
export function lookOf(x, z, y, steep, c, o) {
  const park = parkAt(x, z), use = park ? 'meadow' : landUse(x, z), a = noise(x / 70, z / 70, 90) * 0.5 + 0.5; o[0] = 0.08 * a; o[1] = 0; o[2] = 0; o[3] = 0; c.copy(GREEN[0]).lerp(a < 0.5 ? GREEN[1] : GREEN[2], Math.abs(a - 0.5) * 1.4);
  if (!park && (use === 'forest' || use === 'meadow')) { const hill = toHills(x, z), w = hill > 30 ? 1 : hill > -330 ? (use === 'forest' ? 1 : 0) : ease(0, 0.24, noise(x / 90, z / 90, 52)); c.lerp(WOOD, 0.75 * w); o[0] += (0.08 + 0.12 * a - o[0]) * w; } else if (use === 'field') { const w = noise(x / 55, z / 55, 93) * 7, u = x * 0.94 + z * 0.34 + w, v = z * 0.94 - x * 0.34 + w, k = Math.floor(hash2(Math.floor(u / 130), Math.floor(v / 90), 92) * 4), eu = u - Math.floor(u / 130) * 130, ev = v - Math.floor(v / 90) * 90, e = 1 - ease(3, 10, Math.min(eu, 130 - eu, ev, 90 - ev)), m = toHills(x, z), q = ease(-0.05, 0.03, noise(x / 260, z / 260, 51)) * ease(-330, -285, m) * (1 - ease(-15, 30, m)); t1.copy(FIELD[k]).lerp(HEDGE, e * 0.85); c.lerp(t1, q); o[0] += ([0.24, 0.08, 0.3, 0.06][k] * (1 - e * 0.8) - o[0]) * q; } // fields with a green strip between them, which fade into the meadows around
  else if (use === 'city') { c.setRGB(1, 1, 1); o[0] = 0; o[3] = 1; return c; }
  const r = ease(0.55, 1.05, steep + (a - 0.5) * 0.2) * 0.95, hi = ease(330, 430, y + (a - 0.5) * 60); o[2] = Math.max(r, hi * 0.9); c.lerp(PALE, o[2] * 0.6); if (y > 440) { const s = ease(440, 520, y + (a - 0.5) * 50) * (1 - ease(0.9, 1.5, steep)); if (s > 0) { o[1] = s * 0.2; o[2] *= 1 - s; o[0] = 0; c.lerp(SNOW, s); c.multiplyScalar(1 + s * 2.2); } }
  if (y < 6) { const s = toSea(x, z), k = (1 - ease(46, 74, s + (a - 0.5) * 14)) * (1 - ease(3.4, 5.5, y)); if (k > 0) { o[1] = Math.max(o[1], k); o[0] *= 1 - k; o[2] *= 1 - k; c.lerp(PALE, k); } }
  if (steep < 0.5 || y < 40) { const w = riverAt(x, z); if (w && w.d < 14) { const k = 1 - ease(2, 14, w.d); o[0] = Math.max(o[0], k * 0.8); c.lerp(PALE, k * 0.5); } } return c;
}
// the open land of one square
export function* ground(mats, i, j, lite) {
  const n = yield* netSlowly(i, j), W = N + 1, st = lite ? 2 : 1, M = N / st + 1, x0 = (i - 0.5) * AREA, z0 = (j - 0.5) * AREA, pos = new Float32Array(M * M * 3), nor = new Float32Array(M * M * 3), col = new Float32Array(M * M * 3), mix = new Float32Array(M * M * 4), uv = new Float32Array(M * M * 2), o = [0, 0, 0, 0];
  const at = (a, b) => n[Math.max(0, Math.min(N, b)) * W + Math.max(0, Math.min(N, a))];
  for (let b = 0; b < M; b++) { for (let a = 0; a < M; a++) { const A = a * st, B = b * st, k = b * M + a, x = x0 + A * STEP, z = z0 + B * STEP, y = at(A, B), gx = (at(A + 1, B) - at(A - 1, B)) / (A > 0 && A < N ? 2 * STEP : STEP), gz = (at(A, B + 1) - at(A, B - 1)) / (B > 0 && B < N ? 2 * STEP : STEP), l = 1 / Math.hypot(gx, gz, 1); lookOf(x, z, y, Math.hypot(gx, gz), t0, o); pos.set([x, y, z], k * 3); nor.set([-gx * l, l, -gz * l], k * 3); col.set([t0.r, t0.g, t0.b], k * 3); mix.set(o, k * 4); uv.set([x, -z], k * 2); } if (b % 4 === 3) yield; }
  const idx = new Uint16Array((M - 1) * (M - 1) * 6); let q = 0; for (let b = 0; b + 1 < M; b++) for (let a = 0; a + 1 < M; a++) { const k = b * M + a; idx.set([k, k + M, k + 1, k + 1, k + M, k + M + 1], q); q += 6; }
  const g = new THREE.BufferGeometry(); for (const [name, arr, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['mixes', mix, 4], ['uv', uv, 2]]) g.setAttribute(name, new THREE.BufferAttribute(arr, s)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, landMaterial(mats)); m.receiveShadow = true; m.name = 'land'; return m;
}

/* ---------- streets ---------- */
const P = {}, Q = {};
// the edge of a road off metres to the left of its direction at vertex i, with the corner of the bend worked in
function side(r, i, off, out) { const p = r.p, a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(p.length - 1, i + 1)]; let ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); if (lu) { ux /= lu; uz /= lu; } if (lv) { vx /= lv; vz /= lv; } if (!lu) { ux = vx; uz = vz; } if (!lv) { vx = ux; vz = uz; } let nx = uz + vz, nz = -(ux + vx); const q = 2 / Math.max(0.5, nx * nx + nz * nz); nx *= q; nz *= q; out[0] = b[0] + nx * off; out[1] = b[2]; out[2] = b[1] + nz * off; return out; }
const cross = (r, s, off) => { const o = along(r, s, P); return [o.x + o.dz * off, o.y, o.z - o.dx * off]; }; // a place s metres along, off metres to the left
const up = (v, h) => [v[0], v[1] + h, v[2]];
const isDeck = (r, s) => r.decks.some((d) => s >= d[0] - 0.01 && s <= d[1] + 0.01);
const PLANK = ['#8d7c66', '#7f6f5b', '#968670', '#746551', '#877762'];
// a strip of road between two cross-sections: a(off) and b(off) give the places; deck: on a bridge
function section(k, r, a, b, deck, lite) {
  const h = r.half, w = h + r.walk, city = r.walk > 0 && r.kind !== 'road' && r.kind !== 'dirt', strip = (m, o1, o2, y1, y2, c) => { const p = up(a(o1), y1), q = up(b(o1), y1), t = up(b(o2), y2), u = up(a(o2), y2); k.quad(m, u, p, q, t, c); }; // o1 lies to the right of o2
  if (r.kind === 'dirt') { if (deck) { const p = a(-h), q = b(-h), n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / (lite ? 3 : 0.42))), on = (o, t) => { const u = a(o), v = b(o); return [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t + 0.012, u[2] + (v[2] - u[2]) * t]; }; strip('road', -h, h, 0, 0, '#2c2620'); for (let i = 0; i < n; i++) { const t = i / n, e = (i + (lite ? 1 : 0.93)) / n; k.quad('timber_grey_oak', on(h, t), on(-h, t), on(-h, e), on(h, e), PLANK[(i * 7 + (i >> 2)) % 5]); } } return; } // see track.js. Only its bridges are drawn here, with planks
  strip('road', -h, h, 0, 0, r.kind === 'highway' ? '#d2d3d8' : TAR);
  for (const s of [1, -1]) {
    const S = (m, near, far, yn, yf, c) => (s > 0 ? strip(m, near, far, yn, yf, c) : strip(m, -far, -near, yf, yn, c));
    if (city) { S('wall_concrete', h, h + 0.001, 0, LAND, KERB); S('wall_concrete', h, h + 0.17, LAND, LAND, KERB); if (r.walk > 0.4) S(r.kind === 'avenue' ? 'pave_slab' : 'paving', h + 0.17, w, LAND, LAND, WALK); if (!deck) { S('wall_concrete', w, w + 0.02, LAND, LAND - 1.6, '#b5b0a5'); } }
    else if (r.kind === 'highway') { if (r.walk) S('asphalt', h, w, 0, 0, '#cfccc4'); if (!deck) S('wall_concrete', w, w + 0.02, 0, -1.4, '#b5b0a5'); } else if (!deck) S('wall_plaster_clay', h, w + 0.5, 0, -0.35, '#b9b2a2'); // a ramp or flyover has its own edge
  }
}
const HARD = 1.5; // the hard shoulder of the highway, beside the lanes
// marks on the road between s0 and s1 of its length
function* paint(k, r, s0, s1, lite) {
  if (r.kind === 'dirt') return; if (['avenue', 'street'].includes(r.kind) && r.len >= (r.t0 || 0) + (r.t1 || 0) + 14) { if (r.a?.arms?.length > 2) s0 = Math.max(s0, (r.t0 || 0) + 4.8); if (r.b?.arms?.length > 2) s1 = Math.min(s1, r.len - (r.t1 || 0) - 4.8); } // the lines end before the zebra crossing
  const { median, zebra, bike } = lanesOf(r), stops = zebra.map((s) => [s - 2.9, s + 2.9]), strips = [...stops, ...median.map(([a, b]) => [a - 1.5, b + 1.5])];
  const q = (a, b, o, w, c, no = Math.abs(o) < 0.3 ? strips : stops) => { for (const [m, n] of no) if (a < n && b > m) { if (m - a > 0.15) q(a, m, o, w, c, no); a = n; } if (b - a > 0.15) k.quad('line', cross(r, a, o + w / 2), cross(r, a, o - w / 2), cross(r, b, o - w / 2), cross(r, b, o + w / 2), c); }, dash = (len, gap, o, w, c) => { const T = len + gap; for (let n = Math.floor(s0 / T); n * T < s1; n++) q(Math.max(s0, n * T), Math.min(s1, n * T + len), o, w, c); }, line = (o, w, c) => { for (let s = Math.floor(s0 / 6) * 6; s < s1; s += 6) q(Math.max(s0, s), Math.min(s1, s + 6), o, w, c); };
  const h = r.half, L = r.lanes || 1; if (r.kind === 'highway' || r.kind === 'avenue') { if (!r.oneway) { line(0.16, 0.12, YELLOW); line(-0.16, 0.12, YELLOW); } const F = r.kind === 'highway' && !r.air, in0 = F ? 0.75 : 0, w = h - in0 - (F ? HARD : 0); for (let i = 1; i < L; i++) for (const s of [-1, 1]) dash(3, 9, s * (in0 + (i * w) / L), 0.12, WHITE); if (r.kind === 'highway') { const e = h - (F ? HARD : 0.35); line(e, 0.15, WHITE); line(-e, 0.15, WHITE); } } else if (r.kind === 'street') dash(3, 7, 0, 0.12, YELLOW); else if (r.kind === 'road') { line(0.14, 0.1, YELLOW); line(-0.14, 0.1, YELLOW); if (!lite) { line(h - 0.25, 0.1, WHITE); line(0.25 - h, 0.1, WHITE); } }
  // crossings between two junctions, with the line where cars stop, and the green of the bicycle lanes
  for (const s of zebra) if (s >= s0 && s < s1) { for (let o = -h + 0.5; o < h - 0.6; o += 1.15) k.quad('line', cross(r, s - 1.5, o + 0.58), cross(r, s - 1.5, o), cross(r, s + 1.5, o), cross(r, s + 1.5, o + 0.58), WHITE); for (const w of [1, -1]) q(s - w * 2.6 - 0.2, s - w * 2.6 + 0.2, (w * h) / 2, h - 0.6, WHITE, []); }
  if (bike) { for (let s = Math.floor(s0 / 6) * 6; s < s1; s += 6) for (const w of [1, -1]) q(Math.max(s0, s), Math.min(s1, s + 6), w * (h - 0.74), 1.24, GREENWAY[Math.floor(hash2(r.id, s, 733 + w) * 3)]); line(h - 1.48, 0.13, WHITE); line(1.48 - h, 0.13, WHITE); }
  for (const [a, b] of median) if (b > s0 && a < s1) strip(k, r, Math.max(a, s0), Math.min(b, s1), a >= s0, b <= s1, lite);
}
const GREENWAY = ['#3c6e4c', '#386848', '#407351'], HM = 0.13;
// a green strip in the middle of a boulevard: a low kerb, earth and grass, round at both ends
function strip(k, r, a, b, first, last, lite) {
  const w = MEDIAN / 2, i = w - 0.17, top = (p, y = HM) => up(p, y), piece = (s, e) => { const A = (o) => cross(r, s, o), B = (o) => cross(r, e, o); for (const g of [1, -1]) { const Q = (o1, y1, o2, y2, m, c) => (g > 0 ? k.quad(m, top(B(o1), y1), top(A(o1), y1), top(A(o2), y2), top(B(o2), y2), c) : k.quad(m, top(A(-o1), y1), top(B(-o1), y1), top(B(-o2), y2), top(A(-o2), y2), c)); Q(w, 0, w, HM, 'wall_concrete', KERB); Q(w, HM, i, HM, 'wall_concrete', KERB); } k.quad('grass', top(B(i), HM + 0.02), top(A(i), HM + 0.02), top(A(-i), HM + 0.02), top(B(-i), HM + 0.02), '#a9b58a'); };
  for (let s = a; s < b - 0.01; s += 6) piece(s, Math.min(b, s + 6));
  for (const [on, s, g] of [[first, a, -1], [last, b, 1]]) if (on) { const m = lite ? 4 : 8, at = (t, R, y) => up(cross(r, s + g * Math.cos(t) * R, Math.sin(t) * R), y), c = up(cross(r, s, 0), HM + 0.02); for (let q = 0; q < m; q++) { const t = -Math.PI / 2 + (Math.PI * q) / m, u = -Math.PI / 2 + (Math.PI * (q + 1)) / m, Q = (R1, y1, R2, y2, mat, col) => { const p = [at(t, R1, y1), at(u, R1, y1), at(u, R2, y2), at(t, R2, y2)]; k.quad(mat, ...(g > 0 ? p.reverse() : p), col); }; Q(w, 0, w, HM, 'wall_concrete', KERB); Q(w, HM, i, HM, 'wall_concrete', KERB); const A = at(t, i, HM + 0.02), B = at(u, i, HM + 0.02); g > 0 ? k.tri('grass', c, B, A, '#a9b58a') : k.tri('grass', c, A, B, '#a9b58a'); } }
}
// everything of the streets whose middle lies in this square
export function* streets(k, i, j, lite) {
  const at = near(i, j); let c = 0, A = [0, 0, 0], B = [0, 0, 0];
  for (const { r, i: v } of at.segs) {
    const t0 = r.t0 || 0, t1 = r.len - (r.t1 || 0), s0 = r.L[v], s1 = r.L[v + 1], a = Math.max(s0, t0), b = Math.min(s1, t1); if (b - a < 0.02) continue;
    const fa = a > s0 + 0.01 ? (o) => cross(r, a, o) : (o) => side(r, v, o, A).slice(), fb = b < s1 - 0.01 ? (o) => cross(r, b, o) : (o) => side(r, v + 1, o, B).slice(), deck = r.air || isDeck(r, (a + b) / 2);
    section(k, r, fa, fb, deck, lite); yield* paint(k, r, a, b, lite); if (deck) bridge(k, r, a, b, fa, fb, lite); if (r.air) for (const [e, s] of [[-1, 0], [1, r.len]]) if (e < 0 ? a < 0.05 : b > r.len - 0.05) tongue(k, r, s, e); if (++c % 10 === 0) yield;
  }
  for (const n of at.junctions) { crossing(k, n, lite); if (++c % 3 === 0) yield; }
}
// where a ramp comes down to a street that runs past at an angle: the tarmac goes on under it, so no grass shows in between
function tongue(k, r, s, e) { const o = along(r, s, {}); if (o.y - groundAt(o.x, o.z) > 0.6) return; const at = (t, q, y) => [o.x + o.dx * t * e + o.dz * q * e, o.y + y, o.z + o.dz * t * e - o.dx * q * e], h = r.half; k.quad('road', at(-0.2, -h, -0.004), at(-0.2, h, -0.004), at(h, h * 0.9, -0.02), at(h, -h * 0.9, -0.02), r.kind === 'highway' ? '#d2d3d8' : TAR); k.quad('road', at(-0.2, h, -0.004), at(-0.2, -h, -0.004), at(h, -h * 0.9, -0.02), at(h, h * 0.9, -0.02), TAR); }
// the edges of a bridge: a beam or, near the ground, a wall; a parapet on both sides; pillars
function bridge(k, r, a, b, fa, fb, lite) {
  const w = r.half + r.walk, top = r.walk ? LAND : 0, m = along(r, (a + b) / 2, Q), g = groundAt(m.x, m.z), high = m.y - g, wet = waterLevel(m.x, m.z) !== null, wall = high < 4 && !wet, D = wall ? high + 1.2 : r.air ? 1.5 : 1.1, c = r.air ? HWAY : CONC, W = w + 0.4;
  const q = (o1, y1, o2, y2, col = c, mat = 'wall_plaster_white') => k.quad(mat, up(fa(o1), y1), up(fb(o1), y1), up(fb(o2), y2), up(fa(o2), y2), col);
  for (const s of [1, -1]) for (const [ra, rb] of rails(r, a, b, s)) {
    const whole = ra === a && rb === b, ga = ra === a ? fa : (o) => cross(r, ra, o), gb = rb === b ? fb : (o) => cross(r, rb, o), f = (o1, y1, o2, y2, col) => { const [p1, h1, p2, h2] = s > 0 ? [o1, y1, o2, y2] : [-o2, y2, -o1, y1]; k.quad('wall_plaster_white', up(ga(p1), h1), up(gb(p1), h1), up(gb(p2), h2), up(ga(p2), h2), col); };
    f(w, top + 0.95, w, top, c); f(W, top + 0.95, w, top + 0.95, '#d6d2c8'); f(W, 0, W, top + 0.95, c); if (!whole) for (const [g, e] of [[ga, -1], [gb, 1]]) { const q1 = up(g(w * s), top), q2 = up(g(W * s), top), q3 = up(g(W * s), top + 0.95), q4 = up(g(w * s), top + 0.95); if (e * s > 0) k.quad('wall_plaster_white', q1, q2, q3, q4, c); else k.quad('wall_plaster_white', q2, q1, q4, q3, c); }
  }
  for (const s of [1, -1]) { const f = (o1, y1, o2, y2, col, mat) => (s > 0 ? q(o1, y1, o2, y2, col, mat) : q(-o2, y2, -o1, y1, col, mat)); f(W, -D, W, 0, c); if (!lite) f(W + 0.03, -0.35, W + 0.03, -0.12, r.air ? '#c8381f' : '#8f8a80'); }
  if (!wall) q(W - 0.6, -D, -W + 0.6, -D, '#a7a399'), q(W, -D * 0.45, W - 0.6, -D, '#b3afa5'), q(-W + 0.6, -D, -W, -D * 0.45, '#b3afa5');
  const gap = pillarGap(r), n = Math.floor(a / gap) + 1; if (!wall) for (let s = n * gap; s < b + 0.01; s += gap) pillar(k, r, s, D, W, c, lite);
}
function pillar(k, r, s, D, W, c, lite) {
  const l = pillarsOf(r, s); if (!l.length) return; const o = along(r, s, {}), ry = Math.atan2(o.dx, o.dz); k.at(o.x, o.y - D, o.z, ry); k.box('wall_concrete', 0, -1.1, 0, W * 1.7, 1.1, 1.7, c, 't');
  l.forEach((p, i) => { const g = groundAt(p.x, p.z) - 3, h = p.y - D - 1.1 - g; k.at(p.x, g, p.z, ry); k.cyl('wall_concrete', 0, 0, 0, PILLAR.r, PILLAR.r, h, '#cdc9be', lite ? 8 : 16); if (r.air && !lite) for (let n = 0; n < 3; n++) k.cyl('paint', 0, 3.6 + n * 0.5, 0, PILLAR.r + 0.02, PILLAR.r + 0.02, 0.5, ['#e39b2c', '#f0ece0', '#3f8a5a'][n], 16); }); k.at(0, 0, 0);
}
// where streets meet: the middle, the round corners with their pavement, and the lines in front of it
function crossing(k, n, lite) {
  const arms = n.arms; if (!arms.length || (arms.length === 2 && !n.corners.some(Boolean)) || arms[0].r.air) return; const c = [n.x, n.y, n.z], dirt = arms.every((a) => a.r.kind === 'dirt'), M = 'road', C = dirt ? '#d2b48c' : TAR, y0 = dirt ? 0.02 : 0;
  const tri = (a, b) => k.tri(M, up(c, y0), up(b, y0), up(a, y0), C); // round the middle, anticlockwise from above
  if (n.bulb) { const w = arms[0].r.walk, m = lite ? 14 : 28, A = arms[0], gap = Math.asin(Math.min(0.95, A.r.half / BULB)), g2 = Math.asin(Math.min(0.95, (A.r.half + w) / (BULB + w))), at = (t, R, y, u) => [n.x + Math.cos(t) * R, n.y + y, n.z + Math.sin(t) * R]; const end = cross(A.r, A.out > 0 ? A.T : A.r.len - A.T, A.r.half * A.out), end2 = cross(A.r, A.out > 0 ? A.T : A.r.len - A.T, -A.r.half * A.out); // the disc
    const a0 = A.a + gap, a1 = A.a + Math.PI * 2 - gap; for (let i = 0; i < m; i++) { const t = a0 + ((a1 - a0) * i) / m, u = a0 + ((a1 - a0) * (i + 1)) / m; tri(at(t, BULB, 0), at(u, BULB, 0)); }
    // the neck between the circle and the straight street, with its two pieces of pavement
    k.quad(M, at(a1, BULB, 0), at(a0, BULB, 0), end2, end, C); if (w) for (const [t, q, o, ring] of [[a0, end2, -1, 1], [a1, end, 1, -1]]) { const l = [at(t, BULB, LAND), at(t + ring * (g2 - gap), BULB + w, LAND), up(cross(A.r, A.out > 0 ? A.T : A.r.len - A.T, o * (A.r.half + w) * A.out), LAND), up(q, LAND)]; const v = (l[1][0] - l[0][0]) * (l[3][2] - l[0][2]) - (l[1][2] - l[0][2]) * (l[3][0] - l[0][0]); k.quad('paving', ...(v > 0 ? l.reverse() : l), WALK); }
    tri(at(a1, BULB, 0), at(a0, BULB, 0)); const b0 = A.a + g2, b1 = A.a + Math.PI * 2 - g2; for (let i = 0; i < m; i++) { const f = i / m, e = (i + 1) / m, p = (q, R, y, s, z) => at(s + (z - s) * q, R, y); const q = (R1, y1, R2, y2, mat, col, A1 = a0, B1 = a1, A2 = a0, B2 = a1) => k.quad(mat, p(f, R1, y1, A1, B1), p(e, R1, y1, A1, B1), p(e, R2, y2, A2, B2), p(f, R2, y2, A2, B2), col); q(BULB, 0, BULB, LAND, 'wall_concrete', KERB); q(BULB, LAND, BULB + 0.17, LAND, 'wall_concrete', KERB); q(BULB + 0.17, LAND, BULB + w, LAND, 'paving', WALK, a0, a1, b0, b1); q(BULB + w, LAND, BULB + w + 0.02, LAND - 1.6, 'wall_concrete', '#b5b0a5', b0, b1, b0, b1); } return; }
  if (arms.length === 1) return;
  const L = arms.length, edge = (a, s, off) => cross(a.r, a.out > 0 ? s : a.r.len - s, off * a.out); // off: to the left when walking away from the middle
  for (let i = 0; i < L; i++) {
    const A = arms[i], B = arms[(i + 1) % L], cr = n.corners[i], hA = A.r.half, hB = B.r.half, wA = hA + A.r.walk, wB = hB + B.r.walk, W = A.r.walk > 0 && B.r.walk > 0 && !dirt;
    // walking away from the middle, the next arm (greater angle, x to z) lies on the right hand
    const a = edge(A, A.T, -hA), b = edge(B, B.T, hB), oa = edge(A, A.T, -wA), ob = edge(B, B.T, wB); let path = [a], outer = [oa];
    if (cr) { const s = edge(A, Math.min(A.T, cr.tA + cr.tl), -hA), e = edge(B, Math.min(B.T, cr.tB + cr.tl), hB), S = Math.sin(cr.f), f = Math.max(0.2, S), uA = (wB + wA * Math.cos(cr.f)) / f, ix = n.x + A.dx * uA - A.dz * wA, iz = n.z + A.dz * uA + A.dx * wA, far = Math.hypot(ix - n.x, iz - n.z) > 42, I = far ? [(oa[0] + ob[0]) / 2, 0, (oa[2] + ob[2]) / 2] : [ix, 0, iz], m = lite ? 4 : 8, a0 = Math.atan2(s[2] - cr.cz, s[0] - cr.cx), a1 = Math.atan2(e[2] - cr.cz, e[0] - cr.cx); let d = a1 - a0; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      for (let q = 0; q <= m; q++) { const t = a0 + (d * q) / m, f2 = q / m, y = s[1] + (e[1] - s[1]) * f2; path.push([cr.cx + Math.cos(t) * cr.R, y, cr.cz + Math.sin(t) * cr.R]); const g = f2 * 2, v = f2 < 0.5 ? [oa[0] + (I[0] - oa[0]) * g, y, oa[2] + (I[2] - oa[2]) * g] : [I[0] + (ob[0] - I[0]) * (g - 1), y, I[2] + (ob[2] - I[2]) * (g - 1)]; outer.push(v); } }
    else { let f = B.a - A.a; if (f <= 0) f += Math.PI * 2; const t = A.a + f / 2, s = 1 / Math.max(0.6, Math.sin(Math.min(f, Math.PI * 2 - 0.4) / 2)), m = 4, R = ((hA + hB) / 2) * s, R2 = ((wA + wB) / 2) * s, p = (h, o1, o2) => { const l = [], X = n.x + Math.cos(t) * h, Z = n.z + Math.sin(t) * h; for (let q = 1; q < m; q++) { const u = q / m, v = 1 - u, w1 = v * v, w2 = 2 * u * v, w3 = u * u; l.push([w1 * o1[0] + w2 * X + w3 * o2[0], w1 * o1[1] + w2 * n.y + w3 * o2[1], w1 * o1[2] + w2 * Z + w3 * o2[2]]); } return l; }; path.push(...p(R, a, b)); outer.push(...p(R2, oa, ob)); }
    path.push(b); outer.push(ob); for (let q = 0; q + 1 < path.length; q++) tri(path[q], path[q + 1]);
    tri(edge(A, A.T, hA), edge(A, A.T, -hA)); // the mouth of the arm
    if (W) for (let q = 0; q + 1 < path.length; q++) { const p = path[q], u = path[q + 1], v = outer[q], w = outer[q + 1], K = (a1, b1) => { const dx = b1[0] - a1[0], dz = b1[2] - a1[2], l = Math.hypot(dx, dz) || 1, f = Math.min(0.17 / l, 1); return [a1[0] + dx * f, a1[1], a1[2] + dz * f]; }, pk = K(p, v), uk = K(u, w), quad = (m, q1, q2, q3, q4, col) => k.quad(m, q1, q2, q3, q4, col); quad('wall_concrete', p, u, up(u, LAND), up(p, LAND), KERB); quad('wall_concrete', up(p, LAND), up(u, LAND), up(uk, LAND), up(pk, LAND), KERB); quad('paving', up(pk, LAND), up(uk, LAND), up(w, LAND), up(v, LAND), WALK); quad('wall_concrete', up(v, LAND), up(w, LAND), up(w, LAND - 1.6), up(v, LAND - 1.6), '#b5b0a5'); }
  }
  if (dirt || L < 3) return; for (const a of arms) { const r = a.r; if (!['avenue', 'street'].includes(r.kind) || r.len < 2 * a.T + 14) continue; const S = (d) => (a.out > 0 ? a.T + d : r.len - a.T - d), q = (d0, d1, o0, o1, c) => { const [s0, s1] = a.out > 0 ? [S(d0), S(d1)] : [S(d1), S(d0)]; k.quad('line', cross(r, s0, o1), cross(r, s0, o0), cross(r, s1, o0), cross(r, s1, o1), c); };
    for (let o = -r.half + 0.5; o < r.half - 0.6; o += 1.15) q(0.6, 3.4, o, o + 0.58, WHITE); const inn = a.out > 0 ? [-r.half + 0.3, -0.3] : [0.3, r.half - 0.3]; q(4.2, 4.6, ...inn, WHITE); } // cars coming towards the junction keep left
}

/* ---------- water ---------- */
export function water(i, j) {
  const g = 8, n = AREA / g, x0 = (i - 0.5) * AREA, z0 = (j - 0.5) * AREA, pos = [], idx = [], at = new Map(), lev = (x, z) => { const l = lakeAt(x, z), r = riverAt(x, z), s = toSea(x, z); if (s < 6) return null; if (l < 14) return waterAt(x, z) ?? LAKEY(); return r && r.d < 14 ? r.y : null; };
  const v = (a, b) => { const k = b * (n + 1) + a; if (at.has(k)) return at.get(k); const x = x0 + a * g, z = z0 + b * g, y = lev(x, z); let id = -1; if (y !== null) { id = pos.length / 3; pos.push(x, y, z); } at.set(k, id); return id; };
  if (!near(i, j)) return null; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const p = v(a, b), q = v(a + 1, b), r = v(a, b + 1), s = v(a + 1, b + 1); if (p < 0 || q < 0 || r < 0 || s < 0) { const t = [p, r, q, s].filter((e) => e >= 0); if (t.length === 3) { if (p < 0) idx.push(q, r, s); else if (q < 0) idx.push(p, r, s); else if (r < 0) idx.push(p, s, q); else idx.push(p, r, q); } continue; } idx.push(p, r, q, q, r, s); }
  if (!idx.length) return null; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setIndex(idx); G.computeVertexNormals(); return G;
}
let lakeY = null; const LAKEY = () => (lakeY ??= waterAt(-1700, 560) ?? 7);
// moving water for sea, lake and rivers. calm: smaller waves
export function waterMaterial(clock) {
  const m = new THREE.MeshStandardMaterial({ color: 0x24566a, roughness: 0.16, metalness: 0, envMapIntensity: 1.2 }); m.onBeforeCompile = (s) => {
    s.uniforms.uT = clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSea; uniform float uT; float seaH(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.8545); }
      float seaN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(seaH(i), seaH(i + vec2(1.0, 0.0)), f.x), mix(seaH(i + vec2(0.0, 1.0)), seaH(i + vec2(1.0, 1.0)), f.x), f.y); }
      float swell(vec2 p) { return sin(p.x * 0.16 + p.y * 0.09 + uT * 0.8) * 0.3 + sin(p.x * -0.11 + p.y * 0.21 + uT) * 0.25 + seaN(p * 0.55 + vec2(uT * 0.5, uT * 0.3)) * 0.8 + seaN(p * 1.7 - vec2(uT * 0.7, uT * 0.4)) * 0.3; }`)
      .replace('#include <normal_fragment_maps>', '{ float far = length(vSea - cameraPosition), q = 0.35 + far * 0.01, a = (vSea.y > 0.4 ? 0.2 : 0.42) / (1.0 + far * 0.012); vec2 p = vSea.xz; float h0 = swell(p), hx = swell(p + vec2(q, 0.0)), hz = swell(p + vec2(0.0, q)); normal = normalize((viewMatrix * vec4(normalize(vec3(-(hx - h0) / q * a, 1.0, -(hz - h0) / q * a)), 0.0)).xyz); }');
  }; m.customProgramCacheKey = () => 'water2'; return m;
}
