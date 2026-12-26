// The opening screen: every way it can fail has its own words, and none of them is silence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { opening, askSite } from '../client/src/opening.js';

test('the opening screen says what is going on, and why when it does not open', () => {
  assert.equal(opening({ link: 'on' }).text, 'Opening the city'); assert.match(opening({ link: 'on', load: 40 }).text, /streets/); assert.ok(!opening({ link: 'lost', fails: 1 }).bad, 'one short break is no alarm');
  const ws = opening({ link: 'lost', fails: 3, site: 'ok' }), down = opening({ link: 'lost', fails: 3, site: 'down' }), out = opening({ link: 'lost', fails: 3, site: 'out' });
  assert.match(ws.text, /live connection/); assert.match(ws.more, /WebSocket/); assert.match(down.text, /cannot be reached/); assert.equal(down.act, 'retry'); assert.equal(out.act, 'door');
  assert.match(opening({ link: 'lost', fails: 3 }).text, /Trying again/); assert.equal(opening({ link: 'on', secs: 20 }).act, 'retry'); assert.match(opening({ link: 'on', load: 60, secs: 40 }).text, /Still/);
});
test('asking the site tells a blocked connection from a city that is down', async () => {
  const say = (ok, me) => async () => ({ ok, json: async () => ({ me }) });
  assert.equal(await askSite(say(true, { id: 1 })), 'ok'); assert.equal(await askSite(say(true, null)), 'out'); assert.equal(await askSite(say(false)), 'down'); assert.equal(await askSite(async () => { throw new Error('no network'); }), 'down');
});
