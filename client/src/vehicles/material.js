// One material draws everything solid on a vehicle, a second one its glass. What a point is made of comes with the point.
import * as THREE from 'three';

export function geometry(d) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 4, true)); g.setAttribute('tone', new THREE.BufferAttribute(d.col, 4, true)); g.setAttribute('surf', new THREE.BufferAttribute(d.surf, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2, true)); g.setIndex(new THREE.BufferAttribute(d.idx, 1)); g.computeBoundingSphere(); return g;
}
const VERT = `
attribute vec4 tone; attribute vec4 surf; uniform float uLights[16]; uniform vec3 uPaint; uniform float uDent[8]; uniform vec2 uHalf; varying vec4 vTone; varying vec3 vSurf; varying vec3 vGlow; varying vec3 vOn;
float rough1(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
vec3 bend(vec3 p, inout vec3 n) {
  vec3 o = vec3(0.0); float bent = 0.0; float r = rough1(floor(p * 5.0 + 0.5));
  for (int i = 0; i < 8; i++) { float k = uDent[i]; if (k > 0.01) { float a = float(i) * 0.785398; vec2 s = vec2(sin(a), cos(a)); float m = max(abs(s.x), abs(s.y)); vec2 c = s / m * uHalf; float d = length(vec3((p.x - c.x) / 0.95, (p.z - c.y) / 0.95, (p.y - 0.62) / 0.75)); float f = max(0.0, 1.0 - d / (0.9 + k * 0.12)); float w = f * f * (3.0 - 2.0 * f) * (0.03 + 0.03 * k * k) * (0.55 + r * 0.9); o -= vec3(s.x, (0.42 - r) * -0.6, s.y) * w; bent = max(bent, w / 0.3); } }
  if (bent > 0.0) n = normalize(n + (vec3(r, rough1(p.zxy * 3.0), rough1(p.yzx)) - 0.5) * bent * 0.9); return p + o;
}
vec3 lin(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }`;
// share: the lamps, paint and dents of another set, for pieces that belong to the same car
export function vehicleMaterials({ color = '#ffffff', map = null, fine = true, share = null, fade = null } = {}) {
  const own = share || { uLights: { value: new Float32Array(16) }, uPaint: { value: new THREE.Color(color) }, uDent: { value: new Float32Array(8) }, uHalf: { value: new THREE.Vector2(0.9, 2) } }; own.uLights.value[0] = 0;
  const base = { color: 0xffffff, envMapIntensity: 1.35 }, solid = fine ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 1, clearcoatRoughness: 0.03, metalness: 1, roughness: 1 }) : new THREE.MeshStandardMaterial({ ...base, metalness: 1, roughness: 1 }), glass = new THREE.MeshStandardMaterial({ ...base, envMapIntensity: 1.6, transparent: true, depthWrite: false, metalness: 0, roughness: 1 });
  for (const [m, clear] of [[solid, false], [glass, true]]) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, own); if (fade) s.uniforms.uFade = fade; if (map) s.uniforms.uArt = { value: map };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}${map && !clear ? '\nvarying vec2 vArt;' : ''}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 bentAt = bend(position, objectNormal);').replace('#include <begin_vertex>', `vec3 transformed = bentAt;\n vTone = vec4(lin(tone.rgb), tone.a); ${clear ? '' : 'vTone.rgb = mix(vTone.rgb, vTone.rgb * uPaint, tone.a);'} vSurf = surf.rgb; vOn = position; ${clear ? '' : 'vTone.rgb *= mix(0.5, 1.0, smoothstep(0.08, 0.72, position.y + normal.y * 0.25));'} vGlow = lin(tone.rgb) * uLights[int(surf.a * 15.9375 + 0.5)];${map && !clear ? ' vArt = uv;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vTone; varying vec3 vSurf; varying vec3 vGlow; varying vec3 vOn; float fleck(vec3 p) { return fract(sin(dot(floor(p), vec3(12.99, 78.23, 37.72))) * 43758.55); }${map && !clear ? ' varying vec2 vArt; uniform sampler2D uArt;' : ''}`).replace('#include <color_fragment>', clear ? 'diffuseColor = vec4(vTone.rgb, vTone.a);' : `diffuseColor.rgb = vTone.rgb; float lacquer = vSurf.z * step(0.01, vTone.a); float close = lacquer * (1.0 - smoothstep(0.9, 3.2, vViewPosition.z)); diffuseColor.rgb *= 1.0 + close * (fleck(vOn * 900.0) - 0.5) * 0.07;${map ? ' vec4 art = vArt.x < 0.004 ? vec4(0.0) : texture2D(uArt, (vArt - 0.00816) / 0.99184); diffuseColor.rgb = mix(diffuseColor.rgb, art.rgb, art.a);' : ''}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;' + (clear || fine ? '' : ' roughnessFactor = mix(roughnessFactor, 0.13, lacquer);')).replace('#include <metalnessmap_fragment>', clear ? 'float metalnessFactor = 0.0;' : `float metalnessFactor = mix(vSurf.y, ${fine ? '0.5' : '0.25'}, lacquer);`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow;');
      // flakes in the paint: each lies a little differently below the smooth lacquer, and the colour is deeper where one looks along it
      if (!clear) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (close > 0.0) { vec3 at = vOn * 900.0; normal = normalize(normal + (vec3(fleck(at), fleck(at.yzx + 7.0), fleck(at.zxy + 19.0)) - 0.5) * 0.09 * close); } diffuseColor.rgb *= mix(1.0, 0.66 + 0.5 * abs(dot(normalize(vViewPosition), normal)), lacquer);');
      // lacquer mirrors the street on every colour. Black paint is never quite black: its flakes throw some light back
      if (!clear) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '').replace('diffuseColor.rgb *= 1.0 + close', 'diffuseColor.rgb += lacquer * vec3(0.0055, 0.0058, 0.0064); diffuseColor.rgb *= 1.0 + close');
      if (!clear && !fine) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `${THREE.ShaderChunk.lights_physical_fragment}\n material.specularColor += 0.05 * lacquer;`);
      if (!clear && fine) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment.replace('material.clearcoat = clearcoat;', 'material.clearcoat = clearcoat * vSurf.z;').replace('vec3( 0.04 );\n\tmaterial.clearcoatF90', 'vec3( 0.075 );\n\tmaterial.clearcoatF90'));
      if (clear) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float shine = clamp(dot(outgoingLight - totalDiffuse, vec3(0.4)), 0.0, 1.0); gl_FragColor = vec4(outgoingLight, max(diffuseColor.a, shine));');
    };
    // the version that is just being replaced goes away grain by grain
    if (fade) { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFade;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < uFade) discard;'); }; }
    m.customProgramCacheKey = () => `car${fade ? 'f' : ''}${clear ? 'g' : 's'}${fine ? 1 : 0}${map ? 1 : 0}`;
  }
  solid.userData.shine = 1.35; glass.userData.shine = 1.6;
  return { solid, glass, own };
}
