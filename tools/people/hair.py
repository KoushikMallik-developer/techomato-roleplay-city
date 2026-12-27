"""Hair and long beards. Strands run from a parting (or from the point where a tail is tied) over the skull to the hairline, and hang down from there.
Several styles share one picture of strands. python hair.py [styles, or pictures]"""
import sys, numpy as np, geo
from tailor import *
from paint import A, TH, LN, L as FL, blur, noise, save
HC = np.array([0, 1.600, 0.045]); AM = geo.Mesh(A[:NB], T); CZ = 0.062
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def dirs(a, e): a, e = np.radians(a + 0.07), np.radians(e); return np.stack([np.sin(a) * np.cos(e), np.sin(e) + 0 * a, np.cos(a) * np.cos(e)], -1)
def skull(d):
    """the skin met from outside in direction d: place on the middle body, triangle and position in it"""
    s = d.shape; d = d.reshape(-1, 3); d = unit(d + [2e-4, 0, 1e-4]); far = np.where(d[:, 1] < -0.1, 0.158, 0.5); r, w = AM.rays(HC + d * far[:, None], -d); p = HC + d * (far - np.maximum(r, 0)).clip(0, np.where(d[:, 1] < -0.1, 0.138, 0.5))[:, None]; w2, c, _ = AM.nearest(p); return p.reshape(s), w2.reshape(s[:-1]), c.reshape(s)
def line_at(a): t = np.abs((a + 180) % 360 - 180); return np.interp(t, TH, LN)
def edge(a, lift=0.0):
    """where the hairline is, for each direction around the head"""
    y = line_at(a) + lift; a = a + 0.07; d = np.stack([np.sin(np.radians(a)), 0 * a, np.cos(np.radians(a))], 1); o = np.stack([d[:, 0] * 0.3, y, CZ + d[:, 2] * 0.3], 1); r, _ = AM.rays(o, -d); assert (r > 0).all(); return o - d * r[:, None]
class Style:
    def __init__(s, part=((20, 62), (180, 75)), thick=0.012, root=0.002, tip=0.003, over=0.0, length=None, rows=9, cols=72, lump=0.0025, seed=1, shells=2, gap=0.004, lift=0.0, curl=0.0, wave=0.0, fall=None, tail=None, top=None, layer='hair_straight', tris=(2600, 800, 260), drop=0.0):
        s.__dict__.update({k: v for k, v in locals().items() if k != 's'})
