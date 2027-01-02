// The air and the clouds. The colour of the sky comes from how sunlight scatters in air and haze, and the clouds are real volumes: a ray is followed through
// a layer of noise and lit from the sun. Both would be far too costly for every point of every picture, so they are painted into small maps of the whole
// sky, a tile at a time, and the dome only looks them up. That way even a phone has them.
import * as THREE from 'three';

/* ---------- the colour of the air ---------- */
// all in kilometres. One light, one bounce, and a guess for the light that bounces more often
const RG = 6360, RT = 6460, BR = [5.8e-3, 13.6e-3, 33.1e-3], BM = 4.2e-3, BO = [0.65e-3, 1.88e-3, 0.085e-3], G = 0.76, SUN = 11;
const AIR = `
  const vec3 BR = vec3(${BR.join(',')}), BO = vec3(${BO.join(',')}); const float BM = ${BM}, RG = ${RG}., RT = ${RT}.;
  float outOf(vec3 o, vec3 d, float R) { float b = dot(o, d), c = dot(o, o) - R * R, q = b * b - c; return q < 0. ? -1. : -b + sqrt(q); }
  vec3 depthTo(vec3 o, vec3 s) { float L = outOf(o, s, RT), h = L / 6.; vec3 a = vec3(0.); for (int i = 0; i < 6; i++) { float y = length(o + s * h * (float(i) + .5)) - RG; a += vec3(exp(-y / 8.), exp(-y / 1.2), max(0., 1. - abs(y - 25.) / 15.)) * h; } return a; }
  vec3 through(vec3 a) { return exp(-(BR * a.x + BM * 1.1 * a.y + BO * a.z)); }
  float lit(vec3 p, vec3 s) { float b = dot(p, s); if (b > 0.) return 1.; float d = sqrt(max(0., dot(p, p) - b * b)); return smoothstep(RG - 6., RG + 14., d); }
  vec3 airLight(vec3 v, vec3 s) { vec3 o = vec3(0., RG + .3, 0.); float L = min(outOf(o, v, RT), 900.), m = dot(v, s), pr = .0597 * (1. + m * m), pm = .1194 * (1. - ${G * G}) * (1. + m * m) / ((2. + ${G * G}) * pow(1. + ${G * G} - 2. * ${G} * m, 1.5)), a = 0.; vec3 sum = vec3(0.), od = vec3(0.);
    for (int i = 0; i < 20; i++) { float b = L * pow(float(i + 1) / 20., 2.), ds = b - a; vec3 p = o + v * (a + b) * .5; float y = length(p) - RG; vec3 q = vec3(exp(-y / 8.), exp(-y / 1.2), max(0., 1. - abs(y - 25.) / 15.)) * ds; od += q * .5; vec3 t = through(od + depthTo(p, s)) * lit(p, s), more = through(od) * exp(-max(0., .12 - s.y) * 9.) * vec3(.034, .036, .04); sum += (BR * q.x * pr + BM * q.y * pm) * t + (BR * q.x + BM * q.y) * more; od += q * .5; a = b; }
    return sum * ${SUN}.; }`;
