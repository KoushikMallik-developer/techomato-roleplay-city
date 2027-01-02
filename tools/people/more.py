"""Headscarf, kufi cap, dupatta, juttis, the blouse of the saree, riding helmet, pilot's headset, life jacket. python more.py [names]"""
import sys
from extras import *
from extras import _join
import extras
def hull(y, r):
    """cloth drawn tight over a profile: the outer hull of radius r along heights y, from top to bottom"""
    k = [0]
    for i in range(1, len(y)):
        while len(k) > 1 and (r[k[-1]] - r[k[-2]]) * (y[k[-2]] - y[i]) <= (r[i] - r[k[-2]]) * (y[k[-2]] - y[k[-1]]): k.pop()
        k.append(i)
    return np.interp(-y, -y[k], r[k])
def smooth_rows(R, n=2, wrap=True):
    for _ in range(n): q = np.pad(R, ((1, 1), (0, 0)), 'edge'); R = 0.5 * R + 0.25 * (q[:-2] + q[2:]); R = 0.5 * R + 0.25 * (np.roll(R, 1, 1) + np.roll(R, -1, 1)) if wrap else R
    return R
def headscarf(B):
    """a cloth round hair, neck and shoulders that leaves the face open"""
    G, a = dome(B, lambda x: 0 * x + 1.606, lambda f, x: 0.017 - 0.005 * np.clip(1 - abs(x) / 50, 0, 1) + 0.016 * np.sin(np.clip(f, 0, 1) * np.pi) * np.clip((abs(x) - 60) / 80, 0, 1), 10, 72); G = G[:, :-1]; a = np.radians(a[:-1]); up = toB(B, np.array([[0, 1.606, CZ]]))[0]; k = _fit_k(B); cz = up[2]; y0 = up[1]; low_ = B.neck - 0.085; y = np.concatenate([np.linspace(y0, B.neck + 0.02, 22)[1:], np.linspace(B.neck + 0.02, low_, 11)[1:]]); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    r0 = np.hypot(G[0][:, 0], G[0][:, 2] - cz); chin = toB(B, np.array([[0, 1.487, CZ]]))[0][1]; R = [r0]
    for h in y: o = np.stack([d[:, 0] * 0.26, 0 * a + h, cz + d[:, 2] * 0.26], 1); r, _ = B.mesh.rays(o, -d); arm = np.where(r > 0, 0.26 - r, 0.06); R.append(arm)
    R = np.array(R); Y = np.r_[y0, y]; gap = np.interp(-Y, [-y0, -chin, -B.neck, -low_], [0.017, 0.020, 0.019, 0.034])[:, None]; rr = R + gap; rr[0] = r0
    # beside and under the face the cloth lies on cheeks and chin, not on the nose
    fr = np.clip(1 - np.abs(a) / 0.75, 0, 1)[None]; face = (Y < y0 - 0.005) & (Y > chin - 0.004); ic = int(np.argmin(np.abs(Y - chin))); lim = np.interp(-Y, [-y0, -chin], [r0[len(a) // 2], R[ic][len(a) // 2] + 0.026])[:, None]; rr = np.where(face[:, None] & (fr > 0), np.minimum(rr, lim * fr + rr * (1 - fr)), rr)
    un = np.clip((chin - Y) / 0.05, 0, 1)[:, None]; rr = np.where((Y <= chin + 0.003)[:, None] & (un < 1), np.maximum(rr, (R[ic] + 0.022)[None] * (1 - 0.40 * un ** 2) * np.clip(fr * 3, 0, 1)), rr)  # room for the chin
    H = np.stack([hull(Y, rr[:, i]) for i in range(len(a))], 1); rr = np.maximum(rr, 0.42 * H + 0.58 * rr); rr = np.minimum(rr, 0.235); rr = smooth_rows(rr, 3); rr = np.maximum(rr, R + 0.007 * (~face[:, None] | (fr == 0))); rr[0] = r0
    fold = np.clip((chin + 0.012 - Y) / 0.05, 0, 1)[:, None] * 0.0042 * (np.sin(Y[:, None] * 210 + 3.0 * np.cos(a * 1.0 + 0.5)[None]) + 0.5 * np.sin(Y[:, None] * 340 - 4 * np.sin(a)[None])); rr = rr + fold; low_rows = np.stack([d[None, :, 0] * rr, np.repeat(Y[:, None], len(a), 1), cz + d[None, :, 2] * rr], 2)
    P = np.concatenate([G[::-1], low_rows[1:]]); P = np.concatenate([P, P[:, :1]], 1); n, m = P.shape[:2]; v, t, u = grid(P, (0, 0, 1, 1))
    # the opening for the face
    yb = chin - 0.040; yt = toB(B, np.array([[0, 1.628, CZ]]))[0][1]; yc = (yb + yt) / 2; hh = (yt - yb) / 2; e = (np.abs(v[:, 0]) / (0.0650 * k)) ** 2.3 + (np.abs(v[:, 1] - yc) / hh) ** 2.3 - 1; e = np.where(v[:, 2] > cz + 0.01, e, 1.0) * 0.03
    uv = np.zeros((len(v), 2)); uv[t.ravel()] = u.reshape(-1, 2); v, t, (uv, e) = cut(v, t, e, (uv, e)); rim_ = np.exp(-(e / 0.006)); c = np.array([0, 0, cz]); nn = v - c * [1, 0, 1] - v * [0, 1, 0]; v = v + unit(nn) * (0.0075 * np.exp(-e / 0.012))[:, None]; t = t if ((geo.normals(v, t)) * nn).sum() > 0 else t[:, ::-1]
    def f(X):
        s = fabric(X); y = X['y']; q = np.sin(y * 210 + 3.0 * np.cos(np.arctan2(X['x'], X['z'] - cz) + 0.5)); below = sm(chin + 0.01, chin - 0.03, y); s = s * (1 + 0.10 * q * below) * (1 - 0.10 * line(X['e'] - 0.004, 0.0012)); return s, 1.0 * (y < low_ + 0.010), 0.0006 * q * below
    w = weights_soft(B, v); hd = sm(chin - 0.012, chin + 0.035, v[:, 1]) ; nk = 1 - hd; w = w * nk[:, None]; w[:, BI['head']] += hd; return dict(v=v, t=t, uvc=uv[t], w=w, tris=(2000, 620, 200), lay=11, fold=0.4, deep=0.012, thick=0.016, paintf={'headscarf': f}, extra=dict(e=e), hem=0.004, reach=0.09, hidef=lambda h, p, L: h & (L['part'] < 2))
def _fit_k(B): toB(B, np.zeros((1, 3))); return extras._fit[B.g][0]
def kufi(B):
    """a round cap with a straight side and a flat top, stitched all over"""
    G, a = dome(B, brow(1.616, 1.580), lambda f, x: 0.007 + 0.010 * np.sin(np.clip(f * 1.25, 0, 1) * np.pi), 10); e = G[0]; c = e.mean(0); rows = [e]
    for q, r in ((0.35, 1.0), (0.7, 0.995), (1.0, 0.985), (1.08, 0.94), (1.12, 0.6), (1.13, 0.25), (1.135, 0.001)): p = c + (e - c) * [r, 0, r]; p[:, 1] = e[:, 1] * (1 - min(q, 1)) + (G[-1, 0, 1] + 0.004) * min(q, 1) - 0.012 * (q <= 1) * q + 0.02 * (q - 1) * (q > 1); rows.append(p)
    R = np.array(rows); inner = np.array([np.linalg.norm((G[min(i * 2, len(G) - 1)] - c) * [1, 0, 1], axis=1).max() for i in range(len(R))]); _ = inner
    def f(X): u, w = UV(X); d = np.abs(((u * 26) % 1) - 0.5) + np.abs(((w * 9) % 1) - 0.5); m = (np.abs(d - 0.42) < 0.045) & (w < 0.80); band = (w < 0.06) | ((w > 0.74) & (w < 0.78)); return fabric(X) * (1 - 0.10 * m), 1.0 * (m | band), 0.0006 * m
    return pack_(B, [grid(R)], tris=(800, 280, 110), paintf={'kufi': f})
def dupatta(B):
    """a long thin cloth in a soft bow across the chest, both ends hanging down the back"""
    S_, C_ = 57, 13; s = np.linspace(-1, 1, S_); rows = []; shx = B.sh[0] * 0.66
    for q in s:
        g = np.sign(q) or 1; f = abs(q); row = []
        for c in np.linspace(-1, 1, C_):
            if f < 0.40: # the bow in front
                k = f / 0.40; x = g * (shx * np.sin(k * np.pi / 2) ** 0.9); y = B.neck - 0.155 + (B.sh[1] + 0.02 - B.neck + 0.155) * k ** 2.4; w = 0.055 - 0.012 * k; y1 = y + c * w * (1 - 0.65 * k); x1 = x + g * -c * w * 0.75 * k; p = around(B, np.array([y1]), np.array([np.arctan2(x1, 0.12)]), 0.050, B.cz, 0.3)[0]; p[0] = 0.5 * p[0] + 0.5 * x1
            elif f < 0.58: # over the shoulder
                k = (f - 0.40) / 0.18; x = g * shx - g * c * 0.043; ph = np.pi * (0.30 + 0.42 * k); d = np.array([0, np.sin(ph), np.cos(ph)]); o = np.array([x, B.sh[1] - 0.10, B.sh[2]]); r, _ = B.mesh.rays((o + d * 0.4)[None], -d[None]); p = o + d * (0.4 - r[0] + 0.040 + 0.022 * k)
            else: # down the back
                k = (f - 0.58) / 0.42; y = B.sh[1] - 0.02 - k * (B.sh[1] - B.knee - 0.16); x = g * (shx * (1 - 0.10 * k)) - g * c * (0.043 + 0.030 * k); b = around(B, np.array([max(y, B.hip - 0.02)]), np.array([np.arctan2(x, -0.13)]), 0.094 - 0.004 * k, B.cz, 0.3)[0]; p = np.array([x, y, b[2] - 0.010 * k])
            row.append(p)
        rows.append(row)
    G = np.array(rows)
    for _ in range(5): G[1:-1] = 0.5 * G[1:-1] + 0.25 * (G[:-2] + G[2:])
    G += unit((G - [0, 0, B.cz]) * [1, 0.3, 1]) * (0.0045 * np.cos(np.linspace(0, 1, C_) * np.pi * 7))[None, :, None]; v, t, u = grid(G.transpose(1, 0, 2)); nn = geo.normals(v, t); flip = ((v - [0, 0, B.cz]) * [1, 0.4, 1] * nn).sum() < 0; t, u = (t[:, ::-1], u[:, ::-1]) if flip else (t, u)
    def f(X): u, w = UV(X); e = np.minimum(w, 1 - w); en = np.minimum(u, 1 - u); m = np.where((e < 0.10) & (e > 0.02), 1.0, 0) + np.where(en < 0.045, 0.4 + 0.6 * (np.sin(en * 900) > 0), 0); sp = np.hypot((u * 60 % 1) - 0.5, (w * 6 % 1) - 0.5) < 0.12; return fabric(X), np.clip(m + 0.7 * sp, 0, 1), 0 * u
    return dict(v=v, t=t, uvc=u, w=weights_soft(B, v), tris=(1300, 420, 140), paintf={'dupatta': f}, lay=9, hem=0.02, reach=0.02, fold=0.4, hidef=lambda h, p, L: h & False)
def blouse(B):
    """the short blouse under a saree -> places, triangles, corners' layout 0..1, weights"""
    V = B.V; j = B.j; y = V[:, 1]; la = [B.arms(V, q)[0] / B.la for q in ('_l', '_r')]; ar = B.arm['_l'] + B.arm['_r']; f = np.minimum(y - (B.waist + 0.055), neckline(B)); s = np.minimum((0.50 - np.where(V[:, 0] > 0, la[0], la[1])) * B.la, 1); f = np.where(ar > 0.35, np.minimum(s, 0.2), np.minimum(f, s + 0.3)); f = np.where(B.head > 0.5, -1, f)
    n = geo.normals(V, T); v, t, (n,) = cut(V, T, f, (n,)); a = adj(len(v), t); s_ = v.copy(); rm = np.isin(np.arange(len(v)), np.unique(rim(t)))
    for _ in range(6): s_ = np.where(rm[:, None], s_, 0.5 * s_ + 0.5 * (a @ s_))
    v = np.where(((s_ - v) * n).sum(1, keepdims=True) > 0, s_, v) + unit(n) * 0.0042; w = weights_for(B, v, t, 10); m = v[t].mean(1); front = m[:, 2] > B.cz; p = v[t]; u = (p[..., 0] / 0.9 + 0.5) * 0.5; u = np.where(front[:, None], u, u + 0.5); q = (p[..., 1] - B.waist) / (B.H - B.waist); return v, t, np.stack([u, q * 1.6], 2), w
def neckline(B):
    x, y, z = np.abs(B.raw[:, 0]), B.raw[:, 1], B.raw[:, 2]; k = np.clip((z - B.j['spine_03'][2] + 0.03) / 0.06, 0, 1); front = k * k * (3 - 2 * k); return B.neck - (0.045 + 0.055 * front) + np.clip(x / (0.62 * B.sh[0]), 0, 1.6) ** 3 * (0.095 + 0.03 * front) - y
def saree2(B):
    """the saree with its blouse"""
    o = saree(B); v, t, u, w = blouse(B); n0 = len(o['v']); uo = o['uvc'].copy(); uo = uo * [1, 0.86]; ub = np.stack([u[..., 0], 0.875 + u[..., 1].clip(0, 1) * 0.12], 2); o['w'] = np.concatenate([o['w'], w]); part = np.r_[np.zeros(n0), np.ones(len(v))]; o['v'] = np.concatenate([o['v'], v]); o['t'] = np.concatenate([o['t'], t + n0]); o['uvc'] = np.concatenate([uo, ub])
    def g(X):
        u, q = UV(X); q = q / 0.86; s = fabric(X); bl = q > 1.008; sk = q < 0.63; hem = B.ank - 0.015; d = X['y'] - hem; k = (q - 0.66) / 0.34; e = np.minimum(k, 1 - k); ang = np.arctan2(X['x'], X['z'] - B.cz); m = np.where(sk, sm(0.075, 0.070, d) * sm(0.004, 0.007, d), np.where((e < 0.09) & (e > 0.015), 1, 0)); pat = 0.5 + 0.5 * np.sin(np.where(sk, ang * 80, u * 330)); m = m * np.where(pat > 0.35, 1, 0.35); end = ~sk & (u > 0.88); m = np.maximum(m, end * (0.35 + 0.65 * (np.sin(u * 420) > 0))); sp = np.hypot(((np.where(sk, ang * 9, u * 30)) % 1) - 0.5, ((np.where(sk, X['y'] * 12, k * 5)) % 1) - 0.5) < 0.10; m = np.maximum(m, sp * 0.8)
        return s * np.where(bl, 0.80, 1), np.where(bl, 0.62, m), 0 * s
    o['paintf'] = {'saree': g}; o['tris'] = (3400, 1000, 280); return o
def jutti(B):
    """flat leather shoes with a pointed, raised toe and embroidery"""
    from clothes import shoe
    o = shoe(B, 'formal'); v = o['v'].copy()
    for s_, q in ((1, '_l'), (-1, '_r')):
        on_ = v[:, 0] * s_ > 0; p = v[on_]; d = B.j['ball' + q] - B.j['foot' + q]; d[1] = 0; d = unit(d); r = np.array([d[2], 0, -d[0]]); c = p.mean(0); a, b = (p - c) @ d, (p - c) @ r; f = (a - a.min()) / np.ptp(a); tip = b[f > 0.9].mean(); k = np.clip((f - 0.70) / 0.30, 0, 1); b2 = tip + (b - tip) * (1 - 0.62 * k ** 1.6); v[on_] = p + r * (b2 - b)[:, None] + d * (0.020 * k ** 2)[:, None] + np.array([0, 1.0, 0]) * (0.016 * np.clip((f - 0.84) / 0.16, 0, 1) ** 2 - 0.006 * np.clip((p[:, 1] - 0.05) / 0.02, 0, 1) * (f < 0.6))[:, None]
    def f(X):
        u, w = UV(X); x = u; k = np.minimum(w, 1 - w) * 2; y = X['y']; so = y < 0.014; s = fabric(X, 0.4) * np.where(so, 0.55, 1); top = (k > 0.52) & (x > 0.40); vine = np.abs(np.sin(x * 46) * 0.10 - (k - 0.80)) < 0.022; dots = np.hypot(((x * 24) % 1) - 0.5, ((k * 9) % 1) - 0.5) < 0.20; edge = np.abs(k - 0.545) < 0.022; m = np.where(top, np.maximum(vine, dots) * 1.0, 0); m = np.maximum(m, edge * (x > 0.1)); m = np.where(so, 0, m); return s, m, 0.0008 * m
    o['v'] = v; o['paintf'] = {'juttis': f}; return o
def ride_helmet(B):
    """a helmet for motorcycles that leaves the face open, with a clear visor pushed up"""
    br = lambda x: np.interp(np.abs(x), [0, 44, 62, 78, 110, 140, 180], [1.622, 1.612, 1.560, 1.500, 1.492, 1.500, 1.505])
    G, a = dome(B, br, lambda f, x: 0.034 + 0.008 * np.sin(np.clip(f, 0, 1) * np.pi / 2), 12, 72); c = G.mean((0, 1)); e = G[0]; inn = c + (e - c) * [0.90, 1, 0.90]; inn[:, 1] = e[:, 1] + 0.004; lip = e + unit((e - c) * [1, 0, 1]) * 0.003 + [0, -0.004, 0]; R = np.concatenate([[inn, lip], G]); P = [grid(R, (0, 0.06, 1, 0.86))]
    k = np.where(np.abs(a) <= 62)[0]; V = []
    for f in np.linspace(0, 1, 6): y = 0.10 + 0.34 * f; row = G[min(int(1 + f * 4), len(G) - 1), k] * (1 - (1 + f * 4) % 1) + G[min(int(2 + f * 4), len(G) - 1), k] * ((1 + f * 4) % 1); V.append(row + unit(row - c) * (0.010 + 0.006 * np.sin(f * np.pi)))
    V = np.array(V); P.append(grid(V, (0, 0.89, 1, 0.99))); n = unit(V - c) * 0.003; P.append(grid(V - n, (0, 0.89, 1, 0.99)) + ((0, 0, -1),))
    for sg in (-1, 1): # the strap under the chin
        q = toB(B, np.array([[sg * 0.074, 1.512, 0.072], [sg * 0.062, 1.488, 0.082], [sg * 0.036, 1.470, 0.096], [0, 1.463, 0.104]])); q = np.stack([np.interp(np.linspace(0, 3, 10), range(4), q[:, d_]) for d_ in range(3)], 1); s_ = [B.mesh.nearest(p[None]) for p in q]; P.append(tube(q, np.full(10, 0.0055), 5, 0, 0.2, 0.0, 0.05))
    def f(X): u, w = UV(X); vis = w > 0.875; band = (w > 0.06) & (w < 0.14) | (w < 0.055); st = (np.abs(u - 0.5) < 0.045) & (w > 0.30) & (w < 0.87); st2 = ((np.abs(u - 0.5) < 0.062) & (np.abs(u - 0.5) > 0.054)) & (w > 0.30) & (w < 0.87); s = np.where(band, 0.14, np.where(vis, 0.09, 1.0)); return s, np.where(vis | band, 0.0, (st | st2) * 1.0), 0 * u
    return pack_(B, P, tris=(1700, 560, 190), paintf={'ride_helmet': f})
def cycle_helmet(B):
    """a light cycle helmet with openings for the air"""
    G, a = dome(B, brow(1.624, 1.596), lambda f, x: 0.020 + 0.016 * np.sin(np.clip(f, 0, 1) * np.pi / 2), 14, 96); c = G.mean((0, 1)); n_ = unit(G - c); f = np.linspace(0, 1, len(G))[:, None]; x = G[..., 0] - c[0]; rib = np.cos(x / 0.021 * np.pi); G = G + n_ * (0.006 * rib * np.clip(f * 6, 0, 1) * np.clip((1 - f) * 8, 0, 1))[..., None]; back = np.clip((np.abs(a) - 120) / 50, 0, 1)[None] * (1 - f) ** 2; G[..., 2] -= 0.018 * back; e = G[0]; inn = c + (e - c) * [0.88, 1, 0.88]; inn[:, 1] = e[:, 1] + 0.006; P = [grid(np.concatenate([[inn], G]), (0, 0.02, 1, 1))]
    for sg in (-1, 1): q = toB(B, np.array([[sg * 0.077, 1.634, 0.046], [sg * 0.081, 1.555, 0.064], [sg * 0.058, 1.486, 0.084], [0, 1.463, 0.102]])); q = np.stack([np.interp(np.linspace(0, 3, 12), range(4), q[:, d_]) for d_ in range(3)], 1); P.append(tube(q, np.full(12, 0.0045), 5, 0, 0.2, 0.0, 0.015))
    def p(X):
        u, w = UV(X); xx = X['x']; z = X['z']; r = np.cos(xx / (0.021 * _fit_k(B)) * np.pi); seg = np.sin((w * 3.2 + 0.1) * np.pi * 2); hole = (r < -0.45) & (w > 0.22) & (w < 0.92) & (seg > -0.55); s = np.where(w < 0.02, 0.15, np.where(hole, 0.10, 1)); return s, np.where((w > 0.06) & (w < 0.13), 1.0, 0) * (s > 0.5), 0.001 * hole
    return pack_(B, P, tris=(1700, 520, 180), paintf={'cycle_helmet': p})
def headset(B):
    """ear pieces with a microphone in front of the mouth, as pilots wear"""
    P = []; y0 = 1.560; top = 1.680; an = np.linspace(-1, 1, 17) * np.pi / 2; pts = np.stack([np.sin(an) * 0.087, y0 + 0.03 + (top - y0 - 0.03) * np.cos(an) ** 0.75, np.full(17, 0.048)], 1); P.append(tube(pts, 0.0085, 8, 0, 0.45, 0.02, 0.45, 1.9))
    for s in (1, -1):
        c = np.array([s * 0.084, y0, 0.052]); R = []
        for x, r in ((-0.012, 0.022), (-0.012, 0.037), (0.006, 0.041), (0.020, 0.037), (0.026, 0.026), (0.026, 0.0005)): q = np.arange(17) / 16 * 2 * np.pi; R.append(c + np.stack([np.full(17, s * x), np.cos(q) * r * 1.16, np.sin(q) * r], 1))
        P.append(grid(R, (0.5, 0, 1, 1), flip=s > 0))
    b = np.array([[0.104, 1.545, 0.070], [0.102, 1.520, 0.105], [0.086, 1.503, 0.140], [0.058, 1.497, 0.166], [0.030, 1.498, 0.178]]); b = np.stack([np.interp(np.linspace(0, 4, 13), range(5), b[:, d]) for d in range(3)], 1); P.append(tube(b, 0.0028, 5, 0, 0.45, 0.50, 0.70)); e = b[-1]; m = np.stack([np.linspace(0.006, -0.020, 7), 0 * np.arange(7), np.linspace(-0.001, 0.002, 7)], 1) + e; P.append(tube(m, np.array([0.003, 0.008, 0.0095, 0.0098, 0.0095, 0.008, 0.002]), 8, 0, 0.45, 0.75, 0.98))
    P = [(toB(B, v), t, u) for v, t, u in P]; return pack_(B, P, tris=(900, 320, 110), paintf={'headset': flat(lambda X: (lambda u, w: 1.0 * ((u > 0.5) & (w > 0.55)))(*UV(X)), lambda X: (lambda u, w: np.where((u < 0.5) & (w > 0.72), 0.4, 1))(*UV(X)))}, hats=False)
def life_jacket(B):
    """a thick sleeveless jacket that keeps people afloat, with belts and light strips"""
    from clothes import top, plain
    def p(X, c):
        s, m, h = plain(X, c); y, x = X['y'], X['x']; fr = X['z'] > B.cz; w = B.waist; belt = (np.abs(y - w - 0.045) < 0.013) | (np.abs(y - w - 0.155) < 0.013); zip_ = fr & (np.abs(x) < 0.006); buckle = fr & belt & (np.abs(x) < 0.030); light = (np.abs(y - w - 0.262) < 0.016) & (np.abs(x) > 0.045) & (np.abs(x) < 0.125); seams = sum(line(y - w - k, 0.003) for k in (-0.035, 0.100, 0.210)); s = s * (1 - 0.35 * np.clip(seams, 0, 1)); s = np.where(belt | zip_, 0.14, s); s = np.where(buckle, 0.22, s); return s, np.where(light, 1.0, 0), h - 0.004 * np.clip(seams, 0, 1)
    o = top(B, 'life_jacket', 0.0, B.hip + 0.065, 0.13, 0.016, 0.0, None, {'life_jacket': p}, base=0.034, lay=9, wide=0.74, tris=(1700, 520, 170)); n = geo.normals(o['v'], o['t']); a_ = adj(len(n), o['t'])
    for _ in range(12): n = unit(0.4 * n + 0.6 * (a_ @ n))
    o['v'] = o['v'] + n * 0.010; w = o['w'].copy()
    for s_ in ('_l', '_r'): k = w[:, BI['upperarm' + s_]].copy(); w[:, BI['upperarm' + s_]] = 0.15 * k; w[:, BI['clavicle' + s_]] += 0.35 * k; w[:, BI['spine_03']] += 0.50 * k  # foam is stiff: it does not follow the arm
    # wide openings for the arms and a level lower edge, cut out of the sheet
    from photo import clip; ex = list(o['extra']); g = dict(v=o['v'], t=o['t'], w=np.column_stack([w] + [o['extra'][k] for k in ex]), uv=o['uvc'], isl=np.zeros(len(o['t']), int)); sh = B.j['upperarm_l']
    def arm(v): y = v[:, 1]; low = np.log1p(np.exp(np.clip((sh[1] - 0.150 - y) / 0.014, -40, 40))) * 0.014; return np.abs(v[:, 0]) - (0.86 * sh[0] - 0.020 * np.exp(-(((y - sh[1] + 0.06) / 0.05) ** 2)) + 3.0 * low)
    g = clip(g, arm(g['v'])); g = clip(g, B.hip + 0.078 - g['v'][:, 1]); used = np.unique(g['t']); re = np.full(len(g['v']), -1); re[used] = np.arange(len(used)); q = g['w'][used]; m = w.shape[1]
    o.update(v=g['v'][used], t=re[g['t']], uvc=g['uv'], w=q[:, :m], extra={k: q[:, m + i] for i, k in enumerate(ex)}, hem=0.055, deep=0.016, thick=0.010); return o
MORE = dict(headset=headset, life_jacket=life_jacket, ride_helmet=ride_helmet, cycle_helmet=cycle_helmet, juttis=jutti, headscarf=headscarf, kufi=kufi, dupatta=dupatta, saree=saree2)
if __name__ == '__main__':
    bodies = {g: Body(g) for g in 'mf'}
    for n in sys.argv[1:] or list(MORE):
        o = {g: MORE[n](bodies[g]) for g in 'mf'}; lift = o['m'].pop('lift', 0); o['f'].pop('lift', 0); r = {g: finish(n, bodies[g], **o[g]) for g in 'mf'}
        for g in 'mf': r[g]['lift'] = lift
        write(n, r)