def lay_out(S, B):
    """the grid of one style on body B -> places, normals, flat layout, weights"""
    K = S.cols; a = np.arange(K + 1) / K * 360 - 180; rnd = np.random.default_rng(S.seed); (a0, e0), (a1, e1) = S.part; p0, p1 = dirs(np.array(a0), np.array(e0)), dirs(np.array(a1), np.array(e1)); E_ = edge(a, S.lift(np.abs((a + 180) % 360 - 180)) if callable(S.lift) else S.lift); De = unit(E_ - HC)
    # each strand starts at the nearest point of the parting
    seg = p1 - p0; t = np.clip(((De - p0) @ seg) / (seg @ seg + 1e-9), 0, 1); t = np.convolve(np.r_[t[-8:-1], t, t[1:8]], np.ones(7) / 7, 'same')[7:-7]; Ds = unit(p0 + t[:, None] * seg); R = S.rows; f = np.linspace(0, 1, R + 1) ** 0.92
    D = unit(Ds[None] * (1 - f[:, None, None]) + De[None] * f[:, None, None]); _, w, c = skull(D); tri_ = B.V[T[w]]; P = (tri_ * c[..., None]).sum(2); N_ = (B.N[T[w]] * c[..., None]).sum(2); rad = unit(D * 0.7 + unit(N_) * 0.3)
    n1 = rnd.normal(0, 1, K + 1); n1[-1] = n1[0]; n2 = rnd.normal(0, 1, (R + 1, K + 1)); n2[:, -1] = n2[:, 0]; th = np.abs((a + 180) % 360 - 180); prof = np.interp(f, [0, 0.12, 0.55, 0.85, 1], [0.75, 1, 1, 0.75, 0.0]) if S.layer != 'hair_curly' else np.interp(f, [0, 0.12, 0.6, 0.85, 0.95, 1], [1, 1, 1, 0.92, 0.6, 0.05]); thick = np.array([S.thick(th_, a_) if callable(S.thick) else S.thick for th_, a_ in zip(th, a)]); hem = np.array([S.tip(th_, a_) if callable(S.tip) else S.tip for th_, a_ in zip(th, a)])
    off = hem[None] * (f[:, None]) + thick[None] * prof[:, None] + S.lump * (n1[None] * f[:, None] + 0.45 * n2 * (prof * np.clip(f / 0.35, 0, 1))[:, None]); off = np.maximum(off, 0.0025)
    if S.top: off = off + S.top(D, f[:, None])
    off[0] = off[0].mean() if S.part[0] == S.part[1] else off[0]; ln = np.array([S.length(th_, a_) if S.length else 0.0 for th_, a_ in zip(th, a)])
    if S.drop:  # hair that reaches down to one height hangs straight from the widest place of the head
        G = P + rad * off[..., None]; on = np.interp(ln, [0.004, 0.05], [0, 1]) * np.interp(th, [44, 52], [0, 1]); x, z = G[..., 0], G[..., 2] - CZ; r = np.hypot(x, z); rr = np.maximum.accumulate(r, 0); rr = np.where(np.arange(R + 1)[:, None] > R * 0.35, rr * 0.995, r); r2 = r + (np.maximum(rr, r) - r) * on * np.interp(th, [70, 95], [0, 1]); G[..., 0] *= r2 / (r + 1e-9); G[..., 2] = CZ + z * r2 / (r + 1e-9); P = G - rad * off[..., None]; hang = np.maximum(G[-1, :, 1] - (B.j['head'][1] - S.drop - 0.012 * n1 * 0.5), 0.004); ln = ln * (1 - on) + hang * on
    return a, f, P, rad, off, ln, th, rnd, n1
