// Objects that belong to jobs and activities, drawn from simple shapes like everything else in the city.
import * as THREE from 'three';
import { groundAt, landY } from '../../../shared/city.js';
import { Kit } from '../engine/kit.js';
import { callObject } from '../engine/fx.js';

const OBJECTS = {
  // border: a low post with a painted number plate where a patrol looks around
  border(k) { k.box('paint', 0, 0, 0, 0.14, 1.15, 0.14, '#efe6cf'); k.box('paint', 0, 0.75, 0, 0.15, 0.2, 0.15, '#b3331f'); k.box('paint', 0, 0.35, 0, 0.15, 0.2, 0.15, '#b3331f'); k.box('paint', 0, 1.15, 0, 0.5, 0.34, 0.05, '#5f6b3c'); k.box('paint', 0, 1.3, 0.028, 0.34, 0.05, 0.01, '#efe6cf'); },
  // boots went here: a line of prints in trodden earth, laid on the slope one by one
  tracks(k, c) { const a = (c.x * 7.3) % 6.28, y0 = c.y ?? landY(c.x, c.z); for (let i = 0; i < 11; i++) { const d = i * 0.45 - 2.2, s = i % 2 ? 0.14 : -0.14, x = Math.sin(a) * d + Math.cos(a) * s, z = Math.cos(a) * d - Math.sin(a) * s; k.at(x, groundAt(c.x + x, c.z + z) - y0, z, a); k.cyl('paint', 0, -0.1, 0, 0.34, 0.3, 0.16, '#5d4630', 12); k.soft('paint', 0, 0.055, 0.05, 0.12, 0.02, 0.2, 0.008, '#2b2118'); k.soft('paint', 0, 0.055, -0.11, 0.1, 0.02, 0.09, 0.008, '#2b2118'); } k.at(0, 0, 0); },
  // a stretch of wire that came down: two posts stand, one lies, the mesh hangs between them
  fence(k) { const W = '#8d9297', P = '#6f7462'; for (const x of [-2.4, 2.4]) k.cyl('metal', x, 0, 0, 0.05, 0.05, 2.2, P, 10); k.box('metal', 0.3, 0.04, 0.8, 0.09, 0.09, 2.2, P); for (let i = 0; i < 6; i++) k.box('metal', -1.55, 0.25 + i * 0.32, 0, 1.7, 0.014, 0.014, W); for (let i = 0; i < 6; i++) k.box('metal', -2.2 + i * 0.28, 0.2, 0, 0.012, 1.75, 0.012, W); for (let i = 0; i < 9; i++) k.box('metal', 0.3 + i * 0.22, 0.05 + (i % 3) * 0.03, 0.5, 0.012, 0.012, 1.5, W); for (let i = 0; i < 6; i++) k.box('metal', 1.2, 0.07, -0.1 + i * 0.26, 2, 0.012, 0.012, W); },
  // a border light with its door open and the lamp dark
  beacon(k) { k.box('wall_concrete', 0, 0, 0, 0.7, 0.25, 0.7, '#a5a293'); k.cyl('metal', 0, 0.25, 0, 0.08, 0.06, 3.6, '#5b6167', 12); k.soft('gloss', 0, 3.8, 0, 0.55, 0.3, 0.3, 0.05, '#33383c'); k.box('gloss', 0, 3.84, 0.155, 0.44, 0.2, 0.01, '#1a1c1e'); k.soft('gloss', 0, 0.7, 0.12, 0.34, 0.5, 0.18, 0.02, '#7d9188'); k.at(0.2, 0, 0.22, -1.2); k.box('gloss', 0.16, 0.72, 0, 0.32, 0.46, 0.02, '#8fa39a'); k.at(0, 0, 0); },
  // a first-aid box on a post, with its door open while it waits for a refill
  aidbox(k) {
    k.box('metal', 0, 0, 0, 0.34, 0.03, 0.34, '#8d9297'); k.cyl('metal', 0, 0, 0, 0.045, 0.045, 1.15, '#8d9297', 14);
    k.soft('gloss', 0, 1.05, 0, 0.56, 0.62, 0.24, 0.035, '#f1f2ee'); k.box('paint', 0, 1.1, 0.121, 0.5, 0.52, 0.004, '#cfd6d6');
    for (const y of [1.2, 1.4]) k.box('gloss', 0, y, 0.13, 0.48, 0.015, 0.05, '#9aa3a6');
    k.soft('fabric_linen', -0.12, 1.22, 0.13, 0.13, 0.07, 0.06, 0.02, '#f5f1e6'); k.soft('gloss', 0.1, 1.215, 0.13, 0.1, 0.12, 0.05, 0.015, '#4a8fc0');
    k.at(0.28, 0, 0.12, -1.15); k.soft('gloss', 0.27, 1.05, 0, 0.54, 0.62, 0.03, 0.012, '#2f8a57'); k.box('paint', 0.27, 1.3, 0.017, 0.26, 0.09, 0.006, '#ffffff'); k.box('paint', 0.27, 1.215, 0.017, 0.09, 0.26, 0.006, '#ffffff'); k.at(0, 0, 0);
  },
};
// what a call looks like on the street, or nothing when there is nothing to see
export function thingFor(c, mats) {
  if (c.spot) return null; // the fence or the lamp itself is broken there
  const draw = OBJECTS[c.kind]; if (!draw) return callObject(c, mats);
  const k = new Kit(), g = new THREE.Group(); draw(k, c); g.add(k.build(mats)); g.position.set(c.x, c.y ?? landY(c.x, c.z), c.z); return g;
}
