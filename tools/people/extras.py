"""Hats, glasses, scarves, bags, watches, sandals and the saree. python extras.py [names]"""
import sys, numpy as np, geo
from tailor import *
from paint import A, L as FL, blur, noise
from hair import AM, CZ, HC, unit, dirs, skull, tube, curve
from clothes import az, fabric, line, text, SHIELD, HEART, star, skirt, skirt_plain, border, shoe, camo
def grid(G, uv=None, wrap=False, flip=False):
    """a sheet from rows of points -> places, triangles, flat layout"""
    G = np.asarray(G, float); n, k = G.shape[:2]; idx = np.arange(n * k).reshape(n, k); a, b, c, d = idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]; t = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)]); t = t[:, ::-1] if flip else t
    if uv is None: uv = (0, 0, 1, 1)
    u0, v0, u1, v1 = uv; q = np.stack(np.meshgrid(np.linspace(v1, v0, n), np.linspace(u0, u1, k), indexing='ij'), 2)[..., ::-1].reshape(-1, 2); v = G.reshape(-1, 3); ok = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1) > 1e-10; t = t[ok]; return v, t, q[t]
def join(parts_): V, T_, U, I, m = [], [], [], [], 0; [None for _ in ()]; return _join(parts_)
def _join(P):
    V, T_, U, I, m = [], [], [], [], 0
    for i, (v, t, u) in enumerate(P): V.append(v); T_.append(t + m); U.append(u); I.append(np.full(len(v), i)); m += len(v)
    return np.concatenate(V), np.concatenate(T_), np.concatenate(U), np.concatenate(I)
def rigid(v, bone): w = np.zeros((len(v), len(NAMES))); w[:, BI[bone]] = 1; return w
def on(B, w, c): return (B.V[T[w]] * c[..., None]).sum(-2)
_fit = {}
def toB(B, P):
    """from the middle body's head to this body's head"""
    if B.g not in _fit: h = (B.head > 0.98) & (A[:NB, 1] > 1.58); p, q = A[:NB][h], B.V[h]; k = np.sqrt(((q - q.mean(0)) ** 2).sum() / ((p - p.mean(0)) ** 2).sum()); _fit[B.g] = (k, q.mean(0) - k * p.mean(0))
    k, t = _fit[B.g]; return P * k + t
def dome(B, brim, ease, rows=9, K=48, puff=None, close=True):
    """follows the skull above the line brim(angle), at a distance ease(f, angle); f: 0 at the brim, 1 on top"""
    a = np.arange(K + 1) / K * 360 - 180; y = brim(a); d = np.stack([np.sin(np.radians(a + 0.07)), 0 * a, np.cos(np.radians(a + 0.07))], 1); o = np.stack([d[:, 0] * 0.3, y, CZ + d[:, 2] * 0.3], 1); r, _ = AM.rays(o, -d); r0 = np.where(r > 0, 0.3 - r, 0.08); ear = np.abs(np.abs(a) - 96) < 16; r0 = np.where(ear, np.minimum(r0, 0.079), r0)
    for _ in range(3): r0 = np.r_[r0[0], 0.25 * r0[:-2] + 0.5 * r0[1:-1] + 0.25 * r0[2:], r0[-1]]
    r0[0] = r0[-1] = (r0[0] + r0[-1]) / 2; e = np.stack([d[:, 0] * r0, y, CZ + d[:, 2] * r0], 1); De = unit(e - HC); top = np.array([0.0002, 1, -0.05]); top /= np.linalg.norm(top); G = []
    for i in range(rows + 1):
        f = i / rows; D = unit(De * np.cos(f * np.pi / 2) + top * np.sin(f * np.pi / 2)) if f < 1 else np.repeat(top[None], K + 1, 0); p, w, c = skull(D); rr = np.linalg.norm(p - HC, axis=1); e0 = np.linalg.norm(e - HC, axis=1); q = HC + D * (np.where(f < 0.35, e0 * (1 - f / 0.35) + np.maximum(rr * (f / 0.35), 0), rr) + np.array([ease(f, x) for x in a]))[:, None]; G.append(q)
    return toB(B, np.array(G)), a
fl = lambda c: (lambda f, a: c)
def visor(G0, a, lo, hi, ln, drop, curl=0.35, rows=5, uv=(0, 0, 1, 0.2), flip=False):
    k = np.where((a >= lo - 1e-6) & (a <= hi + 1e-6))[0]; e = G0[k]; s = np.linspace(-1, 1, len(k)); R = []
    for i in range(rows + 1): f = i / rows; z = ln * f * np.sqrt(np.clip(1 - s ** 2 * 0.96, 0, 1)); R.append(e + np.stack([e[:, 0] * 0.05 * f, -drop * f - curl * 0.03 * f * s ** 2, z], 1))
    U = np.array(R); v, t, u = grid(U, uv, flip=not flip); n = np.array([0, -0.0025, 0]); v2, t2, u2 = grid(U + n, uv, flip=flip); v3, t3, u3 = grid(np.array([U[-1], U[-1] + n]), (uv[0], uv[3] * 0.9, uv[2], uv[3] * 0.95), flip=flip); return [(v, t, u, (0, 1, 0)), (v2, t2, u2, (0, -1, 0)), (v3, t3, u3, (0, 0, 1))]  # its front edge is closed
sm2 = lambda a, b, x: ss(a, b, x)
def out(p):
    """turns a piece so that its faces look away from its middle, or along the direction given with it"""
    v, t, u = p[:3]; n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); m = v[t].mean(1); s = (n @ np.array(p[3], float)).sum() if len(p) > 3 else ((m - (v.min(0) + v.max(0)) / 2) * n).sum(); return (v, t, u) if s >= 0 else (v, t[:, ::-1], u[:, ::-1])
def pack_(B, P, bone='head', lay=10, tris=(900, 320, 120), paintf=None, hide=False, hats=True, **k):
    v, t, u, i = _join([out(p) for p in P]); o = dict(v=v, t=t, uvc=u, w=rigid(v, bone) if isinstance(bone, str) else bone(v), tris=tris, lay=lay, fold=0, deep=0, paintf=paintf, extra=dict(id=i.astype(float)), hem=0.0, reach=0.10); o.update(k); o.setdefault('hidef', (lambda h, p, L: h & (L['part'] < 2)) if hats else (lambda h, p, L: h & False)); return o
def flat(m=None, s=None, h=None):
    """paint by pieces: m, s: mask and shade as functions of the numbers of the picture"""
    def f(X): q = fabric(X, 0.6); return q * (s(X) if s else 1), (m(X) if m else 0 * q) + 0 * q, (h(X) if h else 0 * q) + 0 * q
    return f