// the same sum here, for the haze between the houses and the light from above. Elevation and angle in radians, away: how far to the side of the sun
export function airColour(el, away, sunEl, out) {
  const v = [Math.cos(el) * Math.cos(away), Math.sin(el), Math.cos(el) * Math.sin(away)], s = [Math.cos(sunEl), Math.sin(sunEl), 0], end = (o, d, R) => { const b = o[0] * d[0] + o[1] * d[1] + o[2] * d[2], c = o[0] * o[0] + o[1] * o[1] + o[2] * o[2] - R * R; return -b + Math.sqrt(Math.max(0, b * b - c)); }, dens = (p) => { const y = Math.hypot(...p) - RG; return [Math.exp(-y / 8), Math.exp(-y / 1.2), Math.max(0, 1 - Math.abs(y - 25) / 15)]; }, go = (o, d, t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  const o = [0, RG + 0.3, 0], L = Math.min(end(o, v, RT), 900), m = v[0] * s[0] + v[1] * s[1], pr = 0.0597 * (1 + m * m), pm = (0.1194 * (1 - G * G) * (1 + m * m)) / ((2 + G * G) * (1 + G * G - 2 * G * m) ** 1.5), sum = [0, 0, 0], od = [0, 0, 0]; let a = 0; const often = Math.exp(-Math.max(0, 0.12 - s[1]) * 9);
  for (let i = 0; i < 20; i++) {
    const b = L * ((i + 1) / 20) ** 2, ds = b - a, p = go(o, v, (a + b) / 2), q = dens(p).map((x) => x * ds); for (let k = 0; k < 3; k++) od[k] += q[k] / 2; const h = end(p, s, RT) / 6, ls = [0, 0, 0]; for (let j = 0; j < 6; j++) { const e = dens(go(p, s, h * (j + 0.5))); for (let k = 0; k < 3; k++) ls[k] += e[k] * h; }
    const c = p[0] * s[0] + p[1] * s[1], far = Math.sqrt(Math.max(0, p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - c * c)), e = Math.max(0, Math.min(1, (far - RG + 6) / 20)), on = c > 0 ? 1 : e * e * (3 - 2 * e);
    for (let k = 0; k < 3; k++) { const T = (x) => Math.exp(-(BR[k] * x[0] + BM * 1.1 * x[1] + BO[k] * x[2])); sum[k] += (BR[k] * q[0] * pr + BM * q[1] * pm) * T([od[0] + ls[0], od[1] + ls[1], od[2] + ls[2]]) * on + (BR[k] * q[0] + BM * q[1]) * T(od) * often * [0.034, 0.036, 0.04][k]; } for (let k = 0; k < 3; k++) od[k] += q[k] / 2; a = b;
  }
  return out.setRGB(sum[0] * SUN, sum[1] * SUN, sum[2] * SUN);
}

/* ---------- maps of the sky ---------- */
const N = 64, SIDE = 8, CELL = N + 2; // the block of noise lies in one flat picture, slice beside slice, each with a border so that it repeats without a seam
const FULL = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const HASH = `vec3 h3(vec3 p, float n) { p = mod(p, n); uvec3 q = uvec3(ivec3(p)) * uvec3(1597334673u, 3812015801u, 2798796415u); uint a = (q.x ^ q.y ^ q.z); uvec3 r = a * uvec3(1597334673u, 3812015801u, 2798796415u); return vec3(r) / 4294967295.; }`;
const NOISE = `varying vec2 u; ${HASH}
  float grad(vec3 p, float n) { vec3 i = floor(p), f = p - i, w = f * f * f * (f * (f * 6. - 15.) + 10.); float s = 0.; for (int k = 0; k < 8; k++) { vec3 c = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1), g = h3(i + c, n) * 2. - 1.; vec3 m = mix(1. - w, w, c); s += dot(g, f - c) * m.x * m.y * m.z; } return s; }
  float cell(vec3 p, float n) { vec3 i = floor(p), f = p - i; float d = 1.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 c = vec3(x, y, z), q = c + h3(i + c, n) - f; d = min(d, dot(q, q)); } return 1. - sqrt(d); }
  void main() { vec2 t = floor(u * ${SIDE}.), xy = (fract(u * ${SIDE}.) * ${CELL}. - 1.5) / ${N}.; vec3 p = fract(vec3(xy, (t.y * ${SIDE}. + t.x) / ${N}.) + 1.);
    float a = 0., k = .55, n = 4.; for (int i = 0; i < 4; i++) { a += grad(p * n, n) * k; n *= 2.; k *= .5; } a = clamp(a * 1.1 + .5, 0., 1.);
    float w = cell(p * 4., 4.) * .6 + cell(p * 8., 8.) * .27 + cell(p * 16., 16.) * .13, e = cell(p * 8., 8.) * .55 + cell(p * 16., 16.) * .3 + cell(p * 32., 32.) * .15;
    gl_FragColor = vec4(clamp((a - (w - 1.)) / (2. - w) , 0., 1.), e, a, 1.); }`;
// clouds between BASE and TOP metres over a world that is rounder than ours, so that they sink behind the horizon sooner
const BASE = 1500, TOP = 3300, ROUND = 9e5, WIND = [9, 3.5];
const CLOUD = (steps) => `varying vec2 u; uniform sampler2D uNoise; uniform vec3 uSun, uSunCol, uTop, uLow; uniform vec2 uWind; uniform float uCover, uSeed;
  vec4 block(vec3 p) { p = fract(p); float z = p.z * ${N}., a = floor(z), b = mod(a + 1., ${N}.); vec2 q = (p.xy * ${N}. + 1.5) / ${CELL * SIDE}., s = vec2(1. / ${SIDE}.); return mix(textureLod(uNoise, q + vec2(mod(a, ${SIDE}.), floor(a / ${SIDE}.)) * s, 0.), textureLod(uNoise, q + vec2(mod(b, ${SIDE}.), floor(b / ${SIDE}.)) * s, 0.), z - a); }
  float dense(vec3 p, float h, bool fine) { vec3 q = vec3(p.x + uWind.x, p.y, p.z + uWind.y); float w = block(vec3(q.xz / 15000., uSeed)).z, c = smoothstep(.36, .7, w) * uCover; vec4 b = block(vec3(q.xz / 5200., p.y / 5200. + uSeed)); float shape = b.x * smoothstep(0., .12, h) * smoothstep(1., .35 + .4 * c, h), d = clamp((shape - (1. - c)) / max(.05, c), 0., 1.); if (fine && d > 0.) { float e = block(vec3(q.xz / 1150., p.y / 1150.)).y; d = clamp((d - e * .34 * (1. - d)) / .8, 0., 1.); } return d * (.35 + .65 * h); }
  float high(vec3 p) { return clamp((length(p) - ${ROUND}. - ${BASE}.) / ${TOP - BASE}., 0., 1.); }
  float cut(vec3 v, float r) { float b = ${ROUND}. * v.y; return -b + sqrt(b * b + r * r + 2. * r * ${ROUND}.); }
  void main() { vec2 q = u * 2. - 1.; float r = dot(q, q); if (r > 1.12) { gl_FragColor = vec4(0.); return; } vec3 v = vec3(q.x * 2., 1. - r, q.y * 2.) / (1. + r); if (v.y < .006) { gl_FragColor = vec4(0.); return; }
    vec3 o = vec3(0., ${ROUND}., 0.); float a = cut(v, ${BASE}.), b = cut(v, ${TOP}.), L = min(b - a, ${steps < 30 ? '6000.' : '9000.'}), dt = L / ${steps}., t = a + dt * ${steps < 30 ? '.5' : '1.'} * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), T = 1., m = dot(v, uSun), first = 0.; vec3 sum = vec3(0.);
    float pg = mix(.0796 * (1. - .64) / pow(1.64 - 1.6 * m, 1.5), .0796 * (1. - .09) / pow(1.09 + .6 * m, 1.5), .55);
    for (int i = 0; i < ${steps}; i++) { if (T < .02) break; vec3 p = o + v * t; float h = high(p); vec3 w = vec3(p.x, p.y - ${ROUND}., p.z); float d = dense(w, h, true); if (d > .003) { if (first == 0.) first = t; float s = 0., k = 60.; vec3 x = p; for (int j = 0; j < 4; j++) { x += uSun * k; float hx = high(x); s += dense(vec3(x.x, x.y - ${ROUND}., x.z), hx, false) * k; k *= 1.9; }
        float e = d * .011, tr = exp(-e * dt), l = max(exp(-s * .011), exp(-s * .0026) * .45) * (1. - .7 * exp(-e * 260.)); vec3 c = uSunCol * (pg * 6.6 * l + .03 * exp(-s * .001)) + mix(uLow * .3 + uTop * .35, uTop * 1.3 + uLow * .2, h * .85 + .15); sum += T * c * (1. - tr); T *= tr; } t += dt; }
    float A = 1. - T, haze = 1. - exp(-max(0., first - 3000.) / 30000.); vec3 c = mix(sum, uLow * A, haze); float edge = smoothstep(.006, .045, v.y); gl_FragColor = vec4(c, A) * edge; }`;
const EVEN = `varying vec2 u; uniform vec3 uSun; ${AIR} void main(){ float e = u.y * u.y * 1.5708, a = u.x * 3.14159; gl_FragColor = vec4(airLight(vec3(cos(e) * cos(a), sin(e), cos(e) * sin(a)), uSun), 1.); }`;

export class Heaven {
  // lite: a smaller map, fewer steps and smaller tiles
  constructor(renderer, { lite = false, size = lite ? 512 : 1536, steps = lite ? 22 : 40, tile = lite ? 64 : 128 } = {}) {
    const half = renderer.extensions?.has?.('EXT_color_buffer_float') || renderer.extensions?.has?.('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, map = (w, h, type = half) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    Object.assign(this, { r: renderer, size, tile, side: size / tile, at: 0, now: 0, was: 9, rush: 0, scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), maps: [0, 1, 2].map(() => map(size, size)), when: [0, 0, 0], k: 0, });
    renderer.domElement?.addEventListener?.('webglcontextrestored', () => { this.noisy = false; this.airAt = 9; this.new = undefined; this.at = 0; });
    const make = (f, uniforms) => new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader: f, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
    this.noise = map(CELL * SIDE, CELL * SIDE, THREE.UnsignedByteType); this.air = map(128, 64); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.u = { uNoise: { value: this.noise.texture }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uWind: { value: new THREE.Vector2() }, uCover: { value: 0.62 }, uSeed: { value: 0.37 } };
    this.mNoise = make(NOISE, {}); this.mCloud = make(CLOUD(steps), this.u); this.mAir = make(EVEN, { uSun: { value: new THREE.Vector3(0, 1, 0) } });
    // what the dome looks up: the two newest maps and when they were made
    this.look = { uAir: { value: this.air.texture }, uC0: { value: this.maps[0].texture }, uC1: { value: this.maps[0].texture }, uDrift: { value: new THREE.Vector4() }, uMix: { value: 0 }, uFray: { value: this.noise.texture } };
  }
  draw(m, rt, x = 0, y = 0, w = rt.width, h = rt.height) { const r = this.r, was = r.getRenderTarget(), auto = r.autoClear; this.quad.material = m; rt.scissorTest = w < rt.width; rt.scissor.set(x, y, w, h); r.autoClear = false; r.setRenderTarget(rt); r.render(this.scene, this.cam); r.setRenderTarget(was); r.autoClear = auto; }
  // light: where the light of the clouds comes from and its colour. sunEl: how high the sun really is, also below the horizon. t: seconds
  update(t, light, col, top, low, sunEl, cover) {
    if (!this.noisy) { this.draw(this.mNoise, this.noise); this.noisy = true; this.mNoise.dispose(); }
    if (Math.abs(sunEl - (this.airAt ?? 9)) > 0.002) { this.airAt = sunEl; this.mAir.uniforms.uSun.value.set(Math.cos(sunEl), Math.sin(sunEl), 0); this.draw(this.mAir, this.air); }
    // the first map is painted at once, behind the loading screen. When the hour jumps, a few tiles more a picture; in the ordinary run one, so the whole sky takes a second or two
    const all = this.side * this.side, first = this.new === undefined || Math.abs(sunEl - this.was) > 0.35; /* another time of day altogether: everything at once, or white clouds of noon would hang in the night */ if (first) this.at = this.rush = 0; if (!first && (Math.abs(sunEl - this.was) > 0.06 || Math.abs(t - this.now) > 30)) { this.at = 0; this.rush = 2; } this.now = t;
    let n = first ? all : this.rush ? 6 : 1; while (n-- > 0) {
      if (this.at === 0) { const u = this.u; u.uSun.value.copy(light); u.uSunCol.value.copy(col); u.uTop.value.copy(top); u.uLow.value.copy(low); u.uCover.value = cover; u.uWind.value.set(t * WIND[0], t * WIND[1]); this.when[this.k] = t; this.was = sunEl; }
      const i = this.at % this.side, j = Math.floor(this.at / this.side), w = this.tile; this.draw(this.mCloud, this.maps[this.k], i * w, j * w, w, w);
      if (++this.at === all) { this.at = 0; const cut = first || this.rush > 0; this.old = cut ? this.k : this.new; this.new = this.k; this.k = (this.k + 1) % 3; this.done = t; this.took = Math.max(0.5, t - this.when[this.new]); if (this.rush) this.rush--; }
    }
    const L = this.look; L.uC0.value = this.maps[this.old].texture; L.uC1.value = this.maps[this.new].texture; L.uMix.value = Math.min(1, (t - this.done) / this.took); const d = (k) => (t - this.when[k]) / BASE; L.uDrift.value.set(d(this.old) * WIND[0], d(this.old) * WIND[1], d(this.new) * WIND[0], d(this.new) * WIND[1]);
  }
  dispose() { for (const m of [...this.maps, this.noise, this.air]) m.dispose(); for (const m of [this.mCloud, this.mAir]) m.dispose(); this.quad.geometry.dispose(); }
}
// for the shader of the dome: air(v, sun) and clouds(v)
export const LOOK = `uniform sampler2D uAir, uC0, uC1, uFray; uniform vec4 uDrift; uniform float uMix;
  vec3 airAt(vec3 v, vec3 s) { float e = asin(clamp(v.y, 0., 1.)), a = acos(clamp(dot(normalize(v.xz + 1e-5), normalize(s.xz + 1e-5)), -1., 1.)); return texture2D(uAir, vec2(a / 3.14159, sqrt(e / 1.5708)) * vec2(127. / 128., 63. / 64.) + vec2(.5 / 128., .5 / 64.)).rgb; }
  vec4 cloudIn(sampler2D m, vec3 v, vec2 d) { v = normalize(vec3(v.xz / v.y + d, 1.)).xzy; return texture2D(m, v.xz / (1. + v.y) * .5 + .5); }
  vec4 clouds(vec3 v) { if (v.y < .006) return vec4(0.); vec4 c = mix(cloudIn(uC0, v, uDrift.xy), cloudIn(uC1, v, uDrift.zw), uMix); if (c.a < .004) return vec4(0.);
    // the map is too coarse for the thin edges, so they are frayed here with the same noise
    vec2 p = (v.xz / max(v.y, .03) * 1.5 + uDrift.zw * 1.5) * vec2(.9); float e = texture2D(uFray, fract(p * .55) * ${(64/528).toFixed(6)} + ${(1.5/528).toFixed(6)}).y * .6 + texture2D(uFray, fract(p * 1.7) * ${(64/528).toFixed(6)} + ${(1.5/528).toFixed(6)}).y * .4;
    float a = clamp(c.a - (1. - c.a) * smoothstep(.25, .75, e) * .75 * smoothstep(.02, .12, v.y), 0., 1.); a = a * a * (3. - 2. * a) * .5 + a * .5; return vec4(c.rgb / c.a * (1.06 - .16 * e), 1.) * a; }`;