def make(S, B):
    a, f, P, rad, off, ln, th, rnd, n1 = lay_out(S, B); K = S.cols; R_ = S.rows; hy = B.j['head'][1]; neck = B.neck; vs, ts, us, ws = [], [], [], []; m = 0; base = P + rad * off[..., None]; ycut = B.j['head'][1]; mx = ln.max(); L_ = int(np.ceil(mx / 0.04)) if mx > 0 else 0; col = az_len = None
    out = []
    for q in range(S.shells):
        g = P + rad * (off + q * S.gap * np.linspace(0.6, 1, len(f))[:, None])[..., None]; rows = [r for r in g]; vv = [x for x in f]
        if L_:
            last, prev = g[-1], g[-2]; dirn = unit(last - prev); p = last.copy(); st = ln / L_; d = dirn; aa0 = np.degrees(np.arctan2(p[:, 0], p[:, 2] - CZ)); aa0[0], aa0[-1] = -180, 180; rp = np.hypot(p[:, 0], p[:, 2] - CZ)
            for i in range(1, L_ + 1):
                fr = i / L_; pull = np.clip(st / 0.03, 0, 1)[:, None] * 0.55; d = unit(d * (1 - pull) + np.array([0, -1.0, 0]) * pull); p = p + d * st[:, None]; aa = np.degrees(np.arctan2(p[:, 0], p[:, 2] - CZ)); below = np.clip((ycut + 0.01 - p[:, 1]) / 0.10, 0, 1) if S.fall != 'free' else 0 * aa
                low_ = np.clip((neck + 0.055 - p[:, 1]) / 0.05, 0, 1); want = np.sign(aa0) * (np.interp(np.abs(aa0), [0, 40, 180], [70, 82, 180]) * (1 - low_) + np.interp(np.abs(aa0), [0, 40, 180], [122, 132, 180]) * low_); aa2 = aa0 * (1 - below) + want * below; r = np.hypot(p[:, 0], p[:, 2] - CZ); dd = np.stack([np.sin(np.radians(aa2)), 0 * r, np.cos(np.radians(aa2))], 1); o = np.array([0, 0, CZ]) + dd * 0.6; o[:, 1] = p[:, 1]; h, _ = B.mesh.rays(o, -dd); skin_ = np.where(h > 0, 0.6 - h, 0.05); skin_ = np.where(skin_ > 0.155, 0.105, skin_)
                keep = 0.010 + 0.022 * below + q * S.gap; r = np.maximum(np.maximum(rp * 0.985, r * (1 - below)), skin_ + keep) if S.fall != 'free' else np.maximum(r, skin_ + 0.006); r = np.where(ln < 0.004, np.hypot(p[:, 0], p[:, 2] - CZ), r); 
                far = ln > 0.1; nx = lambda x: np.r_[x[1:], x[1]]; pv = lambda x: np.r_[x[-2], x[:-1]]
                for _ in range(2): r = np.where(far, 0.5 * r + 0.25 * (np.where(nx(far), nx(r), r) + np.where(pv(far), pv(r), r)), r) if S.fall != 'free' else r
                rp = np.where(ln < 0.004, rp, r)
                wv = S.wave * np.sin(p[:, 1] * 2 * np.pi / 0.075 + n1 * 1.2) * min(1, i / 3) * np.clip((ln - 0.08) / 0.08, 0, 1); p2 = np.stack([np.sin(np.radians(aa2)) * (r + wv), p[:, 1], CZ + np.cos(np.radians(aa2)) * (r + wv)], 1); p2 = np.where((ln < 0.004)[:, None], p, p2); d = unit(p2 - rows[-1] + 1e-9); p = p2; rows.append(p); vv.append(1 + fr * 1.0)
        G = np.array(rows); vv = np.array(vv); n = len(G); idx = np.arange(n * (K + 1)).reshape(n, K + 1); q1, q2, q3, q4 = idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]; t = np.concatenate([np.stack([q1, q2, q3], -1).reshape(-1, 3), np.stack([q1, q3, q4], -1).reshape(-1, 3)]); v = G.reshape(-1, 3); ok_ = np.ones((n - 1, K), bool); ok_[R_:, :] = np.abs(np.diff(ln))[None] < 0.07; t = t[np.tile(ok_.ravel(), 2)]
        # the picture runs once down each strand, whatever its length
        d_ = np.linalg.norm(np.diff(G, axis=0), axis=2); s = np.concatenate([np.zeros((1, K + 1)), np.cumsum(d_, 0)]); tot = s[-1]; vt = s / np.maximum(tot, 1e-6); lo, hi = (0.012, 0.488) if q == 0 else (0.512, 0.988); u = np.repeat(np.linspace(0, 1, K + 1)[None], n, 0) + 0.137 * q; uv = np.stack([u, hi - vt * (hi - lo)], 2).reshape(-1, 2); out.append((v, t, uv[t]))
    if S.tail: out += S.tail(B, S)
    V_, T_, U_, m = [], [], [], 0
    for v, t, u in out: V_.append(v); T_.append(t + m); U_.append(u); m += len(v)
    v, t, u = np.concatenate(V_), np.concatenate(T_), np.concatenate(U_); A2 = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1) > 1e-9; t, u = t[A2], u[A2]; c = v[t].mean(1) - np.array([0, hy + 0.05, CZ - 0.02]); fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); c[:, 1] *= np.where(v[t].mean(1)[:, 1] < hy + 0.05, 0.1, 1); s_ = np.median(np.sign((fn * c).sum(1))); 
    if s_ < 0: t, u = t[:, ::-1], u[:, ::-1]
    return v, t, u, weights(B, v)
def weights(B, v):
    y = v[:, 1]; w = np.zeros((len(v), len(NAMES))); hy, nk = B.j['head'][1] + 0.005, B.neck; h = sm(nk - 0.02, hy, y); s = sm(nk + 0.03, nk - 0.06, y); w[:, BI['head']] = h; w[:, BI['spine_03']] = s * (1 - h); w[:, BI['neck_01']] = (1 - h) * (1 - s); return w
