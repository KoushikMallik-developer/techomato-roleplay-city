// A stack of pictures on the graphics card that everybody shares. Layer 0 is plain cloth: it stands in when there is no room left.
import * as THREE from 'three';
export class Stack {
  constructor({ renderer, crew, dir, size, count }) {
    Object.assign(this, { r: renderer, crew, dir, size, count, at: new Map(), wait: [], clock: 0, free: Array.from({ length: count - 1 }, (_, i) => count - 1 - i) });
    const t = (this.tex = new THREE.DataArrayTexture(null, size, size, count)); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.source.dataReady = false; t.needsUpdate = true; renderer.initTexture(t);
    const plain = []; for (let s = size; s >= 1; s >>= 1) { const a = new Uint8Array(s * s * 4); for (let i = 0; i < a.length; i += 4) { a[i] = a[i + 2] = a[i + 3] = 128; } plain.push(a); } this.upload(0, plain);
  }
  upload(n, levels) {
    const r = this.r, gl = r.getContext(), h = r.properties.get(this.tex).__webglTexture; if (!h) return; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D_ARRAY, h); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    levels.forEach((a, l) => { const s = this.size >> l; gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, n, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); }); r.state.unbindTexture();
  }
  // is there room for all of these at once?
  fits(names) { let n = 0; for (const x of names) if (!this.at.has(x)) n++; if (n <= this.free.length) return true; n -= this.free.length; for (const [k, e] of this.at) if (e.use <= 0 && e.done && !names.includes(k) && --n <= 0) return true; return false; }
  // asks for pictures and keeps them until give() is called with the same names. Answers with the layer of each
  async take(names) {
    const got = {}, all = names.map((name) => {
      let e = this.at.get(name); if (!e) { const n = this.slot(); if (!n) { this.full = (this.full || 0) + 1; got[name] = 0; return null; } e = { n, use: 0 }; this.at.set(name, e); e.ready = this.crew.picture(`${this.dir}/${name}`, this.size).then((px) => new Promise((ok) => { this.wait.push({ e, px, ok }); this.onwork?.(); })); e.ready.catch(() => { if (this.at.get(name) === e) this.at.delete(name); this.free.push(n); }); }
      e.use++; e.t = ++this.clock; return e.ready.then(() => { got[name] = e.n; }, () => { got[name] = 0; });
    }); await Promise.all(all); return got;
  }
  give(names) { for (const name of names) { const e = this.at.get(name); if (e && e.use > 0) e.use--; } }
  slot() { if (this.free.length) return this.free.pop(); let b = null; for (const [k, e] of this.at) if (e.use <= 0 && e.done && (!b || e.t < b[1].t)) b = [k, e]; if (!b) return 0; this.at.delete(b[0]); return b[1].n; }
  // a picture or two in each frame, so nothing stutters
  flush(max = 1) { for (let i = 0; i < max && this.wait.length; i++) { const { e, px, ok } = this.wait.shift(); this.upload(e.n, px); e.done = true; ok(); } return this.wait.length; }
  dispose() { this.tex.dispose(); this.at.clear(); this.wait.length = 0; }
}