UV = lambda X: np.meshgrid((np.arange(X['S']) + 0.5) / X['S'], (np.arange(X['S']) + 0.5) / X['S'])
brow = lambda y0, y1, tilt=0: (lambda a: 1.0 * (y0 + (y1 - y0) * (0.5 - 0.5 * np.cos(np.radians(a)))))
def cap(B):
    G, a = dome(B, brow(1.612, 1.578), lambda f, x: 0.012 + 0.010 * np.sin(f * np.pi / 2), 8); v = [grid(G, (0, 0.25, 1, 1), flip=False)] + visor(G[0], a, -52, 52, 0.078, 0.012); top = G[-1, 0]; bt = [top + np.array([np.sin(x) * r, y, np.cos(x) * r]) for r, y in ((0.009, 0), (0.007, 0.004), (0.0002, 0.006)) for x in np.arange(9) / 8 * 2 * np.pi]; v.append(grid(np.array(bt).reshape(3, 9, 3), (0, 0.2, 0.2, 0.24)))
    def p(logo):
        def f(X): u, w = UV(X); s = fabric(X); c = w > 0.25; seam_ = line(((u * 6) % 1 - 0.5) / 6, 0.0016) * c; band = c & (w < 0.275); s *= 1 - 0.18 * seam_ - 0.10 * band; bill = w < 0.205; s *= np.where(bill, 1 - 0.10 * (np.sin(w * 2 * np.pi / 0.028) > 0.75), 1); m = np.where(w < 0.245, 1.0, 0); m = np.maximum(m, logo(u, w)) if logo else m; return s, m, 0.0008 * seam_
        return f
    st = star(0.5, 0.5, 0.48, 5, 0.42); from PIL import Image, ImageDraw
    def lg(shape, x0=0.45, x1=0.55, y0=0.36, y1=0.58):
        im = Image.new('L', (1024, 1024)); d = ImageDraw.Draw(im); [d.polygon([((x0 + (x1 - x0) * a_) * 1024, (y0 + (y1 - y0) * b_) * 1024) for a_, b_ in s], fill=int(255 * c)) for s, c in shape]; g = np.asarray(im, float) / 255; return lambda u, w: g
    return pack_(B, v, tris=(1000, 340, 120), paintf={'cap': p(None), 'cap_star': p(lg([(st, 1)])), 'cap_army': lambda X: camo(lambda Y: p(None)(Y))(X)})
