// The same bodies at work: what police, taxi or school put on an ordinary car. Only the extra pieces are made anew, the body is shared.
import { M, tint, of, curve, LIGHT } from './mesh.js';
import { hull, sides, flash } from './heavy.js';
import { round } from './shell.js';

import { OLIVE, TROOP_HULLS, slant } from './army.js';
import { FIRE_HULLS } from './trucks.js';
import { WARD_HULLS, BUS_HULLS } from './civic.js';

// writing and stripes come from one small picture per type. at: [z0, y0, z1, y1] on the side, z0 in front. pic: [u0, v0, u1, v1], from the upper left
export function decal(k, { sh, S, m }, [z0, y0, z1, y1], [u0, v0, u1, v1], base = M.paint, off = 0.004) {
  const f = (z) => (m > 0 ? (z0 - z) / (z0 - z1) : (z - z1) / (z0 - z1)); sh.panel(k, sh.dense([[z0, y0], [z1, y0], [z1, y1], [z0, y1]], 0.3, ([z, y]) => S(z, y)), base, { gap: 0, fold: 0, off, uv: (p) => { const q = sh.P(p[0], p[1]); return [u0 + (u1 - u0) * f(q[2]), 1 - (v0 + (v1 - v0) * ((y1 - q[1]) / (y1 - y0)))]; } });
}
// the same on front or back. x from -x1 to x1 around the middle
export function decalAcross(k, { sh }, map, [x1, y0, y1], [u0, v0, u1, v1], back, base = M.paint, off = 0.004) { k.stack.length; sh.panel(k, [map(0, y0), map(x1, y0), map(x1, y1), map(0, y1)], base, { gap: 0, fold: 0, off, uv: (p) => { const q = sh.P(p[0], p[1]), t = ((k.flip ? -1 : 1) * q[0] * (back ? -1 : 1)) / x1; return [(u0 + u1) / 2 + ((u1 - u0) / 2) * t, 1 - (v0 + (v1 - v0) * ((y1 - q[1]) / (y1 - y0)))]; } }); }
const coat = (h) => ({ ...tint(M.paint, h), p: 0, r: 0.34 });
export const text = (g, s, x, y, h, c, w = 9999, f = '"Barlow Condensed", "Arial Narrow", sans-serif') => { g.font = `800 ${h}px ${f}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = g.measureText(s).width; g.save(); g.translate(x, y); g.scale(Math.min(1, w / n), 1); g.fillText(s, 0, 0); g.restore(); };
const stencil = (a, b) => (g, w, h) => { text(g, a, w / 2, h * 0.26, h * 0.42, '#d8d6c4', w * 0.94); text(g, b, w / 2, h * 0.76, h * 0.42, '#d8d6c4', w * 0.94); };
const sign = (k, y, z, w, m = of(M.back, { c: [255, 196, 40], l: LIGHT.sign })) => { k.soft(0, y + 0.02, z, w + 0.05, 0.025, 0.2, 0.01, M.black); k.soft(0, y + 0.1, z, w, 0.14, 0.13, 0.03, m); };
const signText = (k, y, z, w, uv) => { const t = of(M.back, { c: [255, 196, 40], l: LIGHT.sign }); k.quad([-w / 2, y, z], [w / 2, y, z], [w / 2, y + 0.12, z], [-w / 2, y + 0.12, z], t, uv); k.quad([w / 2, y, -z], [-w / 2, y, -z], [-w / 2, y + 0.12, -z], [w / 2, y + 0.12, -z], t, uv); };

// what several services share. A shield of our own, a gate with a river below it
const shield = (g, x, y, u, r, ground = '#14305f') => { g.save(); g.translate(x, y); g.beginPath(); g.moveTo(-u * r * 0.9, -u * 0.8); g.lineTo(0, -u); g.lineTo(u * r * 0.9, -u * 0.8); g.lineTo(u * r * 0.9, u * 0.2); g.quadraticCurveTo(u * r * 0.8, u * 0.75, 0, u); g.quadraticCurveTo(-u * r * 0.8, u * 0.75, -u * r * 0.9, u * 0.2); g.closePath(); g.fillStyle = ground; g.fill(); g.lineWidth = u * 0.09; g.strokeStyle = '#d9a92e'; g.stroke(); g.fillStyle = '#f2f3f1'; const a = u * r; g.fillRect(-a * 0.55, -u * 0.35, a * 0.22, u * 0.6); g.fillRect(a * 0.33, -u * 0.35, a * 0.22, u * 0.6); g.fillRect(-a * 0.62, -u * 0.5, a * 1.24, u * 0.16); g.fillStyle = '#d9a92e'; for (const q of [0.34, 0.5]) g.fillRect(-a * 0.5, u * q, a, u * 0.07); g.restore(); };
const POLICE = (g, w, h) => {
  text(g, 'POLICE', w * 0.3, h * 0.26, h * 0.5, '#14305f', w * 0.58); text(g, 'POLICE', w * 0.3, h * 0.64, h * 0.25, '#f2f3f1', w * 0.5); text(g, 'TO SERVE THE CITY', w * 0.3, h * 0.895, h * 0.17, '#3a4a66', w * 0.56);
  const u = h * 0.24; shield(g, w * 0.67, h * 0.25, u, (w * 0.05) / u);
};
const RED = of(M.tail, { c: [255, 20, 24], l: LIGHT.red }), BLUE = of(M.tail, { c: [24, 74, 235], l: LIGHT.blue }), RAIL = tint(M.black, '#23262a');
const sheet = (k, { sh, S }, l, m, off = 0.0035) => sh.panel(k, sh.dense(l, 0.12, ([z, h]) => S(z, h)), m, { gap: 0, fold: 0, off });
const REDD = of(M.tail, { c: [46, 5, 7], l: LIGHT.red }), BLUED = of(M.tail, { c: [6, 12, 46], l: LIGHT.blue });
// small lamps nobody sees until they flash: behind the grille, at the top of the windscreen, in the rear window
const hidden = (y0, x = 0.3) => ({
  skin(k, { sh, F, m }) { sh.panel(k, [F(x, y0), F(x + 0.14, y0), F(x + 0.14, y0 + 0.03), F(x, y0 + 0.03)], m > 0 ? REDD : BLUED, { gap: 0, fold: k.q ? 0 : 0.012, off: 0.018, side: M.black }); },
  extra(k, { s }) { if (k.q === 2) return; const c = s.cab, at = (t) => c.y0 + (c.y1 - c.y0) * t, f = c.f0 + (c.f1 - c.f0) * 0.86 - 0.16, b = c.b0 + (c.b1 - c.b0) * 0.7 + 0.16; for (const e of [-1, 1]) { k.soft(e * 0.24, at(0.86), f, 0.24, 0.03, 0.04, 0.01, e < 0 ? REDD : BLUED); k.as(6, () => k.soft(e * 0.28, at(0.7), b, 0.24, 0.03, 0.04, 0.01, e < 0 ? BLUED : REDD)); } const t = c.y1 + (c.crown ?? 0.045) * 0.9; for (const [x, h] of [[0.3, 0.02], [-0.3, 0.02]]) k.cyl(x, t + 0.004, -1.0, 0.03, h, M.black, { seg: 10 }); },
});
const bars = (k, L, y, w) => k.as(7, () => { const z = L / 2 + 0.02; for (const x of [-0.34, 0.34]) k.soft(x, (y[0] + y[2]) / 2, z + 0.02, 0.06, y[2] - y[0] + 0.1, 0.08, 0.02, RAIL); for (const h of y) k.tube([[-w, h, z - 0.06], [-w + 0.1, h, z + 0.04], [w - 0.1, h, z + 0.04], [w, h, z - 0.06]], 0.02, RAIL, { seg: 9 }); for (const e of [-1, 1]) k.soft(e * 0.19, (y[1] + y[2]) / 2, z + 0.045, 0.14, 0.04, 0.03, 0.01, e < 0 ? RED : BLUE); });

export function kits(B) {
  const top = (b) => B[b].H, on = (base, over, kit, art) => ({ ...B[base], base, draw: (k) => B[base].kit(k, kit), art, ...over });
  // big vehicles: their hulls are laid out again, only the writing is drawn on them
  const heavy = (base, list, fn, art) => ({ ...B[base], base, art, draw: (k) => fn(k, list.map((o) => hull(k, o))) });
  return {
    taxi: on('compact', {}, {
      skin(k, c) { decal(k, c, [0.9, 0.6, -1.15, 0.73], [0, 0.5, 1, 0.75]); decal(k, c, [0.2, 0.42, -0.75, 0.56], [0, 0, 0.5, 0.5]); }, extra(k) { const y = top('compact'); sign(k, y - 0.02, -0.25, 0.44); k.at(0, 0, -0.25, () => signText(k, y + 0.02, 0.0665, 0.4, [0.5, 0.5, 1, 1])); },
    }, (g, w, h) => { text(g, 'CITY TAXI', w * 0.25, h * 0.27, h * 0.36, '#17181c', w * 0.46); text(g, 'TAXI', w * 0.75, h * 0.26, h * 0.46, '#17181c', w * 0.4); const s = h * 0.125; g.fillStyle = '#17181c'; for (let i = 0; i < w / s; i++) g.fillRect(i * s, h * 0.5 + (i % 2) * s, s, s); }),
    // black and white: the front doors white from sill to window, a blue line along the car, the shield on the doors
    police: on('suv', {}, {
      skin(k, c) {
        const { sh, S, m, q } = c, W = { ...tint(M.paint, '#f2f3f1'), p: 0, r: 0.32 }, D = c.s.doors, y = curve(c.s.belt), g = 0.006, lines = [2.0, 0.905, D[0], D[1], D[2], -1.9], sheet = (l, mm, off) => sh.panel(k, sh.dense(l, 0.12, ([z, h]) => S(z, h)), mm, { gap: 0, fold: 0, off });
        k.as(m > 0 ? 1 : 2, () => { const a = D[0] - g, b = D[1] + g, n = 6, top = Array.from({ length: n + 1 }, (_, i) => { const z = b + ((a - b) * i) / n; return [z, y(z) - 0.03]; }); sheet([[a, 0.42], [b, 0.42], ...top], W, 0.0035); decal(k, c, [a - 0.05, 0.71, b + 0.17, 0.92], [0, 0, 0.6, 0.5], W, 0.006); decal(k, c, [0.12, 0.46, -0.08, 0.69], [0.62, 0, 0.72, 0.5], W, 0.006); decal(k, c, [a - 0.05, 0.5, 0.2, 0.6], [0, 0.78, 0.6, 1], W, 0.006); });
        const blue = of(tint(M.gloss, '#2f6fd0'), { r: 0.3 }), strip = (a, b, h0, h1, mm) => sheet([[a, h0], [b, h0], [b, h1], [a, h1]], mm, 0.004); strip(1.86, D[0] + g, 0.92, 0.95, blue); k.as(m > 0 ? 3 : 4, () => strip(D[1] - g, D[2] + g + 0.012, 0.92, 0.95, blue)); strip(D[2] - g, -1.98, 0.92, 0.95, blue); k.as(6, () => decalAcross(k, c, c.R, [0.36, 1.0, 1.1], [0, 0.5, 0.6, 0.77], true, M.paint)); void q; void lines;
      },
      extra(k) {
        const y = top('suv') - 0.012; flash(k, y, 0.02, 1.24, { d: 0.28 }); if (k.q === 2) return; const rail = tint(M.black, '#23262a');
        // push bar, search lamp, aerials
        k.as(7, () => { for (const x of [-0.4, 0.4]) k.soft(x, 0.6, 2.4, 0.07, 0.5, 0.09, 0.02, rail); for (const h of [0.42, 0.62, 0.82]) k.tube([[-0.66, h, 2.36], [-0.56, h, 2.43], [0.56, h, 2.43], [0.66, h, 2.36]], 0.022, rail, { seg: 10 }); for (const s of [-1, 1]) { k.tube([[s * 0.66, 0.42, 2.36], [s * 0.68, 0.62, 2.34], [s * 0.66, 0.82, 2.36]], 0.022, rail, { seg: 10 }); k.soft(s * 0.2, 0.72, 2.435, 0.15, 0.045, 0.03, 0.01, s < 0 ? of(M.tail, { c: [255, 20, 24], l: LIGHT.red }) : of(M.tail, { c: [24, 74, 235], l: LIGHT.blue })); } });
        for (const s of [-1, 1]) k.at(s * 0.86, 1.19, 0.9, () => { k.lathe(0, 0, 0, [[0, -0.1], [0.045, -0.09], [0.066, -0.02], [0.068, 0.03]], rail, { axis: 'z', seg: 18 }); k.lathe(0, 0, 0, [[0.068, 0.03], [0.062, 0.034], [0, 0.03]], M.reflector, { axis: 'z', seg: 18 }); k.tube([[0, 0, -0.03], [-s * 0.07, -0.03, -0.05]], 0.012, rail, { seg: 6 }); }); for (const [x, h] of [[0.42, 0.5], [-0.42, 0.34]]) { k.cyl(x, y + 0.02, -1.5, 0.024, 0.05, M.black, { seg: 10 }); k.cyl(x, y + 0.04 + h / 2, -1.5, 0.0035, h, M.black, { seg: 5 }); }
        // blue and red lamps behind the rear window
        k.as(6, () => { for (const s of [-1, 1]) k.soft(s * 0.26, 1.5, -1.86, 0.28, 0.05, 0.04, 0.012, s < 0 ? of(M.tail, { c: [255, 20, 24], l: LIGHT.red }) : of(M.tail, { c: [24, 74, 235], l: LIGHT.blue })); });
      },
    }, POLICE),
    // the fast one of the police: a low saloon, white doors, one blue line from nose to tail
    police_fast: on('falkoren', {}, {
      skin(k, c) {
        const { s: C, m } = c, W = coat('#f2f3f1'), D = C.doors, y = curve(C.belt), g = 0.006, blue = of(tint(M.gloss, '#2f6fd0'), { r: 0.3 }), strip = (a, b) => sheet(k, c, [[a, 0.77], [b, 0.77], [b, 0.8], [a, 0.8]], blue, 0.004);
        k.as(m > 0 ? 1 : 2, () => { const a = D[0] - g, b = D[1] + g, n = 6; sheet(k, c, [[a, 0.4], [b, 0.4], ...Array.from({ length: n + 1 }, (_, i) => { const z = b + ((a - b) * i) / n; return [z, y(z) - 0.03]; })], W); decal(k, c, [a - 0.06, 0.575, b + 0.06, 0.755], [0, 0, 0.6, 0.5], W, 0.006); strip(a, b); }); k.as(m > 0 ? 3 : 4, () => { sheet(k, c, [[D[1] - g, 0.4], [D[2] + g + 0.1, 0.4], [D[2] + g + 0.02, 0.5], [D[2] + g + 0.02, y(D[2]) - 0.03], [D[1] - g, y(D[1]) - 0.03]], W, 0.013); decal(k, c, [D[1] - 0.24, 0.52, D[1] - 0.47, 0.75], [0.62, 0, 0.72, 0.5], W, 0.017); sheet(k, c, [[D[1] - g, 0.77], [D[2] + g + 0.02, 0.77], [D[2] + g + 0.02, 0.8], [D[1] - g, 0.8]], blue, 0.016); });
        strip(1.95, D[0] + g); strip(D[2] - g, -2.05); k.as(6, () => decalAcross(k, c, c.R, [0.34, 0.865, 0.95], [0, 0.5, 0.6, 0.77], true, M.paint));
      },
      extra(k, { top, s }) { const y = Math.max(...s.cab.roof.map((r) => r[1])) + 0.03; void top; flash(k, y, -0.3, 1.1, { d: 0.26 }); if (k.q === 2) return; bars(k, s.L, [0.34, 0.5, 0.66], 0.56); for (const [x, h] of [[0.36, 0.42], [-0.36, 0.28]]) { k.cyl(x, y + 0.0, -1.1, 0.022, 0.04, M.black, { seg: 9 }); k.cyl(x, y + 0.02 + h / 2, -1.1, 0.0033, h, M.black, { seg: 5 }); } },
    }, POLICE),
    // for taking prisoners to the city prison: grilles before every window behind, a lamp bar in front and one behind
    police_van: on('van', { sits: { ...B.van.sits, rest: [B.van.sits.rest[0], ...[-0.5, -1.15, -1.8].flatMap((z) => [[0.45, 0.74, z, -0.1], [-0.45, 0.74, z, -0.1]])] } }, {
      skin(k, c) {
        const { s: C, m } = c, W = coat('#f2f3f1'), blue = of(tint(M.gloss, '#2f6fd0'), { r: 0.3 }), g = 0.006, D = C.doors; for (const [a, b, p] of [[1.9, D[0] + g, 0], [D[0] - g, D[1] + g, m > 0 ? 1 : 2], [D[1] - g, D[2] + g, m > 0 ? 3 : 0], [D[2] - g, -2.3, 0]]) k.as(p, () => { sheet(k, c, [[a, 0.98], [b, 0.98], [b, 1.05], [a, 1.05]], blue, 0.004); });
        k.as(m > 0 ? 3 : 0, () => decal(k, c, [0.2, 0.71, -0.8, 0.95], [0, 0, 0.6, 0.5], W, 0.005)); k.as(m > 0 ? 1 : 2, () => decal(k, c, [0.95, 0.71, 0.72, 0.95], [0.62, 0, 0.72, 0.5], W, 0.005));
      },
      extra(k, { s }) {
        const y = Math.max(...s.cab.roof.map((r) => r[1])) + 0.035; flash(k, y, 0.55, 1.3, { d: 0.28 }); if (k.q === 2) return; k.soft(0, y + 0.03, -2.05, 1.0, 0.07, 0.1, 0.02, RAIL); for (const e of [-1, 1]) k.soft(e * 0.27, y + 0.035, -2.1, 0.36, 0.05, 0.04, 0.012, e < 0 ? RED : BLUE); bars(k, s.L, [0.44, 0.66, 0.88], 0.62);
        for (const z of [-0.5, -1.15, -1.8]) { k.soft(0, 0.68, z, 1.5, 0.08, 0.38, 0.02, tint(M.seat, '#2c3038')); k.soft(0, 0.98, z - 0.24, 1.5, 0.5, 0.06, 0.02, tint(M.seat, '#2c3038')); k.box(0, 0.5, z, 1.3, 0.3, 0.04, RAIL); }
        // a steel grille over the glass of the rear doors, and one behind the driver
        const c = s.cab, G = tint(M.iron, '#3b3e43'), z = (h) => c.b0 + (c.b1 - c.b0) * Math.min(1, Math.max(0, (h - c.y0) / (c.y1 - c.y0))) - 0.03, h = s.rearGlass.map((p) => p[1]), u = Math.min(...h) - 0.01, v = Math.max(...h) + 0.01, w = Math.max(...s.rearGlass.map((p) => p[0])); for (const e of [-1, 1]) k.as(e > 0 ? 6 : 4, () => { k.tube([[e * 0.03, u, z(u)], [e * w, u, z(u)], [e * (w - 0.02), v, z(v)], [e * 0.03, v, z(v)], [e * 0.03, u, z(u)]], 0.01, G, { seg: 5 }); for (let i = 1; i < 9; i++) { const x = e * (0.03 + ((w - 0.03) * i) / 9); k.tube([[x, u, z(u)], [x, v, z(v)]], 0.006, G, { seg: 4, cap: false }); } });
        for (let i = -8; i <= 8; i++) k.cyl(i * 0.095, 1.32, -0.16, 0.006, 0.9, G, { seg: 5 }); k.box(0, 0.86, -0.16, 1.66, 0.05, 0.03, RAIL); k.box(0, 1.77, -0.16, 1.5, 0.04, 0.03, RAIL);
      },
    }, POLICE),
    // the motorcycle: a tall screen, hard cases behind, lamps in front and one on a mast
    police_bike: { ...B.bike, base: 'bike', draw(k) {
      const W = coat('#f2f3f1'), Bl = tint(M.gloss, '#1f4f9f'), q = k.q, side = of(W, { r: 0.3 }); for (const e of [-1, 1]) { k.soft(e * 0.335, 0.64, -0.66, 0.2, 0.36, 0.5, 0.045, W, q ? 1 : 3); k.soft(e * 0.337, 0.8, -0.66, 0.205, 0.022, 0.505, 0.008, RAIL); const x = e * 0.4362; k.quad(...(e > 0 ? [[x, 0.56, -0.47], [x, 0.56, -0.85], [x, 0.71, -0.85], [x, 0.71, -0.47]] : [[x, 0.56, -0.85], [x, 0.56, -0.47], [x, 0.71, -0.47], [x, 0.71, -0.85]]), side, [0, 0.5, 0.6, 1]); k.tube([[e * 0.24, 0.5, -0.42], [e * 0.34, 0.44, -0.66], [e * 0.24, 0.5, -0.9]], 0.011, M.steel, { seg: 6 }); k.soft(e * 0.16, 0.99, 0.55, 0.1, 0.07, 0.05, 0.02, e < 0 ? RED : BLUE); }
      k.soft(0, 1.0, -0.94, 0.42, 0.26, 0.34, 0.05, W, q ? 1 : 3); k.soft(0, 1.05, -0.94, 0.428, 0.02, 0.348, 0.008, RAIL); k.soft(0, 1.0, -1.112, 0.3, 0.05, 0.012, 0.005, Bl); k.box(0, 0.86, -0.86, 0.26, 0.03, 0.3, RAIL);
      if (q === 2) return; k.tube([[-0.16, 1.1, -1.05], [-0.16, 1.46, -1.08]], 0.009, M.steel, { seg: 6 }); k.lathe(-0.16, 1.46, -1.08, [[0.036, 0], [0.036, 0.05], [0.024, 0.07], [0, 0.074]], BLUE, { seg: 14 });
      // the screen leans back and swells forward in the middle
      const r = (h, w, z) => Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * 2 - 1; return [t * w, h - (h > 1.2 ? 0.05 * t * t : 0), z - 0.1 * t * t]; }); const g = of(M.clear, { a: 0.3, c: [196, 210, 218] }); k.net([r(0.98, 0.2, 0.6), r(1.15, 0.24, 0.53), r(1.32, 0.22, 0.45), r(1.43, 0.14, 0.4)], g, { flip: true }); k.net([r(0.98, 0.2, 0.6), r(1.15, 0.24, 0.53), r(1.32, 0.22, 0.45), r(1.43, 0.14, 0.4)], g); k.tube([r(1.43, 0.14, 0.4)[0], r(1.32, 0.22, 0.45)[0], r(1.15, 0.24, 0.53)[0], r(0.98, 0.2, 0.6)[0]], 0.005, RAIL, { seg: 5 }); k.tube([r(1.43, 0.14, 0.4)[8], r(1.32, 0.22, 0.45)[8], r(1.15, 0.24, 0.53)[8], r(0.98, 0.2, 0.6)[8]], 0.005, RAIL, { seg: 5 });
    }, art: POLICE },
    // two that nobody should notice
    fib_suv: on('strathen', {}, hidden(0.6)),
    fib_car: on('arvessa', {}, hidden(0.38)),
    // the doctor on the way to a patient: quick, white, a green band with a white cross
    doctor: on('harvenn', {}, {
      skin(k, c) {
        const { s: C, m } = c, D = C.doors, g = 0.006, W = coat('#f3f4f2'), G = of(tint(M.gloss, '#0f7a45'), { r: 0.34 }), band = (a, b) => sheet(k, c, [[a, 0.78], [b, 0.78], [b, 0.86], [a, 0.86]], G, 0.013); k.as(m > 0 ? 1 : 2, () => { band(D[0] - g, D[1] + g); decal(k, c, [D[0] - 0.08, 0.56, D[1] + 0.1, 0.74], [0, 0, 0.74, 0.5], W, 0.004); }); k.as(m > 0 ? 3 : 4, () => { band(D[1] - g, D[2] + g + 0.02); decal(k, c, [D[1] - 0.2, 0.54, D[1] - 0.44, 0.75], [0.76, 0, 1, 1], W, 0.018); }); band(1.95, D[0] + g); band(D[2] - g, -2.05);
        k.as(6, () => decalAcross(k, c, c.R, [0.4, 0.97, 1.06], [0, 0.5, 0.74, 1], true, W));
      },
      extra(k, { s }) { const y = Math.max(...s.cab.roof.map((r) => r[1])) + 0.03; flash(k, y, -0.1, 1.12, { d: 0.26 }); if (k.q === 2) return; for (const x of [-0.42, 0.42]) k.tube([[x, y - 0.03, -0.5], [x, y + 0.03, -0.55], [x, y + 0.02, -1.35], [x, y - 0.06, -1.42]], 0.014, RAIL, { seg: 6 }); },
    }, (g, w, h) => { text(g, 'DOCTOR', w * 0.37, h * 0.26, h * 0.5, '#0f7a45', w * 0.7); text(g, 'CITY HOSPITAL', w * 0.37, h * 0.76, h * 0.42, '#1b3f7a', w * 0.7); g.fillStyle = '#0f7a45'; g.fillRect(w * 0.77, h * 0.04, w * 0.22, h * 0.92); g.fillStyle = '#ffffff'; g.fillRect(w * 0.855, h * 0.16, w * 0.05, h * 0.68); g.fillRect(w * 0.795, h * 0.4, w * 0.17, h * 0.2); }),
    school: on('city', {}, {
      skin(k, c) { decal(k, c, [0.62, 0.5, -0.85, 0.7], [0, 0, 1, 0.5]); }, extra(k) { const y = top('city'); k.soft(0, y + 0.1, -0.2, 0.62, 0.17, 0.12, 0.03, M.paint); k.at(0, 0, -0.2, () => { const m = tint(M.gloss, '#f4f1e8'); k.quad([-0.29, y + 0.03, 0.0605], [0.29, y + 0.03, 0.0605], [0.29, y + 0.17, 0.0605], [-0.29, y + 0.17, 0.0605], m, [0, 0, 1, 0.5]); k.quad([0.29, y + 0.03, -0.0605], [-0.29, y + 0.03, -0.0605], [-0.29, y + 0.17, -0.0605], [0.29, y + 0.17, -0.0605], m, [0, 0, 1, 0.5]); }); },
    }, (g, w, h) => { text(g, 'CITY DRIVING SCHOOL', w / 2, h * 0.27, h * 0.34, '#1a1b1e', w * 0.94); g.fillStyle = '#c22018'; g.fillRect(0, h * 0.62, h * 0.3, h * 0.3); text(g, 'L', h * 0.15, h * 0.78, h * 0.28, '#ffffff'); }),
    gov: on('family', {}, { extra(k) { if (k.q < 2) { k.both(() => k.tube([[0.72, 0.78, 1.78], [0.72, 1.08, 1.8]], 0.007, M.chrome, { seg: 5 })); k.quad([-0.72, 0.98, 1.8], [-0.72, 0.98, 1.62], [-0.72, 1.08, 1.62], [-0.72, 1.08, 1.8], tint(M.black, '#d9822b')); k.quad([-0.72, 0.98, 1.62], [-0.72, 0.98, 1.8], [-0.72, 1.08, 1.8], [-0.72, 1.08, 1.62], tint(M.black, '#d9822b')); } } }),
    firetruck: heavy('engine', FIRE_HULLS, (k, [C, B]) => {
      sides(k, (m) => { const c = { sh: B.sh, S: B.r.S, m }; decal(k, c, [0.7, 2.555, -3.3, 2.765], [0, 0, 1, 0.5], coat('#f1efe9'), 0.006); decalAcross(k, B, B.r.R, [0.5, 2.36, 2.56], [0, 0.5, 0.5, 1], true, coat('#b01c16'), 0.006); decalAcross(k, C, C.r.F0, [0.6, 2.6, 2.79], [0, 0.5, 0.5, 1], false, coat('#b01c16'), 0.006); });
    }, (g, w, h) => { text(g, 'CITY FIRE & RESCUE', w / 2, h * 0.25, h * 0.44, '#b01c16', w * 0.96); text(g, 'FIRE', w * 0.25, h * 0.76, h * 0.46, '#f1efe9', w * 0.46); }),
    ambulance: heavy('ward', WARD_HULLS, (k, [C, B]) => {
      sides(k, (m) => { const c = { sh: B.sh, S: B.r.S, m }; decal(k, c, [-0.2, 2.18, -2.5, 2.42], [0, 0, 1, 0.5], coat('#f3f4f2'), 0.004); decal(k, c, [-1.4, 1.22, -2.2, 1.98], [0.78, 0.5, 1, 1], coat('#f3f4f2'), 0.004); decal(k, c, [-0.05, 1.22, -1.2, 1.42], [0, 0.5, 0.75, 1], coat('#f3f4f2'), 0.004); decalAcross(k, B, B.r.F0, [0.68, 2.28, 2.44], [0, 0, 1, 0.5], false, coat('#f3f4f2'), 0.004); decalAcross(k, C, C.r.F0, [0.66, 1.0, 1.21], [0.86, 0, 0.14, 0.5], false, coat('#f3f4f2'), 0.004); k.as(m > 0 ? 6 : 4, () => decalAcross(k, B, B.r.R, [0.7, 2.19, 2.34], [0, 0, 1, 0.5], true, coat('#f3f4f2'), 0.005)); });
    }, (g, w, h) => { text(g, 'AMBULANCE', w / 2, h * 0.26, h * 0.5, '#b8232a', w * 0.96); text(g, 'CITY HOSPITAL', w * 0.375, h * 0.76, h * 0.36, '#1b3f7a', w * 0.7); g.fillStyle = '#0f7a45'; g.fillRect(w * 0.79, h * 0.53, w * 0.2, h * 0.44); g.fillStyle = '#ffffff'; g.fillRect(w * 0.87, h * 0.58, w * 0.04, h * 0.34); g.fillRect(w * 0.825, h * 0.69, w * 0.13, h * 0.12); }),
    bus: heavy('coach', BUS_HULLS, (k, [B]) => {
      const glow = of(M.back, { c: [255, 176, 40], l: LIGHT.sign }); sides(k, (m) => { const c = { sh: B.sh, S: B.r.S, m }; if (m > 0) { decal(k, c, [2.42, 0.56, 0.5, 0.8], [0, 0.5, 1, 1], coat('#14646f'), 0.006); } else decal(k, c, [2.2, 0.48, -2.2, 0.8], [0, 0.5, 1, 1], coat('#14646f'), 0.006); decalAcross(k, B, B.r.F0, [0.8, 2.66, 2.88], [0, 0, 1, 0.5], false, glow, 0.007); });
    }, (g, w, h) => { g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, w, h * 0.5); text(g, 'CITY BUS', w / 2, h * 0.26, h * 0.42, '#ffd9a0', w * 0.7); text(g, 'CITY TRANSPORT', w / 2, h * 0.76, h * 0.4, '#efe9da', w * 0.92); }),
    ...Object.fromEntries([['service', 'ROADS & TRAFFIC', '#3b2408', '#e2761a'], ['utility', 'WATER & POWER', '#1f6f96', '#eef0ee']].map(([n, words, ink, ground]) => [n, heavy(`${n}_body`, [], (k) => {
      const S = coat(ground); sides(k, (m) => { const z0 = -0.7, z1 = -2.66, P = [[1.099, 1.0, z0], [1.099, 1.0, z1], [1.099, 1.22, z1], [1.099, 1.22, z0]]; if (k.q < 2) k.quad(...P, S, m > 0 ? [0, 0.5, 1, 1] : [1, 0.5, 0, 1]); });
    }, (g, w, h) => { text(g, words, w / 2, h * 0.26, h * 0.42, ink, w * 0.96); })])),
    army_truck: heavy('troop', TROOP_HULLS, (k, [C]) => { sides(k, (m) => k.as(m > 0 ? 1 : 2, () => decal(k, { sh: C.sh, S: C.r.S, m }, [3.1, 1.27, 2.2, 1.58], [0.32, 0, 0.68, 0.5], OLIVE, 0.006))); decalAcross(k, C, C.r.F0, [0.27, 1.49, 1.67], [0.32, 0.5, 0.68, 1], false, OLIVE, 0.004); }, stencil('ARMY 24', 'TC 24')),
    army_jeep: on('scout', {}, { skin(k, c) { k.as(c.m > 0 ? 1 : 2, () => decal(k, c, [0.5, 0.6, -0.28, 0.86], [0.32, 0, 0.68, 0.5], OLIVE, 0.005)); } }, stencil('ARMY 11', 'TC 11')),
    army_carrier: heavy('eight', [], (k) => { if (k.q === 2) return; sides(k, (m) => { const P = [slant(0.62, 0.3, 0.04), slant(-0.2, 0.3, 0.04), slant(-0.2, 0.66, 0.04), slant(0.62, 0.66, 0.04)]; k.quad(...P, OLIVE, m > 0 ? [0.32, 0.5, 0.68, 1] : [0.68, 0.5, 0.32, 1]); }); }, stencil('ARMY 07', 'TC 07')),
    courier: on('van', {}, { skin(k, c) { decal(k, c, c.m > 0 ? [-0.92, 0.77, -2.0, 1.04] : [0.1, 0.72, -2.2, 1.1], [0, 0, 1, 1]); } }, (g, w, h) => { g.fillStyle = '#f3efe6'; g.fillRect(0, h * 0.84, w, h * 0.09); text(g, 'MARKET ROW COURIER', w / 2, h * 0.4, h * 0.5, '#f3efe6', w * 0.97); }),
  };
}
