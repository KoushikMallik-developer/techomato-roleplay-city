// Every vehicle in the city. The models are in client/src/vehicles, each made once in a few levels of detail, so a street full of cars stays cheap.
import * as THREE from 'three';
import { Garage, Vehicle3 } from '../vehicles/show.js';
import { Craft3 } from '../vehicles/craft3.js';
import { craftOf } from '../../../shared/craft.js';

export class Cars {
  constructor({ fine = true, far = 1, rich = 3 } = {}) { this.garage = new Garage({ fine, far, rich }); this.mat = { amber: new THREE.MeshStandardMaterial({ color: 0xc26a10, emissive: 0xff8a10, emissiveIntensity: 0.25, roughness: 0.3 }) }; }
  // a car that only stands there. plate: { text, yellow }
  still(type, color, plate = null) { return new (craftOf(type) ? Craft3 : Vehicle3)(this.garage, type, color, { own: false, plate }).root; }
  make(type, color, plate = null) { return new (craftOf(type) ? Craft3 : Vehicle3)(this.garage, type, color, { plate }); }
  get waiting() { return this.garage.waiting; }
  reflect(renderer, sky) { this.garage.reflect(renderer, sky); }
  // once a frame, before it is drawn
  frame() { this.garage.rank(); }
  setNight(n) { this.garage.night = n; this.garage.light(); }
}