def peaked(B):
    """the peaked cap of a police officer: a band, a wide flat crown, a short shiny peak"""
    G, a = dome(B, brow(1.618, 1.590), fl(0.010), 9); r = G.copy(); e = G[0]; c = e.mean(0); R = []
    for y, k in ((0, 1.0), (0.034, 1.02), (0.036, 1.03), (0.058, 1.20), (0.070, 1.28), (0.076, 1.24), (0.080, 0.9), (0.082, 0.45), (0.083, 0.001)): q = c + (e - c) * [k, 1, k]; q[:, 1] = e[:, 1] * (1 - min(1, y / 0.07)) + (c[1]) * min(1, y / 0.07) + y + 0.020 * np.cos(np.radians(a)) * (y > 0.05) * k; R.append(q)
    P = [grid(R, (0, 0.25, 1, 1))] + visor(e, a, -50, 50, 0.052, 0.024, 0.6); f0 = R[2][len(a) // 2]
    def bd(shape):
        def f(X): u, w = UV(X); s = fabric(X); q = (w - 0.25) / 0.75; band = (q > 0) & (q < 0.24); s *= np.where(band, 0.9, 1) * (1 - 0.2 * line(q - 0.25, 0.006)); bill = w < 0.205; g = text_uv(X['S'], shape, 0.46, 0.54, 0.28, 0.44); m = np.where(bill, 0, g); s = np.where(bill, 0.35, s); return s, np.maximum(m, band * (np.abs(q - 0.03) < 0.012)), 0.001 * g
        return f
    return pack_(B, P, tris=(1000, 340, 120), paintf={'police_cap': bd(SHIELD), 'medic_cap': bd(HEART)}, hidef=lambda h, p, L: (p[:, 1] > toB(B, np.array([0, 1.600, 0]))[1]) & (L['part'] == 1))
def text_uv(S, shape, x0, x1, y0, y1):
    from PIL import Image, ImageDraw
    im = Image.new('L', (S, S)); d = ImageDraw.Draw(im); [d.polygon([((x0 + (x1 - x0) * a) * S, (y0 + (y1 - y0) * b) * S) for a, b in s], fill=int(255 * c)) for s, c in shape]; return blur(np.asarray(im, float) / 255, 0.8)
def helmet(B, front=0.040, back=0.028, ridge=0.0):
    G, a = dome(B, brow(1.620, 1.600), lambda f, x: 0.022 + 0.014 * np.sin(f * np.pi / 2), 9); t = np.abs(a); ln = np.interp(t, [0, 60, 120, 180], [front, 0.016, 0.018, back]); e = G[0]; d = unit((e - e.mean(0)) * [1, 0, 1]); rim_ = [e + d * ln[:, None] * f + np.array([0, -0.010 * f - 0.012 * (back > 0.05) * f, 0]) * 1.0 for f in (1.0, 0.95, 0.5, 0)]; R = np.concatenate([[rim_[0] + [0, -0.004, 0]], rim_, G[1:]])
    if ridge: x = R[..., 0]; z = R[..., 2]; top = np.clip((R[..., 1] - 1.66) / 0.05, 0, 1); R[..., 1] += ridge * np.exp(-((x / 0.014) ** 2)) * top
    under = grid(np.array([e, rim_[0] + [0, -0.004, 0]]), (0, 0, 1, 0.08)) + ((0, -1, 0),)
    def p(badge=None, stripe=False):
        def f(X): u, w = UV(X); s = 1 + 0.01 * noise(X['S'], 60, 3, 2); g = text_uv(X['S'], badge, 0.455, 0.545, 0.42, 0.62) if badge else 0 * s; m = np.maximum(g, ((w > 0.52) & (w < 0.55)) * 1.0 if stripe else 0); return s, m, 0.001 * g
        return f
    return G, a, pack_(B, [grid(R, (0, 0.1, 1, 1)), under], tris=(900, 320, 120), paintf={'hard_hat': p(), 'fire_helmet': p(SHIELD, True)})
def hard_hat(B): return helmet(B)[2]
def fire_helmet(B): o = helmet(B, 0.045, 0.085, 0.012)[2]; o['paintf'] = {'fire_helmet': o['paintf']['fire_helmet']}; return o
def hard(B): o = hard_hat(B); o['paintf'] = {'hard_hat': o['paintf']['hard_hat']}; return o
def beanie(B):
    G, a = dome(B, brow(1.604, 1.545), lambda f, x: 0.010 + 0.016 * f ** 1.5, 8); e, n = G[0], G[1]; d = unit((e - e.mean(0)) * [1, 0, 1]); cuff = [e + d * 0.001, e + d * 0.0065 + [0, -0.004, 0], e * 0.55 + G[2] * 0.45 + d * 0.0075, G[2] + d * 0.002, G[2]]; R = np.concatenate([cuff, G[2:]])
    def f(X): u, w = UV(X); r = np.sin(u * 2 * np.pi * 90); s = fabric(X) * (1 + 0.07 * r); m = 1.0 * ((w > 0.62) & (w < 0.68)); return s, m, 0.0009 * r
    return pack_(B, [grid(R)], tris=(800, 280, 110), paintf={'beanie': f})
def sunhat(B, wide=0.085, name='sunhat'):
    G, a = dome(B, brow(1.618, 1.594), lambda f, x: 0.014 + 0.012 * np.sin(f * np.pi / 2), 8); e = G[0]; d = unit((e - e.mean(0)) * [1, 0, 1]); w = lambda k: e + d * wide * k + np.array([0, -0.030, 0]) * k ** 1.6 + np.stack([0 * a, 0.018 * np.abs(np.sin(np.radians(a))) * k ** 2, 0 * a], 1); R = np.concatenate([[w(1.0) + [0, -0.003, 0]], [w(k) for k in (1.0, 0.75, 0.5, 0.25)], G]); un = grid(np.array([e + [0, -0.003, 0], w(0.5) + [0, -0.003, 0], w(1.0) + [0, -0.003, 0]]), (0, 0, 1, 0.3)) + ((0, -1, 0),)
    def f(X): u, w_ = UV(X); q = np.sin(u * 2 * np.pi * 160) * np.sin(w_ * 2 * np.pi * 70); s = fabric(X) * (1 + 0.10 * q); m = 1.0 * ((w_ > 0.42) & (w_ < 0.53)); return s, m, 0.0008 * q * (1 - m)
    return pack_(B, [grid(R), un], tris=(1000, 340, 130), paintf={name: f})
def turban(B):
    G, a = dome(B, lambda x: np.interp(np.abs(x), [0, 50, 96, 140, 180], [1.612, 1.598, 1.580, 1.548, 1.540]), lambda f, x: 0.013 + 0.027 * np.sin(np.clip(f * 1.15, 0, 1) * np.pi) ** 0.8 + 0.010 * f, 16, 60); c = G.mean((0, 1)); n = unit(G - c); f = np.linspace(0, 1, len(G))[:, None]; s = np.sign(a)[None] * 1.0; t = np.abs(a)[None] / 180; ph = f * 7.5 + 2.2 * np.clip(1 - t * 1.8, 0, 1) * (1 + 0.35 * s); fold = np.abs((ph % 1) - 0.5) * 2; G = G + n * (0.009 * np.sqrt(np.clip(1 - fold ** 2, 0, 1)) - 0.004)[..., None] * (f < 0.99)[..., None]
    def pt(X): u, w = UV(X); aa = np.abs(u - 0.5) * 2; ph_ = w * 7.5 + 2.2 * np.clip(1 - aa * 1.8, 0, 1) * np.where(u > 0.5, 1.35, 0.65); q = np.abs((ph_ % 1) - 0.5) * 2; return fabric(X) * (1 - 0.35 * sm2(0.82, 1.0, q)), 0 * u, 0.0006 * np.sin(ph_ * 2 * np.pi * 5)
    return pack_(B, [grid(G)], tris=(1700, 520, 180), paintf={'turban': pt})
def beret(B):
    G, a = dome(B, brow(1.616, 1.580), lambda f, x: 0.009 + 0.030 * np.sin(np.clip(f * 1.3, 0, 1) * np.pi) ** 0.7, 10); k = np.linspace(0, 1, len(G))[:, None]; G[..., 0] += -0.030 * np.sin(k * np.pi / 2); G[..., 1] -= 0.020 * k * np.clip(-(G[..., 0]) / 0.1, 0, 1) + 0.012 * k
    def f(X): u, w = UV(X); g = text_uv(X['S'], [(star(0.5, 0.5, 0.48, 5, 0.42), 1)], 0.57, 0.62, 0.10, 0.22); return fabric(X) * np.where(w < 0.08, 0.7, 1), g, 0.001 * g
    return pack_(B, [grid(G)], tris=(800, 280, 110), paintf={'beret': f})
def headphones(B):
    P = []; y0 = 1.560; top = 1.682; ang = np.linspace(-1, 1, 17) * np.pi / 2; pts = np.stack([np.sin(ang) * 0.086, y0 + 0.03 + (top - y0 - 0.03) * np.cos(ang) ** 0.75, np.full(17, 0.048)], 1); P.append(tube(pts, 0.0075, 8, 0, 0.45, 0.02, 0.45, 1.6))
    for s in (1, -1):
        c = np.array([s * 0.083, y0, 0.052]); R = []
        for x, r in ((-0.012, 0.020), (-0.012, 0.034), (0.004, 0.038), (0.014, 0.034), (0.018, 0.024), (0.018, 0.0005)): an = np.arange(17) / 16 * 2 * np.pi; R.append(c + np.stack([np.full(17, s * x), np.cos(an) * r * 1.12, np.sin(an) * r], 1))
        P.append(grid(R, (0.5, 0, 1, 1), flip=s > 0))
    P = [(toB(B, v), t, u) for v, t, u in P]; return pack_(B, P, tris=(620, 260, 100), paintf={'headphones': flat(lambda X: (lambda u, w: 1.0 * ((u > 0.5) & (w < 0.32)))(*UV(X)))}, hats=False)
def glasses(B, kind):
    e = paint.K[B.g]['eye']; w_, h_, pw = dict(round=(0.023, 0.0215, 2.0), square=(0.0265, 0.0175, 5.0), sun=(0.029, 0.0205, 3.6), aviator=(0.0285, 0.0225, 2.5))[kind]; cx = 0.0338; cy = e[1] - 0.001; zf = lambda x: e[2] + 0.027 - 0.9 * np.abs(x) ** 1.0 * 0.06 - 2.8 * np.abs(x) ** 2; an = np.arange(25) / 24 * 2 * np.pi; r = 0.0017 if kind in ('round', 'aviator') else 0.0026; P = []
    def shp(k=1.0): x = np.sign(np.cos(an)) * np.abs(np.cos(an)) ** (2 / pw) * w_ * k; y = np.sign(np.sin(an)) * np.abs(np.sin(an)) ** (2 / pw) * h_ * k; y = np.where(y < 0, y * (1.12 if kind == 'aviator' else 1), y * (0.86 if kind == 'aviator' else 1)); return x, y
    for s in (1, -1):
        x, y = shp(); ring = np.stack([s * cx + x, cy + y, zf(s * cx + x)], 1); P.append(tube(ring, r, 6, 0, 0.4, 0.02, 0.45)) 
        if kind in ('sun', 'aviator'): c = np.array([s * cx, cy, zf(cx) + 0.0025]); P.append(grid(np.array([ring, ring * 0.5 + c * 0.5 + [0, 0, 0.001], np.repeat(c[None], 25, 0)]), (0.5, 0.5, 1, 1)))
        x0 = s * (cx + w_); hinge = np.array([x0, cy + h_ * 0.35, zf(x0)]); ear = np.array([s * 0.0795, cy + 0.006, 0.066]); P.append(tube(np.array([hinge, hinge + [s * 0.003, 0, -0.006], ear * 0.6 + hinge * 0.4 + [s * 0.004, 0, 0], ear, ear + [-s * 0.002, -0.022, -0.020]]), [r * 1.1, r * 1.3, r * 1.2, r * 1.2, r], 6, 0, 0.4, 0.02, 0.45))
    P.append(tube(np.array([[-(cx - w_) * 1.05, cy + h_ * 0.25, zf(cx - w_)], [0, cy + h_ * 0.42, zf(0) + 0.002], [(cx - w_) * 1.05, cy + h_ * 0.25, zf(cx - w_)]]), r, 6, 0, 0.4, 0.02, 0.45)); name = dict(round='glasses_round', square='glasses', sun='sunglasses', aviator='aviators')[kind]
    if kind == 'aviator': P.append(tube(np.array([[-(cx - w_ * 0.6), cy + h_ * 0.80, zf(cx - w_ * 0.6)], [0, cy + h_ * 0.86, zf(0) + 0.001], [(cx - w_ * 0.6), cy + h_ * 0.80, zf(cx - w_ * 0.6)]]), r, 6, 0, 0.4, 0.02, 0.45))
    return pack_(B, P, lay=9, tris=(760, 300, 90), paintf={name: flat(lambda X: (lambda u, w: 1.0 * ((u > 0.49) & (w > 0.49)))(*UV(X)), lambda X: (lambda u, w: np.where((u > 0.49) & (w > 0.49), 0.8 + 0.5 * (w - 0.5), 1))(*UV(X)))}, hats=False)
def around(B, y, a, gap=0.010, cz=None, maxr=0.2):
    """places round the neck or the waist, at a distance from the skin"""
    cz = B.cz if cz is None else cz; d = np.stack([np.sin(a), 0 * a, np.cos(a)], -1); o = np.stack([d[..., 0] * maxr, y + 0 * a, cz + d[..., 2] * maxr], -1); r, _ = B.mesh.rays(o.reshape(-1, 3), -d.reshape(-1, 3)); r = np.where(r > 0, maxr - r, 0.05).reshape(a.shape); return np.stack([d[..., 0] * (r + gap), y + 0 * a, cz + d[..., 2] * (r + gap)], -1)
def body_w(B, sm_=8): return lambda v: (lambda i, c, _: (W[:NB][i] * c[:, :, None]).sum(1))(*on_body(B, v))
def neck_w(B):
    def f(v): w = np.zeros((len(v), len(NAMES))); nk = B.neck; k = sm(nk + 0.075, nk + 0.02, v[:, 1]); w[:, BI['neck_01']] = 1 - k; w[:, BI['spine_03']] = k; return w
    return f
def bandana(B):
    """a square cloth folded to a triangle and tied round the neck"""
    K = 41; a = (np.arange(K) / (K - 1) * 2 - 1) * np.pi; nz = B.j['neck_01'][2] + 0.012; fr = np.clip(np.cos(a), 0, 1); R = []
    for i, (dy, g) in enumerate(((0.052, 0.008), (0.056, 0.014), (0.034, 0.021), (0.012, 0.024))): y = B.neck + dy - 0.020 * fr + 0.012 * (1 - fr); R.append(around(B, y, a, g, nz, 0.17))
    for i in range(1, 7): f = i / 6; y = B.neck + 0.012 - 0.020 * fr + 0.012 * (1 - fr) - 0.118 * f * np.clip(1 - np.abs(a) / 1.35, 0, 1); q = around(B, y, a * (1 - 0.12 * f), 0.026 - 0.004 * f, nz, 0.24); q[:, 2] = np.maximum(q[:, 2], R[-1][:, 2] + 0.000 * f) * fr + q[:, 2] * (1 - fr); R.append(q)
    G = np.array(R); G[:, 0] = G[:, -1] = (G[:, 0] + G[:, -1]) / 2; kn = B.neck + 0.03; back = G[2, 0]; P = [grid(G, (0, 0, 1, 1), flip=False)]; P.append(tube(np.array([back + [0, 0.006, -0.002], back + [0, -0.012, -0.008], back + [0.018, -0.05, -0.010]]), [0.010, 0.012, 0.004], 7, 0, 0.1, 0.9, 1.0)); P.append(tube(np.array([back + [0, 0.004, -0.002], back + [0, -0.012, -0.008], back + [-0.022, -0.045, -0.010]]), [0.008, 0.011, 0.004], 7, 0, 0.1, 0.9, 1.0))
    def f(X):
        u, w = UV(X); s = fabric(X); x = (u * 14) % 1 - 0.5; y = (w * 10) % 1 - 0.5; r = np.hypot(x, y); m = (np.abs(r - 0.30) < 0.05) | (r < 0.12) | ((np.abs(np.abs(x) - 0.46) < 0.03) & (np.abs(np.abs(y) - 0.46) < 0.03)); edge = (w < 0.05); return s * (1 - 0.12 * sm2(0.3, 0.9, np.abs(np.sin(w * 9 + 2 * np.sin(u * 20))))), np.where(edge, 1.0, m * 0.9), 0.0010 * np.sin(w * 30 + 3 * np.sin(u * 20))
    return pack_(B, P, bone=neck_w(B), lay=9, tris=(900, 320, 110), paintf={'bandana': f}, hats=False)
def scarf(B):
    K = 37; a = (np.arange(K) / (K - 1) * 2 - 1) * np.pi; nz = B.j['neck_01'][2] + 0.012; ring = around(B, B.neck + 0.030 - 0.018 * np.cos(a), a, 0.030, nz, 0.17); ring[0] = ring[-1]; ring2 = ring * [1.12, 1, 1.12] + [0, -0.030, -0.12 * nz]; ring2[0] = ring2[-1]; P = [tube(ring, 0.024, 9, 0, 1, 0.0, 1.0, 1.0), tube(ring2, 0.024, 9, 0, 1, 0, 1.0, 1.0)]
    for s, l in ((0.055, 0.36), (-0.040, 0.30)): y = np.linspace(B.neck - 0.02, B.neck - 0.02 - l, 10); x = np.linspace(-0.040, 0.040, 5); G = np.array([around(B, np.full(5, q), np.arctan2(s + x * (0.7 + 0.3 * i / 9), 0.13), 0.030, B.cz, 0.3) for i, q in enumerate(y)]); P += [grid(G, (0, 0, 1, 1)) + ((0, 0, 1),), grid(G - [0, 0, 0.004], (0, 0, 1, 1), flip=True) + ((0, 0, -1),)]
    def f(X): u, w = UV(X); r = np.sin(u * 2 * np.pi * 34); st = (np.abs(((w * 5) % 1) - 0.5) < 0.16); return fabric(X) * (1 + 0.06 * r), 1.0 * st, 0.0008 * r
    return pack_(B, P, bone=lambda v: weights_soft(B, v), lay=9, tris=(1100, 380, 130), paintf={'scarf': f}, hats=False)
def weights_soft(B, v): w = body_w(B)(v); k = sm(B.neck - 0.02, B.neck + 0.03, v[:, 1])[:, None]; w = w * (1 - k) + neck_w(B)(v) * k; bad = [BI[n] for n in NAMES if 'arm' in n or 'hand' in n]; w[:, bad] = 0; return w / np.maximum(w.sum(1, keepdims=True), 1e-6)
def tie(B, end=None):
    """hangs from a knot under the collar and falls straight from the fullest point of the chest"""
    k0 = B.neck - 0.012; y = np.linspace(k0 - 0.014, end or B.waist - 0.03, 16); wd = np.interp(np.linspace(0, 1, 16), [0, 0.08, 0.9, 1], [0.0125, 0.0150, 0.038 if not end else 0.027, 0.002 if not end else 0.029]); z = around(B, y, 0 * y, 0.021, B.cz, 0.3)[:, 2]
    for i in range(1, len(z)): z[i] = max(z[i], z[i - 1] - 0.10 * (y[i - 1] - y[i]))
    for _ in range(3): z[1:-1] = np.maximum(z[1:-1], 0.5 * z[1:-1] + 0.25 * (z[:-2] + z[2:]))
    x = np.linspace(-1, 1, 5); G = np.array([np.stack([x * w_, np.full(5, q), zz + 0.0035 - np.abs(x) * w_ * 0.16], 1) for q, w_, zz in zip(y, wd, z)]); G[-1] = [0, y[-1] - 0.012, z[-1] + 0.002] if not end else G[-1]
    kn = np.array([[-0.0185, 0.013, -0.004], [0.0185, 0.013, -0.004], [0.0125, -0.017, -0.003], [-0.0125, -0.017, -0.003]]); c = np.array([0, k0, z[0] + 0.004]); an = np.arange(13) / 12 * 2 * np.pi; ring = []
    for f, d in ((1.0, -0.006), (1.0, 0.002), (0.72, 0.0075), (0.02, 0.0085)): t_ = np.sin(an) * 0.5 + 0.5; hw = 0.0118 + 0.0062 * t_; ring.append(c + np.stack([np.sign(np.cos(an)) * np.abs(np.cos(an)) ** 0.55 * hw * f, np.sign(np.sin(an)) * np.abs(np.sin(an)) ** 0.55 * 0.0155 * f, np.full(13, d)], 1))
    def f(X): u, w = UV(X); st = (((u + w * 3) * 5) % 1) < 0.3; return fabric(X), 0.9 * st, 0 * u
    return pack_(B, [grid(G, (0, 0, 1, 0.85)) + ((0, 0, 1),), grid(ring, (0, 0.86, 1, 1)) + ((0, 0, 1),)], bone=lambda v: weights_soft(B, v), lay=8, tris=(300, 130, 50), paintf={'tie': f, 'tie_plain': flat()} if not end else {'tie_in': f, 'tie_in_plain': flat()}, hats=False)
def arm_ring(B, q, at, r0, wide, th, K=20, uv=(0, 0, 1, 1)):
    j = B.j; p = j['lowerarm' + q] + (j['hand' + q] - j['lowerarm' + q]) * at; ax = unit(j['hand' + q] - j['lowerarm' + q]); x = unit(np.cross(ax, [0, 1.0, 0])); y = np.cross(x, ax); an = np.arange(K + 1) / K * 2 * np.pi; D = np.cos(an)[:, None] * x + np.sin(an)[:, None] * y; r, _ = B.mesh.rays(p + D * 0.08, -D); rr = np.where(r > 0, 0.08 - r, 0.028) + r0; R = [p + ax * s + D * (rr + t_)[:, None] for s, t_ in ((-wide, 0), (-wide, th), (0, th * 1.25), (wide, th), (wide, 0))]; return grid(R, uv, flip=False), p, ax, x, y, D, rr
def watch(B):
    g, p, ax, x, y, D, rr = arm_ring(B, '_l', 0.90, 0.0015, 0.0085, 0.0025, uv=(0, 0, 1, 0.45)); up = unit(np.cross(ax, x)) ; hb = B.j['hand_l']; n = B.N[np.argmin(np.linalg.norm(B.V - (p + [0, 0.03, 0]), axis=1))]; n = unit(n - ax * (n @ ax)); k = np.argmax(D @ n); c = p + n * (rr[k] + 0.002); s = unit(np.cross(ax, n)); an = np.arange(19) / 18 * 2 * np.pi; R = [c + (np.cos(an)[:, None] * ax + np.sin(an)[:, None] * s) * r + n * h for r, h in ((0.0170, -0.004), (0.0175, 0.005), (0.0155, 0.0065), (0.0005, 0.0066))]
    dial = grid(R, (0, 0.5, 1, 1)); v, t, u = dial; f_ = geo.normals(v, t); t, u = (t, u) if ((v - c) * f_).sum() > 0 else (t[:, ::-1], u[:, ::-1])
    def f(X): u_, w = UV(X); d = w > 0.5; q = (w - 0.5) / 0.5; m = np.where(d & (q < 0.32), 0.15, np.where(d, 1.0, 0)); hour = d & (q < 0.30) & (q > 0.22) & (np.abs(((u_ * 12) % 1) - 0.5) > 0.44); return fabric(X), np.maximum(m, hour * 1.0), 0 * u_
    return pack_(B, [g, (v, t, u)], bone=lambda v: rigid(v, 'lowerarm_l'), lay=4, tris=(260, 120, 50), paintf={'watch': f}, hats=False)
def bangles(B): P = [arm_ring(B, q, a, 0.004, 0.0028, 0.003, 18, uv=(0, k / 5, 1, (k + 1) / 5))[0] for q in ('_l', '_r') for k, a in enumerate((0.78, 0.81, 0.84, 0.87))]; v, t, u, i = _join(P); o = pack_(B, P, bone=lambda v: np.where((v[:, :1] > 0), rigid(v, 'lowerarm_l'), rigid(v, 'lowerarm_r')), lay=9, tris=(900, 300, 90), paintf={'bangles': flat(lambda X: (lambda u, w: 1.0 * (((w * 5).astype(int) % 2) == 1))(*UV(X)), lambda X: (lambda u, w: 1 + 0.15 * np.sin(u * 2 * np.pi * 24))(*UV(X)))}, hats=False); return o
def blob(c, size, p=4.0, K=24, M=12, uv=(0, 0, 1, 1)):
    """a box with soft corners"""
    a = np.arange(K + 1) / K * 2 * np.pi - np.pi; e = np.linspace(-1, 1, M + 1) * np.pi / 2; q = lambda x: np.sign(x) * np.abs(x) ** (2 / p); R = [np.stack([q(np.sin(a)) * q(np.cos(x)) * size[0], np.full(K + 1, q(np.sin(x)) * size[1]), q(np.cos(a)) * q(np.cos(x)) * size[2]], 1) + c for x in e]; return grid(R, uv)
def straps(B, x, y0, y1, r=0.017, gap=0.016, uv=(0.0, 0.0, 0.2, 0.2)):
    P = []
    for s in (1, -1):
        th = np.linspace(0, 1, 15); y = np.interp(th, [0, 0.42, 0.5, 0.58, 1], [y0, B.sh[1] - 0.02, B.sh[1] + 0.045, B.sh[1] - 0.02, y1]); an = np.interp(th, [0, 0.42, 0.5, 0.58, 1], [np.pi * 0.70, np.pi * 0.86, np.pi / 2, 0.42, 1.15]); pts = []
        c = np.array([0, B.sh[1] - 0.16, B.cz]); V = []
        for i, t_ in enumerate(th): ph = np.pi * (1 - t_) * 1.0; d = np.array([0, np.sin(ph) * 1.0, np.cos(np.pi - ph) * 0.72 * -1.0]); d = np.array([0, np.sin(np.pi * t_), -np.cos(np.pi * t_)]); d /= np.linalg.norm(d); o = c + [s * x * (1 - 0.0 * t_), 0, 0] + d * 0.4; rr, _ = B.mesh.rays(o[None], -d[None]); V.append((o - d * (rr[0] - gap), d))
        V[0] = (np.array([s * x * 0.85, y0, V[0][0][2] - 0.0]), V[0][1]); lo = V[-1][0]; side = [np.array([s * (x + 0.03), y1 + 0.05, lo[2] - 0.015])]; h = around(B, np.array([y1 + 0.02]), np.array([s * 1.45]), gap, B.cz, 0.3)[0]; G = np.array([p for p, _ in V] + [h, np.array([s * x * 1.05, y1, B.cz - 0.13])]); N_ = np.array([d for _, d in V] + [np.array([s, 0, 0.2]), np.array([s, 0, -0.6])]); ta = unit(np.gradient(G, axis=0)); si = unit(np.cross(ta, N_)); R = np.array([G + si * r, G + si * r * 0.9 + N_ * 0.004, G - si * r * 0.9 + N_ * 0.004, G - si * r]).transpose(1, 0, 2); P += [grid(R, uv), grid(R[:, ::-1] - N_[:, None] * 0.002, uv)]
    return P
def backpack(B):
    zb = B.V[(np.abs(B.V[:, 0]) < 0.12) & (B.V[:, 1] > B.waist) & (B.V[:, 1] < B.sh[1] - 0.03), 2].min(); top, bot = B.sh[1] + 0.02, B.waist - 0.01; c = np.array([0, (top + bot) / 2, zb - 0.092]); P = [blob(c, (0.148, (top - bot) / 2, 0.075), 5.0, 28, 12, (0, 0.25, 1, 1)), blob(c + [0, -0.065, -0.070], (0.105, (top - bot) * 0.24, 0.030), 5.0, 20, 8, (0.25, 0.0, 1, 0.24))] + straps(B, 0.092 if B.g == 'm' else 0.082, top - 0.05, bot + 0.05)
    def f(X): u, w = UV(X); b = w > 0.25; q = (w - 0.25) / 0.75; z = b & (np.abs(q - 0.80) < 0.006); z2 = (w < 0.24) & (u > 0.25) & (np.abs(w - 0.20) < 0.003); m = np.where(b, q < 0.16, 0) * 1.0; st_ = (w < 0.2) & (u < 0.2); return fabric(X, 1.5) * (1 - 0.45 * (z | z2)) * (1 - 0.25 * st_), m, 0.001 * (z | z2)
    return pack_(B, P, bone=lambda v: weights_soft(B, v) * 0.0 + rigid(v, 'spine_03') * sm(B.waist - 0.05, B.waist + 0.16, v[:, 1])[:, None] + rigid(v, 'spine_02') * (1 - sm(B.waist - 0.05, B.waist + 0.16, v[:, 1]))[:, None], lay=11, tris=(1300, 460, 150), paintf={'backpack': f}, hats=False)
def satchel(B, name='satchel'):
    s = 1; hx = B.V[(np.abs(B.V[:, 1] - B.hip) < 0.03) & (B.arm['_l'] < 0.1), 0].max(); c = np.array([hx + 0.045, B.hip - 0.02, B.cz + 0.01]); P = [blob(c, (0.036, 0.095, 0.125), 5.5, 24, 10, (0, 0.25, 1, 1))]; pts, nn = [], []
    for t_ in np.linspace(0, 1, 33):
        ph = 2 * np.pi * t_; d = unit(np.array([np.cos(ph) * 0.62, 0.0, 0.0]) + np.array([0, np.cos(ph) * -1.0, 0]) + np.array([0, 0, np.sin(ph)])); o = np.array([0, (B.hip + B.sh[1]) / 2 + 0.02, B.cz]); r, w = B.mesh.rays((o + d * 0.6)[None], -d[None]); p = o + d * (0.6 - r[0] + 0.024); pts.append(p); nn.append(d)
    G, N_ = np.array(pts), np.array(nn); G[0] = G[-1] = c + [0, 0.09, 0.02]; ta = unit(np.gradient(G, axis=0)); si = unit(np.cross(ta, N_)); R = np.array([G + si * 0.013, G - si * 0.013]).transpose(1, 0, 2); P += [grid(R, (0, 0, 0.2, 0.2)), grid(R[:, ::-1], (0, 0, 0.2, 0.2))]
    def f(X): u, w = UV(X); b = w > 0.25; q = (w - 0.25) / 0.75; fl_ = b & (q > 0.42); e = line(q - 0.42, 0.006) * b; bk = b & (np.abs(q - 0.40) < 0.035) & (np.abs(u - 0.75) < 0.03); return fabric(X) * (1 - 0.35 * e), np.maximum(bk * 1.0, 0), 0.0015 * fl_ + 0.001 * bk
    return pack_(B, P, bone=lambda v: weights_soft(B, v) if False else np.where((v[:, 1] < B.waist)[:, None], rigid(v, 'pelvis'), weights_soft(B, v)), lay=11, tris=(900, 330, 110), paintf={name: f}, hats=False)
def belt(B):
    a = (np.arange(37) / 36 * 2 - 1) * np.pi; y = B.waist - 0.030; R = [around(B, np.full(37, y + h), a, g, B.cz, 0.3) for h, g in ((-0.024, 0.014), (-0.024, 0.022), (0.024, 0.022), (0.024, 0.014))]
    for r in R: r[0] = r[-1]
    P = [grid(R, (0, 0.5, 1, 1))]; at = lambda an, g=0.022: around(B, np.array([y]), np.array([an]), g, B.cz, 0.3)[0]
    for an, sz in ((-1.62, (0.020, 0.075, 0.040)), (0.75, (0.026, 0.026, 0.013)), (1.2, (0.013, 0.036, 0.022)), (1.75, (0.015, 0.042, 0.026)), (2.5, (0.030, 0.026, 0.013)), (0, (0.028, 0.022, 0.004))): c = at(an, 0.026); drop = 0.055 if sz[1] > 0.07 else 0.0; P.append(blob(c - [0, drop, 0], sz, 6, 12, 6, (0, 0.02, 0.45, 0.45) if an else (0.55, 0.02, 1, 0.45)))
    return pack_(B, P, bone=lambda v: rigid(v, 'pelvis') * 0.6 + rigid(v, 'spine_01') * 0.4, lay=9, tris=(900, 320, 100), paintf={'duty_belt': flat(lambda X: (lambda u, w: 1.0 * ((u > 0.52) & (w < 0.48)))(*UV(X)))}, hats=False)
def mask(B):
    a = np.linspace(-1, 1, 33) * 1.72; R = []; mb = FL['mb']; tops = np.interp(np.abs(a), [0, 0.35, 0.8, 1.72], [1.545, 1.538, 1.532, 1.535]); lows = np.interp(np.abs(a), [0, 0.6, 1.2, 1.72], [mb - 0.075, mb - 0.065, mb - 0.030, 1.500])
    for f in np.linspace(0, 1, 9): y = tops * (1 - f) + lows * f; d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); o = np.stack([d[:, 0] * 0.3, y, CZ - 0.01 + d[:, 2] * 0.3], 1); r, _ = AM.rays(o, -d); p = o - d * np.where(r > 0, r, 0.22)[:, None]; w, c, _ = AM.nearest(p); q = on(B, w, c); R.append(q + d * 0.007)
    G = np.array(R); 
    for _ in range(6): G[1:-1, 1:-1] = np.maximum(0.5 * G[1:-1, 1:-1] + 0.125 * (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:]), G[1:-1, 1:-1] * [0, 0, 1] + (0.5 * G[1:-1, 1:-1] + 0.125 * (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:])) * [1, 1, 0])
    b = bandana(B)['paintf']['bandana']; return pack_(B, [grid(G) + ((0, 0, 1),)], lay=9, tris=(420, 160, 60), paintf={'face_bandana': b, 'face_mask': flat(None, lambda X: 1 - 0.12 * (np.sin(UV(X)[1] * 2 * np.pi * 4) > 0.8))}, hidef=lambda h, p, L: h & False)
