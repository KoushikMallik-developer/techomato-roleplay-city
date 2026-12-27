// A broken download is tried again: nobody stays invisible and no street stays grey because the line broke once.
import test from 'node:test'; import assert from 'node:assert/strict';
import { again, grab, PAUSE } from '../client/src/engine/grab.js'; import { Pictures } from '../client/src/engine/load.js';
PAUSE.ms = 1; const real = globalThis.fetch, line = (...l) => { let n = 0; globalThis.fetch = async () => { const x = l[Math.min(n++, l.length - 1)]; if (x === 'broken') throw new TypeError('terminated'); return { ok: x === 200, status: x, arrayBuffer: async () => new ArrayBuffer(8) }; }; return () => n; };
test('a line that breaks or a city that restarts is worth another try, a file that is not there is not', async (t) => {
  t.after(() => { globalThis.fetch = real; }); let n = line('broken', 503, 'broken', 200); assert.equal((await grab('x')).byteLength, 8); assert.equal(n(), 4); n = line(404); await assert.rejects(grab('x'), /404/); assert.equal(n(), 1); n = line('broken'); await assert.rejects(grab('x'), /terminated/); assert.equal(n(), PAUSE.tries); await assert.rejects(again(async () => { throw Object.assign(new Error('no'), { final: true }); }), /no/);
});
test('a picture that breaks on the way comes a moment later, into the same texture', async (t) => {
  const old = globalThis.document; let n = 0; t.after(() => { globalThis.document = old; }); globalThis.document = { createElementNS() { const l = {}; return { addEventListener: (k, f) => { l[k] = f; }, removeEventListener() {}, set src(u) { const k = n++ < 2 ? 'error' : 'load'; setTimeout(() => l[k].call(this, new Error('broken')), 1); } }; } };
  const tex = await new Promise((ok, no) => { const x = new Pictures().load('brick.webp', (y) => ok([x, y]), undefined, no); }); assert.equal(tex[0], tex[1]); assert.ok(tex[0].image); assert.equal(n, 3);
});
