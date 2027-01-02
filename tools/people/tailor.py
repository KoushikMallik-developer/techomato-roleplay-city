"""The tailor: cuts a piece of clothing out of the shape of a body, lets the cloth fall over it, and packs the result.
A garment is a sheet of triangles with a flat layout (charts), bound to the body underneath, so it follows every body shape."""
import json, os, pickle, numpy as np, scipy.sparse as sp, mh, geo, body, parts, paint
from body import NB, W, BI, NAMES, T
from paint import ss, noise, blur, bump, save
D_ = mh.W + 'cache/'; first = pickle.load(open(D_ + 'first.pkl', 'rb')); PT = pickle.load(open(D_ + 'parts.pkl', 'rb')); sm = lambda a, b, x: ss(a, b, x)
class Body:
    """one of the two bodies, with handy measures"""
    def __init__(s, g):
        s.g = g; s.raw = body.body('male' if g == 'm' else 'female')[:NB]; s.V = first['male' if g == 'm' else 'female']['X'][:NB]; s.j, s.tip = body.joints(body.body('male' if g == 'm' else 'female')); s.N = geo.normals(s.V, T); s.mesh = geo.Mesh(s.V, T); j = s.j; V = s.V; w = lambda *k: sum(W[:NB, BI[x]] for x in k)
        fing = [n for n in NAMES if n[:4] in ('inde', 'midd', 'ring', 'pink', 'thum')]; s.arm = {q: w('upperarm' + q, 'lowerarm' + q, 'hand' + q, *[f for f in fing if f.endswith(q)]) for q in ('_l', '_r')}; s.leg = {q: w('thigh' + q, 'calf' + q, 'foot' + q, 'ball' + q) for q in ('_l', '_r')}; s.head = w('head'); s.neckw = w('neck_01')
        s.hip = (j['thigh_l'][1]); s.neck = j['neck_01'][1]; s.sh = j['upperarm_l']; s.knee = j['calf_l'][1]; s.ank = j['foot_l'][1]; s.H = V[:, 1].max(); k = (np.abs(V[:, 0]) < 0.012) & (V[:, 1] < s.hip + 0.05) & (V[:, 1] > s.knee); s.crotch = V[k, 1].min(); s.waist = s.hip + 0.40 * (j['spine_03'][1] - s.hip); s.cz = j['spine_01'][2]
        # how far down each arm and leg a point is, in metres, and the axis there
        def along(V_, pts):
            best = np.full(len(V_), 9.0); at = np.zeros(len(V_)); ax = np.zeros((len(V_), 3)); L = 0
            for a, b in zip(pts[:-1], pts[1:]): d = b - a; l = np.linalg.norm(d); t = np.clip(((V_ - a) @ d) / l ** 2, 0 if L else -0.6, 1); q = np.linalg.norm(V_ - a - t[:, None] * d, axis=1); m = q < best - 1e-6; best[m] = q[m]; at[m] = L + t[m] * l; ax[m] = a + t[m, None] * d; L += l
            return at, ax
        s.along = along; s.la = np.linalg.norm(j['lowerarm_l'] - j['upperarm_l']); s.lf = np.linalg.norm(j['hand_l'] - j['lowerarm_l'])
    def arms(s, V, q): return s.along(V, [s.j['upperarm' + q], s.j['lowerarm' + q], s.j['hand' + q], s.j['hand' + q] * 2 - s.j['lowerarm' + q]])
    def legs(s, V, q): return s.along(V, [s.j['thigh' + q], s.j['calf' + q], s.j['foot' + q]])
def cut(v, t, f, attrs):
    """keeps the part of a sheet where f > 0, cutting triangles along f = 0. attrs: lists of values per point, cut the same way"""
    pos = f > 1e-6; n = pos[t].sum(1); keep = [t[n == 3]]; new = {}; A = [list(a) for a in attrs]; vv = list(v)
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in new: r = f[a] / (f[a] - f[b]); new[k] = len(vv); vv.append(v[a] + (v[b] - v[a]) * r); [x.append(o[a] + (o[b] - o[a]) * r) for x, o in zip(A, attrs)]
        return new[k]
    out = []
    for q in t[(n == 1) | (n == 2)]:
        p = pos[q]; i = int(np.where(p == (p.sum() == 1))[0][0]); a, b, c = q[i], q[(i + 1) % 3], q[(i + 2) % 3]
        if p.sum() == 1: out.append([a, mid(a, b), mid(a, c)])
        else: x, y = mid(a, b), mid(a, c); out += [[x, b, c], [x, c, y]]
    t2 = np.concatenate(keep + ([np.array(out)] if out else [])).astype(int); used = np.unique(t2); m = np.full(len(vv), -1); m[used] = np.arange(len(used)); t2 = m[t2]; t2 = t2[(t2[:, 0] != t2[:, 1]) & (t2[:, 1] != t2[:, 2]) & (t2[:, 0] != t2[:, 2])]; return np.array(vv)[used], t2, [np.array(a)[used] for a in A]