def tube(pts, rad, K=12, u0=0.0, wrap=1.0, v0=0.012, v1=0.488, flat=1.0, end=True):
    """a rope of hair along points"""
    pts = np.array(pts, float); n = len(pts); rad = np.broadcast_to(rad, n); d = unit(np.gradient(pts, axis=0)); x = np.array([1.0, 0, 0]); G = []
    for p, q, r in zip(pts, d, rad): b = unit(np.cross(q, x)); x = unit(np.cross(b, q)); an = np.arange(K + 1) / K * 2 * np.pi; G.append(p + (np.cos(an)[:, None] * x + np.sin(an)[:, None] * b * flat) * r)
    G = np.array(G); idx = np.arange(n * (K + 1)).reshape(n, K + 1); a, b, c, e = idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]; t = np.concatenate([np.stack([a, c, b], -1).reshape(-1, 3), np.stack([a, e, c], -1).reshape(-1, 3)]); vv = np.linspace(v1, v0, n); uv = np.stack([np.repeat(u0 + np.linspace(0, wrap, K + 1)[None], n, 0), np.repeat(vv[:, None], K + 1, 1)], 2).reshape(-1, 2); return G.reshape(-1, 3), t, uv[t]
def knot(B, a, e, out=0.02): d = dirs(np.array([float(a)]), np.array([float(e)])); p, w, c = skull(d); q = (B.V[T[w]] * c[..., None]).sum(1)[0]; return q + d[0] * out, d[0]
def curve(p, q, r, s, n): t = np.linspace(0, 1, n)[:, None]; return (1 - t) ** 3 * p + 3 * (1 - t) ** 2 * t * q + 3 * (1 - t) * t ** 2 * r + t ** 3 * s
def ponytail(a, e, ln, r0=0.024):
    def f(B, S): p, d = knot(B, a, e, 0.004); dn = np.array([0, -1.0, 0]); bk = np.array([0, 0, -1.0]); end = p + dn * ln + bk * 0.03; end[2] = min(end[2], B.V[(np.abs(B.V[:, 0]) < 0.05) & (np.abs(B.V[:, 1] - end[1]) < 0.03), 2].min() - 0.045); c = curve(p, p + d * 0.075, p + d * 0.085 + dn * ln * 0.4, end, 13); t = np.linspace(0, 1, 13); r = r0 * np.interp(t, [0, 0.06, 0.25, 0.7, 1], [0.55, 0.85, 1.25, 1.1, 0.35]); return [tube(c, r, 14), tube(c, r * 1.12, 14, 0.3, 1.0, 0.512, 0.988), tube([p - d * 0.004, p + d * 0.010], [0.017, 0.017], 10, 0, 0.3, 0.2, 0.22)]
    return f
def bun(a, e, r=0.034, two=False):
    def f(B, S):
        o = []
        for s in ((1, -1) if two else (1,)):
            p, d = knot(B, a * s, e, r * 0.62); K, M = 14, 9; x = unit(np.cross(d, [0, 1.0, 0.01])); y = np.cross(x, d); G = []
            for i in range(M + 1): el = np.pi * (i / M) - np.pi / 2; tw = i * 0.42; an = np.arange(K + 1) / K * 2 * np.pi + tw; rr = r * (1 + 0.05 * np.cos(an * 3 - tw * 5)); G.append(p + (x * np.cos(an)[:, None] + y * np.sin(an)[:, None]) * (np.cos(el) * rr)[:, None] + d * np.sin(el) * r * 0.80)
            G = np.array(G); idx = np.arange((M + 1) * (K + 1)).reshape(M + 1, K + 1); a_, b, c, q = idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]; t = np.concatenate([np.stack([a_, c, b], -1).reshape(-1, 3), np.stack([a_, q, c], -1).reshape(-1, 3)]); uv = np.stack([np.repeat(np.linspace(0, 1.0, K + 1)[None], M + 1, 0), np.repeat(np.linspace(0.45, 0.15, M + 1)[:, None], K + 1, 1)], 2).reshape(-1, 2); g = G.reshape(-1, 3); n = geo.normals(g, t); t = t if ((g - p) * n).sum() > 0 else t[:, ::-1]; o.append((g, t, uv[t]))
        return o
    return f
