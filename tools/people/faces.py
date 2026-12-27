"""Real faces. MakeHuman's head is laid over the heads of the first people of the game (Microsoft Rocketbox, MIT), so that it can take on their
shape and their photographed skin, and still be changed with every slider."""
import json, os, pickle, sys, numpy as np, geo, mh, parts, scipy.sparse as sp
from scipy.sparse.linalg import splu
from tailor import adj, rim
from body import NB, T, Q, W, BI
from photo import Photo, islands, pick, lin
from paint import A, K, HT, PT, C
WHO = [f'citizen_m{i}' for i in range(1, 11)] + [f'citizen_f{i}' for i in range(1, 11)] + ['gov_m', 'gov_f', 'medic_m', 'medic_f', 'police_f', 'police_m', 'roads_m', 'roads_f', 'fire_m', 'fire_f']
class Head:
    """a photographed head: where on it every place of its flat picture lies"""
    def __init__(s, name):
        from raw import Raw; s.P = Raw(name); h = s.P.part('head'); c = islands(h); big = [i for i in np.unique(c) if ((h['uv'][h['t'][c == i]].reshape(-1, 2) - [0.5, 0.35]) ** 2).sum(1).min() < 1e-3]; s.t = h['t'][np.isin(c, big)]; s.v, s.uv = h['v'], h['uv']; s.pic = s.P.pic[h['mat']]; s.m2 = geo.Mesh(np.c_[s.uv, 0 * s.uv[:, 0]], s.t); s.m3 = geo.Mesh(s.v, s.t); s.n = geo.normals(s.v, s.t)
        q_ = [h['v'][np.unique(h['t'][c == i])] for i in np.unique(c)]; s.eyes = sorted([q for q in q_ if (np.array([0.026, 0.026, 0.009]) < np.ptp(q, 0)).all() and (np.ptp(q, 0) < 0.040).all() and 0.02 < abs(q[:, 0].mean()) < 0.05], key=lambda q: q[:, 0].mean())
    def at(s, uv, what=None): w, c, d = s.m2.nearest(np.c_[uv, 0 * uv[:, 0]]); return ((s.v if what is None else what)[s.t[w]] * c[:, :, None]).sum(1)
pix = lambda x, y: ((400 + x / 2) / 1536, (250 + y / 2) / 1536)
MARK = dict(eye_in=pix(603, 378), eye_out=pix(437, 382), lid_up=pix(515, 338), lid_low=pix(515, 405), wing=pix(622, 575), mouth=pix(545, 762), lip_up=pix(735, 690), lip_mid=pix(735, 742), lip_low=pix(735, 820), nose_base=pix(735, 610))
def middle(heads):
    """the average of all heads, on one of their layouts, eyes in the same place"""
    H = heads[0]; X = [h.at(H.uv) for h in heads]; e = [np.mean([q.mean(0) for q in h.eyes], 0) for h in heads]; return np.mean([x - q for x, q in zip(X, e)], 0)
def spots():
    """the same places on MakeHuman's head, as numbers of points"""
    n = 700; h = 0.07 / n; ex, ey = K['a']['eye'][:2]; g = (np.arange(n) + 0.5) * h; X, Y = np.meshgrid(ex - 0.035 + g, ey - 0.035 + g); E = parts.eye_quads(); et = np.concatenate([E[:, [0, 1, 2]], E[:, [0, 2, 3]]]); m = geo.Mesh(A, np.concatenate([HT, et])); _, w = m.rays(np.stack([X.ravel(), Y.ravel(), np.full(n * n, 0.6)], 1), np.repeat([[0, 0, -1.0]], n * n, 0)); see = (w >= len(HT)).reshape(n, n); ys, xs = np.where(see); at = lambda k: np.array([X[ys[k], xs[k]], Y[ys[k], xs[k]]]); hv = np.unique(HT); hv = hv[PT['open'].mean(0)[hv] > 0.05]; fr = hv[(A[hv, 2] > C[2])]
    near = lambda p: fr[np.argmin(np.linalg.norm(A[fr][:, :2] - p, axis=1))]; mid = np.abs(X[ys, xs] - (X[ys, xs].min() + X[ys, xs].max()) / 2) < h * 3; o = dict(eye_in=near(at(np.argmin(xs))), eye_out=near(at(np.argmax(xs)))); yy = Y[ys, xs]; o['lid_up'] = near([X[ys, xs][mid].mean(), yy[mid].max()]); o['lid_low'] = near([X[ys, xs][mid].mean(), yy[mid].min()])
    lp = {k: np.linalg.norm(mh.both(f'mouth/mouth-{k}-volume-incr')[:NB], axis=1) for k in ('upperlip', 'lowerlip')}; lp = {k: x / x.max() for k, x in lp.items()}; c = fr[np.abs(A[fr, 0]) < 0.0015]; up, lo = c[lp['upperlip'][c] > 0.1], c[lp['lowerlip'][c] > 0.1]; o['lip_up'] = up[np.argmax(A[up, 1])]; o['lip_low'] = lo[np.argmin(A[lo, 1])]; o['lip_mid'] = up[np.argmin(A[up, 1])]; both = fr[(np.maximum(*lp.values())[fr] > 0.06) & (A[fr, 0] > 0)]; o['mouth'] = both[np.argmax(A[both, 0])]
    return o
