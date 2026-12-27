// Objects that belong to jobs and activities, drawn from simple shapes like everything else in the city.
import * as THREE from 'three';
import { landY } from '../../../shared/city.js';
import { Kit } from '../engine/kit.js';
import { callObject } from '../engine/fx.js';

const OBJECTS = {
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
  const draw = OBJECTS[c.kind]; if (!draw) return callObject(c, mats);
  const k = new Kit(), g = new THREE.Group(); draw(k, c); g.add(k.build(mats)); g.position.set(c.x, c.y ?? landY(c.x, c.z), c.z); return g;
}