def braid(a, e, ln):
    def f(B, S):
        p, d = knot(B, a, e, 0.0); dn = np.array([0, -1.0, 0]); n = 42; y = np.linspace(0, 1, n); c = curve(p, p + d * 0.03, p + d * 0.03 + dn * ln * 0.4, p + dn * ln, n)
        for i in range(n): k = (np.abs(B.V[:, 0]) < 0.05) & (np.abs(B.V[:, 1] - c[i, 1]) < 0.025); c[i, 2] = min(c[i, 2], B.V[k, 2].min() - 0.036) if i > 5 else c[i, 2]
        c[:, 2] = np.convolve(np.r_[[c[0, 2]] * 4, c[:, 2], [c[-1, 2]] * 4], np.ones(9) / 9, 'valid'); o = []; r = 0.0135 * np.interp(y, [0, 0.1, 0.85, 1], [0.9, 1.1, 0.8, 0.35])
        for k in range(3): ph = y * ln / 0.085 * 2 * np.pi + k * 2 * np.pi / 3; w = np.interp(y, [0, 0.05, 0.93, 1], [0.2, 1, 1, 0.1]) * r / 0.0135; o.append(tube(c + np.stack([np.sin(ph) * 0.014 * w, 0 * y, np.sin(2 * ph) * 0.0075 * w], 1), r, 7, 0.2 * k, 0.35))
        o.append(tube(np.array([c[-3], c[-1] + dn * 0.05]), [0.009, 0.013], 8, 0, 0.3)); return o
    return f