HEAD = np.where((W[:NB, BI['head']] + W[:NB, BI['neck_01']] > 0.02))[0]
def fit(H, mid, S, log=False):
    """lays MakeHuman's head over the average head: smooth, marked places on their marks, the rest on the nearest skin. -> moved points, and where each lies in the flat picture"""
    eye = np.array([0, K['a']['eye'][1], K['a']['eye'][2] + 0.0085]); Tm = mid + eye; h0 = H[0]; uvc = h0.uv[h0.t].mean(1); face = (np.abs(uvc[:, 0] - 0.5) < 0.31) & (uvc[:, 1] > 0.13) & (uvc[:, 1] < 0.585); tm = geo.Mesh(Tm, h0.t[face]); tn = geo.normals(Tm, h0.t)
    n = NB; a = adj(n, T); L = sp.eye(n) - a; L = (L.T @ L).tocsr() ; X = A[:NB].copy(); Y0 = X.copy(); op = PT['open'].mean(0); outer = (op > 0.12) & (X[:, 1] > 1.40) & (W[:NB, BI['head']] > 0.3); ear = np.abs(X[:, 0]) > 0.0655; ear &= X[:, 1] > 1.46; lids_ = np.zeros(n, bool)
    mk = []; [mk.extend([(i, np.array([*MARK[k]]), 1), (mirror(i), np.array([1 - MARK[k][0], MARK[k][1]]), -1)]) for k, i in S.items()]; mi = np.array([m[0] for m in mk]); mt = h0.at(np.array([m[1] for m in mk]), Tm)
    if mt[0][0] * X[mi[0]][0] < 0: mt = mt * [-1, 1, 1]
    still = 1.0 * (np.abs(X[:, 1] - 1.40) < 9) * ((X[:, 1] < 1.44) | (W[:NB, BI['head']] < 0.02)); D = np.zeros((n, 3))
    for it in range(26):
        P = X + D; i, c, d = tm.nearest(P); q = (Tm[h0.t[face]][i] * c[:, :, None]).sum(1); qn = (tn[h0.t[face]][i] * c[:, :, None]).sum(1); pn = geo.normals(P, T)[:n]; good = outer & ~ear & (d < (0.03 if it < 8 else 0.015)) & ((qn * pn).sum(1) > 0.55) & (c.min(1) > 1e-4 - 1); edge_ = np.zeros(n); edge_[good] = 1.0
        ws = np.interp(it, [0, 10, 25], [30, 4, 0.5]); wm = np.interp(it, [0, 25], [6, 3]); wi = edge_ * np.interp(it, [0, 6, 25], [0.02, 0.3, 0.6]); M_ = ws * L + sp.diags(wi + still * 50 + 1e-4 + np.bincount(mi, minlength=n) * wm); rhs = wi[:, None] * (q - X); np.add.at(rhs, mi, wm * (mt - X[mi])); D = splu(M_.tocsc()).solve(rhs)
        if log and it % 5 == 0: print(it, 'near', good.sum(), 'mm', round(1000 * float(d[good].mean()), 2), 'marks', round(1000 * float(np.linalg.norm(X[mi] + D[mi] - mt, axis=1).mean()), 2))
    P = X + D; w, c, d = tm.nearest(P); uv = (h0.uv[h0.t[face]][w] * c[:, :, None]).sum(1)
    # lids, nostrils and the inside of the lips take their place in the picture from the skin around them
    sure = good & (d < 0.0012); near = sure | (sp.csr_matrix(a) @ (sure * 1.0) > 0); fix = sp.diags(sure * 50.0 + 1e-7); uv = splu((L.multiply(0) + (sp.eye(n) - a).T @ (sp.eye(n) - a) + fix).tocsc()).solve((sure * 50.0 + 1e-7)[:, None] * uv); return P, uv, d, good