def edge_list(t): e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); return u, c
def rim(t): u, c = edge_list(t); return u[c == 1]
def loops(t):
    """the open edges of a sheet as closed rings, in order"""
    e = {}; f = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); s = {(a, b) for a, b in f}
    for a, b in f:
        if (b, a) not in s: e[a] = b
    out = []
    while e:
        a = next(iter(e)); r = [a]; b = e.pop(a)
        while b in e and b != a: r.append(b); b = e.pop(b)
        out.append(np.array(r))
    return out
def tidy(v, t, attrs, eps=0.0025):
    """joins points that lie almost on top of each other (slivers from cutting)"""
    from scipy.spatial import cKDTree
    m = np.arange(len(v)); b = np.zeros(len(v), bool); b[rim(t).ravel()] = True
    for i, j in sorted(cKDTree(v).query_pairs(eps)): 
        a, c = m[i], m[j]
        if a != c: k, d = (a, c) if b[a] or not b[c] else (c, a); m[m == d] = k
    t = m[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; k = np.sort(t, 1); _, i = np.unique(k, axis=0, return_index=True); t = t[np.sort(i)]; u = np.unique(t); q = np.full(len(v), -1); q[u] = np.arange(len(u)); return v[u], q[t], [a[u] for a in attrs]
def adj(n, t): e, _ = edge_list(t); m = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); return sp.diags(1 / np.maximum(np.asarray(m.sum(1)).ravel(), 1)) @ m
def drape(v, t, B, gap, steps=160, shrink=None, pin=None, grav=6.0, bend=0.12, stretch=0.9, iters=14):
    """lets the cloth fall. shrink: how long each point wants its threads (1 = as cut), gap: distance from the skin"""
    e, _ = edge_list(t); L = np.linalg.norm(v[e[:, 0]] - v[e[:, 1]], axis=1); k = np.ones(len(v)) if shrink is None else shrink; L = L * (k[e[:, 0]] + k[e[:, 1]]) / 2; opp = {}
    for a, b, c in t:
        for x, y, z in ((a, b, c), (b, c, a), (c, a, b)): opp.setdefault((min(x, y), max(x, y)), []).append(z)
    b2 = np.array([o for o in opp.values() if len(o) == 2]); Lb = np.linalg.norm(v[b2[:, 0]] - v[b2[:, 1]], axis=1); r = np.random.default_rng(1).permutation(len(e)); li = np.concatenate([e[r], b2]); lr = np.concatenate([L[r], Lb]); lk = np.concatenate([np.full(len(e), stretch), np.full(len(b2), bend)]); w = np.ones(len(v)); w[pin if pin is not None else []] = 0
    return geo.cloth(v, w, li, lr, lk, B.mesh, B.N, gap, steps, iters, grav, 0.96).astype(float)
# ---------- the game's own points of the body, which everything worn hangs on ----------
def read_bin(f):
    import struct; b = open(f, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + n]); return {**h, **{k: np.frombuffer(b, '<' + t, c, 4 + n + o) for k, (t, o, c) in h['at'].items()}}
_low = {}
def low(g):
    if g not in _low:
        d = read_bin(os.path.dirname(os.path.abspath(__file__)) + '/../../public/assets/people/bodies.bin'); v = d['pos_' + g].reshape(-1, 3) * d['k']; t = d['lod0'].reshape(-1, 3).astype(int); t = t[d['part'][t].max(1) < 2]; _low[g] = dict(v=v, t=t, mesh=geo.Mesh(v, t), n=d['nor_' + g].reshape(-1, 3) / 127, part=d['part'])
    return _low[g]
def even(v, t, k=10, only=None):
    """smooths the open edges, so hems run clean"""
    v = v.copy()
    for r in loops(t):
        if len(r) < 8: continue
        p = v[r]
        for _ in range(k): p = 0.5 * p + 0.25 * (np.roll(p, 1, 0) + np.roll(p, -1, 0))
        v[r] = p
    a = adj(len(v), t); b = np.zeros(len(v)); b[rim(t).ravel()] = 1; near = np.clip(a @ (a @ b) * 3, 0, 1) * (1 - b)
    for _ in range(3): v += near[:, None] * 0.5 * (a @ v - v)
    return v
