// From a look and the things someone wears to what the drawing needs: which garments, which pictures, which colours.
import * as THREE from 'three';
import { unpackLook, shapeOf, SKINS, HAIRS, EYES, LIPS, LIDS, UNDER, OWN, LOOSE, NOHAIR, HAIRFILE, LOCKS, OWNLOCKS } from '../../../../shared/looks.js';
import { PARTS } from './build.js';

// pieces that are drawn by us instead of photographed
const DRAWN = new Set(['ride_helmet', 'cycle_helmet', 'headset', 'life_jacket', 'sandals', 'juttis', 'saree', 'scarf', 'headscarf', 'kufi', 'dupatta', 'cap', 'beanie', 'sunhat', 'turban', 'beret', 'headphones', 'bandana', 'sunglasses', 'aviators', 'glasses', 'glasses_round', 'watch', 'bangles', 'backpack', 'satchel', 'peaked', 'fire_helmet', 'hard_hat']);
const CURLY = new Set(['afro', 'bigcurls', 'curlybun', 'wavyshort', 'curlytop']);
const PLAIN = { [PARTS.legs]: '#2c3444', [PARTS.shoes]: '#1d1f25' };
const C = new THREE.Color(), TIP = new THREE.Color(), put = (v, c, a = 1) => { C.set(c); v.set(C.r, C.g, C.b, a); }, BASE = ['eye', 'mask', 'brows', 'scalp'];
// scalp: what is seen of the head under each kind of hair: none, all, or faded at the sides. The other styles bring their own soft edge along
const SCALP = { buzz: 0 }, LONG = { 9: 'beard_full', 10: 'beard_long' };
// things: [{ part, n: garment, l: its picture, a, b: colours, r: roughness, m: metal }]
export function styleOf(look, things = []) {
  const o = unpackLook(look), g = o.g, H = HAIRS[o.hc], T = HAIRS[o.ht], head = OWN[g][o.own], wear = things.map((t) => ({ ...t, part: PARTS[t.part], ...(DRAWN.has(t.n) ? { pic: `${t.l || t.n}_${g}` } : { fine: `${t.l || t.n}_${g}` }) })), tips = { a: H[0], b: o.ht === o.hc ? H[1] : T[1], r: 0.5 };
  const kind = wear.some((w) => w.n === 'headscarf') ? 'bald' : o.hair === 'own' && OWNLOCKS[head] ? OWNLOCKS[head] : o.hair === 'own' && NOHAIR.has(head) ? (g === 'm' ? 'short' : 'long') : o.hair, file = kind === 'own' ? LOOSE.has(head) && head : HAIRFILE[kind];
  if (LOCKS[kind]) wear.push({ part: PARTS.hair, n: `locks_${LOCKS[kind]}`, fine: CURLY.has(kind) ? 'strands_curly' : 'strands_straight', ...tips }); else if (file) wear.push({ part: PARTS.hair, n: `${kind === 'own' ? 'own' : 'hair'}_${file}`, fine: `hair_${file}`, ...tips }); if (g === 'm' && LONG[o.beard]) wear.push({ part: PARTS.beard, n: LONG[o.beard], pic: 'hair_straight', ...tips });
  const beard = g === 'm' ? (LONG[o.beard] ? 5 : o.beard) : 0, sheet = beard > 4 ? 'beards2' : 'beards1', pics = [`body_${g}`, ...BASE, sheet, ...wear.filter((w) => w.pic).map((w) => w.pic)];
  return { shape: { ...shapeOf(o), ownHair: kind === 'own' }, g, wear, pics, head, fine: [`${head}_1`, `${head}_2`, ...wear.filter((w) => w.fine).map((w) => w.fine)], paint(u, at, fine, G) {
    const A = u.uA.value, B = u.uB.value, L = u.uLay.value, skin = SKINS[o.skin]; L[0] = at(`body_${g}`); u.uHead.value.set(fine(`${head}_1`), fine(`${head}_2`), kind === 'own' ? 1 : 0, g === 'f' ? 1 : 0); u.uTone.value.fromArray(G.tone); L[2] = at('eye'); u.uFace.value.set(at('mask'), at('brows'), at(sheet), at('scalp')); put(A[0], skin, 0.55); const top = wear.find((w) => w.part === PARTS.top); put(B[0], (g === 'f' && (top?.n === 'suit' || top?.n === 'suit_check') && top.b) || top?.a || UNDER[o.under]); /* what shows of the vest in a low neck looks like lining */ put(A[1], skin, 0.55); put(A[2], '#d9cfc7', 0.12); put(B[2], EYES[o.eye][0], 0);
    put(u.uHair.value, H[0], 1); C.set(o.ht === o.hc ? H[1] : T[1]); u.uTip.value.set(C.r, C.g, C.b); put(u.uBeard.value, H[0], beard ? 0.95 : 0); u.uBrowSel.value.set(0, +(o.brows === 1), +(o.brows === 2), +(o.brows === 3)); const s = beard > 4 ? beard - 5 : beard - 1; u.uBeardSel.value.set(+(s === 0), +(s === 1), +(s === 2), +(s === 3)); const hairy = wear.find((w) => w.part === PARTS.hair), k = hairy?.fine && !fine(hairy.fine) && at('scalp') ? 0 : SCALP[kind] ?? (hairy && kind !== 'own' ? 2 : -1); /* under hair the head itself is dark at the back, so no gap ever shows skin */ u.uScalpSel.value.set(+(k === 0), +(k === 1), +(k === 2), 0); C.set(H[0]).lerp(TIP.set(H[1]), LOCKS[kind] ? 0.05 : 0.22); if (LOCKS[kind]) C.multiplyScalar(0.55); u.uScalp.value.set(C.r, C.g, C.b);
    C.set(skin); const lip = LIPS[o.lip]; if (lip) put(u.uLip.value, lip, 0.7); else u.uLip.value.set(0, 0, 0, 0); put(u.uLid.value, LIDS[o.lid] || '#5b3a34', LIDS[o.lid] ? 0.55 : 0); put(u.uBlush.value, '#c4584a', o.blush * 0.09); put(u.uLine.value, '#0c0808', o.line * 0.18);
    // a picture that did not arrive: such cloth is a plain slate blue, so nobody ever looks undressed, and hair is a closed dark cap
    for (const w of wear) { const n = w.fine ? fine(w.fine) : at(w.pic), bare = w.fine && !n && w.part !== PARTS.hair; L[w.part] = !w.fine ? n : w.part === PARTS.hair ? n : -n - 1; put(A[w.part], bare ? PLAIN[w.part] || '#46536b' : w.a || '#dddddd', w.r ?? 0.85); put(B[w.part], bare ? '#2c3444' : w.b || w.a || '#ffffff', w.m || 0); }
  } };
}
