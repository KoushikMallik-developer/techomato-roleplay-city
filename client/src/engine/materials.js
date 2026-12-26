// All surfaces. Photo-based textures are CC0 (Poly Haven), the rest were made for this project: see ASSETS.md.
import * as THREE from 'three';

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
  roof_clay: [2.4, { noRough: true, rough: 0.85, normal: 'roof_n' }], roof_slate: [2.4, { noRough: true, rough: 0.7, normal: 'roof_n' }], bark: [1, { noRough: true, rough: 1 }],
};
export class Materials {
  constructor({ loader = new THREE.TextureLoader(), aniso = 8, base = '', plain = false } = {}) { this.plain = plain; // plain: without bumps and shine maps, for slow computers
    this.left = 0; this.loader = loader; this.aniso = aniso; this.base = base; this.m = new Map(); this.tex = new Map(); this.night = 0; this.pending = []; this.sky = { night: { value: 0 }, day: { value: 1 } }; }
  texture(file, size, srgb) {
    const k = `${file}|${size}`; if (this.tex.has(k)) return this.tex.get(k);
    let done; this.left++; this.pending.push(new Promise((r) => { done = () => { this.left--; r(); }; }));
    const t = this.loader.load(this.base + T + file, done, undefined, done); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.anisotropy = this.aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; this.tex.set(k, t); return t;
  }
  dead(name) { const k = `${name}_off`; if (!this.m.has(k)) { if (name === 'win') { this.m.set(k, windows({ night: { value: 0 }, day: this.sky.day })); return this.m.get(k); } const m = this.get(name).clone(); m.emissiveIntensity = 0; this.m.set(k, m); } return this.m.get(k); }
  ready() { return Promise.all(this.pending); }
  waiting() { return this.left > 0; }
  all() { return [...Object.keys(SURF), 'paint', 'gloss', 'glassy', 'line', 'metal', 'glass', 'glassLit', 'ceil', 'lining', 'daylight', 'shade', 'win', 'pane', 'glow', 'slab', 'lampOn', 'screen', 'water', 'ceramic']; }
  get(name) { if (!this.m.has(name)) this.m.set(name, this.make(name)); return this.m.get(name); }
  make(name) {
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
      case 'ceil': return S({ map: this.texture('ceiling_c.webp', 1.2, true), roughness: 1, emissive: 0xffffff, emissiveMap: this.texture('ceiling_c.webp', 1.2, true), emissiveIntensity: 0.5 });
      case 'lining': return S({ map: this.texture('wall_plaster_white_c.webp', 3, true), roughness: 0.95, emissive: 0xfff6ea, emissiveIntensity: 0.13 });
      case 'daylight': { const n = 64, a = new Uint8Array(n * 4), C = (h) => new THREE.Color(h).convertLinearToSRGB(), mix = [[0, '#6f8a52'], [0.3, '#8da568'], [0.36, '#dfe8ea'], [0.6, '#c3dcf0'], [1, '#8dbce6']]; for (let i = 0; i < n; i++) { const t = i / (n - 1); let k = 0; while (mix[k + 1][0] < t) k++; const c = C(mix[k][1]).lerp(C(mix[k + 1][1]), (t - mix[k][0]) / (mix[k + 1][0] - mix[k][0])); a.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4); } const t = new THREE.DataTexture(a, 1, n); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const m = new THREE.MeshBasicMaterial({ map: t }); m.color.setScalar(0.06 + this.sky.day.value * 0.95); return m; }
      case 'shade': { const n = 32, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a[i * 4 + 3] = Math.round(150 * (i / (n - 1)) ** 2.2); const t = new THREE.DataTexture(a, 1, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); }
      case 'win': return windows(this.sky);
      case 'pane': return new THREE.MeshStandardMaterial({ color: 0xbfd6de, roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false });
      case 'glow': return S({ emissive: 0xffe2b0, emissiveIntensity: 0.2, roughness: 0.5 });
      case 'slab': { const m = S({ normalMap: this.texture('floor_concrete_n.webp', 3), roughnessMap: this.texture('floor_concrete_r.webp', 3), roughness: 1 }); return m; }
      case 'lampOn': return S({ emissive: 0xfff4e0, emissiveIntensity: 0.9, roughness: 0.6 });
      case 'screen': return S({ color: 0x0b0e14, roughness: 0.15, emissive: 0x2c5a8c, emissiveIntensity: 0.5 });
      case 'water': return new THREE.MeshStandardMaterial({ color: 0x2f8fa8, roughness: 0.05, metalness: 0.25, transparent: true, opacity: 0.86 });
      case 'ceramic': return S({ color: 0xf6f6f4, roughness: 0.12 });
      default: throw new Error(`No material called ${name}`);
    }
  }
  setNight(n) { this.night = n; this.sky.night.value = n; this.sky.day.value = 1 - n * 0.94; const w = this.m.get('daylight'); if (w) w.color.setScalar(0.06 + this.sky.day.value * 0.95); const a = this.m.get('glassLit'); if (a) a.emissiveIntensity = n * 1.15; const g = this.m.get('glow'); if (g) g.emissiveIntensity = 0.15 + n * 2.4; }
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
      float rnd1(vec2 p) { p = mod(p, 197.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.8545); }
      vec3 roomBehind(vec2 pane, float mirror, out float shut) {
        vec3 n = normalize(vOut), v = normalize(vAt - cameraPosition), t = normalize(cross(vec3(0.0, 1.0, 0.0), n));
        vec3 d = vec3(dot(v, t) / 3.3, v.y / 3.6, max(-dot(v, n), 0.02) / 4.6); vec2 id = floor(vRoom), f = vRoom - id;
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
      }`).replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', 'float shut; vec3 behind = roomBehind(vColor.rg, vColor.b, shut); float grazing = pow(1.0 - abs(dot(normalize(vOut), normalize(cameraPosition - vAt))), 4.0); totalEmissiveRadiance += behind * (1.0 - 0.75 * grazing) * mix(1.0, 0.62, step(0.5, vColor.b));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.diffuseColor = vec3(0.004); material.specularColor = mix(vec3(0.11, 0.13, 0.15), vec3(0.30, 0.36, 0.40), step(0.5, vColor.b));');
  };
  m.customProgramCacheKey = () => 'win'; return m;
}
// words on a wall: a texture drawn once per text
const signs = new Map();
export function signTexture(text, { bg = null, fg = '#ffffff', font = '800 92px "Bricolage Grotesque", Arial, sans-serif' } = {}) {
  const k = `${text}|${bg}|${fg}`; if (signs.has(k)) return signs.get(k);
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.height = 128; x.font = font; c.width = Math.ceil(x.measureText(text).width) + 64; const y = c.getContext('2d');
  if (bg) { y.fillStyle = bg; y.fillRect(0, 0, c.width, 128); } y.font = font; y.fillStyle = fg; y.textBaseline = 'middle'; y.textAlign = 'center'; y.fillText(text, c.width / 2, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const r = { t, ratio: c.width / 128 }; signs.set(k, r); return r;
}