_mir = None
def mirror(i):
    global _mir
    if _mir is None: from scipy.spatial import cKDTree; _mir = cKDTree(A[:NB])
    return int(_mir.query(A[i] * [-1, 1, 1])[1])
MEN = [n for n in WHO if '_m' in n and n not in ('fire_m',)]; WOMEN = [n for n in WHO if '_f' in n and n not in ('fire_f',)]
_all = None
def mirrored():
    global _all
    if _all is None: from scipy.spatial import cKDTree; _all = cKDTree(A[:NB]).query(A[:NB] * [-1, 1, 1])[1]
    return _all
MIRROR = {'citizen_f6': -1}  # one side of this face lies under hair
BEARDED = ('citizen_m1', 'citizen_m4', 'citizen_m9', 'citizen_m10', 'citizen_m3')
def ease(X0):
    """at ease: lids a little lower, and the corners of the mouth not hanging"""
    import mh; return (mh.both('eyes/*-eye-height2-decr') * 0.7 + mh.both('mouth/mouth-angles-up') * 0.45)[:len(X0)]
def shapes(F, g, names, X0):
    """how far every point of the body g has to go to have each of these faces. X0: the body as it ships"""
    P, uv, d, good = F['P'], F['uv'], F['d'], F['good']; n = NB; m = good & (d < 0.004) & (np.abs(P[:, 0]) < 0.068); a = adj(n, T); L = sp.eye(n) - a; L = L.T @ L; hd = W[:NB, BI['head']]; far = (hd < 0.35) | (X0[:NB, 1] < K[g]['mb'] - 0.075); soft_ = (~m & ~far); out = {}
    E = parts.eye_quads(); k_ = len(E) // 2; el, er = np.unique(E[:k_]), np.unique(E[k_:]); from scipy.spatial import cKDTree; rest = np.setdiff1d(np.arange(NB, len(X0)), np.r_[el, er]); dd, ii = cKDTree(X0[:NB]).query(X0[rest], 4); wi = 1 / (dd + 1e-4); wi /= wi.sum(1, keepdims=True)
    n0_ = geo.normals(X0[:NB], T); sock = np.zeros(NB, bool)
    for ids in (el, er): c0 = X0[ids]; c0 = np.array([(c0[:, 0].min() + c0[:, 0].max()) / 2, (c0[:, 1].min() + c0[:, 1].max()) / 2, c0[:, 2].max() - (np.ptp(c0[:, 0]) + np.ptp(c0[:, 1])) / 4]); l0 = np.linalg.norm(X0[:NB] - c0, axis=1); sock |= (((X0[:NB] - c0) * n0_).sum(1) < -0.25 * l0) & (l0 < 0.03)
    for nme in names:
        h = Head(nme); e = np.mean([q.mean(0) for q in h.eyes], 0); eye = K[g]['eye']; X = h.at(uv) - e; X = X * 1.02 + [0, eye[1], eye[2] + 0.0085]; off = X - X0[:NB]; near = h.m2.nearest(np.c_[uv, 0 * uv[:, 0]])[2] < 0.003; big = np.linalg.norm(off - np.median(off[m & near], 0), axis=1); mm_ = m & near & (big < 0.016) & (X0[:NB, 1] < eye[1] + 0.055); S_ = splu((L * 3 + sp.diags(mm_ * 2.0 + far * 30.0 + (~mm_ & ~far) * 0.004)).tocsc()); mi_ = mirrored(); mo = mm_[mi_] & ~mm_ & m; side_ = MIRROR.get(nme, 0); mo |= mm_[mi_] & m & (X0[:NB, 0] * side_ > 0.002); off = np.where(mo[:, None], off[mi_] * [-1, 1, 1], off); mm_ = mm_ | mo; S_ = splu((L * 3 + sp.diags(mm_ * 2.0 + far * 30.0 + (~mm_ & ~far) * 0.004)).tocsc()); D = S_.solve((mm_ * 2.0)[:, None] * np.where(mm_[:, None], off, 0)); print(nme, mm_.sum(), 'of', m.sum(), 'mean mm', (1000 * np.linalg.norm(D[mm_], axis=1).mean()).round(1), 'max', (1000 * np.linalg.norm(D, axis=1).max()).round(1)); D[far] *= 0; Y_ = X0[:NB] + D + ease(X0)[:NB]; op_ = PT['open'].mean(0); ot = T[(op_[T].min(1) > 0.15) & (hd[T].min(1) > 0.5) & ~sock[T].any(1)]; om_ = geo.Mesh(Y_, ot); on_ = geo.normals(Y_, ot); inn = np.where((op_ < 0.15) & (hd > 0.5) & (X0[:NB, 2] > eye[2] - 0.055) & (np.abs(X0[:NB, 0]) < 0.045) & (X0[:NB, 1] < eye[1] - 0.012) | sock)[0]
        for _ in range(4): w_, c_, _d = om_.nearest(Y_[inn]); q_ = (Y_[ot[w_]] * c_[:, :, None]).sum(1); nn_ = (on_[ot[w_]] * c_[:, :, None]).sum(1); nn_ /= np.linalg.norm(nn_, axis=1, keepdims=True) + 1e-9; s_ = ((Y_[inn] - q_) * nn_).sum(1); edge_ = c_.max(1) > 0.999; Y_[inn] -= nn_ * np.where(edge_, 0, np.maximum(s_ + 0.0013, 0))[:, None]
        ey_ = list(h.eyes); ey_ = [ey_[1] * [-1, 1, 1] + [2 * e[0], 0, 0], ey_[1]] if side_ < 0 else [ey_[0], ey_[0] * [-1, 1, 1] + [2 * e[0], 0, 0]] if side_ > 0 else ey_
        for ids, q in zip(sorted((el, er), key=lambda i: X0[i, 0].mean()), ey_):  # skin stays in front of the eye, the inside of the lids behind it
            qq = (q - e) * 1.02 + [0, eye[1], eye[2] + 0.0085]; r2 = (np.ptp(qq[:, 0]) + np.ptp(qq[:, 1])) / 4; cc = np.array([(qq[:, 0].min() + qq[:, 0].max()) / 2, (qq[:, 1].min() + qq[:, 1].max()) / 2, qq[:, 2].max() - r2]); v_ = Y_ - cc; l_ = np.linalg.norm(v_, axis=1); near_ = (l_ < r2 * 1.35) & (v_[:, 2] > 0) & (hd > 0.5); outer = near_ & ~sock; inner = near_ & ~outer; Y_[outer] = cc + v_[outer] * (np.maximum(l_[outer], r2 * 1.035) / l_[outer])[:, None]; Y_[inner] = cc + v_[inner] * (np.minimum(l_[inner], r2 * 0.95) / l_[inner])[:, None]
        D = Y_ - X0[:NB]; full = np.zeros_like(X0); full[:NB] = D; full[rest] = (D[ii] * wi[:, :, None]).sum(1)
        for ids, q in zip(sorted((el, er), key=lambda i: X0[i, 0].mean()), ey_): c = X0[ids]; cc = (c.min(0) + c.max(0)) / 2; r = (np.ptp(c[:, 0]) + np.ptp(c[:, 1])) / 4; qq = (q - e) * 1.02 + [0, eye[1], eye[2] + 0.0085]; r2 = (np.ptp(qq[:, 0]) + np.ptp(qq[:, 1])) / 4 * 1.0; to = np.array([(qq[:, 0].min() + qq[:, 0].max()) / 2, (qq[:, 1].min() + qq[:, 1].max()) / 2, qq[:, 2].max() - r2]); full[ids] = (c - cc) * (r2 / r) + to - c
        out[nme] = full
    return out
