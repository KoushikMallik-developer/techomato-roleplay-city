// Smooth frames: work in small pieces, and a picture that gets simpler when the computer cannot keep up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Jobs } from '../client/src/engine/jobs.js';
import { Pace, STEPS } from '../client/src/engine/pace.js';

test('big work is spread over frames, the nearest first, and handed over in small portions', () => {
  let t = 0; const J = new Jobs(() => t), log = [], work = (name, n, ms, bytes) => (function* () { try { for (let i = 0; i < n; i++) { t += ms; log.push(name); yield bytes; } } finally { log.push(`${name} ends`); } })();
  let far = 50; J.add('a', work('a', 10, 1, undefined), () => 20); J.add('b', work('b', 4, 1, undefined), () => far);
  assert.equal(J.run(3), false); assert.deepEqual(log, ['a', 'a', 'a']); far = 5; J.run(3); assert.deepEqual(log.slice(3), ['b', 'b', 'b'], 'the player moved: b is nearer now');
  J.stop('a'); assert.ok(log.includes('a ends'), 'work given up can clean up'); assert.equal(J.has('a'), false); assert.equal(J.run(50), true); assert.equal(J.list.length, 0);
  J.add('c', work('c', 6, 0, 400), () => 0); log.length = 0; J.run(50, 1000); assert.equal(log.length, 3, 'no more than the portion for the graphics card'); J.finish('c'); assert.equal(J.has('c'), false);
  const warn = console.warn; console.warn = () => {}; J.add('bad', (function* () { yield; throw new Error('x'); })()); J.add('good', work('good', 1, 0)); assert.equal(J.run(50), true, 'one broken job does not stop the others'); console.warn = warn; assert.ok(log.includes('good'));
});
test('the picture gets simpler after three slow seconds, and better again only after a long smooth time', () => {
  const p = new Pace(); const run = (fps, s) => { let changes = 0; for (let i = 0; i < fps * s; i++) if (p.frame(1000 / fps)) changes++; return changes; };
  assert.equal(run(60, 20), 0); assert.equal(run(30, 2.5), 0, 'a short dip is forgiven'); run(60, 2); run(30, 4); assert.equal(p.step, 1); run(30, 30); assert.equal(p.step, STEPS.length - 1); assert.equal(run(20, 10), 0, 'and no further');
  run(60, 32); assert.equal(p.step, STEPS.length - 2, 'one step better after half a minute'); run(30, 4); assert.equal(p.step, STEPS.length - 1); run(60, 45); assert.equal(p.step, STEPS.length - 1, 'it failed, so it waits longer before it tries again'); run(60, 60); assert.equal(p.step, STEPS.length - 2);
  assert.equal(p.frame(5000), false, 'a tab in the background is not a slow computer'); const off = new Pace({ on: false }); for (let i = 0; i < 300; i++) off.frame(50); assert.equal(off.step, 0); assert.ok(off.worst >= 50);
});
