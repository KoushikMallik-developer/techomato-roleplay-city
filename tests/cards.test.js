// Phones and many older graphics cards take 16 pictures in one material. A surface that asks for more is not drawn at all there.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Materials } from '../client/src/engine/materials.js';
import { fakeCanvas } from './visual/fakegl.js';

// some surfaces paint their own picture on a canvas; what is on it does not matter here
const paper = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : /^create/.test(k) ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => ((o[k] = v), true) });
globalThis.document ??= { createElement: () => { const c = { width: 4, height: 4 }, x = paper(); c.getContext = () => x; return c; } };
const picture = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };
for (const plain of [false, true]) test(`every surface stays within 16 pictures, ${plain ? 'low' : 'medium and high'} quality, with every lamp on at night`, () => {
  const { canvas, context, count } = fakeCanvas(64, 64), r = new THREE.WebGLRenderer({ canvas, context }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100); cam.position.z = 5; r.shadowMap.enabled = !plain;
  const env = picture(); env.mapping = THREE.CubeUVReflectionMapping; env.image.height = 256; scene.environment = env; scene.fog = new THREE.FogExp2(0xffffff, 0.001);
  const sun = new THREE.DirectionalLight(); sun.castShadow = !plain; scene.add(sun, new THREE.HemisphereLight()); for (let i = 0; i < 7; i++) scene.add(new THREE.PointLight(0xffffff, 1)); for (let i = 0; i < 2; i++) scene.add(new THREE.SpotLight(0xffffff, 1));
  const mats = new Materials({ plain, loader: { load: () => picture() } }); const geo = new THREE.PlaneGeometry(1, 1); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3));
  for (const name of [...mats.all()]) for (const m of [mats.get(name), ...(['win', 'glow', 'ceil', 'lining'].includes(name) ? [mats.dead(name)] : [])]) { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; scene.add(o); }
  r.render(scene, cam); assert.ok(count.programs > 6, 'the surfaces were built'); assert.ok(count.units >= 2, 'the pictures were counted'); assert.ok(count.units <= 16, `${count.units} pictures at once: ${count.unitsOf}`); 
});