def skin_of(h):
    """the plain colour of a photographed face: its cheeks and forehead"""
    q = np.array([[0.5 + s * x, y] for s in (1, -1) for x in np.linspace(0.05, 0.13, 9) for y in np.linspace(0.33, 0.40, 9)]); c = lin(pick(h.pic['col'], q)[..., :3]) * np.array(h.pic['tint'][:3]); return np.median(c, 0)
def picture(F, h, S=1024):
    """the photographed skin in the layout of our own heads: light and dark against the plain skin colour, redness, and where it may be used"""
    from paint import bake, HUV, blur, lids; from scipy.ndimage import binary_dilation, binary_opening
    uvR = np.zeros((len(A), 2)); uvR[:NB] = F['uv']; far = np.ones(len(A)); far[:NB] = ~(F['good'] & (F['d'] < 0.006)); ear = np.zeros(len(A)); out = bake(HT, HUV, S, A, (uvR[:, 0], uvR[:, 1], far), np.argsort(np.concatenate([PT['open'].mean(0), np.ones(len(A) - NB)])[HT].min(1))); who, P, N, u, v, fr = out; c = lin(pick(h.pic['col'], np.stack([u, v], -1))[..., :3]) * np.array(h.pic['tint'][:3]); sk = skin_of(h); l = c @ [0.2126, 0.7152, 0.0722]; ls = sk @ [0.2126, 0.7152, 0.0722]; ey = K['a']['eye'][1]; x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
    ch = c / np.maximum(c.sum(-1, keepdims=True), 1e-4); cs = sk / sk.sum(); side = np.clip((x - 0.052) / 0.01, 0, 1); high = np.clip((y - ey - 0.034 + (0.05 if h.P.name in BEARDED else 0.115) * side) / 0.006, 0, 1); hairy = ((l < 0.60 * ls) | (np.abs(ch - cs).sum(-1) > 0.10) & (l < 1.1 * ls)) & (high > 0.5) & (z > C[2] - 0.05); hairy = binary_opening(hairy, iterations=1); hairy = binary_dilation(hairy, iterations=7); from scipy.ndimage import binary_closing, binary_fill_holes; seen = binary_fill_holes(binary_closing(np.pad((fr < 0.3) & (x < 0.074), 40), iterations=30))[40:-40, 40:-40]; ok = 1.0 * (seen & ~hairy); other = (ok < 0.5) & (ok[:, ::-1] > 0.5); other |= (ok[:, ::-1] > 0.5) & (P[..., 0] * MIRROR.get(h.P.name, 0) > 0.0); l = np.where(other, l[:, ::-1], l); ch = np.where(other[..., None], ch[:, ::-1], ch); ok = np.maximum(ok, ok[:, ::-1]); m = np.clip(blur(ok, 9) * 2 - 1, 0, 1); m *= np.clip((0.078 - x) / 0.01, 0, 1)
    warm = np.clip((cs[1] - ch[..., 1] + 0.5 * (cs[2] - ch[..., 2])) / (cs[1] * 0.16), 0, 1); return l / ls, warm, m, sk
def write_pictures(F, names):
    from PIL import Image; from paint import save, OUT, blur; import paint
    base = np.asarray(Image.open(f'{OUT}head.png'), float) / 255; lay = np.repeat(np.repeat(base, 2, 0), 2, 1); tones = {}
    for n in names: h = Head(n); s, w, m, sk = picture(F, h); sh = lay[..., 0] * 2; sh2 = sh * (1 - m) + np.clip(s, 0, 2) * m; w2 = lay[..., 1] * (1 - m) + w * m; save('face_' + n, sh2, w2, (lay[..., 2] - 0.5) * 4, (lay[..., 3] - 0.5) * 4); tones[n] = [round(float(q), 4) for q in sk]
    json.dump(tones, open(mh.W + 'cache/tones.json', 'w')); return tones
if __name__ == '__main__':
    H = [Head(n) for n in WHO]; mid = middle(H); S = spots(); P, uv, d, good = fit(H, mid, S, True); F = dict(P=P, uv=uv, d=d, good=good); pickle.dump(F, open(mh.W + 'cache/fit.pkl', 'wb')); from photo import hexa; print({k: hexa(np.array(v)) for k, v in write_pictures(F, MEN + WOMEN).items()})
