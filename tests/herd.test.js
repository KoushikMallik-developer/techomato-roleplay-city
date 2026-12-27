// Things that are left out on slow computers must not stop the city from opening
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { Herd } from '../client/src/engine/herd.js';
test('a kind without any shape can be named and placed, and draws nothing', () => { const h = new Herd({ root: new THREE.Group(), reach: 0.8 }); h.define('nothing', []); h.put('a', { nothing: [0, 0, 0, 0, 1, 1, 0xffffff, 0] }); h.update(new THREE.PerspectiveCamera()); assert.equal(h.kinds.get('nothing').end, 0); });
