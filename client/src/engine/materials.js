// All surfaces. Photo-based textures are CC0 (Poly Haven), the rest were made for this project: see ASSETS.md.
import * as THREE from 'three';
import { Pictures } from './load.js';

// A lamp that is out of reach or switched off is skipped, in every material: most of the picture is not lit by any of them
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(/(getPointLightInfo|getSpotLightInfo)\(([^;]*);([\s\S]*?)RE_Direct\(/g, '$1($2;$3if ( directLight.visible ) RE_Direct(');
const T = '/assets/tex/';
// name: [file, metres per repeat, options]
const SURF = {
  floor_oak: [2], floor_walnut: [2], floor_oak_herringbone: [1.6], floor_tile: [1.6], floor_terrazzo: [2], floor_stone: [2.4], floor_concrete: [3], floor_carpet_wool: [1],
  wall_brick_red: [1.5], wall_brick_white: [1.6], wall_concrete: [4], wall_plaster_white: [3, { flat: true }], wall_plaster_clay: [3], wall_stone: [3], wall_oak: [1.6], wall_walnut: [1.6], timber_grey_oak: [1.6],
  fabric_linen: [0.6], fabric_cloth: [0.6, { noRough: true, rough: 0.95, normal: 'fabric_linen_n' }], wall_clay: [3, { noRough: true, rough: 0.95, normal: 'wall_plaster_clay_n' }], timber_planks: [1.6, { noRough: true, rough: 0.85 }], fabric_velvet: [0.6], fabric_leather: [0.8], fabric_boucle: [0.5],
  asphalt: [5, { noRough: true, rough: 0.95, n: 0.7 }], road: [6, { noRough: true, rough: 0.96, normal: 'asphalt_n', n: 0.35 }],
  pave_bond: [3.2, { noRough: true, rough: 0.9, n: 0.8 }], pave_slab: [3.6, { noRough: true, rough: 0.82, n: 0.7 }], pave_sett: [2.4, { noRough: true, rough: 0.88 }], wall_brick_dark: [1.5, { noRough: true, rough: 0.92 }], paving: [2.4, { noRough: true, rough: 0.88 }], sand: [4, { file: 'wall_plaster_white', noRough: true, rough: 1, normal: 'wall_plaster_clay_n', n: 1 }], grass: [5, { noRough: true, rough: 1, n: 0.7 }],
  floor_slab: [2, { file: 'pave_slab', flat: true, noRough: true, rough: 0.32 }],
  siding: [1.5, { noRough: true, rough: 0.8, n: 1.1 }], shingle: [2, { noRough: true, rough: 0.95, n: 0.8 }], ashlar: [2.4, { noRough: true, rough: 0.88, n: 0.8 }],
  roof_clay: [2.4, { noRough: true, rough: 0.85, normal: 'roof_n' }], roof_slate: [2.4, { noRough: true, rough: 0.7, normal: 'roof_n' }], bark: [1, { noRough: true, rough: 1 }],
};
// lamps shine in their own colour: a blue lamp is blue at night too
const own = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;'); }, tinted = (m) => { m.onBeforeCompile = own; return m; };
export class Materials {
  constructor({ loader = new Pictures(), aniso = 8, base = '', plain = false } = {}) { this.plain = plain; // plain: without bumps and shine maps, for slow computers
    this.left = 0; this.loader = loader; this.aniso = aniso; this.base = base; this.m = new Map(); this.tex = new Map(); this.night = 0; this.pending = []; this.sky = { night: { value: 0 }, day: { value: 1 } }; }
  texture(file, size, srgb) {
    const k = `${file}|${size}`; if (this.tex.has(k)) return this.tex.get(k);
    let done; this.left++; this.pending.push(new Promise((r) => { done = () => { this.left--; r(); }; }));
    const t = this.loader.load(this.base + T + file, done, undefined, done); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.anisotropy = this.aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; this.tex.set(k, t); return t;
  }
  // one of the big pictures with many fields; smaller for phones
  picture(name) { const k = `${name}|${this.plain}`; let t = this.tex.get(k); if (t) return t; let done; this.left++; this.pending.push(new Promise((r) => { done = () => { this.left--; r(); }; })); t = this.loader.load(`${this.base}${T}${name}${this.plain ? '_s' : ''}.webp`, done, undefined, done); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.tex.set(k, t); return t; }
  dead(name) { const k = `${name}_off`; if (!this.m.has(k)) { if (name === 'win' || name === 'shop') { const o = { night: { value: 0 }, day: this.sky.day, off: true }; this.m.set(k, name === 'win' ? windows(o) : shops(o, this)); return this.m.get(k); } const m = this.get(name).clone(); m.emissiveIntensity = 0; this.m.set(k, m); } return this.m.get(k); }
  ready() { return Promise.all(this.pending); }
  waiting() { return this.left > 0; }
  all() { return [...Object.keys(SURF), 'paint', 'gloss', 'glassy', 'line', 'metal', 'glass', 'glassLit', 'ceil', 'lining', 'daylight', 'shade', 'win', 'shop', 'pane', 'letters', 'plates', 'bright', 'decal', 'mural', 'poster', 'bulbs', 'glow', 'slab', 'lampOn', 'pool', 'screen', 'water', 'ceramic', ...Object.keys(FACADES)]; }
  get(name) { if (!this.m.has(name)) this.m.set(name, this.make(name)); return this.m.get(name); }
  make(name) {
    if (FACADES[name]) return facade(FACADES[name], this);
    const S = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
    if (SURF[name]) { const [size, o = {}] = SURF[name]; const m = S({ map: this.texture(`${o.file || name}_c.webp`, size, true), normalMap: o.flat || this.plain ? null : this.texture(`${o.normal || `${name}_n`}.webp`, size), roughness: o.rough ?? 1, metalness: 0 }); if (!o.noRough && !this.plain) m.roughnessMap = this.texture(`${name}_r.webp`, size); m.normalScale.setScalar(o.n ?? 1); return m; }
    switch (name) {
      case 'paint': return S({ roughness: 0.55 });
      case 'gloss': return S({ roughness: 0.18, metalness: 0.05 });
      case 'glassy': return S({ roughness: 0.05, metalness: 0.1 });
      case 'line': return S({ roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      case 'metal': return S({ roughness: 0.4, metalness: 0.75 });
      case 'glass': return S({ color: 0x9db4c2, roughness: 0.06, metalness: 0.85, envMapIntensity: 1.25 });
      case 'glassLit': return S({ color: 0x9db4c2, roughness: 0.08, metalness: 0.8, emissive: 0xffc98a, emissiveIntensity: 0, envMapIntensity: 1.2 });
      // the inside of public buildings: bright by lamp light, dark when the power is out
      case 'ceil': return tinted(S({ map: this.texture('ceiling_c.webp', 1.2, true), roughness: 1, emissive: 0xffffff, emissiveMap: this.texture('ceiling_c.webp', 1.2, true), emissiveIntensity: 0.5 }));
      case 'lining': return S({ map: this.texture('wall_plaster_white_c.webp', 3, true), roughness: 0.95, emissive: 0xfff6ea, emissiveIntensity: 0.13 });
      case 'daylight': { const n = 64, a = new Uint8Array(n * 4), C = (h) => new THREE.Color(h).convertLinearToSRGB(), mix = [[0, '#6f8a52'], [0.3, '#8da568'], [0.36, '#dfe8ea'], [0.6, '#c3dcf0'], [1, '#8dbce6']]; for (let i = 0; i < n; i++) { const t = i / (n - 1); let k = 0; while (mix[k + 1][0] < t) k++; const c = C(mix[k][1]).lerp(C(mix[k + 1][1]), (t - mix[k][0]) / (mix[k + 1][0] - mix[k][0])); a.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4); } const t = new THREE.DataTexture(a, 1, n); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const m = new THREE.MeshBasicMaterial({ map: t }); m.color.setScalar(0.06 + this.sky.day.value * 0.95); return m; }
      case 'shade': { const n = 32, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a[i * 4 + 3] = Math.round(150 * (i / (n - 1)) ** 2.2); const t = new THREE.DataTexture(a, 1, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); }
      case 'win': return windows(this.sky);
      case 'shop': return shops(this.sky, this);
      case 'pane': return new THREE.MeshStandardMaterial({ color: 0xbfd6de, roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false });
      case 'letters': { letters(' '); return ownLight(new THREE.MeshStandardMaterial({ map: sheet.tex, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.6, emissive: 0xffffff, emissiveMap: sheet.tex, emissiveIntensity: 0.06, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); }
      // cracks, covers, stains and leaves on the ground, see decals.js
      case 'decal': return new THREE.MeshStandardMaterial({ map: this.picture('decals'), vertexColors: true, transparent: true, depthWrite: false, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      // lamps that run around the front of a cinema: every fourth is dark, and the dark ones move, see evening.js
      case 'bulbs': { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255, 255, 255, 255, 255, 235, 235, 235, 255, 40, 34, 26, 255]), 4, 1); t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; const m = new THREE.MeshBasicMaterial({ map: t, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.color.setScalar(0.85 + (this.night || 0) * 1.9); return m; }
      // paintings and posters, see murals.js. A poster is lit from behind when it is dark
      case 'mural': case 'poster': { const t = this.picture('murals'), on = name === 'poster'; return S({ map: t, transparent: !on, depthWrite: on, roughness: on ? 0.35 : 0.92, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: on ? 0.05 + (this.night || 0) * 0.85 : (this.night || 0) * 0.07, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -1.5 }); }
      case 'plates': { letters(' ', { small: true }); return ownLight(new THREE.MeshStandardMaterial({ map: small.tex, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.6, emissive: 0xffffff, emissiveMap: small.tex, emissiveIntensity: 0.06, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); }
      // letters that shine: neon and lit signs
      case 'bright': { letters(' '); const m = new THREE.MeshBasicMaterial({ map: sheet.tex, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.color.setScalar(0.9 + (this.night || 0) * 1.6); return m; }
      case 'glow': return tinted(S({ emissive: 0xffe2b0, emissiveIntensity: 0.2, roughness: 0.5 }));
      case 'slab': { const m = S({ normalMap: this.texture('floor_concrete_n.webp', 3), roughnessMap: this.texture('floor_concrete_r.webp', 3), roughness: 1 }); return m; }
      // the light that a street lamp throws on the ground; costs no real lamp
      case 'pool': { const n = 64, a = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - 31.5, y - 31.5) / 31.5, v = Math.max(0, 1 - d) ** 1.7 * 255; a.set([v, v, v, 255], (y * n + x) * 4); } const t = new THREE.DataTexture(a, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const m = new THREE.MeshBasicMaterial({ map: t, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); m.color.setScalar(this.night || 0); m.visible = (this.night || 0) > 0.02; return m; }
      case 'lampOn': return tinted(S({ emissive: 0xfff4e0, emissiveIntensity: 0.9, roughness: 0.6 }));
      case 'screen': return S({ color: 0x0b0e14, roughness: 0.15, emissive: 0x2c5a8c, emissiveIntensity: 0.5 });
      case 'water': return new THREE.MeshStandardMaterial({ color: 0x2f8fa8, roughness: 0.05, metalness: 0.25, transparent: true, opacity: 0.86 });
      case 'ceramic': return S({ color: 0xf6f6f4, roughness: 0.12 });
      default: throw new Error(`No material called ${name}`);
    }
  }
  setNight(n) { this.night = n; this.sky.night.value = n; this.sky.day.value = 1 - n * 0.94; const w = this.m.get('daylight'); if (w) w.color.setScalar(0.06 + this.sky.day.value * 0.95); const a = this.m.get('glassLit'); if (a) a.emissiveIntensity = n * 1.15; for (const [e, d, f] of [['mural', 0, 0.07], ['poster', 0.05, 0.85]]) { const m = this.m.get(e); if (m) m.emissiveIntensity = d + n * f; } const q = this.m.get('letters'); if (q) q.emissiveIntensity = 0.06 + n * 0.5; const br = this.m.get('bright'); if (br) br.color.setScalar(0.9 + n * 1.6); const bu = this.m.get('bulbs'); if (bu) bu.color.setScalar(0.85 + n * 1.9); const pl = this.m.get('plates'); if (pl) pl.emissiveIntensity = 0.06 + n * 0.35; const g = this.m.get('glow'); if (g) g.emissiveIntensity = 0.15 + n * 2.2; const o = this.m.get('pool'); if (o) { o.color.setScalar(n * 0.36); o.visible = n > 0.02; } const l = this.m.get('lampOn'); if (l) l.emissiveIntensity = 0.9 + n * 3; }
}
const ROOM = `float rnd1(vec2 p) { p = mod(p, 197.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.8545); }
      vec3 roomBehind(vec2 at, vec2 pane, float mirror, out float shut) {
        vec3 n = normalize(vOut), v = normalize(vAt - cameraPosition), t = normalize(cross(vec3(0.0, 1.0, 0.0), n));
        vec3 d = vec3(dot(v, t) / 3.3, v.y / 3.6, max(-dot(v, n), 0.02) / 4.6); vec2 id = floor(at), f = at - id;
        float a = rnd1(id), b = rnd1(id + 31.7), c = rnd1(id + 77.1);
        vec3 reach = vec3((d.x > 0.0 ? 1.0 - f.x : -f.x) / (abs(d.x) < 1e-4 ? 1e-4 * (d.x > 0.0 ? 1.0 : -1.0) : d.x), (d.y > 0.0 ? 1.0 - f.y : -f.y) / (abs(d.y) < 1e-4 ? 1e-4 * (d.y > 0.0 ? 1.0 : -1.0) : d.y), 1.0 / d.z);
        float k = min(reach.x, min(reach.y, reach.z)); vec3 q = vec3(f, 0.0) + d * k;
        vec3 wall = mix(mix(vec3(0.80, 0.74, 0.64), vec3(0.62, 0.70, 0.74), step(0.4, a)), vec3(0.78, 0.60, 0.48), step(0.8, a)), hit = wall;
        if (k == reach.y) { hit = d.y > 0.0 ? vec3(0.9) + step(abs(q.x - 0.5), 0.16) * step(abs(fract(q.z * 2.0) - 0.5), 0.2) * vec3(0.8, 0.75, 0.6) : mix(vec3(0.36, 0.25, 0.17), vec3(0.42, 0.43, 0.45), step(0.5, b)); }
        else if (k == reach.z) { float s = step(0.16, abs(q.x - 0.25 - b * 0.4)); hit = wall * 0.92; if (q.y < 0.34 && s < 0.5) hit = mix(vec3(0.30, 0.20, 0.13), vec3(0.25, 0.32, 0.38), step(0.5, c)); if (q.y > 0.46 && q.y < 0.72 && abs(q.x - 0.62 + c * 0.3) < 0.13) hit = mix(vec3(0.75, 0.35, 0.2), vec3(0.2, 0.4, 0.45), a); }
        else { hit = wall * 0.8; if (q.y < 0.55 && abs(q.z - 0.6) < 0.2 * step(0.45, c)) hit = vec3(0.34, 0.24, 0.16); }
        hit *= 1.0 - 0.55 * min(q.z, 1.0) * uDay; hit *= 0.75 + 0.25 * smoothstep(0.0, 0.12, q.y);
        shut = 0.0;
        if (mirror < 0.5) { float w = 0.10 + 0.16 * b, fold = 0.82 + 0.18 * sin(pane.x * 70.0); vec3 cloth = mix(mix(vec3(0.92, 0.90, 0.84), vec3(0.62, 0.66, 0.62), step(0.55, c)), vec3(0.72, 0.42, 0.30), step(0.85, c)); if (c > 0.25 && (pane.x < w || pane.x > 1.0 - w)) { hit = cloth * fold; shut = 1.0; } else if (a > 0.72 && pane.y > 0.35 + b * 0.5) { hit = vec3(0.86, 0.84, 0.78) * (0.8 + 0.2 * step(0.35, fract(pane.y * 16.0))); shut = 1.0; } }
        else if (a > 0.6 && pane.y > 0.3 + b * 0.6) { hit = mix(hit, vec3(0.80, 0.81, 0.80) * (0.8 + 0.2 * step(0.4, fract(pane.y * 22.0))), 0.8); shut = 0.8; }
        float on = step(b, 0.46) * uNight; vec3 bulb = mix(vec3(1.0, 0.74, 0.44), vec3(0.95, 0.95, 0.9), step(0.5, mirror) * 0.6);
        return hit * (uDay * mix(0.30, 0.55, shut) + 0.012) + hit * bulb * on * mix(1.25, 0.6, shut);
      }`;
/* Whole walls of windows in one flat piece. uv counts window axes and floors, the vertex colour tints the wall, and the shader works out
   the rest: how deep the glass lies in the wall, its frame and bars, sills, lintels, stains, and the room behind it.
   map, size: the wall's picture and its metres. bay, floor: metres of one window axis and one storey. win: [left, bottom, right, top] of the window in the axis (0 to 1)
   deep: metres the glass lies back. bars, rails: how many bars up and across. fr: frame. sill, head: colour or null. mirror: 1 office glass. metal: the wall is panels */
export const FACADES = {
  f_brick: { map: 'wall_brick_red', size: 1.5, bay: 2.6, floor: 3.2, win: [0.28, 0.26, 0.72, 0.8], deep: 0.2, bars: 0, rails: 1, fr: '#ece8dd', sill: '#d8d0bf', head: '#cfc5b2', mirror: 0 },
  f_tan: { map: 'wall_brick_white', size: 1.6, bay: 2.8, floor: 3.2, win: [0.2, 0.26, 0.8, 0.8], deep: 0.2, bars: 1, rails: 1, fr: '#3a4048', sill: '#d8d0bf', head: null, mirror: 0 },
  f_loft: { map: 'wall_brick_dark', size: 1.5, bay: 3.9, floor: 4, win: [0.12, 0.2, 0.88, 0.84], deep: 0.24, bars: 3, rails: 3, fr: '#23282c', sill: '#b9b1a2', head: '#a59c8c', mirror: 0.6 },
  f_stone: { map: 'ashlar', size: 2.4, bay: 2.9, floor: 3.6, win: [0.24, 0.22, 0.76, 0.82], deep: 0.32, bars: 0, rails: 1, fr: '#4a4236', sill: '#e2dbcb', head: null, mirror: 1 },
  f_brown: { map: 'ashlar', size: 2.4, bay: 2.3, floor: 3.4, win: [0.25, 0.22, 0.75, 0.82], deep: 0.24, bars: 0, rails: 1, fr: '#2a2320', sill: '#8a6450', head: '#8f6a55', mirror: 0 },
  f_precast: { map: 'wall_concrete', size: 4, bay: 1.9, floor: 3.7, win: [0.17, 0.26, 0.83, 0.86], deep: 0.42, bars: 0, rails: 0, fr: '#2d3338', sill: null, head: null, mirror: 1 },
  f_ribbon: { map: 'wall_concrete', size: 4, bay: 1.6, floor: 3.7, win: [0, 0.3, 1, 0.84], deep: 0.16, bars: 0, rails: 0, fr: '#33393e', sill: '#c9c6be', head: null, mirror: 1, mull: 1 },
  f_glass: { map: null, size: 1, bay: 1.5, floor: 3.9, win: [0, 0.2, 1, 1], deep: 0.03, bars: 0, rails: 0, fr: '#7d878d', sill: null, head: null, mirror: 1, mull: 1, metal: 1 },
  f_bronze: { map: null, size: 1, bay: 1.5, floor: 3.9, win: [0.07, 0.24, 0.93, 1], deep: 0.1, bars: 0, rails: 0, fr: '#2b2521', sill: null, head: null, mirror: 1, metal: 1 },
  f_stucco: { map: 'wall_plaster_white', size: 3, bay: 3.2, floor: 3.1, win: [0.2, 0.28, 0.8, 0.82], deep: 0.18, bars: 1, rails: 0, fr: '#f4f2ec', sill: '#ffffff', head: null, mirror: 0 },
  f_motel: { map: 'wall_plaster_white', size: 3, bay: 4.2, floor: 2.9, win: [0.46, 0.3, 0.9, 0.8], deep: 0.08, bars: 1, rails: 0, fr: '#dfe3e4', sill: '#e8e4da', head: null, mirror: 0 },
};
function facade(f, mats) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9, metalness: 0 }), v = (h) => { const c = new THREE.Color(h || '#000'); return { value: new THREE.Vector4(c.r, c.g, c.b, h ? 1 : 0) }; }, blank = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; };
  const own = { tWall: { value: f.map ? mats.texture(`${f.map}_c.webp`, f.size, true) : blank() }, uUnit: { value: new THREE.Vector4(f.bay, f.floor, f.deep, f.size) }, uWin: { value: new THREE.Vector4(...f.win) }, uGrid: { value: new THREE.Vector4(f.bars, f.rails, f.mirror, f.mull ? 1 : 0) }, uFr: v(f.fr), uSill: v(f.sill), uHead: v(f.head), uMetal: { value: f.metal || 0 }, uNight: mats.sky.night, uDay: mats.sky.day };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv; varying vec2 vRoom; varying vec3 vAt, vOut;'.replace('attribute vec2 uv; ', '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = uv; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vOut = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vRoom; varying vec3 vAt, vOut; uniform float uNight, uDay, uMetal; uniform sampler2D tWall; uniform vec4 uUnit, uWin, uGrid, uFr, uSill, uHead;
      ${ROOM}
      vec3 fGlow; float fGlass, fRough;
      bool within(vec2 p) { return p.x > uWin.x && p.x < uWin.z && p.y > uWin.y && p.y < uWin.w; }`)
      .replace('#include <color_fragment>', `
      { vec3 n = normalize(vOut), v = normalize(vAt - cameraPosition), t = normalize(cross(vec3(0.0, 1.0, 0.0), n)); vec2 f = fract(vRoom), id = floor(vRoom), unit = uUnit.xy;
        vec2 wide = fwidth(vRoom); float blur = smoothstep(0.22, 0.6, max(wide.x, wide.y)); fGlow = vec3(0.0); fGlass = 0.0; fRough = uMetal > 0.5 ? 0.35 : 0.92;
        float along = dot(vAt, t), a = rnd1(id + 3.3); vec3 pic = texture2D(tWall, vec2(along, vAt.y) / uUnit.w).rgb; vec3 wall = pic * vColor.rgb; wall *= 0.94 + 0.12 * rnd1(floor(vec2(along * 0.11, vAt.y * 0.07)));
        vec2 e = vec2((f.x - 0.5) * unit.x, (f.y - uWin.y) * unit.y); float half_ = (uWin.z - uWin.x) * 0.5 * unit.x;
        if (uSill.a > 0.5) { float under = step(abs(e.x), half_ + 0.12) * step(-0.14, e.y) * step(e.y, 0.0); wall = mix(wall, uSill.rgb * (0.75 + 0.35 * smoothstep(-0.14, 0.0, e.y)), under); wall *= 1.0 - 0.45 * step(abs(e.x), half_ + 0.12) * step(-0.2, e.y) * step(e.y, -0.14); wall *= 1.0 - 0.16 * smoothstep(-0.95, -0.14, e.y) * step(e.y, -0.14) * smoothstep(half_ + 0.05, half_ - 0.12, abs(e.x)) * (0.5 + a); }
        if (uHead.a > 0.5) { float h = (f.y - uWin.w) * unit.y; wall = mix(wall, uHead.rgb * (0.86 + 0.2 * rnd1(floor(vec2(e.x * 5.0, 1.0)))), step(abs(e.x), half_ + 0.14) * step(0.0, h) * step(h, 0.24)); }
        vec3 c = wall; float lit = step(rnd1(id + 31.7), 0.46);
        vec3 far = mix(wall, vec3(0.10, 0.125, 0.15) + 0.12 * uGrid.z, (uWin.z - uWin.x) * (uWin.w - uWin.y));
        if (within(f)) { vec2 slip = vec2(dot(v, t) / unit.x, v.y / unit.y) / max(-dot(v, n), 0.06) * uUnit.z, q = f + slip;
          if (!within(q)) { c = wall * (q.y > uWin.w ? 0.34 : 0.62); if (q.y < uWin.y) c = (uSill.a > 0.5 ? uSill.rgb : wall) * 0.86; }
          else { vec2 lo = (q - uWin.xy) * unit, hi = (uWin.zw - q) * unit; float ft = uMetal > 0.5 ? 0.035 : 0.055; vec2 size = lo + hi; float bar = min(min(lo.x, hi.x), min(lo.y, hi.y)); if (uGrid.w > 0.5) bar = min(lo.x, hi.x);
            if (uGrid.x > 0.5) bar = min(bar, abs(fract(lo.x / size.x * (uGrid.x + 1.0) + 0.5) - 0.5) * size.x / (uGrid.x + 1.0) + ft * 0.4); if (uGrid.y > 0.5) bar = min(bar, abs(fract(lo.y / size.y * (uGrid.y + 1.0) + 0.5) - 0.5) * size.y / (uGrid.y + 1.0) + ft * 0.35);
            if (bar < ft) c = uFr.rgb * (0.7 + 0.3 * smoothstep(0.0, 0.3, hi.y)); else { float shut, graze = pow(1.0 - abs(dot(n, v)), 4.0); vec2 pane = lo / size; fGlow = roomBehind(id + q, pane, uGrid.z, shut) * (1.0 - 0.75 * graze) * mix(1.0, 0.62, uGrid.z) * (0.55 + 0.45 * smoothstep(0.0, 0.5, hi.y)); fGlass = 1.0; c = vec3(0.004); fRough = 0.06 + 0.05 * a; } } }
        else if (uMetal > 0.5) { float g = min(f.x, 1.0 - f.x) * unit.x; c = vColor.rgb * (g < 0.03 ? 0.6 : 1.0); }
        if (blur > 0.0) { c = mix(c, far, blur); fGlow = mix(fGlow, vec3(0.9, 0.62, 0.34) * lit * uNight * 0.28 * (uWin.z - uWin.x), blur); fGlass *= 1.0 - 0.75 * blur; fRough = mix(fRough, 0.45, blur); }
        diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uMetal * 0.25 * (1.0 - fGlass);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += fGlow;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif (fGlass > 0.02) material.specularColor = mix(material.specularColor, mix(vec3(0.11, 0.13, 0.15), vec3(0.32, 0.38, 0.42), uGrid.z), fGlass);');
  }; m.customProgramCacheKey = () => 'facade'; return m;
}
// Windows with a room behind them. No rooms are built: the shader works out where the line of sight would hit the walls, floor and ceiling of a small room.
// uv counts rooms (whole numbers are the walls between them). The vertex colour holds the place inside the window (r, g) and how much the glass mirrors (b).
function windows(sky) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.07, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = sky.night; s.uniforms.uDay = sky.day;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoom; varying vec3 vAt, vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = uv; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vOut = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vRoom; varying vec3 vAt, vOut; uniform float uNight, uDay;
      ${ROOM}`).replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', 'float shut; vec3 behind = roomBehind(vRoom, vColor.rg, vColor.b, shut); float grazing = pow(1.0 - abs(dot(normalize(vOut), normalize(cameraPosition - vAt))), 4.0); totalEmissiveRadiance += behind * (1.0 - 0.75 * grazing) * mix(1.0, 0.62, step(0.5, vColor.b));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.diffuseColor = vec3(0.004); material.specularColor = mix(vec3(0.11, 0.13, 0.15), vec3(0.30, 0.36, 0.40), step(0.5, vColor.b));');
  };
  m.customProgramCacheKey = () => 'win'; return m;
}
/* Shop windows with the shop behind them: tests/visual/shopwindows.js photographs twelve kinds of shops, each as a room and as the things on show. The shader
   follows the line of sight into the room: first the show behind the glass, then more things in the middle, then walls, floor and ceiling.
   uv: metres across the shop and above its floor. Vertex colour: kind of shop / 12, width / 32, height / 8 */
export const SHOP_KINDS = ['cafe', 'grocer', 'clothes', 'books', 'tech', 'florist', 'salon', 'hardware', 'gold', 'dining', 'lobby', 'office'];
function shops(sky, mats) {
  const t = mats.picture('shops');
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.05, metalness: 0 }); m.onBeforeCompile = (s) => {
    s.uniforms.uNight = sky.night; s.uniforms.uDay = sky.day; s.uniforms.tShops = { value: t }; s.uniforms.uOff = { value: sky.off ? 0.0 : 1.0 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoom; varying vec3 vAt, vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = uv; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vOut = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <color_pars_fragment>', `#include <color_pars_fragment>
      varying vec2 vRoom; varying vec3 vAt, vOut; uniform float uNight, uDay, uOff; uniform sampler2D tShops;
      vec4 scene(float kind, float layer, vec2 at, vec2 dx, vec2 dy) { float i = kind * 2.0 + layer, c = mod(i, 4.0), r = floor(i / 4.0); vec2 q = vec2(fract(at.x) * 0.992 + 0.004, clamp(at.y, 0.004, 0.996)), size = vec2(0.25, 1.0 / 6.0); return textureGrad(tShops, vec2((c + q.x) * size.x, 1.0 - (r + 1.0 - q.y) * size.y), dx * size, dy * size); }
      vec3 shopBehind() {
        vec3 n = normalize(vOut), v = normalize(vAt - cameraPosition), t = normalize(cross(vec3(0.0, 1.0, 0.0), n)); float kind = floor(vColor.r * 12.0), W = vColor.g * 32.0, H = vColor.b * 8.0, D = 4.4, s = max(1.0, H / 3.2), rep = max(1.0, floor(W / (6.4 * s) + 0.5)) / W;
        vec3 d = vec3(dot(v, t), v.y, max(-dot(v, n), 0.03)); vec2 p = vRoom, k2 = vec2(rep, 1.0 / (3.2 * s)); vec2 dx = dFdx(p * k2) * 1.4, dy = dFdy(p * k2) * 1.4;
        float id = floor(dot(floor(vAt.xz / 40.0), vec2(3.0, 7.0))), open = step(0.14, fract(sin(kind * 7.1 + W * 3.7 + H + id) * 43.7)), lamp = uNight * uOff * mix(0.1, 1.0, open);
        vec3 mean = scene(kind, 0.0, vec2(0.5, 0.7), vec2(0.25), vec2(0.25)).rgb; float tx = (d.x > 0.0 ? W - p.x : -p.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ty = (d.y > 0.0 ? H - p.y : -p.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), tz = D / d.z, near = min(tx, min(ty, tz)); vec3 q = vec3(p, 0.0) + d * near, hit;
        float deep = q.z / D;
        if (near == tz) hit = scene(kind, 0.0, q.xy * k2, dx, dy).rgb; else if (near == ty) { if (d.y > 0.0) { float a = step(abs(fract(q.x * 0.45) - 0.5), 0.09) * step(abs(fract(q.z * 0.7) - 0.5), 0.34); hit = mix(vec3(0.72, 0.7, 0.66), vec3(1.5), a); } else hit = mix(mean, vec3(0.4, 0.3, 0.2), 0.55) * (0.62 + 0.06 * step(0.5, fract(q.x * 3.2))); } else hit = mean * 0.85 * (0.8 + 0.2 * step(0.5, fract(q.z * 0.7)));
        hit *= mix(1.0, 0.62, deep * uDay); hit *= 0.7 + 0.3 * smoothstep(0.0, 0.5, q.y);
        { float a = 2.3 / d.z; if (a < near) { vec2 m = p + d.xy * a; vec4 c = scene(kind, 1.0, vec2(-m.x, m.y * 1.12) * k2 + vec2(0.37, 0.0), dx, dy); hit = mix(hit, c.rgb / max(c.a, 0.02) * 0.62, smoothstep(0.35, 0.65, c.a)); } }
        float front = 0.0; { float a = 0.55 / d.z; if (a < min(tx, ty)) { vec2 m = p + d.xy * a; vec4 c = scene(kind, 1.0, m * k2, dx, dy); front = smoothstep(0.35, 0.65, c.a); hit = mix(hit, c.rgb / max(c.a, 0.02), front); } }
        float inside = mix(0.42, 0.95, front) * uDay; vec3 bulb = mix(vec3(1.0, 0.83, 0.6), vec3(0.93, 0.97, 1.0), step(0.5, fract(kind * 0.37 + W))); return hit * (inside * 0.75 + 0.02 + 0.22 * uDay * open * uOff) + hit * bulb * lamp * 1.35;
      }`).replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', 'float grazing = pow(1.0 - abs(dot(normalize(vOut), normalize(cameraPosition - vAt))), 4.0); totalEmissiveRadiance += shopBehind() * (1.0 - 0.7 * grazing);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.diffuseColor = vec3(0.004); material.specularColor = vec3(0.13, 0.15, 0.17);');
  }; m.customProgramCacheKey = () => 'shop'; return m;
}
// all lettering of the streets shares one picture: every text is drawn into it once
const sheet = { map: new Map(), x: 0, y: 0, tex: null, c: null }, LW = 2048, LH = 56, first = new Map(); // first: a long name is drawn once, whatever face is asked for later. The city has more names than would fit otherwise
// lit letters shine in their own colour, dark ones stay dark
function ownLight(m) { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor;'); }; m.customProgramCacheKey = () => 'ownlight'; return m; }
const FONTS = { bold: [700, 45, '"Bricolage Grotesque", Arial, sans-serif'], tall: [700, 52, '"Barlow Condensed", "Arial Narrow", sans-serif', true], fine: ['italic 600', 44, 'Georgia, "Times New Roman", serif'], heavy: [800, 44, '"Bricolage Grotesque", Arial, sans-serif', true] };
export const FACES = Object.keys(FONTS);
// street names have a small picture of their own, because there are hundreds: the oldest line is written over when it is full
const small = { map: new Map(), x: 0, y: 0, tex: null, c: null }, SW = 1024, SH = 40;
const canvas = (o, size) => { o.c = document.createElement('canvas'); o.c.width = o.c.height = size; o.tex = new THREE.CanvasTexture(o.c); o.tex.anisotropy = 4; o.tex.colorSpace = THREE.SRGBColorSpace; const x = o.c.getContext('2d'); x.fillStyle = 'rgba(255,255,255,0.004)'; x.fillRect(0, 0, size, size); };
export function letters(text, { face = 'bold', small: little = false } = {}) {
  if (little) { let l = small.map.get(text); if (l) return l; if (!small.c) canvas(small, SW); const x = small.c.getContext('2d'); x.font = '700 31px "Barlow Condensed", "Arial Narrow", sans-serif'; const w = Math.min(SW, Math.ceil(x.measureText(text).width) + 10); if (small.x + w > SW) { small.x = 0; small.y = small.y + 2 * SH > SW ? 0 : small.y + SH; for (const [k, q] of small.map) if (q.row === small.y) small.map.delete(k); x.clearRect(0, small.y, SW, SH); } x.fillStyle = '#ffffff'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(text, small.x + 5, small.y + SH / 2 + 1); l = { row: small.y, u0: small.x / SW, u1: (small.x + w) / SW, v0: 1 - (small.y + SH) / SW, v1: 1 - small.y / SW, ratio: w / SH }; small.x += w; small.map.set(text, l); small.tex.needsUpdate = true; return l; }
  const key = face === 'bold' ? text : `${face}|${text}`; let l = sheet.map.get(key) || (text.length > 6 && first.get(text.toUpperCase())); if (l) return l; if (!sheet.c) canvas(sheet, LW); const [weight, px, family, caps] = FONTS[face], t = caps ? text.toUpperCase() : text;
  const x = sheet.c.getContext('2d'); x.font = `${weight} ${px}px ${family}`; const w = Math.min(LW, Math.ceil(x.measureText(t).width) + 12); if (sheet.x + w > LW) { sheet.x = 0; sheet.y += LH; } if (sheet.y + LH > LW) return { u0: 1, u1: 1, v0: 0, v1: 0, ratio: 4 }; // full: an empty sign is better than a wrong name
  x.fillStyle = '#ffffff'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(t, sheet.x + 6, sheet.y + LH / 2 + 2); l = { u0: sheet.x / LW, u1: (sheet.x + w) / LW, v0: 1 - (sheet.y + LH) / LW, v1: 1 - sheet.y / LW, ratio: w / LH }; sheet.x += w; sheet.map.set(key, l); if (text.length > 6) first.set(text.toUpperCase(), l); sheet.tex.needsUpdate = true; return l;
}
// words on a wall: a texture drawn once per text
const signs = new Map();
export function signTexture(text, { bg = null, fg = '#ffffff', font = '800 92px "Bricolage Grotesque", Arial, sans-serif' } = {}) {
  const k = `${text}|${bg}|${fg}`; if (signs.has(k)) return signs.get(k);
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.height = 128; x.font = font; c.width = Math.ceil(x.measureText(text).width) + 64; const y = c.getContext('2d');
  if (bg) { y.fillStyle = bg; y.fillRect(0, 0, c.width, 128); } y.font = font; y.fillStyle = fg; y.textBaseline = 'middle'; y.textAlign = 'center'; y.fillText(text, c.width / 2, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const r = { t, ratio: c.width / 128 }; signs.set(k, r); return r;
}