def settle(v, t, B, k=8):
    """the rows next to an open edge spaced evenly between the edge and the cloth, so nothing folds over it, and no nearer to the skin than before"""
    def dist(q): i, c, _ = B.mesh.nearest(q); p = (B.V[T[i]] * c[:, :, None]).sum(1); n = (B.N[T[i]] * c[:, :, None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True); return ((q - p) * n).sum(1), n
    a = adj(len(v), t); b = np.zeros(len(v)); b[np.unique(rim(t))] = 1; near = ((a @ (a @ b)) > 0) * (1 - b); d0, _ = dist(v); u = v.copy()
    for _ in range(k): u += near[:, None] * 0.6 * (a @ u - u)
    for _ in range(3): d, n = dist(u); u += n * (np.maximum(np.minimum(d0, 0.012), 0.006) - d).clip(0)[:, None]
    return u
def trim(v, t):
    """drops the slivers that lie wholly on an edge and turned over when it was smoothed"""
    for _ in range(4):
        e = np.zeros(len(v), bool); e[np.unique(rim(t))] = True; f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); ar = np.linalg.norm(f, axis=1); on = e[t].all(1); n = np.zeros_like(v); [np.add.at(n, t[~on][:, i], f[~on]) for i in range(3)]; bad = on & (((f * n[t].sum(1)).sum(1) <= 0) | (ar < 1.5e-5))
        if not bad.any(): break
        t = t[~bad]
    return t
def ironed(v, t, k=3):
    """takes out the smallest creases"""
    a = adj(len(v), t); b = np.zeros(len(v)); b[rim(t).ravel()] = 1
    for _ in range(k): d = a @ v - v; v = v + 0.55 * d * (1 - b)[:, None]; d = a @ v - v; v = v - 0.40 * d * (1 - b)[:, None]
    return v
def on_body(B, v):
    """body weights, and other values, at the nearest skin"""
    w, c, d = B.mesh.nearest(v); return T[w], c, d
def weights_for(B, v, t, smooth=6, side=None):
    i, c, _ = on_body(B, v); w = (W[:NB][i] * c[:, :, None]).sum(1); a = adj(len(v), t)
    for _ in range(smooth): w = 0.5 * w + 0.5 * (a @ w)
    if side is not None: w = side(w, v)
    return w / w.sum(1, keepdims=True)
def hem_in(p, n, t, weld, deep, thick):
    """the edge of the cloth folded to the inside, so it has a thickness -> new points (copies of), their places and triangles"""
    wt = weld[t]; seen = {}
    for q, w_ in zip(t, wt):
        for i in range(3): a, b = w_[i], w_[(i + 1) % 3]; seen.setdefault((min(a, b), max(a, b)), []).append((q[i], q[(i + 1) % 3], q[(i + 2) % 3]))
    E_ = [x[0] for x in seen.values() if len(x) == 1]
    if not E_: return np.zeros(0, int), np.zeros((0, 3)), np.zeros((0, 3), int)
    inn = {}
    for a, b, c in E_: e = p[b] - p[a]; m = p[c] - p[a]; m = m - e * (m @ e) / (e @ e + 1e-12); m /= np.linalg.norm(m) + 1e-9; [inn.setdefault(weld[x], []).append(m) for x in (a, b)]
    vs = sorted({x for a, b, _ in E_ for x in (a, b)}); at = {v: i for i, v in enumerate(vs)}; k = len(vs); d = np.array([np.mean(inn[weld[v]], 0) for v in vs]); nb = {}; [(nb.setdefault(weld[a], set()).add(weld[b]), nb.setdefault(weld[b], set()).add(weld[a])) for a, b, _ in E_]; dw = {weld[v]: x for v, x in zip(vs, d)}; [dw.update({w: 0.5 * x + 0.5 * np.mean([dw[o] for o in nb[w]], 0) for w, x in list(dw.items())}) for _ in range(3)]; d = np.array([dw[weld[v]] for v in vs]); d0 = dw; d1 = dict(dw); [d1.update({w: 0.4 * x + 0.6 * np.mean([d1[o] for o in nb[w]], 0) for w, x in list(d1.items())}) for _ in range(12)]; far_ = np.array([d1[weld[v]] for v in vs]); d = np.where(((d * far_).sum(1) < 0.55 * np.linalg.norm(d, axis=1) * np.linalg.norm(far_, axis=1))[:, None], far_, d); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; q = p[vs]; N = n[vs]; in2 = q - N * thick * 1.3 + d * deep; sheet_ = geo.Mesh(p, t)
    for _ in range(4):  # the folded edge stays behind the cloth everywhere, also where a fold runs across it
        w_, c_, _d = sheet_.nearest(in2); on_ = (p[t[w_]] * c_[..., None]).sum(1); nn_ = (n[t[w_]] * c_[..., None]).sum(1); nn_ /= np.linalg.norm(nn_, axis=1, keepdims=True) + 1e-9; in2 = in2 - nn_ * np.maximum(0, ((in2 - on_) * nn_).sum(1) + 0.0042)[:, None]
    new = np.concatenate([q - N * thick, in2]); m = len(p); tt = []
    for a, b, _ in E_: i, j = at[a], at[b]; tt += [[b, a, m + i], [b, m + i, m + j], [m + j, m + i, m + k + i], [m + j, m + k + i, m + k + j]]
    return np.array(vs + vs), new, np.array(tt)
