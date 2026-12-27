// Step 1. Reads the Mesh2Motion files (CC0) and writes plain numbers: the skeleton at rest and every clip at 30 pictures a second.
// node clips.mjs <mesh2motion-app folder> <work folder>
import fs from 'fs'; import path from 'path';
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
globalThis.self ??= globalThis;
const [, , SRC, OUT] = process.argv, H = `${SRC}/static/assets/human`, L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
const read = async (f) => { const b = fs.readFileSync(f); return L.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); };
const g = await read(`${H}/animations/rest-pose.glb`), bones = []; g.scene.updateMatrixWorld(true); const skel = await read(`${H}/skeleton.glb`); skel.scene.updateMatrixWorld(true);
skel.scene.traverse((o) => { if (o.name && !/leaf|Armature/.test(o.name) && (o.isBone || o.name === 'root')) bones.push(o.name); });
const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), rest = {}; skel.scene.traverse((o) => { if (!bones.includes(o.name) && !/leaf/.test(o.name)) return; o.matrixWorld.decompose(p, q, s); rest[o.name] = { parent: o.parent.name, p: p.toArray(), q: q.toArray(), lp: o.position.toArray(), lq: o.quaternion.toArray(), s: s.x }; });
fs.writeFileSync(`${OUT}/rest.json`, JSON.stringify({ bones, rest }));
const list = {}; for (const f of fs.readdirSync(`${H}/animations`)) {
  const n = path.basename(f, '.glb'), a = await read(`${H}/animations/${f}`), c = a.animations[0], N = Math.max(2, Math.round(c.duration * 30) + 1), out = new Float32Array(N * bones.length * 7), m = new THREE.AnimationMixer(a.scene); m.clipAction(c).play(); const at = bones.map((b) => a.scene.getObjectByName(b));
  for (let i = 0; i < N; i++) { m.setTime(Math.min(c.duration - 1e-5, i / 30)); at.forEach((o, k) => { const e = (i * bones.length + k) * 7; if (!o) return; o.position.toArray(out, e); o.quaternion.toArray(out, e + 3); }); }
  fs.writeFileSync(`${OUT}/anim/${n}.f32`, Buffer.from(out.buffer)); list[n] = { n: N, dur: c.duration };
}
fs.writeFileSync(`${OUT}/clips.json`, JSON.stringify(list)); console.log(bones.length, bones.join(' '), Object.keys(list).length);
