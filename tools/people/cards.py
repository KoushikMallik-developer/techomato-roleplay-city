"""Hair, made of a few hundred narrow ribbons with strands drawn on them. Every ribbon grows out of the head, is combed, falls, and lies on the head,
the neck and the shoulders, so a style is only a description of how it is combed and how long it is. All styles share two pictures of strands.
python cards.py [styles, or strands]"""
import sys, numpy as np, geo, mh
from tailor import *
from paint import A, TH, LN, L as FL, blur
AM = geo.Mesh(A[:NB], T); HC = np.array([0, 1.600, 0.045]); CZ = 0.062; EYE, MOUTH = FL['eye'], FL['mouth']
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12); ang = lambda p: np.degrees(np.arctan2(p[..., 0], p[..., 2] - CZ)); lerp = lambda a, b, t: a + (b - a) * t
STRIPS = dict(under=(0, 1, 2), lock=(3, 4, 5), thin=(6, 7)); N_ = 8
class Head:
    """one of the two bodies as the hair sees it: where the hairline is, and how far away the skin is"""
    def __init__(s, g):
        s.B = B = Body(g); s.eye, s.mouth = s.to(EYE[None])[0], s.to(MOUTH[None])[0]; s.eye[0] = 0; s.top = B.V[B.head > 0.5][:, 1].max(); s.neck = B.neck; s.c = np.array([0, s.eye[1] + 0.046, s.eye[2] - 0.073]); s.cz = s.c[2] + 0.012
        t = T[(B.V[T].mean(1)[:, 1] > s.neck - 0.02) & (B.head[T].mean(1) > 0.3)]; r = np.random.default_rng(5); ar = np.linalg.norm(np.cross(B.V[t[:, 1]] - B.V[t[:, 0]], B.V[t[:, 2]] - B.V[t[:, 0]]), axis=1); i = r.choice(len(t), 60000, p=ar / ar.sum()); b = r.dirichlet([1, 1, 1], 60000); pa = np.einsum('kc,kcd->kd', b, A[t[i]]); s.P = np.einsum('kc,kcd->kd', b, B.V[t[i]]); s.N = unit(np.einsum('kc,kcd->kd', b, B.N[t[i]])); s.up = s.above(pa); s.a = ang(pa); s.pa = pa
    def to(s, pa): w, c, _ = AM.nearest(pa); q = (A[T[w]] * c[..., None]).sum(1); n = unit(np.cross(A[T[w][:, 1]] - A[T[w][:, 0]], A[T[w][:, 2]] - A[T[w][:, 0]])); d = ((pa - q) * n).sum(1); m = unit(np.cross(s.B.V[T[w][:, 1]] - s.B.V[T[w][:, 0]], s.B.V[T[w][:, 2]] - s.B.V[T[w][:, 0]])); return (s.B.V[T[w]] * c[..., None]).sum(1) + m * d[:, None]
    @staticmethod
    def above(pa, lift=None):
        """metres above the hairline, on the middle body; the ears are not hairy"""
        a = np.abs(ang(pa)); d = pa[:, 1] - np.interp(a, TH, LN); return np.where((np.abs(a - 98) < 11) & (pa[:, 1] < 1.566) & (np.abs(pa[:, 0]) > 0.071), -0.02, d)
    def skin(s, p):
        w, c, _ = s.B.mesh.nearest(p); t = T[w]; q = (s.B.V[t] * c[..., None]).sum(1); n = unit((s.B.N[t] * c[..., None]).sum(1)); return q, n, ((p - q) * n).sum(1)
def spread(P, n, r, start=None):
    """n of the points, as far from each other as they can be"""
    i = r.integers(len(P)); got = [i]; d = np.linalg.norm(P - P[i], axis=1)
    if start is not None: d = np.minimum(d, geo_near(P, start))
    for _ in range(n - 1): i = int(d.argmax()); got.append(i); d = np.minimum(d, np.linalg.norm(P - P[i], axis=1))
    return np.array(got)
def geo_near(P, Q): from scipy.spatial import cKDTree; return cKDTree(Q).query(P)[0]
def grow(H, p, n, d, ln, clear, S, r, steps=36, stiff=0.55, face=66, free=None, tie=None, wide=None):
    """follows every strand from its root: it wants to go where it is combed, falls, and never goes into the skin"""
    h = ln / steps; X = [p + n * 0.0008]; q = X[0]; d = unit(d); alive = np.ones(len(p), bool); w0 = np.zeros(len(p)); rmax = np.hypot(q[:, 0], q[:, 2] - H.cz); a0 = np.sign(np.where(np.abs(q[:, 0]) < 1e-4, d[:, 0], q[:, 0]))
    for i in range(steps):
        f = (i + 1) / steps; g = np.array([0, -1.0, 0]); k = (1 - np.exp(-h / (0.012 + 0.05 * stiff)))[:, None]
        if tie is not None: want = tie - q; far = np.linalg.norm(want, axis=1, keepdims=True); d = unit(lerp(d, unit(want), 0.35)); step = np.minimum(h, far[:, 0])
        else: d = unit(d * (1 - k) + g * k); step = h
        z = q + d * step[:, None]; s, m, dist = H.skin(z); c = clear(z, f) * np.clip(np.cumsum(np.ones(1))[0] * (np.linalg.norm(z - X[0], axis=1)) / 0.03, 0.12, 1); push = np.maximum(c - dist, 0); z = z + m * push[:, None]
        if tie is None and face:  # hair stays out of the face
            a = ang(z - [0, 0, H.cz - CZ]); lim = face / 66 * np.interp(z[:, 1] - H.eye[1], [0, 0.022, 0.036, 0.048, 0.057, 0.064], [66, 62, 55, 42, 22, 0]); low = (np.abs(a) < lim); side = np.where(np.abs(a) < 8, a0, np.sign(a)); b = np.where(low, np.minimum(np.abs(a) + 15, lim) * side, a); R = np.hypot(z[:, 0], z[:, 2] - H.cz); z[:, 0] = np.where(low, np.sin(np.radians(b)) * R, z[:, 0]); z[:, 2] = np.where(low, H.cz + np.cos(np.radians(b)) * R, z[:, 2]); s, m, dist = H.skin(z); z += m * np.maximum(c - dist, 0)[:, None]
        if tie is None and free is None:
            a = ang(z - [0, 0, H.cz - CZ]); t = np.clip((H.eye[1] - 0.05 - z[:, 1]) / (H.eye[1] - 0.05 - H.neck - 0.01), 0, 1); ab = np.abs(a); lim2 = np.where(ab < 98, lerp(180, 50, t), 180); lim3 = np.where(ab >= 98, lerp(0, 142, t), 0); b = np.where(ab > lim2, np.maximum(lim2, ab - 7), np.where(ab < lim3, np.minimum(lim3, ab + 7), ab)) * np.where(a < 0, -1, 1); R = np.hypot(z[:, 0], z[:, 2] - H.cz); z[:, 0] = np.sin(np.radians(b)) * R; z[:, 2] = H.cz + np.cos(np.radians(b)) * R; s, m, dist = H.skin(z); z += m * np.maximum(c - dist, 0)[:, None]
        d = unit(z - q + 1e-9); q = z; X.append(q)
    return np.stack(X, 1)