def charts(v, t, chart, cen, boxes):
    """a flat layout: each chart is unrolled around its own axis. chart: number per triangle, cen(k, v) -> (angle 0..1 with the seam at the back, height 0..1)"""
    uv = np.zeros((len(t), 3, 2))
    for k, (u0, v0, u1, v1) in boxes.items():
        m = chart == k
        if not m.any(): continue
        a, h = cen(k, v[t[m]].reshape(-1, 3)); a, h = a.reshape(-1, 3), h.reshape(-1, 3); wide = (a.max(1) - a.min(1)) > 0.5; a[wide] = np.where(a[wide] < 0.5, a[wide] + 1, a[wide]); uv[m] = np.stack([u0 + a * (u1 - u0), v0 + np.clip(h, 0, 1) * (v1 - v0)], 2)
    return uv
def finish(name, B, v, t, uvc, w, tris=(1100, 380, 130), lay=6, hem=0.02, reach=0.16, paintf=None, extra=None, fold=0.4, hidef=None, S=1024, bumps=True, ao=True, rigid=False, normals=None, deep=0.012, thick=0.0028, inside=0.002):
    """v, t: the sheet; uvc: place in the flat layout per corner; w: bone weights. -> numbers for the game, and the painted layer"""
    key = np.concatenate([t.reshape(-1, 1), np.round(uvc.reshape(-1, 2) * 1e4).astype(int)], 1); u, first_, back = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = u[:, 0]; uv = uvc.reshape(-1, 2)[first_]; st = back.reshape(-1, 3); n = geo.normals(v, t) if normals is None else normals
    src = st; lods = []; lock = np.zeros(len(vi), np.uint8); lock[np.isin(vi, np.unique(rim(t)))] = 1  # nearest by, every edge keeps the line it was cut on
    for k in tris:
        if k >= len(src): lods.append(src)
        else: src = parts.simplify(v[vi], [dict(t=src, n=k, err=1, **({} if lods or rigid else dict(lock=lock)))], n[vi] * 0.02, [1.0, 1.0, 1.0])[0]; lods.append(src)
    P0, N0, W0 = v[vi], n[vi], w[vi]
    if deep: cp, np_, nt = hem_in(P0, N0, lods[0], vi, deep, thick); P0 = np.concatenate([P0, np_]); N0 = np.concatenate([N0, N0[cp]]) if len(cp) else N0; W0 = np.concatenate([W0, W0[cp]]) if len(cp) else W0; uv = np.concatenate([uv, uv[cp]]) if len(cp) else uv; lods[0] = np.concatenate([lods[0], nt])
    used = np.unique(np.concatenate([l.ravel() for l in lods])); m = np.full(len(P0), -1); m[used] = np.arange(len(used)); lods = [m[l] for l in lods]; L = low(B.g); p = P0[used]; tw, c, _ = L['mesh'].nearest(p); bi = L['t'][tw]; bw = np.round(c * 255).astype(int); bw[:, 0] += 255 - bw.sum(1); bw = bw.clip(0, 255); off = p - (L['v'][bi] * (bw / 255.0)[:, :, None]).sum(1); ww = W0[used]; i4 = np.argsort(-ww, 1)[:, :4]; w4 = np.take_along_axis(ww, i4, 1); w4 /= w4.sum(1, keepdims=True); q8 = np.round(w4 * 255).astype(int); q8[:, 0] += 255 - q8.sum(1); i4[q8 <= 0] = 0
    # which points of the body are out of sight under it
    gm = geo.Mesh(v, t); r, _ = gm.rays(L['v'] - L['n'] * inside, L['n'], 1e-4, reach + inside); edge = np.unique(rim(t)); from scipy.spatial import cKDTree; far = cKDTree(v[edge]).query(L['v'])[0] if len(edge) else np.full(len(L['v']), 9); hide = (r > 0) & (far > np.where(np.abs(L['v'][:, 0]) > 0.24, min(hem, 0.010), hem)) & (L['part'] < 2)
    tuck = (r > 0) & (r < 0.06 + inside) & (L['part'] < 2)
    if hidef is not None: hide = hidef(hide, L['v'], L)
    out = dict(n=len(used), bi=bi, bw=bw, off=np.round(off * 16000).clip(-32767, 32767), uv=np.round(uv[used].clip(0, 1.999) * 32767), bone=i4, weight=q8.clip(0, 255), nor=np.round(N0[used] * 127), hide=np.packbits(hide, bitorder='little'), tuck=np.packbits(tuck & ~hide, bitorder='little'), lay=lay, lods=lods)
    if paintf is not None:
        q = np.concatenate([uvc.reshape(-1, 2), uvc.reshape(-1, 2) - [1, 0]]); f = np.arange(len(t) * 3).reshape(-1, 3); T2 = np.concatenate([f, f + len(t) * 3]); srcv = np.tile(t.ravel(), 2); who, bwx = geo.raster(q, T2, S, np.concatenate([np.arange(len(t))[::-1], np.arange(len(t))[::-1] + len(t)])); pick = lambda a: geo.grow((a[srcv[T2[np.maximum(who, 0)]]] * bwx.reshape(S, S, 3, *([1] * (a.ndim - 1)))).sum(2), who); a = adj(len(v), t); s = v.copy()
        for _ in range(14): s = a @ s
        h = ((v - s) * n).sum(1); h -= sp.csr_matrix(a) @ h * 0; op = geo.openness(gm, v, n, 120, 0.12) if ao else np.ones(len(v)); low_ = op < 0.35
        for _ in range(4): op = np.where(low_, np.maximum(op, 0.95 * (a @ op)), op)
        for _ in range(5): op = 0.4 * op + 0.6 * (a @ op)
        P = pick(v); X = dict(P=P, N=pick(n), h=pick(h), ao=pick(op), m=paint.metres(P), x=P[..., 0], y=P[..., 1], z=P[..., 2], B=B, S=S, **{k: pick(e) for k, e in (extra or {}).items()}); 
        for look, f in (paintf.items() if isinstance(paintf, dict) else [(name, paintf)]): shade, mask, hh = f(X); shade = shade * (0.62 + 0.38 * np.clip(X['ao'] / 0.85, 0, 1)); fx, fy = bump(blur(X.get('hb', X['h']), 2.0), X['m']); lim = 0.32 * (1 - X.get('collar', 0)); nx, ny = bump(blur(hh, 0.7), X['m']); nx, ny = (nx + np.clip(fx * fold, -lim, lim), ny + np.clip(fy * fold, -lim, lim)) if bumps else (nx, ny); save(f'{look}_{B.g}', shade, mask, nx, ny)
    print(name, B.g, 'points', len(used), 'triangles', [len(l) for l in lods], 'hides', int(hide.sum())); return out
def write(name, made):
    from export import Bin
    d = os.path.normpath(os.path.dirname(os.path.abspath(__file__)) + '/../../public/assets/people/wear/'); os.makedirs(d, exist_ok=True)
    for g, o in made.items():
        b = Bin(); meta = {}; meta[g] = dict(n=o['n'], lay=o['lay'], **({'lift': o['lift']} if o.get('lift') else {}))
        for k, ty in (('bi', 'u2'), ('bw', 'u1'), ('off', 'i2'), ('uv', 'u2'), ('bone', 'u1'), ('weight', 'u1'), ('nor', 'i1'), ('hide', 'u1'), ('tuck', 'u1')): b.add(f'{k}_{g}', o[k], ty)
        for k, ty in (('root', 'u1'), ('shade', 'u1'), ('along', 'i1')):
            if k in o: b.add(f'{k}_{g}', o[k], ty)
        for i, l in enumerate(o['lods']): b.add(f'lod{i}_{g}', l, 'u2')
        b.write(f'{d}/{name}_{g}.bin', **meta)
