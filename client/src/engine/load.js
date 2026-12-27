import * as THREE from 'three';
import { again } from './grab.js';
// the texture is there at once and gets its picture when that has come
export class Pictures extends THREE.TextureLoader {
  load(u, done, _, fail) {
    const t = new THREE.Texture(), from = new THREE.ImageLoader(this.manager); from.setCrossOrigin(this.crossOrigin); from.setPath(this.path); again(() => new Promise((ok, no) => { from.load(u, ok, undefined, no); })).then((im) => { t.image = im; t.needsUpdate = true; done?.(t); }, (e) => { if (fail) fail(e); else console.warn('a picture is missing', u); }); return t;
  }
}