def tame(H, X, most=0.040):
    """leaves out the odd strand that stands away from all others"""
    n, K, _ = X.shape; _, _, d = H.skin(X.reshape(-1, 3)); d = d.reshape(n, K); return (np.where(X[..., 1] > H.eye[1] - 0.05, d / np.where(X[..., 1] > H.eye[1] + 0.06, np.minimum(most, 0.024), most), 0).max(1) < 1)
def ribbons(H, X, w, segs, strip, r, layer, twist=0.35, taper=0.75, whole=0.0, dense=1.0):
    """X: (n, steps, 3). A strip of triangles along each strand, lying flat on the head"""
    n, K, _ = X.shape; ln_ = np.linalg.norm(np.diff(X, axis=1), axis=2).sum(1); at = (K - 1) * np.linspace(0, 1, segs + 1) ** dense; i0 = np.floor(at).astype(int).clip(0, K - 2); fr = (at - i0)[None, :, None]; P = X[:, i0] * (1 - fr) + X[:, i0 + 1] * fr; D = unit(np.gradient(P, axis=1)); s, m, _ = H.skin(P.reshape(-1, 3)); m = m.reshape(P.shape); out = P - np.array([0, 0, H.cz]); out[..., 1] = 0.6 * np.clip(P[..., 1] - H.eye[1], 0, 1); out = unit(out); low = np.clip((H.eye[1] + 0.02 - P[..., 1]) / 0.05, 0, 1)[..., None]; U = unit(m * (1 - low) + out * low); U = unit(U - (U * D).sum(-1, keepdims=True) * D); W = np.cross(D, U); a = r.normal(0, twist, n)[:, None, None] * np.linspace(0.3, 1, segs + 1)[None, :, None]; W, U = W * np.cos(a) + U * np.sin(a), U * np.cos(a) - W * np.sin(a)
    f = np.linspace(0, 1, segs + 1) ** dense; wd = w[:, None] * np.interp(f, [0, 0.12, 0.6, 1], [0.75, 1, 1, taper])[None]; bend = U * wd[..., None] * 0.10; L_, R_ = P - W * wd[..., None] / 2 - bend, P + W * wd[..., None] / 2 - bend; soft = unit(U * 0.45 + out * 0.4 + unit(P - H.c) * 0.35); NL, NR = unit(soft - W * 0.42), unit(soft + W * 0.42)
    v = np.stack([L_, R_], 2).reshape(-1, 3); nn = np.stack([NL, NR], 2).reshape(-1, 3); st = np.asarray(strip)[r.integers(len(strip), size=n)]; st = np.where(ln_ < 0.021, np.asarray(STRIPS['thin'] if layer else STRIPS['lock'])[r.integers(2, size=n)], st) if whole else st; flip = r.random(n) < 0.5; ul, ur = (st + 0.06) / N_, (st + 0.94) / N_; ul, ur = np.where(flip, ur, ul), np.where(flip, ul, ur); uv = np.stack([np.stack([np.repeat(ul[:, None], segs + 1, 1), np.repeat(f[None], n, 0)], -1), np.stack([np.repeat(ur[:, None], segs + 1, 1), np.repeat(f[None], n, 0)], -1)], 2).reshape(-1, 2) * [1, 0.985] + [0, 0.006]
    ln = np.linalg.norm(np.diff(X, axis=1), axis=2).sum(1); v0 = np.repeat(np.clip(1 - ln / whole, 0.04, 0.5) if whole else np.clip((ln - 0.06) / 0.2, 0, 1) * r.uniform(0.09, 0.15, n), 2 * (segs + 1)); # short hair shows only the ends of the strands
    uv[:, 1] = v0 + (1 - v0) * uv[:, 1]  # long hair has no longer roots than short hair
    def tri(every):
        rows = np.unique(np.r_[np.arange(0, segs + 1, every), segs]); a, b = rows[:-1], rows[1:]; q = np.stack([2 * a, 2 * a + 1, 2 * b + 1, 2 * a, 2 * b + 1, 2 * b], 1).reshape(-1, 3); return (q[None] + (np.arange(n) * 2 * (segs + 1))[:, None, None]).reshape(-1, 3)
    return dict(v=v, n=nn, uv=uv, tri=tri, layer=np.full(len(v), layer), segs=segs, f=np.tile(np.repeat(f, 2), n), d=np.repeat(D.reshape(-1, 3), 2, 0), dull=np.repeat(np.where(ln_ < 0.024, 0.8, 1.0) if whole else np.ones(n), 2 * (segs + 1)))