def sandals(B):
    vs = []
    for q in ('_l', '_r'):
        ft = (sum(W[:NB, BI[b + q]] for b in ('foot', 'ball')) > 0.5) & (B.V[:, 1] < 0.03); P2 = B.V[ft]; c = P2.mean(0); d = B.j['ball' + q] - B.j['foot' + q]; d[1] = 0; d = unit(d); r = np.array([d[2], 0, -d[0]]); a, b = (P2 - c) @ d, (P2 - c) @ r; s = np.linspace(a.min() - 0.006, a.max() + 0.008, 17); L_, R_ = [], []
        for x in s: k = np.abs(a - np.clip(x, a.min() + 0.012, a.max() - 0.010)) < 0.012; L_.append(b[k].min() - 0.005); R_.append(b[k].max() + 0.005)
        sq = lambda z: np.convolve(np.r_[z[0], z, z[-1]], [0.25, 0.5, 0.25], 'valid'); L_, R_ = sq(np.array(L_)), sq(np.array(R_)); m = (L_ + R_) / 2; h = (R_ - L_) / 2; e = np.linspace(-1, 1, 17); h = h * np.sqrt(np.clip(1 - np.abs(e) ** 7 * 0.93, 0, 1)); pt = lambda o, k, y: c * [1, 0, 1] + d * s[:, None] + r * (m + h * k)[:, None] + np.array([0, y, 0]); rows = [pt(0, k, y) for k, y in ((0, 0.003), (-0.94, 0.003), (-1, -0.002), (-1, -0.014), (-0.9, -0.016), (0, -0.016), (0.9, -0.016), (1, -0.014), (1, -0.002), (0.94, 0.003), (0, 0.003))]; vs.append(grid(np.array(rows), (0, 0, 1, 0.5), flip=False))
        toe = c * [1, 0, 1] + d * (s[13]) + r * (m[13] + h[13] * (0.30 if q == '_r' else -0.30)); 
        for k in (-1, 1):
            e0 = c * [1, 0, 1] + d * s[7] + r * (m[7] + h[7] * k); pts = []
            for f in np.linspace(0, 1, 9): p = toe * (1 - f) + e0 * f; o = np.array([p[0], 0.2, p[2]]); rr, _ = B.mesh.rays(o[None], np.array([[0, -1.0, 0]])); y = 0.2 - rr[0] + 0.004 if rr[0] > 0 else 0.004; pts.append([p[0], y if f < 0.97 else 0.0, p[2]])
            pts = np.array(pts); pts[0, 1] = 0.0; vs.append(tube(pts, np.interp(np.linspace(0, 1, 9), [0, 0.3, 1], [0.004, 0.007, 0.009]), 6, 0, 1, 0.55, 0.95, 1.0))
    v, t, u, i = _join(vs); wf = body_w(B)
    def w_(v): w = wf(v); keep = np.zeros(len(NAMES)); keep[[BI[x] for x in ('foot_l', 'foot_r', 'ball_l', 'ball_r')]] = 1; w = w * keep; return w / np.maximum(w.sum(1, keepdims=True), 1e-6)
    o = pack_(B, vs, bone=w_, lay=3, tris=(900, 320, 110), paintf={'sandals': flat(lambda X: (lambda u, w: 1.0 * (w > 0.52))(*UV(X)), lambda X: (lambda u, w: np.where((w < 0.40) & (w > 0.1), 0.72, 1))(*UV(X)))}, hats=False); o['lift'] = 0.016; return o