back = lambda t, lo=70, hi=100: float(np.clip((t - lo) / (hi - lo), 0, 1))
def quiff(h): return lambda D, f: h * np.clip(D[..., 2] * 1.5 - 0.15, 0, 1) * np.clip(1 - np.abs(D[..., 0]) * 1.25, 0, 1) * np.clip(np.sin(np.clip(f, 0, 1) * np.pi) * 1.1, 0, 1) ** 0.7
sides = lambda top, side, sh=30: (lambda t, a: float(np.interp(t, [0, 45, 65, 100, 135, 180], [top, top, side, side, (top + side) / 2, (top + side) / 2.2])))
STYLE = {
    'crop': Style(((176, 58), (176, 58)), sides(0.013, 0.008), tip=0.002, lump=0.0012, lift=lambda t: np.interp(t, [0, 34, 60, 95, 180], [0.002, 0.004, 0.022, 0.034, 0.062]), cols=64, tris=(1700, 560, 200), shells=2, gap=0.003, seed=2),
    'sidepart': Style(((28, 58), (155, 72)), sides(0.022, 0.009), tip=0.004, lump=0.0022, seed=3, top=quiff(0.012)),
    'quiff': Style(((180, 40), (180, 40)), sides(0.020, 0.008), tip=0.003, lift=lambda t: np.interp(t, [0, 34, 60, 95, 180], [0.002, 0.004, 0.012, 0.020, 0.040]), lump=0.0026, seed=4, top=quiff(0.030)),
    'messy': Style(((10, 80), (170, 70)), sides(0.026, 0.013), tip=lambda t, a: 0.010, lump=0.0062, seed=5, shells=3, gap=0.0055, length=lambda t, a: 0.022 if t < 50 else 0.012 if t > 110 else 0.006, fall='free', tris=(3000, 900, 280)),
    'fringe': Style(((0, 88), (180, 80)), sides(0.022, 0.012), tip=0.008, lump=0.0030, seed=6, length=lambda t, a: 0.038 * (1 - back(t, 38, 60)) + 0.03 * back(t, 100, 130), fall='free'),
    'curly': Style(((0, 85), (180, 80)), sides(0.034, 0.019), tip=0.004, rows=11, lump=0.0050, seed=7, layer='hair_curly', shells=2, gap=0.006, tris=(2800, 850, 280)),
    'afro': Style(((0, 85), (180, 80)), lambda t, a: float(np.interp(t, [0, 40, 75], [0.046, 0.052, 0.066])), tip=0.004, rows=12, lump=0.0040, seed=8, layer='hair_curly', shells=2, gap=0.007, lift=0.004, tris=(2600, 800, 260)),
    'slick': Style(((180, 20), (180, 20)), sides(0.010, 0.007), tip=0.003, lump=0.0012, seed=9),
    'bun': Style(((180, 22), (180, 22)), 0.010, tip=0.003, lump=0.0016, seed=10, tail=bun(180, 22)),
    'topknot': Style(((180, 58), (180, 58)), 0.009, tip=0.003, lump=0.0016, seed=11, tail=bun(180, 60, 0.030)),
    'ponytail': Style(((180, 34), (180, 34)), 0.010, tip=0.003, lump=0.0016, seed=12, tail=ponytail(180, 34, 0.36)),
    'braid': Style(((8, 72), (180, 40)), 0.011, tip=0.003, lump=0.0018, seed=13, tail=braid(180, -14, 0.46)),
    'bob': Style(((14, 74), (180, 76)), 0.020, tip=0.012, lump=0.0022, seed=14, length=lambda t, a: 0.135 * back(t, 44, 62) + 0.004, drop=0.035, tris=(2900, 900, 280)),
    'wavy': Style(((-16, 72), (180, 76)), 0.022, tip=0.012, lump=0.0032, seed=15, wave=0.007, length=lambda t, a: 0.25 * back(t, 44, 66) + 0.004, drop=0.16, tris=(3400, 1000, 300)),
    'long': Style(((0, 74), (180, 76)), 0.018, tip=0.010, lump=0.0020, seed=16, length=lambda t, a: 0.40 * back(t, 44, 66) + 0.004, drop=0.28, tris=(3600, 1000, 300)),
    'bangs': Style(((0, 86), (180, 80)), 0.020, tip=0.011, lump=0.0020, seed=17, length=lambda t, a: 0.045 * (1 - back(t, 36, 50)) + 0.27 * back(t, 50, 70), drop=0.17, tris=(3600, 1000, 300)),
}
def beard(B, ln=0.05, wide=1.0):
    """a full beard that stands away from the chin: the bearded skin, moved outwards and downwards"""
    a = np.arange(41) / 40 * 176 - 88; t = np.abs(a); mb = FL['mb']; y0 = np.interp(t, [0, 12, 26, 45, 65, 88], [mb - 0.010, mb - 0.009, mb - 0.002, mb + 0.010, 1.512, 1.545]); y1 = np.interp(t, [0, 30, 60, 88], [mb - 0.050, mb - 0.047, mb - 0.020, 1.500]); R = 7; rows = []; out = []
    for i in range(R + 1): f = i / R; y = y0 * (1 - f) + y1 * f; d = np.stack([np.sin(np.radians(a)), 0 * a, np.cos(np.radians(a))], 1); o = np.stack([d[:, 0] * 0.3, y, CZ - 0.02 + d[:, 2] * 0.3], 1); r, w = AM.rays(o, -d); p = o - d * r[:, None]; w2, c, _ = AM.nearest(p); q = (B.V[T[w2]] * c[..., None]).sum(1); rows.append((q, unit(d + [0, -0.25, 0.0])))
    k = np.interp(t, [0, 25, 60, 88], [1, 0.8, 0.22, 0.06])
    for s in range(2):
        g = []
        for i, (q, d) in enumerate(rows): f = i / R; g.append(q + d * (0.0015 + (0.010 + 0.3 * ln) * k * np.sin(min(1, f * 1.4) * np.pi / 2) + s * 0.004 * f)[:, None] + np.array([0, -1.0, 0]) * (ln * k * f ** 1.6)[:, None])
        g.append(g[-1] + np.array([0, 0.004, -0.02]) * k[:, None] * 1.0) if s == 0 else None; G = np.array(g); n = len(G); K = 40; idx = np.arange(n * (K + 1)).reshape(n, K + 1); a_, b, c, e = idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]; t_ = np.concatenate([np.stack([a_, b, c], -1).reshape(-1, 3), np.stack([a_, c, e], -1).reshape(-1, 3)]); lo, hi = (0.012, 0.44) if s == 0 else (0.512, 0.94); uv = np.stack([np.repeat(np.linspace(0, 0.6, K + 1)[None], n, 0) + 0.2 * s, np.repeat(np.linspace(hi, lo, n)[:, None], K + 1, 1)], 2).reshape(-1, 2); out.append((G.reshape(-1, 3), t_, uv[t_]))
    v = np.concatenate([o[0] for o in out]); t = np.concatenate([out[0][1], out[1][1] + len(out[0][0])]); u = np.concatenate([o[2] for o in out]); w = np.zeros((len(v), len(NAMES))); w[:, BI['head']] = 1; return v, t, u, w