def join(H, name, parts_, root, lod=(1, 2, 4), keep=((0, 1, 2), (0, 1), (0,)), lift=0.0):
    """everything together: how open to the sky each point is, what it is tied to, and three versions for near and far"""
    B = H.B; m = 0; V, N, U, Y, F, D = [], [], [], [], [], []; lods = [[], [], []]; full = []
    for q in parts_:
        V.append(q['v']); N.append(q['n']); U.append(q['uv']); Y.append(q['layer']); F.append(q['f']); D.append(q['d'] if 'd' in q else np.tile([0, -1.0, 0], (len(q['v']), 1))); full.append(q['tri'](1) + m)
        for i in range(3):
            if int(q['layer'][0]) in keep[i]: lods[i].append(q['tri'](min(q['segs'], lod[i])) + m)
        m += len(q['v'])
    v, n, uv, ly = map(np.concatenate, (V, N, U, Y)); lods = [np.concatenate(l) for l in lods]; full = np.concatenate(full); body_ = geo.Mesh(np.concatenate([v, B.V]), np.concatenate([full, T + len(v)])); s, bn, d = H.skin(v); o = geo.openness(body_, v + n * 0.002, n, 90, 0.07); f = np.concatenate(F); ao = np.clip(0.30 + 0.95 * o, 0, 1) * np.array([0.72, 0.9, 1.0])[ly.astype(int).clip(0, 2)]
    from scipy.spatial import cKDTree
    for q in range(3): k = ly == q; near_ = cKDTree(v[k]).query(v[k], k=min(40, int(k.sum())), workers=-1)[1] if k.sum() else None; ao[k] = ao[k][near_].mean(1) if k.sum() else ao[k]
    ao *= np.concatenate([q['dull'] if 'dull' in q else np.ones(len(q['v'])) for q in parts_])  # hair of a few millimetres does not glitter
    L = low(B.g); tw, c, _ = L['mesh'].nearest(v); bi = L['t'][tw]; bw = np.round(c * 255).astype(int); bw[:, 0] += 255 - bw.sum(1); bw = bw.clip(0, 255); off = v - (L['v'][bi] * (bw / 255.0)[:, :, None]).sum(1); y = v[:, 1]; hy = H.neck + 0.09; ww = np.zeros((len(v), len(NAMES))); h_ = sm(H.neck - 0.05, hy, y); sp_ = sm(H.neck + 0.02, H.neck - 0.10, y); ww[:, BI['head']] = h_; ww[:, BI['spine_03']] = (1 - h_) * sp_; ww[:, BI['neck_01']] = (1 - h_) * (1 - sp_); i4 = np.argsort(-ww, 1)[:, :4]; w4 = np.take_along_axis(ww, i4, 1); q8 = np.round(w4 * 255).astype(int); q8[:, 0] += 255 - q8.sum(1); i4[q8 <= 0] = 0; none = np.zeros(len(L['v']), bool)
    out = dict(n=len(v), bi=bi, bw=bw, off=np.round(off * 16000).clip(-32767, 32767), uv=np.round(uv.clip(0, 1.999) * 32767), bone=i4, weight=q8.clip(0, 255), nor=np.round(n * 127), hide=np.packbits(none, bitorder='little'), tuck=np.packbits(none, bitorder='little'), lay=4, lods=lods, root=np.round(root * 255), shade=np.round(ao * 255), along=np.round(np.concatenate(D) * 127)); print(name, B.g, 'points', len(v), 'triangles', [len(l) for l in lods]); return out
def scalp(H, lift=lambda a: 0 * a, soft=0.010):
    """how much of the hair's colour lies on the skin, for the points of the drawn body"""
    L = low(H.B.g); w, c, _ = H.B.mesh.nearest(L['v']); pa = (A[T[w]] * c[..., None]).sum(1); a = np.abs(ang(pa)); return np.where(L['part'] == 1, np.clip((H.above(pa) - lift(a) + 0.002) / soft, 0, 1), 0)
def roots(H, n, r, lift=lambda a: 0 * a, where=None): k = (H.up > lift(np.abs(H.a)) + 0.001) & (where(H) if where else True); P = H.P[k]; i = np.flatnonzero(k)[spread(P, n, r)]; return H.P[i], H.N[i]
def comb(H, p, n, part, back=0.35, crown=0.02):
    """away from the parting, and a little to the back"""
    x = p[:, 0] - part; s = np.where(np.abs(x) < 1e-4, 1, np.sign(x)); z = (p[:, 2] - H.c[2]) / 0.09; b = np.clip(back + 0.6 * np.clip(-z, 0, 1), 0, 1.2); d = np.stack([s * np.interp(np.abs(x), [0, 0.03, 0.08], [1, 0.8, 0.35]), 0 * x - 0.1, -(b + 0.9 * np.clip((p[:, 2] - H.c[2] - 0.03) / 0.04, 0, 1))], 1); behind = np.clip((-0.045 - (p[:, 2] - H.c[2])) / 0.03, 0, 1)[:, None]; d = d * (1 - behind) + np.stack([x * 4, 0 * x - 0.6, 0 * x - 0.8], 1) * behind; return unit(d - (d * n).sum(1, keepdims=True) * n)
def until(X, y, r, rag=0.01):
    """cuts strands off at a height: each is measured again so that its points spread over what is left"""
    n, K, _ = X.shape; Y = y + r.normal(0, rag, n) if not callable(y) else y(X) + r.normal(0, rag, n); below = X[..., 1] < Y[:, None]; end = np.where(below.any(1), below.argmax(1), K - 1).clip(4, K - 1); o = np.empty_like(X)
    for i in range(n): t = np.linspace(0, end[i], K); j = np.floor(t).astype(int).clip(0, K - 2); f = (t - j)[:, None]; o[i] = X[i, j] * (1 - f) + X[i, j + 1] * f
    return o
