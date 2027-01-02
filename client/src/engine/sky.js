// Sun, moon, sky, haze and reflections through the day. The colour of the air and the clouds are worked out in heaven.js, the haze over the land in haze.js.
import * as THREE from 'three';
import { Heaven, LOOK, airColour } from './heaven.js';
import { HAZE } from './haze.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { again } from './grab.js';

const lerp = THREE.MathUtils.lerp, C = (h) => new THREE.Color(h);
// hour: [sky top, horizon, sun colour, sun strength, ambient strength]
const KEYS = [[0, '#060d1f', '#16243f', '#8fabdc', 0.5, 0.5], [5, '#0d1836', '#34405f', '#9db0d6', 0.45, 0.5], [6.4, '#3c5a8c', '#f0a878', '#ffb27a', 1.6, 0.5], [8.5, '#3f78bd', '#c9dcea', '#fff0d8', 3, 0.85], [13, '#2f6cb8', '#bcd6ea', '#fff6ea', 3.5, 1], [16.5, '#3a70b4', '#d8dcd8', '#ffe6bf', 3, 0.85], [18.4, '#456a96', '#f3b98a', '#ffa566', 1.7, 0.55], [19.6, '#15203f', '#54506a', '#9aa6d6', 0.45, 0.45], [24, '#060d1f', '#16243f', '#8fabdc', 0.5, 0.5]];
// the screen colour a light colour ends up as. Fog is mixed in after the film curve, so without this the distance would glow brighter than the sky behind it
const film = (() => { const A = [[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]], B = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]], mul = (m, v) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]); return (c, exposure = 1) => { const v = mul(A, [c.r, c.g, c.b].map((q) => (q * exposure) / 0.6)).map((q) => (q * (q + 0.0245786) - 0.000090537) / (q * (0.983729 * q + 0.432951) + 0.238081)), o = mul(B, v).map((q) => Math.max(0, Math.min(1, q))); return c.setRGB(o[0], o[1], o[2]); }; })();
export class Sky {
  constructor({ scene, renderer, shadow = 2048, base = '', loadHdr, air = {} }) {
    this.scene = scene; this.renderer = renderer; this.lite = shadow === 0;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = shadow > 0; const c = this.sun.shadow.camera; this.reach = 75; Object.assign(c, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 420 }); this.sun.shadow.mapSize.set(shadow || 512, shadow || 512); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05; scene.add(this.sun, this.sun.target);
    this.fill = new THREE.HemisphereLight(0xcfe2ff, 0x77705f, 0.5); scene.add(this.fill); scene.fog = new THREE.Fog(0xbcd6ea, 140, 620);
    this.heaven = new Heaven(renderer, { lite: shadow === 0, ...air }); this.u = { top: { value: C('#3f78bd') }, low: { value: C('#c9dcea') }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: C('#fff') }, night: { value: 0 }, time: { value: 0 }, sunAt: { value: new THREE.Vector3(0, 1, 0) }, ...this.heaven.look };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, defines: shadow ? {} : { LITE: 1 }, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position.z = gl_Position.w * .99999; }', fragmentShader: `
      varying vec3 d; uniform vec3 top, low, sunDir, sunCol, sunAt; uniform float night, time; ${LOOK}
      float h(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
      // stars in small fields on the six sides of a box around us: big ones are rare, each has its own colour and a little twinkle
      vec3 stars(vec3 v, float big, float some){ vec3 a=abs(v); vec2 p=a.x>a.y&&a.x>a.z?v.yz/a.x+v.x/a.x*9.:a.y>a.z?v.xz/a.y+v.y/a.y*23.:v.xy/a.z+v.z/a.z*41.; p*=big; vec2 q=floor(p), o=vec2(h(q+3.1),h(q+7.7))*.6+.2; float r=h(q+1.7); if(r<1.-some) return vec3(0.); float l=length(fract(p)-o), s=pow((r-1.+some)/some,3.); vec3 c=mix(vec3(1.,.72,.5),vec3(.62,.78,1.),h(q+5.3)); return c*(.35+2.6*s)*(1.-smoothstep(.02,.09+.09*s,l))*(.8+.2*sin(time*(1.5+r*3.)+r*90.)); }
      void main(){ vec3 v=normalize(d), w=vec3(v.x,max(v.y,.004),v.z); vec3 c=airAt(w,sunAt); float s=max(dot(v,sunDir),0.), dark=night*night; vec4 cl=clouds(w);
        if(night>.01){ c+=mix(low,top,pow(w.y,.45))*dark; float up=smoothstep(.02,.35,v.y);
          #ifndef LITE
          vec3 g=normalize(vec3(.42,.62,-.66)); float band=dot(v,g), way=exp(-band*band*16.), f=fbm(v.xz*4.+v.y*3.), g2=fbm(v.zx*9.+v.y*7.+4.); c+=(vec3(.030,.031,.045)*way*(.3+1.5*f*f)+vec3(.035,.022,.016)*exp(-band*band*70.)*g2)*(1.-smoothstep(.42,.62,g2)*exp(-band*band*60.)*.75)*dark*up;
          c+=stars(v,150.,.05+.12*way)*.45*dark*up;
          #endif
          c+=stars(v,70.,.05)*dark*up;
          float m=dot(v,sunDir); if(m>.9992){ vec3 x=normalize(cross(vec3(0.,1.,0.),sunDir)), y=cross(sunDir,x); vec2 q=vec2(dot(v,x),dot(v,y))/.0262; float r=dot(q,q); if(r<1.){ float z=sqrt(1.-r), sea=smoothstep(.42,.62,fbm(q*1.6+z*.6+3.)), pit=fbm(q*7.+9.); c=mix(c,vec3(1.05,1.02,.94)*(.95-.5*sea+.22*(pit-.5))*(.35+.65*z),dark*smoothstep(1.,.93,r)); } }
          c+=sunCol*(pow(s,1400.)*.35+pow(s,160.)*.05+pow(s,12.)*.018)*dark; }
        float on=1.-night; c+=sunCol*(smoothstep(.99985,.99993,s)*14.+pow(s,1800.)*1.6+pow(s,90.)*.16)*on;
        c=c*(1.-cl.a)+cl.rgb;
        gl_FragColor=vec4(c,cl.a*.85); #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(h(gl_FragCoord.xy)-.5)/255.;
      }`.replace(/; #include/g, ';\n#include') }));
    this.dome.renderOrder = 10; /* behind everything and drawn after the solid things, so that the hidden part of the sky costs nothing */ this.dome.frustumCulled = false; scene.add(this.dome);
    this.env = {}; const load = loadHdr || ((f) => again(() => new RGBELoader().loadAsync(`${base}/assets/sky/${f}.hdr`))); const pm = new THREE.PMREMGenerator(renderer);
    this.ready = Promise.all(['day', 'sunset', 'night'].map(async (f) => { const t = await load(f); t.mapping = THREE.EquirectangularReflectionMapping; this.env[f] = pm.fromEquirectangular(t).texture; t.dispose(); })).then(() => { pm.dispose(); this.was = null; });
  }
  update(hour, focus, t = 0) {
    let i = 0; while (KEYS[i + 1][0] < hour) i++; const a = KEYS[i], b = KEYS[i + 1], f = (hour - a[0]) / (b[0] - a[0]);
    const top = C(a[1]).lerp(C(b[1]), f), low = C(a[2]).lerp(C(b[2]), f), sc = C(a[3]).lerp(C(b[3]), f), am = lerp(a[5], b[5], f), turn = Math.min(Math.abs(hour - 19.2), Math.abs(hour - 5.6)), si = lerp(a[4], b[4], f) * (0.12 + 0.88 * THREE.MathUtils.smoothstep(turn, 0.02, 0.4)); // sun and moon change places while both are weak
    const day = hour > 5.6 && hour < 19.2, k = day ? (hour - 5.6) / 13.6 : ((hour + 24 - 19.2) % 24) / 10.4, high = Math.sin(k * Math.PI), el = high * (day ? 1.08 : 0.9) + 0.09, az = -1.9 + k * 3.4; const dir = this.u.sunDir.value.set(Math.cos(az + 1.57) * Math.cos(el), Math.sin(el), Math.sin(az + 1.57) * Math.cos(el) * 0.75 + 0.25).normalize();
    // where the sun really is, also below the horizon: it colours the dusk after the last ray
    const true1 = day ? high ** 1.3 * 1.2 - 0.04 : -high * 0.6 - 0.05, side = day ? dir : (this.set1 ||= new THREE.Vector3()).set(Math.cos((hour > 12 ? 1.5 : -1.9) + 1.57), 0, Math.sin((hour > 12 ? 1.5 : -1.9) + 1.57) * 0.75 + 0.25), flat = Math.hypot(side.x, side.z) || 1; this.u.sunAt.value.set((side.x / flat) * Math.cos(true1), Math.sin(true1), (side.z / flat) * Math.cos(true1));
    this.night = THREE.MathUtils.clamp(1 - (lerp(a[4], b[4], f) - 0.3) / 1.3, 0, 1) * (hour < 7 || hour > 17.5 ? 1 : 0); const dark = this.night ** 2, A = (this.air ||= { top: C(0), low: C(0), glow: C(0), at: 9 }), H = HAZE;
    if (Math.abs(A.at - true1) > 0.002) { A.at = true1; airColour(1.2, 1.57, true1, A.top); airColour(0.05, 1.57, true1, A.low); airColour(0.05, 2.8, true1, A.glow); A.low.lerp(A.glow, 0.4); airColour(0.06, 0.25, true1, A.glow); }
    const T = this.u.top.value.copy(top), L = this.u.low.value.copy(low); // what the dome adds at night; the haze needs the sum
    const haze = this.scene.fog.color.copy(A.low).add(L.clone().multiplyScalar(dark * 0.8)), glow = A.glow.clone().add(L.clone().multiplyScalar(dark)), up = A.top.clone().add(T.clone().multiplyScalar(dark)); this.zenith = up; this.horizon = haze.clone();
    this.u.sunCol.value.copy(sc); this.u.night.value = this.night; this.u.time.value = t; if (this.renderer.toneMapping === THREE.ACESFilmicToneMapping) { film(haze, this.renderer.toneMappingExposure); film(glow, this.renderer.toneMappingExposure); } this.scene.fog.near = 180; this.scene.fog.far = lerp(9000, 7000, this.night);
    const mist = THREE.MathUtils.smoothstep(hour, 4, 6) * (1 - THREE.MathUtils.smoothstep(hour, 7.4, 9.5)), g = glow.clone().convertLinearToSRGB(); H[0] = dir.x; H[1] = dir.y; H[2] = dir.z; H[3] = lerp(THREE.MathUtils.clamp(1.25 - high * 1.1, 0.12, 0.9), 0.25, this.night); H[4] = g.r; H[5] = g.g; H[6] = g.b; H[7] = 0.00022 + mist * 0.0011; H[8] = 0.0001 + mist * 0.00004 + (day ? 0.00006 * (1 - THREE.MathUtils.smoothstep(true1, 0.1, 0.5)) : 0); H[11] = 8; H[12] = t * 9; H[13] = t * 3.5; H[14] = this.lite || !day ? 0 : 0.62 * THREE.MathUtils.smoothstep(true1, 0.02, 0.25);
    this.heaven.update(t, dir, this.light1 = (this.light1 || C(0)).copy(sc).multiplyScalar(si * (day ? 0.95 : 0.16)), up, this.horizon, true1, 0.5 + 0.14 * Math.sin(hour * 1.7 + 1));
    const gold = 1 + 0.45 * THREE.MathUtils.smoothstep(true1, -0.06, 0.02) * (1 - THREE.MathUtils.smoothstep(true1, 0.12, 0.4)); // while the sun is low the whole sky lights the land
    this.sun.color.copy(sc); this.sun.intensity = si * (day ? gold : 1); this.fill.intensity = am * lerp(0.6, 0.46, this.night) * gold; this.fill.color.copy(top).lerp(C('#ffffff'), 0.45); this.scene.environmentIntensity = am * lerp(0.76, 0.5, this.night) * gold;
    // the shadow map moves in whole texels so edges do not shimmer
    const s = (this.reach * 2) / this.sun.shadow.mapSize.x; const fx = Math.round(focus.x / s) * s, fz = Math.round(focus.z / s) * s; const fy = Math.round((focus.y || 0) / 2) * 2; this.sun.target.position.set(fx, fy, fz); this.sun.position.set(fx, fy, fz).addScaledVector(dir, 200); this.dome.position.set(focus.x, focus.y || 0, focus.z);
    const e = hour < 5.8 || hour > 19.3 ? 'night' : hour < 7.6 || hour > 17.6 ? 'sunset' : 'day'; if (this.was !== e && this.env[e]) { this.scene.environment = this.env[e]; this.was = e; }
  }
}
