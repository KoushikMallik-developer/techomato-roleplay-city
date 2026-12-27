// Hands out the built game and its pictures, models and sounds.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.hdr': 'application/octet-stream', '.bin': 'application/octet-stream' };
// the page runs its own code and nobody else's, cannot be put inside another site, and never asks for camera, place or payment. The microphone is for the voice chat
const POLICY = "script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
export const HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': POLICY, 'Permissions-Policy': 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)', 'Cross-Origin-Opener-Policy': 'same-origin' };

const look = (f) => { try { return fs.statSync(f, { throwIfNoEntry: false }); } catch { return undefined; } };
// bodies, clothes and movements are numbers in a row, so they shrink by half. Each is packed once and kept while there is room
const packed = new Map(); let held = 0;
const pack = (f, tag) => { const k = f + tag; let p = packed.get(k); if (!p) { p = fs.promises.readFile(f).then((b) => new Promise((ok, no) => { zlib.gzip(b, { level: 6 }, (e, z) => (e ? no(e) : ok(z))); })).then((z) => { held += z.length; if (held > 48e6) { packed.clear(); held = 0; } return z; }); packed.set(k, p); p.catch(() => packed.delete(k)); } return p; };
export function file(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, HEADERS); return res.end(); }
  // iPhones with iOS 15 and Safari before 16 know no finer word for the compact car models than this one
  const old = /Version\/(1[0-5]|\d)(\.\d+)* .*Safari\//.test(String(req.headers['user-agent'] || '').slice(0, 400)), more = old ? { 'Content-Security-Policy': POLICY.replace("'wasm-unsafe-eval'", "'unsafe-eval'") } : {};
  let rel; try { rel = decodeURIComponent(url); } catch { res.writeHead(400, HEADERS); return res.end(); }
  if (rel.length > 300 || /[\0-\x1f]/.test(rel)) { res.writeHead(404, HEADERS); return res.end('Not found'); } // nothing here has such a name
  const dir = rel.startsWith('/assets/') ? path.join(ROOT, 'public') : path.join(ROOT, 'dist');
  let f = path.join(dir, path.normalize(rel));
  if (f !== dir && !f.startsWith(dir + path.sep)) { res.writeHead(403, HEADERS); return res.end(); }
  let st = look(f);
  if (!st?.isFile()) { if (path.extname(rel)) { res.writeHead(404, HEADERS); return res.end('Not found'); } f = path.join(ROOT, 'dist', 'index.html'); st = look(f); if (!st) { res.writeHead(503, { ...HEADERS, ...more }); return res.end('The game is not built yet: run npm run build'); } }
  const tag = `"${st.size.toString(36)}-${st.mtimeMs.toString(36)}"`;
  const cache = f.endsWith('.html') ? 'no-cache' : rel.startsWith('/js/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600';
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, { ...HEADERS, ...more, ETag: tag, 'Cache-Control': cache }); return res.end(); }
  if (f.endsWith('.bin') && req.method === 'GET' && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) { pack(f, tag).then((z) => { res.writeHead(200, { ...HEADERS, ...more, 'Content-Type': TYPES['.bin'], 'Content-Encoding': 'gzip', 'Content-Length': z.length, Vary: 'Accept-Encoding', ETag: tag, 'Cache-Control': cache }); res.end(z); }, () => { res.writeHead(500, HEADERS); res.end(); }); return undefined; }
  res.writeHead(200, { ...HEADERS, ...more, 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Content-Length': st.size, ETag: tag, 'Cache-Control': cache });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
}