def wave(H, X, amp, period, r, start=0.05, curl=0.0):
    if not amp: return X
    n, K, _ = X.shape; s = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(X, axis=1), axis=2), 1)], 1); D = unit(np.gradient(X, axis=1)); o = X - H.c; o[..., 1] *= 0.3; U = unit(o - (o * D).sum(-1, keepdims=True) * D); W = np.cross(D, U); ph = r.normal(0, 0.9, n)[:, None] + ang(X[:, K // 2])[:, None] * 0.05; a = amp * np.clip((s - start) / 0.06, 0, 1) * r.uniform(0.7, 1.3, n)[:, None]; q = s * 2 * np.pi / period + ph; return X + U * (a * np.sin(q) + a * 0.9)[..., None] + W * (a * np.cos(q) * (0.5 + curl))[..., None]
class Look:
    def __init__(s, **k): s.__dict__.update(dict(part=0.0, back=0.35, end='chest', rag=0.012, thick=0.006, wave=0, period=0.08, curl=0, bangs=None, face=64, n=(110, 130, 95, 40), w=(0.025, 0.019, 0.012, 0.010), kind='hang', stiff=0.5, seed=3, pic='straight', lift=None, segs=9)); s.__dict__.update(k)
ENDS = dict(collar=lambda H: H.neck + 0.018, chin=lambda H: H.mouth[1] - 0.035, jaw=lambda H: H.mouth[1] + 0.005, neck=lambda H: H.neck + 0.035, shoulder=lambda H: H.neck - 0.005, chest=lambda H: H.neck - 0.15, long=lambda H: H.neck - 0.21)
def hang(H, S, r):
    out = []; end = ENDS[S.end](H); L_ = S.lift or (lambda a: 0 * a); vol = lambda z: S.thick * np.interp(z[:, 1], [H.eye[1] - 0.05, H.eye[1] + 0.03, H.top - 0.03, H.top], [0.8, 1, 0.8, 0.42])
    part = S.part
    front = lambda H_: ~((np.abs(H_.a) < 52) & (H_.pa[:, 1] - np.interp(np.abs(H_.a), TH, LN) < 0.045)) if S.bangs else np.ones(len(H_.P), bool)
    for ly, (n, w, off, strip) in enumerate(zip(S.n[:3], S.w, (0.30, 0.62, 0.88), ('under', 'lock', 'thin'))):
        p, m = roots(H, n, r, L_, front if S.bangs else None); nearp = np.abs(p[:, 0] - part) < 0.006; p = p.copy(); d = comb(H, p, m, part, S.back); ln = np.full(n, 0.0) + (p[:, 1] - end) * 1.15 + 0.10; c0 = off * r.uniform(0.93, 1.07, n)
        X = grow(H, p, m, d, ln, lambda z, f: 0.0022 + vol(z) * c0 * 1.6 + (0.020 * np.clip((H.neck + 0.02 - z[:, 1]) / 0.05, 0, 1) + 0.014 * np.clip((H.neck - 0.05 - z[:, 1]) / 0.06, 0, 1) * (z[:, 2] < H.cz - 0.03)), S, r, stiff=S.stiff, face=S.face); k_ = tame(H, X, 0.046); X = until(X, end, r, S.rag * (1 + ly * 0.4)); X = wave(H, X, S.wave, S.period, r, curl=S.curl); out.append(ribbons(H, X[k_], (w * r.uniform(0.8, 1.2, n))[k_], S.segs + 2, STRIPS[strip], r, ly, dense=1.0 if S.wave > 0.004 else 1.6, twist=0.22))
    if not S.bangs:
        zf, zb = H.P[H.up > 0.001][:, 2].max(), H.c[2] - 0.035; zs = np.linspace(zf, zb, 26); P2 = []; N2 = []
        for sd in (-1, 1):
            for z0 in zs + r.normal(0, 0.0015, len(zs)): k = np.argmin(np.abs(H.P[:, 0] - part - sd * 0.0022) + np.abs(H.P[:, 2] - z0) + 9 * (H.P[:, 1] < H.eye[1] + 0.04)); P2.append(H.P[k]); N2.append(H.N[k])
        p, m = np.array(P2), np.array(N2); d = comb(H, p, m, part, S.back); X = grow(H, p, m, d, (p[:, 1] - end) * 1.15 + 0.1, lambda z, f: 0.0018 + vol(z) * 1.7 + (0.020 * np.clip((H.neck + 0.02 - z[:, 1]) / 0.05, 0, 1) + 0.014 * np.clip((H.neck - 0.05 - z[:, 1]) / 0.06, 0, 1) * (z[:, 2] < H.cz - 0.03)), S, r, stiff=S.stiff, face=S.face); k_ = tame(H, X, 0.046); X = until(X, end, r, S.rag * 1.5)[k_]; p = p[k_]; X = wave(H, X, S.wave, S.period, r, curl=S.curl); out.append(ribbons(H, X, 0.017 * r.uniform(0.8, 1.2, len(p)), S.segs + 2, STRIPS['lock'], r, 1, dense=1.0 if S.wave > 0.004 else 1.6, twist=0.15))
    # the first row, along the forehead and the parting: narrow, so the skin shows between the hairs
    a = np.r_[np.linspace(-84, 84, int(S.n[3] * 1.7)), np.linspace(-34, 34, 34)]; a = a + r.normal(0, 1, len(a)); k = [int(np.argmin(np.abs(H.a - q) * 0.0016 + np.abs(H.up - 0.0015 - L_(np.abs(q))))) for q in a]; p, m = H.P[k], H.N[k]
    if not S.bangs: d = comb(H, p, m, part, S.back + 0.2); X = grow(H, p, m, d, (p[:, 1] - end) * 1.1 + 0.1, lambda z, f: 0.0015 + vol(z) * 1.2 + (0.020 * np.clip((H.neck + 0.02 - z[:, 1]) / 0.05, 0, 1) + 0.014 * np.clip((H.neck - 0.05 - z[:, 1]) / 0.06, 0, 1) * (z[:, 2] < H.cz - 0.03)), S, r, stiff=S.stiff, face=S.face); k_ = tame(H, X, 0.046); X = until(X, end, r, S.rag * 2)[k_]; p = p[k_]; X = wave(H, X, S.wave, S.period, r, curl=S.curl); out.append(ribbons(H, X, 0.0095 * r.uniform(0.7, 1.2, len(p)), S.segs + 2, STRIPS['thin'], r, 1, dense=1.0 if S.wave > 0.004 else 1.6, twist=0.15))
    else: out += fringe(H, S, r)
    return out
def fringe(H, S, r, wide=54):
    out = []; ey = H.eye[1] + S.bangs
    for ly, (n, w, off, strip) in enumerate(((34, 0.021, 0.004, 'under'), (44, 0.016, 0.0075, 'lock'), (36, 0.010, 0.010, 'thin'))):
        p, m = roots(H, n, r, None or (lambda a: 0 * a + ly * 0.004), lambda H_: (np.abs(H_.a) < wide) & (H_.up < 0.055)); d = np.stack([p[:, 0] * 2.2, 0 * p[:, 0] - 0.2, 0 * p[:, 0] + 1], 1); d = unit(d - (d * m).sum(1, keepdims=True) * m); ln = (p[:, 1] - ey) + 0.05; X = grow(H, p, m, d, ln, lambda z, f: 0.002 + off * np.interp(f, [0, 0.4, 1], [0.6, 1.1, 0.9]), S, r, stiff=0.45, face=0); y = lambda X_: ey - 0.016 * np.clip((np.abs(ang(X_[:, -1] - [0, 0, H.cz - CZ])) - 30) / 25, 0, 1.5); X = until(X, y, r, 0.003); out.append(ribbons(H, X, w * r.uniform(0.8, 1.2, n), 5, STRIPS[strip], r, ly, taper=0.9))
    return out
def tied(H, S, r):
    """combed tight to one place, and what hangs or is wound up there"""
    a, e = np.radians(180), np.radians(S.tie); dr = np.array([[1e-3, np.sin(e), -np.cos(e)]]); o = H.c + dr * 0.4; t, w = H.B.mesh.rays(o, -dr); tie = (o - dr * t[:, None])[0] + dr[0] * 0.012; out = []; L_ = S.lift or (lambda a: 0 * a); front = (lambda H_: ~((np.abs(H_.a) < 50) & (H_.up < 0.045))) if S.bangs else None
    for ly, (n, w, off, strip) in enumerate(zip(S.n[:3], S.w, (0.35, 0.7, 1.0), ('under', 'lock', 'thin'))):
        p, m = roots(H, n, r, L_, front); d = tie - p; d = unit(d - (d * m).sum(1, keepdims=True) * m); ln = np.linalg.norm(tie - p, axis=1) * 1.35; X = grow(H, p, m, d, ln, lambda z, f: 0.0016 + S.thick * off * (1 - 0.3 * f), S, r, tie=tie[None] + r.normal(0, 0.006, (n, 3)), face=0); out.append(ribbons(H, X, w * r.uniform(0.8, 1.2, n), 7, STRIPS[strip], r, ly, twist=0.12, taper=0.45))
    aa = np.r_[np.linspace(-88, 88, 40), np.linspace(108, 252, 26)]; aa = (aa + 180) % 360 - 180
    if S.bangs: aa = aa[np.abs(aa) > 52]
    k = [int(np.argmin(np.abs((H.a - q + 180) % 360 - 180) * 0.0016 + np.abs(H.up - 0.0012 - L_(np.abs(q))))) for q in aa]; p, m = H.P[k], H.N[k]; d = tie - p; d = unit(d - (d * m).sum(1, keepdims=True) * m); X = grow(H, p, m, d, np.linalg.norm(tie - p, axis=1) * 1.35, lambda z, f: 0.0012 + S.thick * 0.8, S, r, tie=tie[None] + r.normal(0, 0.005, (len(p), 3)), face=0); out.append(ribbons(H, X, 0.013 * r.uniform(0.8, 1.2, len(p)), 7, STRIPS['thin'], r, 1, twist=0.1, taper=0.5))
    if S.bangs: out += fringe(H, S, r)
    return out + S.tail(H, S, r, tie, dr[0])
def tail(end='shoulder', rad=0.020, wide=0.030):
    def f(H, S, r, tie, d):
        out = []; yend = ENDS[end](H); x = unit(np.cross(d, [0, 1.0, 0])); y = np.cross(x, d)
        for ly, (n, w, k, strip) in enumerate(((22, 0.024, 0.45, 'under'), (34, 0.018, 0.85, 'lock'), (26, 0.012, 1.1, 'thin'))):
            q = np.sqrt(r.random(n)) if ly == 0 else np.ones(n); an = r.random(n) * 2 * np.pi if ly == 0 else (np.arange(n) + r.random(n) * 0.6) / n * 2 * np.pi; o = (np.cos(an) * q)[:, None] * x + (np.sin(an) * q)[:, None] * y; p = tie + o * 0.010 * k; ln = (tie[1] - yend) + 0.07; steps = 30; X = [p]; dd = unit(d + o * 0.25); c = p.copy()
            for i in range(steps): fr = (i + 1) / steps; dd = unit(dd + np.array([0, -0.22, 0])); c = c + dd * ln / steps; core = X[0].mean(0) * 0; X.append(c.copy())
            X = np.stack(X, 1); mid = X.mean(0, keepdims=True); t = np.linspace(0, 1, steps + 1); R = np.interp(t, [0, 0.08, 0.3, 0.7, 1], [0.35, 0.7, 1, 0.95, 0.45]) * wide; X = mid + unit(X - mid + o[:, None] * 1e-3) * 0 + (o[:, None] * k) * R[None, :, None]; D = unit(np.gradient(mid[0], axis=0)); X = X - ((X - mid) * D[None]).sum(-1, keepdims=True) * D[None]
            sh = X.shape; z = X.reshape(-1, 3); _, m, dist = H.skin(z); z = z + np.array([0, 0, -1.0]) * np.maximum(0.012 + 0.012 * (z[:, 1] < H.neck + 0.03) - dist, 0)[:, None] * 1.2; X = z.reshape(sh); X = until(X, yend, r, 0.018); X = wave(H, X, S.wave, S.period, r, 0.04, S.curl); q_ = ribbons(H, X, w * r.uniform(0.8, 1.2, n), 8, STRIPS[strip], r, ly, taper=0.7)
            nn = np.repeat(np.repeat(o[:, None], 9, 1)[:, :, None], 2, 2).reshape(-1, 3); q_['n'] = unit(q_['n'] * 0.35 + nn * 0.8); out.append(q_)
        out.append(band(tie + d * 0.004, d, 0.0135)); return out
    return f
def band(p, d, R): return wound(p, d, R, R, 0.006, 10, 0.012, turns=1.0, layer=0)
def wound(p, d, R, r0, _, n, w, turns=1.0, layer=0): 
    x = unit(np.cross(d, [0, 1.0, 0.01])); y = np.cross(x, d); K = 12; an = np.linspace(0, 2 * np.pi, K + 1); o = np.cos(an)[:, None] * x + np.sin(an)[:, None] * y; v = np.stack([p + o * R - d * w / 2, p + o * R + d * w / 2], 1).reshape(-1, 3); nn = np.repeat(o, 2, 0); uv = np.stack([np.tile([0.40, 0.46], K + 1), np.repeat(np.linspace(0.1, 0.6, K + 1), 2)], 1); tri = lambda e: np.stack([[2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2] for i in range(K)]).reshape(-1, 3); return dict(v=v, n=nn, uv=uv, tri=tri, layer=np.full(len(v), layer), segs=1, f=np.full(len(v), 0.5))
def bun(R=0.036, squash=0.72):
    """strands wound around a ball"""
    def f(H, S, r, tie, d):
        c = tie + d * R * squash * 0.75; x = unit(np.cross(d, [0, 1.0, 0.01])); y = np.cross(x, d); out = []
        for ly, (n, w, k, strip) in enumerate(((26, 0.026, 0.86, 'under'), (34, 0.017, 1.0, 'lock'), (20, 0.010, 1.05, 'thin'))):
            a0 = (np.arange(n) + r.random(n)) / n * 2 * np.pi; t = np.linspace(0, 1, 16)[None]; el = np.radians(-62) + np.radians(145) * t + r.normal(0, 0.05, (n, 1)); az = a0[:, None] + t * 2.3 + 0.25 * np.sin(t * 7 + a0[:, None]); rr = R * k * (1 + 0.05 * np.sin(az * 3 + el * 2)); X = c + (np.cos(el) * np.cos(az) * rr)[..., None] * x + (np.cos(el) * np.sin(az) * rr)[..., None] * y + (np.sin(el) * rr * squash)[..., None] * d; q = ribbons(H, X, w * r.uniform(0.85, 1.15, n), 7, STRIPS[strip], r, ly, twist=0.1, taper=0.7)
            V = q['v']; nn = unit(V - c); D = np.repeat(unit(np.gradient(X[:, np.linspace(0, 15, 8).round().astype(int)], axis=1)).reshape(-1, 3), 2, 0); W = np.cross(D, nn); mid = V.reshape(-1, 2, 3).mean(1).repeat(2, 0); sd = np.tile([-1, 1], len(V) // 2)[:, None]; ww = np.linalg.norm(V - mid, axis=1, keepdims=True); q['v'] = mid + unit(W) * sd * ww - nn * ww * 0.12; q['n'] = unit(nn + unit(W) * sd * 0.35); out.append(q)
        return out
    return f
def plait(end='chest', R=0.021):
    """three strands laid over each other"""
    def f(H, S, r, tie, d):
        yend = ENDS[end](H); n = 60; t = np.linspace(0, 1, n); c = np.zeros((n, 3)); c[:, 1] = lerp(tie[1], yend, t); q = c.copy(); q[:, 2] = -0.6; dist, _ = H.B.mesh.rays(q, np.repeat([[0, 0, 1.0]], n, 0)); zb = -0.6 + dist - R * 0.85 - 0.008 * (c[:, 1] < H.neck + 0.03); c[:, 2] = np.minimum(np.interp(t, [0, 0.12], [tie[2], tie[2] - 0.02]) if False else zb, tie[2] + 0.004 - 0.02 * np.clip(t / 0.1, 0, 1) + 10 * (t > 0.12)); c[:, 2] = np.convolve(np.r_[[c[0, 2]] * 5, c[:, 2], [c[-1, 2]] * 5], np.ones(11) / 11, 'valid'); out = []; ln = tie[1] - yend; tp = np.interp(t, [0, 0.06, 0.8, 1], [0.7, 1, 0.8, 0.5]); per = 0.066
        for k in range(3):
            ph = c[0, 1] * 0 + t * ln / per * 2 * np.pi + k * 2 * np.pi / 3; ctr = c + np.stack([np.sin(ph) * R * 0.62 * tp, 0 * t, -np.sin(2 * ph) * R * 0.36 * tp], 1); D = unit(np.gradient(ctr, axis=0)); x = unit(np.cross(D, [0, 0, 1.0])); y = np.cross(x, D); m = 5
            for j in range(m): an = 2 * np.pi * j / m + 0.4; o = np.cos(an) * x * 0.62 + np.sin(an) * y * 0.5; X = (ctr + o * R * tp[:, None])[None]; q_ = ribbons(H, X, np.array([R * 1.15]), 30, STRIPS['under'], r, 0, twist=0, taper=0.7); nn = np.repeat(unit(o[np.linspace(0, n - 1, 31).round().astype(int)]), 2, 0); V = q_['v']; mid = V.reshape(-1, 2, 3).mean(1).repeat(2, 0); W = np.cross(np.repeat(D[np.linspace(0, n - 1, 31).round().astype(int)], 2, 0), nn); sd = np.tile([-1, 1], 31)[:, None]; hw = (R * 0.6 * np.interp(np.linspace(0, 1, 31), [0, 0.06, 0.8, 1], [0.7, 1, 0.8, 0.5])).repeat(2)[:, None]; q_['v'] = mid + unit(W) * sd * hw; q_['n'] = unit(nn + unit(W) * sd * 0.5); q_['uv'][:, 1] = np.repeat(np.linspace(0.05, 0.70, 31), 2); out.append(q_)
        out.append(band(c[-3], np.array([0, -1.0, 0]), R * 0.5)); e = c[-2]; X = np.stack([e + np.array([0, -1.0, 0]) * s * 0.055 + 0 * t0 for s in np.linspace(0, 1, 10) for t0 in [0]])[None] + 0; X = np.repeat(X, 12, 0); an = np.arange(12) / 12 * 2 * np.pi; X = X + (np.stack([np.cos(an), 0 * an, np.sin(an)], 1)[:, None] * np.interp(np.linspace(0, 1, 10), [0, 0.4, 1], [0.004, 0.012, 0.008])[None, :, None]); out.append(ribbons(H, X, np.full(12, 0.013), 4, STRIPS['lock'], r, 0)); return out
    return f
def tangent(d, n): return unit(d - (d * n).sum(-1, keepdims=True) * n)
def short(H, S, r):
    """hair of a few centimetres: S.comb says which way it lies at each place, S.top and S.side how long it is, S.lift how far it stands up"""
    out = []; L_ = S.edge or (lambda a: 0 * a); hi = lambda p: np.clip((p[:, 1] - H.eye[1] - S.from_) / S.fade, 0, 1); steps = 14; front = (lambda H_: ~((np.abs(H_.a) < 54) & (H_.up < 0.030))) if S.bangs else S.where
    for ly, (n, w, strip) in enumerate(zip(S.n[:3], S.w, ('under', 'lock', 'thin'))):
        p, m = roots(H, n, r, L_, front); q = p - H.c; t = hi(p); ln = lerp(S.side, S.top, t) * r.uniform(0.75, 1.15, n) if S.whole != 0.04 else lerp(S.side, S.top, t) * r.uniform(0.92, 1.04, n) * (0.85, 1.0, 1.12)[ly]; ua = np.abs(ang(p - [0, 0, H.cz - CZ])); near_ = np.clip(1 - geo_near(p, H.P[(np.abs(H.up) < 0.004) & (np.abs(H.a) < 62)]) / 0.026, 0, 1); ln = ln * (1 - S.front * near_)  # the row along the forehead is shorter, so no tufts hang over bare skin
        up = lerp(S.sidelift, S.lift, t) * (0.35, 1.0, S.over)[ly]; up = np.clip(up * r.uniform(0.7, 1.3, n), 0, 1.4)[:, None]; tw = r.normal(0, S.mess, n)
        def way(x, nn): c = S.comb(x - H.c, t); c = tangent(c, nn); b = np.cross(nn, c); return c * np.cos(tw)[:, None] + b * np.sin(tw)[:, None]
        X = [p + m * 0.0006]; x = X[0]; d = unit(way(x, m) + m * up); h = (ln / steps)[:, None]
        for i in range(steps):
            f = (i + 1) / steps; z = x + d * h; s_, nn, dist = H.skin(z); low_ = 0.0010 + (0.0012, 0.0030, 0.0042)[ly] * min(1, f * 2.5) * lerp(0.6, 1, t); z += nn * np.maximum(low_ - dist, 0)[:, None]; d = unit(z - x); k = S.bend; d = unit(d * (1 - k) + (way(z, nn) + nn * up * (1 - f) * 0.8 + np.array([0, -1.0, 0]) * S.fall) * k); x = z; X.append(x)
        k_ = ln > 0.019; X = np.stack(X, 1)[k_]; t = t[k_]; n = len(X)  # shorn hair is only the colour on the skin
        X = wave(H, X, S.wave, S.period, r, 0.004, S.curl) if S.wave else X; out.append(ribbons(H, X, w * r.uniform(0.8, 1.2, n) * lerp(0.75, 1, t), S.segs, STRIPS[strip], r, ly, twist=0.25, taper=0.8, whole=S.whole))
    return out + (fringe(H, S, r) if S.bangs else [])
def field(front=(0, 0, 1), side=(0, -0.7, -0.5), rear=(0, -1, -0.15), part=None, whirl=0.0):
    """which way short hair is combed: on top, at the sides and behind"""
    def f(q, t):
        x = np.sign(q[:, 0] + 1e-6); o = np.broadcast_to(np.array(front, float), q.shape).copy(); o[:, 0] *= x if part is None and front[0] else 1
        if part is not None: k = np.clip((q[:, 0] - part) / 0.010, -1, 1); o = np.stack([k * abs(front[0] or 1), 0 * k - 0.15, np.full(len(k), float(front[2]))], 1)
        sd = np.stack([0 * x, np.full(len(x), float(side[1])), np.full(len(x), float(side[2]))], 1); bk = np.stack([q[:, 0] * 2, np.full(len(x), float(rear[1])), np.full(len(x), float(rear[2]))], 1); b = np.clip((-0.045 - q[:, 2]) / 0.035, 0, 1)[:, None]; low_ = sd * (1 - b) + bk * b; crown = np.clip((-0.02 - q[:, 2]) / 0.05, 0, 1)[:, None]; o = o * (1 - crown) + bk * crown if whirl == 0 else o; return o * t[:, None] + low_ * (1 - t[:, None])
    return f
class Cut(Look):
    def __init__(s, **k): super().__init__(kind='short', n=(330, 330, 230), w=(0.015, 0.011, 0.008), top=0.032, side=0.010, lift=0.35, sidelift=0.12, bend=0.35, fall=0.10, mess=0.25, from_=0.035, edge=None, where=None, segs=3, comb=field(), soft=0.009, whole=0.05, front=0.0, over=1.35, fade=0.045); s.__dict__.update(k)
STYLE = {
    'crop': Cut(front=0.62, fade=0.07, over=1.05, top=0.026, side=0.008, lift=0.40, comb=field((0, 0, 1)), segs=2, from_=0.015), 'short': Cut(front=0.55, from_=0.005, fade=0.075, over=1.1, top=0.030, side=0.011, lift=0.45, comb=field((0.25, 0, 1)), mess=0.35),
    'sidepart': Cut(front=0.7, over=1.1, from_=-0.005, fade=0.080, top=0.058, side=0.016, lift=0.30, comb=field((1, 0, 0.12), part=0.030), mess=0.12, segs=5), 'swept': Cut(front=0.45, over=1.1, from_=-0.005, fade=0.080, top=0.070, side=0.026, lift=0.42, comb=field((1, 0, -0.55), (0, -0.45, -0.9), part=-0.034), mess=0.15, segs=5),
    'fringe': Cut(over=1.0, bangs=0.030, from_=-0.005, fade=0.080, top=0.050, side=0.016, lift=0.22, comb=field((0.12, -0.15, 1)), fall=0.35, mess=0.18, segs=4), 'quiff': Cut(from_=0.0, fade=0.080, top=0.060, side=0.010, lift=0.95, comb=field((0.05, 0, -1)), fall=0.0, bend=0.22, mess=0.15, segs=5),
    'spiky': Cut(front=0.65, from_=0.02, fade=0.065, top=0.036, side=0.012, lift=1.3, sidelift=0.35, comb=field((0.2, 0, 0.5)), fall=0.0, bend=0.12, mess=0.6), 'slick': Cut(top=0.085, side=0.055, lift=0.12, sidelift=0.05, comb=field((0, 0, -1), (0, -0.25, -1)), mess=0.06, segs=6),
    'wavyshort': Cut(front=0.35, over=1.1, fade=0.075, top=0.066, side=0.030, lift=0.55, sidelift=0.3, comb=field((0.5, 0, 0.7)), wave=0.0045, period=0.040, mess=0.4, segs=7), 'mohawk': Cut(top=0.060, side=0.06, lift=1.4, sidelift=1.2, comb=field((0, 0, -0.4)), fall=0.0, bend=0.10, mess=0.12, segs=4, n=(120, 130, 90), where=lambda H: (np.abs(H.pa[:, 0]) < 0.021) & (H.pa[:, 1] > 1.60)),
    'afro': Cut(top=0.062, side=0.050, lift=1.4, sidelift=1.3, comb=field((0.3, 0, 0.3)), fall=0.0, bend=0.06, mess=1.2, front=0.35, over=1.1, wave=0.0052, period=0.024, curl=1.0, segs=7, n=(320, 420, 260), w=(0.022, 0.0125, 0.0085), whole=0.04), 'curlytop': Cut(front=0.55, over=1.1, fade=0.075, top=0.062, side=0.034, lift=0.9, sidelift=0.6, comb=field((0.35, 0, 0.6)), fall=0.12, bend=0.2, mess=0.7, wave=0.0055, period=0.024, curl=1.0, segs=7, w=(0.019, 0.0115, 0.008), n=(320, 420, 260), whole=0.045),
    'pixie': Cut(front=0.62, over=0.9, from_=-0.005, fade=0.085, top=0.070, side=0.030, lift=0.24, comb=field((1, 0, 0.75), (0, -0.8, 0.1), part=-0.032), fall=0.3, mess=0.12, segs=5),
    'long': Look(part=0.0, end='chest', n=(120, 140, 100, 44)), 'side': Look(part=0.028, end='chest', back=0.25),
    'wavy': Look(part=0.022, end='shoulder', wave=0.0055, period=0.085, thick=0.008, rag=0.018, segs=12), 'shoulder': Look(part=-0.024, end='shoulder', thick=0.007), 'bob': Look(part=0.02, end='chin', thick=0.0085, rag=0.006, segs=7), 'bobfringe': Look(end='chin', bangs=0.018, thick=0.008, rag=0.006, segs=7),
    'ponytail': Look(kind='tied', tie=22, thick=0.0045, tail=tail()), 'bangs': Look(kind='tied', tie=26, thick=0.0045, bangs=0.018, tail=tail()), 'lowbun': Look(kind='tied', tie=-12, thick=0.0045, tail=bun()), 'topknot': Look(kind='tied', tie=62, thick=0.004, tail=bun(0.032)), 'tail': Look(kind='tied', tie=-6, thick=0.005, tail=tail('shoulder', wide=0.024)), 'pulled': Look(kind='tied', tie=6, thick=0.0045, tail=bun(0.028, 0.6)), 'bigbun': Look(kind='tied', tie=34, thick=0.006, tail=bun(0.047, 0.85)),
    'bigcurls': Look(part=0.012, end='collar', wave=0.0085, period=0.080, curl=0.4, thick=0.013, rag=0.022, segs=18, n=(120, 140, 110, 40)), 'shag': Look(part=0.018, end='neck', wave=0.003, period=0.07, thick=0.0095, rag=0.026, bangs=0.024, segs=8),
    'braid': Look(kind='tied', tie=-14, thick=0.005, tail=plait()),
}
def strands(kind='straight', S=2048):
    """the picture: eight ribbons side by side, the roots on top. Three without gaps, three locks, two of loose hairs"""
    r = np.random.default_rng(11 if kind == 'straight' else 12); W_ = S // N_; tone = np.zeros((S, S)); hgt = np.zeros((S, S)); al = np.zeros((S, S)); y = (np.arange(S) + 0.5) / S
    for i in range(N_):
        dense, lock = i < 3, 3 <= i < 6; n = 190 if dense else 130 if lock else 46; gc = r.uniform(0.2, 0.8, 5 if not dense else 7); gc = np.linspace(0.14, 0.86, len(gc)) + r.normal(0, 0.03, len(gc)); x = np.zeros((W_ * 1, S)); order = r.random(n)
        for j in range(n):
            u0 = r.uniform(0.05, 0.95) if dense else np.clip(r.normal(0.5, 0.20), 0.08, 0.92) if lock else np.clip(r.normal(0.5, 0.24), 0.08, 0.92); g = gc[np.argmin(np.abs(gc - u0))]; pull = (0.35 if dense else 0.55) * np.clip((y - 0.25) / 0.75, 0, 1) ** 1.5; w1, w2 = r.normal(0, 0.012, 2); p1, p2 = r.random(2) * 6.3; u = lerp(u0, g + (u0 - g) * 0.25, pull) + (w1 * np.sin(y * r.uniform(4, 9) + p1) + 0.5 * w2 * np.sin(y * r.uniform(10, 20) + p2)) * np.clip(y * 4, 0, 1)
            if kind == 'curly': u += 0.035 * np.sin(y * 2 * np.pi * 7 + g * 9 + r.normal(0, 0.5)) * np.clip(y * 5, 0, 1)
            end = r.uniform(0.80, 1.0) if dense else r.uniform(0.62, 1.0) if lock else r.uniform(0.5, 1.0); st = r.uniform(0, 0.05) if dense else r.uniform(0, 0.16); wd = r.uniform(1.3, 2.6) * S / 2048 * (1.35 if dense else 1.1) * np.interp(y, [st, st + 0.03, max(end - 0.18, 0.1), end], [0.35, 1, 1, 0.12]); wd = np.where((y < st) | (y > end), 0, wd); t = np.clip(r.normal(0.62, 0.17), 0.22, 1) * (1 + 0.10 * np.sin(y * r.uniform(3, 12) + p2)); z = r.random(); c = u.clip(0.02, 0.98) * W_
            for q in range(-4, 5):
                xi = np.floor(c).astype(int) + q; d = np.abs(xi + 0.5 - c); cov = np.clip(wd - d + 0.5, 0, 1); ok = (cov > 0) & (xi >= 0) & (xi < W_); X_ = i * W_ + xi[ok]; Y_ = np.flatnonzero(ok); cv = cov[ok]; h = z + 0.35 * np.sqrt(np.clip(1 - (d[ok] / np.maximum(wd[ok], 0.3)) ** 2, 0, 1)); o = al[Y_, X_]; on = (h > hgt[Y_, X_]) | (o < 0.3); tt = np.broadcast_to(t, (S,))[ok]; tone[Y_, X_] = np.where(on, lerp(tone[Y_, X_], tt, cv), tone[Y_, X_]); hgt[Y_, X_] = np.where(on, lerp(hgt[Y_, X_], h, cv), hgt[Y_, X_]); al[Y_, X_] = np.maximum(o, cv)
        if dense: x0, x1 = i * W_, (i + 1) * W_; g_ = (np.arange(W_) + 0.5) / W_; body_ = np.clip(np.minimum(g_, 1 - g_) / 0.05 - 0.6, 0, 1)[None] * np.clip((0.86 - y[:, None]) / 0.05, 0, 1) * np.clip((y[:, None] - 0.05) / 0.03, 0, 1); a = al[:, x0:x1]; tone[:, x0:x1] = np.where(a < 0.5, np.maximum(tone[:, x0:x1] * a, 0.28), tone[:, x0:x1]); al[:, x0:x1] = np.maximum(a, body_)
    who = np.where(al > 0.25, 0, -1); a4 = np.stack([tone, hgt], -1); a4 = geo.grow(a4, who); tone, hgt = a4[..., 0], blur(a4[..., 1], 0.8); nx, ny = np.gradient(hgt, axis=1) * 1.6, np.gradient(hgt, axis=0) * 1.6; q = np.stack([tone * 1.15 / 2 * 1.35, np.clip(-nx, -0.8, 0.8) * 0.25 + 0.5, np.clip(-ny, -0.8, 0.8) * 0.25 + 0.5, al], -1)
    from PIL import Image; im = Image.fromarray((np.clip(q, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA'); Image.merge('RGBA', [c.resize((1024, 1024), Image.BOX) for c in im.split()]).save(f'{mh.W}fine/strands_{kind}.png'); print('strands', kind, [round(float((al[:, i * W_:(i + 1) * W_] > 0.4).mean()), 2) for i in range(N_)])
def build(name):
    S = STYLE[name]; r_ = {}
    for g in 'mf':
        H = Head(g); r = np.random.default_rng(S.seed); P = {'hang': hang, 'tied': tied, 'short': short}[S.kind](H, S, r); r_[g] = join(H, name, P, scalp(H, getattr(S, 'edge', None) or (lambda a: 0 * a), getattr(S, 'soft', 0.010))) if S.kind == 'short' else join(H, name, P, scalp(H, S.lift or (lambda a: 0 * a)))
    write('locks_' + name, r_)
if __name__ == '__main__':
    for n in sys.argv[1:] or ['strands_straight', *STYLE]: strands(n[8:]) if n.startswith('strands_') else build(n)