def saree(B):
    """the skirt with its pleats in front, and the end of the cloth across the chest and over the left shoulder"""
    hem = B.ank - 0.015; o = skirt(B, hem, 0.13, name='saree', gather=0.006); v, t, w = o['v'], o['t'], o['w']; a = np.arctan2(v[:, 0], v[:, 2] - B.cz); pl = np.exp(-((a / 0.42) ** 4)) * sm(B.waist + 0.02, B.waist - 0.10, v[:, 1]); dn_ = np.clip((B.waist - v[:, 1]) / (B.waist - hem), 0, 1); v = v + np.stack([0 * a, 0 * a, pl * (0.012 + 0.022 * dn_) * np.abs(np.sin(a * 13))], 1); base = o['uvc'] * [1, 0.62]; S_, C_ = 33, 17; rows = []; nn = []
    # the path of the cloth: right hip, across the front, over the left shoulder, down the back
    key = np.array([0, 0.18, 0.42, 0.52, 0.62, 1.0]); ang = np.array([-1.25, -0.55, 0.62, 1.35, 2.55, 2.75]); hy = np.array([B.waist - 0.03, B.waist + 0.04, B.neck - 0.075, B.sh[1] + 0.055, B.sh[1] - 0.10, B.knee + 0.10]); wd = np.array([0.10, 0.12, 0.085, 0.055, 0.085, 0.13])
    for s in np.linspace(0, 1, S_):
        an, y, h = np.interp(s, key, ang), np.interp(s, key, hy), np.interp(s, key, wd); row = []
        for c in np.linspace(-1, 1, C_):
            if s < 0.42: q = around(B, np.array([y + c * h * 0.9]), np.array([an + c * h * 1.6]), 0.027, B.cz, 0.3)[0]
            elif s < 0.62: f = (s - 0.42) / 0.20; x = B.sh[0] * 0.74 + c * h * 0.62; ph = np.pi * (0.30 + 0.42 * f); d = np.array([0, np.sin(ph), np.cos(ph)]); oo = np.array([x, B.sh[1] - 0.10, B.j['upperarm_l'][2]]); rr, _ = B.mesh.rays((oo + d * 0.4)[None], -d[None]); q = oo + d * (0.4 - rr[0] + 0.028)
            else: x = B.sh[0] * 0.62 + c * h * 0.90; b = around(B, np.array([max(y, B.hip - 0.02)]), np.array([np.arctan2(x, -0.13)]), 0.044, B.cz, 0.3)[0]; q = np.array([x, y, b[2] - 0.016])
            row.append(q)
        rows.append(row)
    G = np.array(rows)
    for _ in range(5): G[1:-1] = 0.5 * G[1:-1] + 0.25 * (G[:-2] + G[2:])
    G += (unit(G - np.array([0, 0, B.cz]) * [1, 0, 1] - G * [0, 1, 0]) * np.interp(np.linspace(0, 1, S_), key, wd / 0.12)[:, None, None] * (0.0060 * np.cos(np.linspace(0, 1, C_) * np.pi * 8))[None, :, None]); pv, pt_, pu = grid(G.transpose(1, 0, 2), (0, 0.66, 1, 1), flip=False); n = geo.normals(pv, pt_); pt_, pu = (pt_, pu) if ((pv - [0, 0, B.cz]) * [1, 0, 1] * n).sum() > 0 else (pt_[:, ::-1], pu[:, ::-1]); wp = weights_soft(B, pv); V = np.concatenate([v, pv]); T_ = np.concatenate([t, pt_ + len(v)]); U = np.concatenate([base, pu]); W_ = np.concatenate([w, wp]); ctx = dict(hem=hem)
    def f(X):
        u, q = UV(X); s = fabric(X); sk = q < 0.63; d = X['y'] - hem; k = (q - 0.66) / 0.34; e = np.minimum(k, 1 - k); m = np.where(sk, sm(0.075, 0.070, d) * sm(0.004, 0.007, d), np.where((e < 0.09) & (e > 0.015), 1, 0)); pat = 0.5 + 0.5 * np.sin(np.where(sk, np.arctan2(X['x'], X['z'] - B.cz) * 80, u * 330)); m = m * np.where(pat > 0.35, 1, 0.35); end = ~sk & (u > 0.88); m = np.maximum(m, end * (0.35 + 0.65 * (np.sin(u * 420) > 0))); sp = (np.hypot(((np.where(sk, np.arctan2(X['x'], X['z'] - B.cz) * 9, u * 30)) % 1) - 0.5, ((np.where(sk, X['y'] * 12, k * 5)) % 1) - 0.5) < 0.10); return s, np.maximum(m, sp * 0.8), 0 * s
    return dict(v=V, t=T_, uvc=U, w=W_, tris=(2600, 760, 220), paintf={'saree': f}, lay=8, hem=0.04, reach=0.45, fold=0.4)
MORE = dict(cap=cap, peaked=peaked, hard_hat=hard, fire_helmet=fire_helmet, beanie=beanie, sunhat=sunhat, turban=turban, beret=beret, headphones=headphones, glasses=lambda B: glasses(B, 'square'), glasses_round=lambda B: glasses(B, 'round'), sunglasses=lambda B: glasses(B, 'sun'), aviators=lambda B: glasses(B, 'aviator'), bandana=bandana, scarf=scarf, tie=tie, tie_in=lambda B: tie(B, B.waist + 0.055), watch=watch, bangles=bangles, backpack=backpack, satchel=satchel, duty_belt=belt, face_bandana=mask, sandals=sandals, saree=saree)
if __name__ == '__main__':
    bodies = {g: Body(g) for g in 'mf'}
    for n in sys.argv[1:] or list(MORE):
        o = {g: MORE[n](bodies[g]) for g in 'mf'}; lift = o['m'].pop('lift', 0); o['f'].pop('lift', 0); r = {g: finish(n, bodies[g], **o[g]) for g in 'mf'}
        for g in 'mf': r[g]['lift'] = lift
        write(n, r)
