// The colours of the air (client/src/engine/heaven.js), worked out without a graphics card.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { airColour } from '../client/src/engine/heaven.js'; import { Lens } from '../client/src/engine/lens.js'; import { HAZE } from '../client/src/engine/haze.js';
const at = (el, away, sun) => airColour(el, away, sun, new THREE.Color());
test('the sky is blue at noon, and warm around a low sun', () => { const up = at(1.4, 1, 1), low = at(0.03, 0.2, 0.05); assert.ok(up.b > up.g && up.g > up.r); assert.ok(low.r > low.g && low.g > low.b); });
test('it gets darker all the way into the night, and never turns into a number that is none', () => { let was = 9; for (let s = 0.6; s > -0.6; s -= 0.05) { const c = at(1.2, 1.5, s), l = c.r + c.g + c.b; assert.ok(Number.isFinite(l) && l >= 0 && l <= was + 1e-6, `${s}: ${l}`); was = l; } });
test('every material shares the one list that says what the haze is like', () => { assert.equal(THREE.UniformsUtils.clone(THREE.UniformsLib.fog).fogAir.value, HAZE); assert.equal(THREE.ShaderLib.standard.uniforms.fogAir.value, HAZE); assert.equal(HAZE.length, 16); });
test('the lens draws straight on the screen when it is off', () => { let n = 0; const l = new Lens({}, { blur: false }); l.on = false; l.paint(() => n++, null, null, 0.016, null); assert.equal(n, 1); l.dispose(); });
