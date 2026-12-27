// Sun, sky, fog and reflections through the day.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { again } from './grab.js';

const lerp = THREE.MathUtils.lerp, C = (h) => new THREE.Color(h);
// hour: [sky top, horizon, sun colour, sun strength, ambient strength]
const KEYS = [[0, '#060d1f', '#16243f', '#8fabdc', 0.5, 0.5], [5, '#0d1836', '#34405f', '#9db0d6', 0.45, 0.5], [6.4, '#3c5a8c', '#f0a878', '#ffb27a', 1.6, 0.5], [8.5, '#3f78bd', '#c9dcea', '#fff0d8', 3, 0.85], [13, '#2f6cb8', '#bcd6ea', '#fff6ea', 3.5, 1], [16.5, '#3a70b4', '#d8dcd8', '#ffe6bf', 3, 0.85], [18.4, '#456a96', '#f3b98a', '#ffa566', 1.7, 0.55], [19.6, '#15203f', '#54506a', '#9aa6d6', 0.45, 0.45], [24, '#060d1f', '#16243f', '#8fabdc', 0.5, 0.5]];
// the screen colour a light colour ends up as. Fog is mixed in after the film curve, so without this the distance would glow brighter than the sky behind it
const film = (() => { const A = [[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]], B = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]], mul = (m, v) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]); return (c, exposure = 1) => { const v = mul(A, [c.r, c.g, c.b].map((q) => (q * exposure) / 0.6)).map((q) => (q * (q + 0.0245786) - 0.000090537) / (q * (0.983729 * q + 0.432951) + 0.238081)), o = mul(B, v).map((q) => Math.max(0, Math.min(1, q))); return c.setRGB(o[0], o[1], o[2]); }; })();
export class Sky {
  constructor({ scene, renderer, shadow = 2048, base = '', loadHdr }) {
    this.scene = scene; this.renderer = renderer;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = shadow > 0; const c = this.sun.shadow.camera; this.reach = 75; Object.assign(c, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 420 }); this.sun.shadow.mapSize.set(shadow || 512, shadow || 512); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05; scene.add(this.sun, this.sun.target);
    this.fill = new THREE.HemisphereLight(0xcfe2ff, 0x77705f, 0.5); scene.add(this.fill); scene.fog = new THREE.Fog(0xbcd6ea, 140, 620);
    this.u = { top: { value: C('#3f78bd') }, low: { value: C('#c9dcea') }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: C('#fff') }, night: { value: 0 }, time: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `
      varying vec3 d; uniform vec3 top, low, sunDir, sunCol; uniform float night, time;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(low,top,pow(y,.48)); float s=max(dot(v,sunDir),0.);
        c+=sunCol*(pow(s,900.)*6.+pow(s,24.)*.16)*(1.-night*.6);
        if(v.y>.02){ vec2 p=v.xz/(v.y+.12)*1.5+time*.004; float k=smoothstep(.5,.82,fbm(p))*smoothstep(.02,.22,v.y); vec3 cl=mix(mix(low,vec3(1.),.65),low*.62,smoothstep(.55,.95,fbm(p*1.3+3.))); c=mix(c,cl*mix(1.,.1,night),k*mix(.85,.5,night)); }
        if(night>.2){ vec2 g=v.xz/(abs(v.y)+.3)*190., q=floor(g), o=vec2(h(q+3.1),h(q+7.7))*.5+.25; float st=step(.9972,h(q))*smoothstep(.05,.3,v.y)*(1.-smoothstep(.04,.2+.12*h(q+1.3),length(g-q-o))); c+=st*night*.8; }
        gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace(/; #include/g, ';\n#include') }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false; scene.add(this.dome);
    this.env = {}; const load = loadHdr || ((f) => again(() => new RGBELoader().loadAsync(`${base}/assets/sky/${f}.hdr`))); const pm = new THREE.PMREMGenerator(renderer);
    this.ready = Promise.all(['day', 'sunset', 'night'].map(async (f) => { const t = await load(f); t.mapping = THREE.EquirectangularReflectionMapping; this.env[f] = pm.fromEquirectangular(t).texture; t.dispose(); })).then(() => { pm.dispose(); this.was = null; });
  }
  update(hour, focus, t = 0) {
    let i = 0; while (KEYS[i + 1][0] < hour) i++; const a = KEYS[i], b = KEYS[i + 1], f = (hour - a[0]) / (b[0] - a[0]);
    const top = C(a[1]).lerp(C(b[1]), f), low = C(a[2]).lerp(C(b[2]), f), sc = C(a[3]).lerp(C(b[3]), f), si = lerp(a[4], b[4], f), am = lerp(a[5], b[5], f);
    const day = hour > 5.6 && hour < 19.2, k = day ? (hour - 5.6) / 13.6 : ((hour + 24 - 19.2) % 24) / 10.4, el = Math.sin(k * Math.PI) * (day ? 1.05 : 0.9) + 0.12, az = -1.9 + k * 3.4; const dir = this.u.sunDir.value.set(Math.cos(az + 1.57) * Math.cos(el), Math.sin(el), Math.sin(az + 1.57) * Math.cos(el) * 0.75 + 0.25).normalize();
    this.night = THREE.MathUtils.clamp(1 - (si - 0.3) / 1.3, 0, 1) * (hour < 7 || hour > 17.5 ? 1 : 0); this.u.top.value.copy(top); this.u.low.value.copy(low); this.u.sunCol.value.copy(sc); this.u.night.value = this.night; this.u.time.value = t; this.scene.fog.color.copy(low).lerp(top, 0.12); if (this.renderer.toneMapping === THREE.ACESFilmicToneMapping) film(this.scene.fog.color, this.renderer.toneMappingExposure); this.scene.fog.near = lerp(180, 90, this.night); this.scene.fog.far = lerp(6800, 5200, this.night);
    this.sun.color.copy(sc); this.sun.intensity = si; this.fill.intensity = am * lerp(0.6, 0.3, this.night); this.fill.color.copy(top).lerp(C('#ffffff'), 0.45); this.scene.environmentIntensity = am * lerp(0.76, 0.42, this.night);
    // the shadow map moves in whole texels so edges do not shimmer
    const s = (this.reach * 2) / this.sun.shadow.mapSize.x; const fx = Math.round(focus.x / s) * s, fz = Math.round(focus.z / s) * s; const fy = Math.round((focus.y || 0) / 2) * 2; this.sun.target.position.set(fx, fy, fz); this.sun.position.set(fx, fy, fz).addScaledVector(dir, 200); this.dome.position.set(focus.x, focus.y || 0, focus.z);
    const e = hour < 5.8 || hour > 19.3 ? 'night' : hour < 7.6 || hour > 17.6 ? 'sunset' : 'day'; if (this.was !== e && this.env[e]) { this.scene.environment = this.env[e]; this.was = e; }
  }
}
