// The page after an update of the city: it notices the new version, waits for a harmless moment, and never loads itself in circles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const box = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
globalThis.localStorage ??= box(); globalThis.sessionStorage = box();
const { startOf, newer, mineNow, harmless, lostLine, watch } = await import('../client/src/update.js'), { state, set } = await import('../client/src/store.js');
const page = (n) => `<!doctype html><script type="module" crossorigin src="/assets/index-${n}.js"></script>`, site = (n) => async () => ({ ok: true, text: async () => page(n) });

test('a page knows its own version and a newer one', async () => {
  assert.equal(startOf(page('abc')), '/assets/index-abc.js'); assert.equal(await newer('/assets/index-abc.js', site('abc')), null); assert.equal(await newer('/assets/index-abc.js', site('def')), '/assets/index-def.js');
  assert.equal(await newer(null, site('def')), null); assert.equal(await newer('/assets/index-abc.js', async () => ({ ok: false })), null); assert.equal(await newer('/assets/index-abc.js', async () => { throw new Error('away'); }), null);
});
test('it finds its own version in the page as the build really writes it', async () => {
  const { JSDOM } = await import('jsdom'), conf = (await import('../vite.config.js')).default, was = globalThis.document, html = `<!doctype html><script type="module" crossorigin src="/${conf.build.assetsDir}/index-abc.js"></script>`; globalThis.document = new JSDOM(html).window.document;
  assert.equal(mineNow(), startOf(html)); assert.equal(mineNow(), `/${conf.build.assetsDir}/index-abc.js`); globalThis.document = was;
});
test('it loads itself only when nobody loses anything', () => {
  const calm = { me: {}, notices: [] }; assert.equal(harmless(calm, {}, null), true);
  for (const busy of [{ panel: 'bag' }, { typing: true }, { car: { seat: 0 } }, { build: {} }, { hold: {} }, { deal: {} }, { notices: [{}] }, { me: { downed: {} } }, { me: { task: 4 } }]) assert.equal(harmless({ ...calm, ...busy }, {}, null), false, JSON.stringify(busy));
  assert.equal(harmless(calm, { KeyW: true }, null), false); assert.equal(harmless(calm, {}, { tagName: 'INPUT' }), false);
});
test('the words while the connection is gone', () => { assert.match(lostLine(true, 3), /updating/); assert.match(lostLine(false, 3), /lost/i); assert.match(lostLine(true, 200), /longer/); assert.match(lostLine(false, 60), /internet/); });
test('after a restart it loads itself once, and not in circles', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] }); const was = [globalThis.document, globalThis.fetch]; globalThis.document = { querySelector: () => ({ getAttribute: () => '/assets/index-abc.js' }), hidden: false, activeElement: null }; globalThis.fetch = site('def'); let n = 0; const beat = async (k) => { for (let i = 0; i < k; i++) { t.mock.timers.tick(1000); await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); } };
  const again = async (busy) => { set({ fresh: false, link: 'on', loading: 100, me: {}, notices: [], panel: busy || null }); const stop = watch({ keys: {} }, () => { n++; }); set({ link: 'lost' }); await beat(2); set({ link: 'on' }); await beat(9); return stop; };
  let stop = await again('bag'); assert.equal(state.fresh, true); assert.equal(n, 0, 'not while a window is open'); set({ panel: null }); await beat(6); assert.equal(n, 1); stop();
  stop = await again(); assert.equal(state.fresh, true, 'the button is still there'); assert.equal(n, 1, 'but not by itself a second time'); stop(); [globalThis.document, globalThis.fetch] = was;
});
