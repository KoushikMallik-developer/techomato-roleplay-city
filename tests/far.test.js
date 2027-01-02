// The city far away has to match the one near by, or things jump when somebody comes closer.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { treesOf } from '../tools/world/treerows.mjs'; import { RANGE } from '../client/src/engine/range.js';

test('the trees far away stand where the real ones stand (if not: node tools/world/trees.mjs)', () => {
  const b = fs.readFileSync(new URL('../public/assets/map/trees.bin', import.meta.url)), T = new Int16Array(b.buffer, b.byteOffset, b.length / 2), have = new Set(); for (let n = 0; n < T.length; n += 4) have.add(`${T[n]},${T[n + 1]}`);
  let all = 0, gone = 0; for (let i = -24; i <= 24; i += 6) for (let j = -24; j <= 24; j += 6) for (const [x, z] of treesOf(i, j)) { all++; if (!have.has(`${Math.round(x)},${Math.round(z)}`)) gone++; }
  assert.ok(all > 300, `${all} trees looked at`); assert.equal(gone, 0, `${gone} of ${all} trees are not in the far picture`);
});
test('real streets reach far enough in every picture quality', () => { assert.ok(RANGE.low.reach >= 170); assert.ok(RANGE.medium.reach >= 280); assert.ok(RANGE.high.reach >= 380); });
