// The same bodies at work: what police, taxi or school put on an ordinary car. Only the extra pieces are made anew, the body is shared.
import { M, tint, of, LIGHT } from './mesh.js';
import { round } from './shell.js';

// writing and stripes come from one small picture per type. at: [z0, y0, z1, y1] on the side, z0 in front. pic: [u0, v0, u1, v1], from the upper left
export function decal(k, { sh, S, m }, [z0, y0, z1, y1], [u0, v0, u1, v1], base = M.paint, off = 0.004) {
  const f = (z) => (m > 0 ? (z0 - z) / (z0 - z1) : (z - z1) / (z0 - z1)); sh.panel(k, sh.dense([[z0, y0], [z1, y0], [z1, y1], [z0, y1]], 0.3, ([z, y]) => S(z, y)), base, { gap: 0, fold: 0, off, uv: (p) => { const q = sh.P(p[0], p[1]); return [u0 + (u1 - u0) * f(q[2]), 1 - (v0 + (v1 - v0) * ((y1 - q[1]) / (y1 - y0)))]; } });
}
// the same on front or back. x from -x1 to x1 around the middle
export function decalAcross(k, { sh }, map, [x1, y0, y1], [u0, v0, u1, v1], back, base = M.paint, off = 0.004) { k.stack.length; sh.panel(k, [map(0, y0), map(x1, y0), map(x1, y1), map(0, y1)], base, { gap: 0, fold: 0, off, uv: (p) => { const q = sh.P(p[0], p[1]), t = ((k.flip ? -1 : 1) * q[0] * (back ? -1 : 1)) / x1; return [(u0 + u1) / 2 + ((u1 - u0) / 2) * t, 1 - (v0 + (v1 - v0) * ((y1 - q[1]) / (y1 - y0)))]; } }); }
const text = (g, s, x, y, h, c, w = 9999, f = '"Barlow Condensed", "Arial Narrow", sans-serif') => { g.font = `800 ${h}px ${f}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = g.measureText(s).width; g.save(); g.translate(x, y); g.scale(Math.min(1, w / n), 1); g.fillText(s, 0, 0); g.restore(); };
// a flash bar on the roof
export function bar(k, y, z, w = 1.1, one = null) { k.soft(0, y + 0.02, z, w, 0.03, 0.26, 0.012, M.black); for (const s of [-1, 1]) { const m = one || (s < 0 ? of(M.tail, { c: [255, 20, 24], l: LIGHT.red }) : of(M.tail, { c: [20, 70, 255], l: LIGHT.blue })); k.soft(s * w * 0.29, y + 0.08, z, w * 0.4, 0.095, 0.23, 0.035, m); } k.soft(0, y + 0.075, z, w * 0.17, 0.085, 0.2, 0.02, M.gloss); }
const sign = (k, y, z, w, m = of(M.back, { c: [255, 196, 40], l: LIGHT.sign })) => { k.soft(0, y + 0.02, z, w + 0.05, 0.025, 0.2, 0.01, M.black); k.soft(0, y + 0.1, z, w, 0.14, 0.13, 0.03, m); };
const signText = (k, y, z, w, uv) => { const t = of(M.back, { c: [255, 196, 40], l: LIGHT.sign }); k.quad([-w / 2, y, z], [w / 2, y, z], [w / 2, y + 0.12, z], [-w / 2, y + 0.12, z], t, uv); k.quad([w / 2, y, -z], [-w / 2, y, -z], [-w / 2, y + 0.12, -z], [w / 2, y + 0.12, -z], t, uv); };

export function kits(B) {
  const top = (b) => B[b].H, on = (base, over, kit, art) => ({ ...B[base], base, draw: (k) => B[base].kit(k, kit), art, ...over });
  return {
    taxi: on('compact', {}, {
      skin(k, c) { decal(k, c, [0.9, 0.6, -1.15, 0.73], [0, 0.5, 1, 0.75]); decal(k, c, [0.2, 0.42, -0.75, 0.56], [0, 0, 0.5, 0.5]); }, extra(k) { const y = top('compact'); sign(k, y - 0.02, -0.25, 0.44); k.at(0, 0, -0.25, () => signText(k, y + 0.02, 0.0665, 0.4, [0.5, 0.5, 1, 1])); },
    }, (g, w, h) => { text(g, 'CITY TAXI', w * 0.25, h * 0.27, h * 0.36, '#17181c', w * 0.46); text(g, 'TAXI', w * 0.75, h * 0.26, h * 0.46, '#17181c', w * 0.4); const s = h * 0.125; g.fillStyle = '#17181c'; for (let i = 0; i < w / s; i++) g.fillRect(i * s, h * 0.5 + (i % 2) * s, s, s); }),
    police: on('suv', {}, {
      skin(k, c) { decal(k, c, [1.98, 0.68, -2.1, 0.86], [0, 0.5, 1, 1]); decal(k, c, [0.72, 0.86, -0.0, 1.04], [0, 0, 0.62, 0.5]); decalAcross(k, c, c.R, [0.36, 1.03, 1.12], [0, 0, 0.62, 0.5], true); }, extra(k) { bar(k, top('suv') - 0.01, 0.0, 1.16); if (k.q < 2) { k.box(0, 0.62, 2.4, 1.2, 0.05, 0.06, M.black); for (const x of [-0.42, 0.42]) k.tube([[x, 0.42, 2.38], [x, 0.62, 2.42], [x * 0.96, 0.86, 2.38]], 0.024, M.black, { seg: 6 }); } },
    }, (g, w, h) => { text(g, 'POLICE', w * 0.31, h * 0.26, h * 0.46, '#10213f', w * 0.56); g.fillStyle = '#17377a'; g.fillRect(0, h * 0.52, w, h * 0.27); g.fillStyle = '#b3211a'; g.fillRect(0, h * 0.84, w, h * 0.12); }),
    school: on('city', {}, {
      skin(k, c) { decal(k, c, [0.62, 0.5, -0.85, 0.7], [0, 0, 1, 0.5]); }, extra(k) { const y = top('city'); k.soft(0, y + 0.1, -0.2, 0.62, 0.17, 0.12, 0.03, M.paint); k.at(0, 0, -0.2, () => { const m = tint(M.gloss, '#f4f1e8'); k.quad([-0.29, y + 0.03, 0.0605], [0.29, y + 0.03, 0.0605], [0.29, y + 0.17, 0.0605], [-0.29, y + 0.17, 0.0605], m, [0, 0, 1, 0.5]); k.quad([0.29, y + 0.03, -0.0605], [-0.29, y + 0.03, -0.0605], [-0.29, y + 0.17, -0.0605], [0.29, y + 0.17, -0.0605], m, [0, 0, 1, 0.5]); }); },
    }, (g, w, h) => { text(g, 'CITY DRIVING SCHOOL', w / 2, h * 0.27, h * 0.34, '#1a1b1e', w * 0.94); g.fillStyle = '#c22018'; g.fillRect(0, h * 0.62, h * 0.3, h * 0.3); text(g, 'L', h * 0.15, h * 0.78, h * 0.28, '#ffffff'); }),
    gov: on('family', {}, { extra(k) { if (k.q < 2) { k.both(() => k.tube([[0.72, 0.78, 1.78], [0.72, 1.08, 1.8]], 0.007, M.chrome, { seg: 5 })); k.quad([-0.72, 0.98, 1.8], [-0.72, 0.98, 1.62], [-0.72, 1.08, 1.62], [-0.72, 1.08, 1.8], tint(M.black, '#d9822b')); k.quad([-0.72, 0.98, 1.62], [-0.72, 0.98, 1.8], [-0.72, 1.08, 1.8], [-0.72, 1.08, 1.62], tint(M.black, '#d9822b')); } } }),
    courier: on('van', {}, { skin(k, c) { decal(k, c, [0.1, 0.72, -2.2, 1.1], [0, 0, 1, 1]); } }, (g, w, h) => { g.fillStyle = '#c2571c'; g.fillRect(0, h * 0.84, w, h * 0.12); text(g, 'MARKET ROW COURIER', w / 2, h * 0.4, h * 0.42, '#c2571c', w * 0.95); }),
  };
}
