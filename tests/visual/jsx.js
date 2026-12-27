// lets Node read the few .jsx files the game code asks for: node --import ./jsx.js play.js
import { registerHooks } from 'node:module'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { transformSync } from 'esbuild';
registerHooks({ load(url, ctx, next) { if (/\.css$/.test(url)) return { format: 'module', source: '', shortCircuit: true }; if (!/\.jsx$/.test(url)) return next(url, ctx); return { format: 'module', shortCircuit: true, source: transformSync(fs.readFileSync(fileURLToPath(url), 'utf8'), { loader: 'jsx', jsx: 'automatic', format: 'esm' }).code }; } });
