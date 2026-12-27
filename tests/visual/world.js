// Runs the real server and the real browser code (scene, controls, network) in Node, with several players. The React screens are not part of this.
import { THREE, fs, renderer, shot, hdr, sharp } from './headless.js';
import './jsx.js'; import WebSocket from 'ws';
globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.document.exitPointerLock = () => {};
export const ROOT = new URL('../../public', import.meta.url).pathname; export const load = async (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
export async function player(base, cookie, W = 1600, H = 900, quality = 'medium') {
  globalThis.location = { protocol: 'http:', host: base.replace('http://', '') }; globalThis.WebSocket = class extends WebSocket { constructor(u) { super(u, { headers: { Cookie: cookie, Origin: base } }); } };
  await import('./jsx.js'); const { Game } = await import('../../client/src/game.js'); const { farFiles } = await import('./farfiles.js'); const r = renderer(W, H), pixels = async (buf) => { const { data, info } = await sharp(Buffer.from(buf)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { W: info.width, data }; }, g = new Game({ canvas: r.domElement, renderer: r, base: ROOT, load, pixels, loadFar: farFiles, loadHdr: async (f) => hdr(`${ROOT}/assets/sky/${f}.hdr`), quality }); g.resize(W, H); await g.sky.ready; return g;
}
export const run = async (games, s, each) => { const t0 = performance.now(); let last = t0; while (performance.now() - t0 < s * 1000) { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; for (const g of games) { each?.(g, dt); step(g, dt); } await new Promise((q) => setTimeout(q, 4)); } };
const step = (g, dt) => { const r = g.renderer.render; g.renderer.render = () => {}; g.frame(dt); g.renderer.render = r; };
// drawing in software takes seconds, so the game runs in real time without drawing, and a picture is one extra frame
export const snap = async (g, name) => { const t = performance.now(); g.frame(0.001); await shot(g.renderer, `/tmp/shots/${name}.png`); console.log(name, Math.round(performance.now() - t), 'ms'); };
export { shot, THREE };
import { fork } from 'child_process';
export function server() { return new Promise((ok) => { const p = fork(new URL('./server.js', import.meta.url).pathname); let n = 0; const w = new Map(); p.on('message', (m) => { if (m.base) ok({ base: m.base, do: (code) => new Promise((r) => { w.set(++n, r); p.send({ id: n, eval: code }); }), stop: () => p.kill() }); else { w.get(m.id)(m.r); } }); }); }
export async function join(base, u, name, look) { const r = await fetch(`${base}/api/register`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify({ username: u, password: 'correct horse', name, look, agree: true }) }); if (!r.ok) throw new Error(await r.text()); return r.headers.getSetCookie()[0].split(';')[0]; }
export function actor(base, ...a) { return new Promise((ok) => { const p = fork(new URL('./actor.js', import.meta.url).pathname, [base, ...a], { execArgv: ['--import', new URL('./jsx.js', import.meta.url).pathname] }); let n = 0; const w = new Map(); p.on('message', (m) => { if (m.ready) ok({ do: (code) => new Promise((r, no) => { w.set(++n, [r, no]); p.send({ id: n, eval: code }); }), stop: () => p.kill() }); else { const [r, no] = w.get(m.id); m.e ? no(new Error(m.e)) : r(m.r); } }); }); }