def strands(kind):
    """the picture: below, hair without gaps; above, loose strands to lay over it. v runs from the tips (0) to the roots"""
    S = 1024; r = np.random.default_rng(3); g = (np.arange(S) + 0.5) / S; U, V_ = np.meshgrid(g, g); half = V_ >= 0.5; f = np.where(half, 1 - (V_ - 0.5) * 2, 1 - V_ * 2)  # 0 at the roots, 1 at the tips
    wob = (0.0035 * np.sin(f * 7 + 2 * np.pi * U * 5) + 0.002 * np.sin(f * 17 + 2 * np.pi * U * 11)) if kind == 'straight' else 0.010 * np.sin(f * 60 + 2 * np.pi * U * 9) + 0.006 * np.sin(f * 95 + 2 * np.pi * U * 23)
    X = (U + wob * f ** 0.5) % 1; tone = np.zeros((S, S)); ht = np.zeros((S, S)); end = np.zeros((S, S)); hole = np.zeros((S, S))
    for n, k in ((40, 0.20), (110, 0.35), (260, 0.50)):
        a = r.random(n); b = r.random(n); q = X * n; i = np.floor(q).astype(int) % n; c = np.abs(q % 1 - 0.5) * 2; bump_ = np.sqrt(np.clip(1 - c ** 2, 0, 1)); tone += k * (a[i] - 0.5) * 2; ht += k * bump_; end += k * b[i]; hole = np.maximum(hole, np.where((n == 110) & (a[i] < 0.42), 1, 0)) if n == 110 else hole
    if kind == 'curly':
        n = 6000; P = r.random((n, 2)); from_ = np.concatenate([P + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); from scipy.spatial import cKDTree; d, ix = cKDTree(from_).query(np.stack([U, V_], 2).reshape(-1, 2), k=2); d0, d1 = d[:, 0].reshape(S, S), d[:, 1].reshape(S, S); e = np.clip((d1 - d0) / 0.0085, 0, 1); ph = r.random(n)[ix[:, 0].reshape(S, S) % n]; ht = 0.25 * ht + 1.1 * e ** 0.6 + 0.12 * np.sin(d0 * 2200 + ph * 6); tone = 0.3 * tone + (ph - 0.5) * 0.9; hole = (ph < 0.35) | (e < 0.10)
    ends = np.where(half, 0.80 + 0.19 * end, 0.960 + 0.036 * end); al = (f < ends).astype(float); al = np.where(half, al * (1 - hole), al); al = np.where(half & (f < 0.03), 0, al); s = 0.92 + 0.17 * tone + 0.26 * (blur(ht, 0.6) - ht.mean()); s *= np.interp(f, [0, 0.15, 1], [0.72, 1, 1.06]); m = np.clip(0.5 + 0.5 * tone, 0, 1) * 0.55 + 0.35 * f; h = blur(ht, 0.8) * 0.0011; dx = np.gradient(h, axis=1) * S / 0.55; save('hair_' + kind, np.clip(s, 0.35, 1.5), m, np.clip(-dx, -0.8, 0.8), 0 * dx, alpha=blur(al, 0.5))
def build(name):
    made = {}
    for g in 'mf':
        B = Body(g)
        if name.startswith('beard'): v, t, u, w = beard(B, *dict(beard_full=(0.022,), beard_long=(0.075,))[name]); S = Style(tris=(760, 260, 90))
        else: S = STYLE[name]; v, t, u, w = make(S, B)
        made[g] = finish(name, B, v, t, u, w, tris=S.tris, lay=4, hidef=lambda h, p, L: h & False, deep=0)
    write('hair_' + name if not name.startswith('beard') else name, made)
if __name__ == '__main__':
    for n in sys.argv[1:] or ['strands_straight', 'strands_curly', *STYLE, 'beard_full', 'beard_long']: strands(n[8:]) if n.startswith('strands_') else build(n)
