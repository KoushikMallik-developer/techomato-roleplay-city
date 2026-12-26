// npm start: builds the game the first time, then opens the city.  npm run dev: the same with live reload.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cluster from 'node:cluster';
import crypto from 'node:crypto';
import { startApp } from './app.js';

const dev = process.argv.includes('--dev'), root = path.resolve(import.meta.dirname, '..');
let middleware = null;
if (dev) { const vite = await import('vite'); const s = await vite.createServer({ configFile: path.join(root, 'vite.config.js'), server: { middlewareMode: true }, appType: 'spa' }); middleware = s.middlewares; } else if (!fs.existsSync(path.join(root, 'dist', 'index.html'))) { console.log('Building the game, this happens once...'); await (await import('vite')).build({ configFile: path.join(root, 'vite.config.js'), logLevel: 'warn' }); }
const port = Number(process.env.PORT) || 3000;
// DOORS=4 opens four doors: helper programs that share the work of telling everyone what is around them. DOORS=auto picks a number
const want = String(process.env.DOORS || '0').trim(), cores = os.availableParallelism(), doors = dev ? 0 : want === 'auto' ? Math.max(0, Math.min(8, cores - 1)) : Math.max(0, Math.min(32, Math.floor(Number(want)) || 0));
const link = process.env.LINK_SECRET || (doors ? crypto.randomBytes(24).toString('hex') : undefined);
let app, closing = false;
try {
  app = await startApp(doors ? { port: 0, host: '127.0.0.1', link } : { port, middleware, link });
  if (doors) await openDoors();
} catch (e) { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Close the other program, or set PORT to another number.` : e); process.exit(1); }
function openDoors() {
  cluster.schedulingPolicy = cluster.SCHED_RR; cluster.setupPrimary({ exec: path.join(import.meta.dirname, 'door.js') });
  const fork = () => cluster.fork({ CITY_URL: `http://127.0.0.1:${app.port}`, LINK_SECRET: link, PORT: String(port) }); let open = 0;
  return new Promise((ok, no) => {
    cluster.on('listening', () => { if (++open === doors) ok(); });
    cluster.on('exit', (w, code) => { if (closing) return; if (open < doors) { no(Object.assign(new Error(`A door could not open (${code}). Is port ${port} busy?`))); return; } console.log('A door stopped, opening a new one'); setTimeout(() => !closing && fork(), 1000); });
    for (let i = 0; i < doors; i++) fork();
  });
}
const lan = Object.values(os.networkInterfaces()).flat().find((n) => n && n.family === 'IPv4' && !n.internal);
console.log(`\n  Techomato Citizens is open\n\n  On this computer:   http://localhost:${port}${lan ? `\n  On your network:    http://${lan.address}:${port}` : ''}\n  City records:       ${app.db.kind === 'postgres' ? 'PostgreSQL' : 'the data folder'}${doors ? `\n  Doors:              ${doors}` : ''}\n\n  Press Ctrl+C to close the city.\n`);
// a fault nobody caught: what the players did is saved before the program ends, so it can start again
process.on('uncaughtException', (e) => { console.error('The city stopped because of a fault:', e); if (closing) process.exit(1); closing = true; setTimeout(() => process.exit(1), 8000).unref(); for (const w of Object.values(cluster.workers || {})) w.process.kill(); Promise.resolve(app?.close()).catch(() => {}).finally(() => process.exit(1)); });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { if (closing) return; closing = true; console.log('Saving the city...'); for (const w of Object.values(cluster.workers || {})) w.process.kill(); await app.close().catch((e) => console.error(e)); process.exit(0); });
