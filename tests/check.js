// npm run check : everything a change has to pass before it goes to master, in about two minutes. Ends with an error when anything is wrong.
//   every test (npm test, with the real page and all its windows), the build, random play by many citizens with the books checked, and 120 players at once.
import { spawn } from 'node:child_process';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..'), t0 = performance.now(), bad = [];
const run = (name, args, good = () => null) => new Promise((ok) => {
  const t = performance.now(), k = spawn(process.execPath, args, { cwd: ROOT, env: { ...process.env, NODE_NO_WARNINGS: '1' } }); let out = ''; k.stdout.on('data', (d) => { out += d; }); k.stderr.on('data', (d) => { out += d; });
  k.on('close', (code) => { const why = code ? `ended with ${code}` : good(out); console.log(`${why ? 'WRONG' : 'fine '}  ${name}, ${Math.round((performance.now() - t) / 1000)} s${why ? `: ${why}` : ''}`); if (why) { bad.push(name); console.log(name === 'tests' ? out.split('\n').filter((l) => /^not ok|^\s+(error|location):|^# (pass|fail)/.test(l)).join('\n') : out.slice(-3000)); } ok(out); });
});
const vite = path.join(ROOT, 'node_modules/vite/bin/vite.js'), seed = Math.floor(Math.random() * 1e6), chaos = (n) => run(`random play (${n})`, ['tests/chaos.js', String(n), '24', '300']);
await run('tests', ['--test', '--test-force-exit', '--test-reporter=tap', '--test-concurrency=6', 'tests/*.test.js']);
await Promise.all([run('build', [vite, 'build', '--logLevel', 'error']), chaos(seed), chaos(seed + 1)]); // a seed that goes wrong goes wrong again: node tests/chaos.js <seed> 24 300
await run('120 players', ['tests/load.js', '120', '0', 'wide'], (o) => { const ms = Number(/city ([\d.]+) ms/.exec(o)?.[1]), on = Number(/(\d+) still connected/.exec(o)?.[1]); return !(ms < 40) ? `the city needs ${ms} ms for an update` : on !== 120 ? `${on} of 120 still connected` : null; });
console.log(bad.length ? `\nNot ready: ${bad.join(', ')}` : `\nReady to push, ${Math.round((performance.now() - t0) / 1000)} s`); process.exit(bad.length ? 1 : 0);
