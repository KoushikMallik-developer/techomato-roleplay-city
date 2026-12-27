import * as THREE from 'three';
import { PAUSE, rest } from './grab.js';
// pictures that are asked for again when the line breaks. The texture is there at once and gets its picture when that has come
export class Pictures extends THREE.TextureLoader {
  load(u, done, _, fail) {
    let k = 0; const ask = (got) => super.load(u, got, undefined, async (e) => { if (++k < PAUSE.tries) { await rest(k - 1); ask((x) => { t.image = x.image; t.needsUpdate = true; done?.(t); }); } else if (fail) fail(e); else console.warn('a picture is missing', u); });
    const t = ask(done); return t;
  }
}
