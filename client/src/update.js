// The city restarts when it gets a new version. An open page notices that after it is connected again, and loads itself anew when nothing gets lost.
import { state, set } from './store.js';
const START = /<script[^>]+type="module"[^>]+src="([^"]+)"/;
export const startOf = (html) => START.exec(html)?.[1] || null;
// the start file carries a new name with every version. Without one (a test, a development server) there is nothing to compare. Answers the new name, or null
export async function newer(mine, get = fetch) { if (!mine) return null; try { const r = await get('/', { cache: 'no-store' }); if (!r.ok) return null; const s = startOf(await r.text()); return s && s !== mine ? s : null; } catch { return null; } }
export const mineNow = () => document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute('src') || null;
// nothing is open, nobody types, drives, works, builds, plays or is hurt
export const harmless = (s = state, keys = {}, el = globalThis.document?.activeElement) => !s.panel && !s.typing && !s.build && !s.car && !s.hold && !s.deal && !s.notices?.length && !s.me?.downed && !s.me?.task && !s.me?.team && !s.me?.race && !s.me?.test && !s.me?.cuffed && !s.me?.escort && !(s.lesson?.in) && !Object.values(keys).some(Boolean) && !/INPUT|TEXTAREA|SELECT/.test(el?.tagName || '');
// what the page says while the connection is gone. restart: the server said goodbye itself
export const lostLine = (restart, secs) => (restart ? (secs > 90 ? 'The update takes a little longer. This page keeps trying by itself.' : 'The city is updating. You\'ll be back in a moment.') : secs > 45 ? 'Still no connection. Check your internet. This page keeps trying by itself.' : 'Connection lost. Trying again.');
export function watch(game, reload = () => location.reload()) {
  const mine = mineNow(); let was = state.link, quiet = 0, asked = 0, next = null, once = false;
  const check = async () => { if (state.fresh) return; asked = Date.now(); next = await newer(mine); if (!next) return; try { once = sessionStorage.getItem('tc_loaded') === next; } catch { /* no storage */ } set({ fresh: true }); }; // a page that still comes back old after loading (a slow cache in between) is not loaded again and again by itself
  const t = setInterval(() => { if (state.link !== was) { was = state.link; if (was === 'on' && state.loading >= 100) check(); } if (!state.fresh && Date.now() - asked > 900000) check(); if (!state.fresh || state.link !== 'on') { quiet = 0; return; } quiet = !once && harmless(state, game.keys) ? quiet + 1 : 0; if (quiet >= 4 || (document.hidden && quiet >= 1)) { clearInterval(t); try { sessionStorage.setItem('tc_loaded', next); } catch { /* no storage */ } reload(); } }, 1000); return () => clearInterval(t);
}
