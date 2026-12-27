// The red cross on white is a protected emblem and not ours to use. Medical things carry a white cross on green.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${d}/${f.name}`) : /\.(js|jsx)$/.test(f.name) ? [`${d}/${f.name}`] : []));
const red = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return v[0] > 140 && v[1] < 90 && v[2] < 90; };
test('no red cross anywhere', () => {
  const bad = []; for (const f of files(new URL('../client/src', import.meta.url).pathname)) for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    const boxes = [...line.matchAll(/k\.(?:box|soft)\('[^']+', ([-\d.]+), ([-\d.]+), ([-\d.]+), ([\d.]+), ([\d.]+), [\d.]+, (?:[\d.]+, )?'(#[0-9a-f]{6})'/g)].map((m) => ({ x: +m[1], y: +m[2] + m[5] / 2, z: +m[3], w: +m[4], h: +m[5], c: m[6] })).filter((b) => red(b.c));
    for (const a of boxes) for (const b of boxes) if (a !== b && Math.abs(a.x - b.x) < 0.02 && Math.abs(a.y - b.y) < 0.03 && Math.abs(a.z - b.z) < 0.05 && a.w > a.h * 1.8 && b.h > b.w * 1.8 && Math.abs(a.w - b.h) < 0.35 * a.w) bad.push(f.split('/').slice(-2).join('/'));
    if (/cross\(k,[^)]*(red|'#[cde][0-9a-f][0-4])/.test(line)) bad.push(f);
  }
  assert.deepEqual([...new Set(bad)], []);
});
