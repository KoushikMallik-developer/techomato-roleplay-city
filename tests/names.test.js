// A name that nobody declared stops a screen the moment it is drawn, and neither the build nor the server tests notice. So every file is read for such names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { parseAst } from 'vite';

const ROOT = new URL('..', import.meta.url).pathname;
const files = ['client/src', 'server', 'shared'].flatMap((d) => readdirSync(ROOT + d, { recursive: true }).filter((f) => /\.jsx?$/.test(f)).map((f) => `${d}/${f}`));
const KNOWN = new Set([...Object.getOwnPropertyNames(globalThis), ...'arguments undefined Worker window document navigator location history screen localStorage sessionStorage indexedDB requestAnimationFrame cancelAnimationFrame matchMedia devicePixelRatio innerWidth innerHeight Image Audio AudioContext webkitAudioContext OffscreenCanvas RTCPeerConnection RTCSessionDescription RTCIceCandidate MediaStream MediaRecorder Notification KeyboardEvent PointerEvent MouseEvent TouchEvent HTMLElement HTMLInputElement HTMLCanvasElement Element Node CSS ResizeObserver IntersectionObserver MutationObserver ImageData ImageBitmap createImageBitmap FileReader Path2D DOMMatrix getComputedStyle addEventListener removeEventListener dispatchEvent caches self alert confirm'.split(' ')]);

export function strangers(code) {
  const made = new Set(), used = new Map();
  const bind = (n) => { if (!n) return; if (n.type === 'Identifier') made.add(n.name); else if (n.type === 'ObjectPattern') n.properties.forEach((p) => bind(p.type === 'RestElement' ? p.argument : p.value)); else if (n.type === 'ArrayPattern') n.elements.forEach(bind); else if (n.type === 'AssignmentPattern') bind(n.left); else if (n.type === 'RestElement') bind(n.argument); };
  const walk = (n, up, key) => {
    if (Array.isArray(n)) { for (const x of n) walk(x, up, key); return; } if (!n || typeof n.type !== 'string') return;
    if (n.type === 'VariableDeclarator') bind(n.id); else if (/^(Function|Class)/.test(n.type) || n.type === 'ArrowFunctionExpression') { bind(n.id); (n.params || []).forEach(bind); } else if (n.type === 'CatchClause') bind(n.param); else if (/^Import.*Specifier$/.test(n.type)) { bind(n.local); return; }
    if (n.type === 'Identifier' && !(up.type === 'MemberExpression' && key === 'property' && !up.computed) && !(/^(Property|MethodDefinition|PropertyDefinition)$/.test(up.type) && key === 'key' && !up.computed) && !/^(ExportSpecifier|LabeledStatement|BreakStatement|ContinueStatement|MetaProperty)$/.test(up.type)) used.set(n.name, n.start);
    for (const [k, v] of Object.entries(n)) if (v && typeof v === 'object') walk(v, n, k);
  };
  walk(parseAst(code), {}, ''); return [...used.keys()].filter((n) => !made.has(n) && !KNOWN.has(n));
}
test('every name in the game is declared somewhere', () => {
  assert.deepEqual(strangers("const a = useState(''); [fresh, setFresh] = useState(false);").sort(), ['fresh', 'setFresh', 'useState']);
  const bad = []; for (const f of files) { const { code } = transformSync(readFileSync(ROOT + f, 'utf8'), { loader: f.endsWith('x') ? 'jsx' : 'js', jsx: 'transform', format: 'esm', target: 'es2022' }); for (const n of strangers(code)) bad.push(`${f}: ${n}`); }
  assert.deepEqual(bad, []);
});
