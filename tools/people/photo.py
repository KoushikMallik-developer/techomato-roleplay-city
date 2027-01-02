"""Real clothes. The first people of the game (Microsoft Rocketbox, MIT) have photographed clothes painted on one closed body. This cuts them
into pieces that can be worn one by one, stands them on our own bodies and keeps their folds, their seams and their pictures."""
import json, io, struct, os, sys, numpy as np, geo, mh
from tailor import *
SRC = mh.W + 'photo/'; HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.normpath(HERE + '/../../public/assets/people/')
def pictures(name):
    """the colour and fold pictures of each material, first row at the top"""
    from PIL import Image
    b = open(f'{PUB}/{name}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = {}
    def img(t, mode): v = j['bufferViews'][j['images'][j['textures'][t].get('source', j['textures'][t].get('extensions', {}).get('EXT_texture_webp', {}).get('source'))]['bufferView']]; return np.asarray(Image.open(io.BytesIO(b[28 + n + v.get('byteOffset', 0):][:v['byteLength']])).convert(mode), float) / 255
    for m in j['materials']:
        p = m['pbrMetallicRoughness']; o[m['name']] = dict(col=img(p['baseColorTexture']['index'], 'RGBA') if 'baseColorTexture' in p else None, nor=img(m['normalTexture']['index'], 'RGB') if 'normalTexture' in m else None, tint=p.get('baseColorFactor', [1, 1, 1, 1]))
    return o
def bone_name(n):
    n = n.replace('Bip01_', ''); s = '_l' if n[:2] == 'L_' else '_r' if n[:2] == 'R_' else ''; n = n[2:] if s else n
    m = dict(Pelvis='pelvis', Spine='spine_01', Spine1='spine_02', Spine2='spine_03', Neck='neck_01', Head='head', Clavicle='clavicle', UpperArm='upperarm', Forearm='lowerarm', Hand='hand', Thigh='thigh', Calf='calf', Foot='foot', Toe0='ball')
    if n in m: return m[n] + s
    if n.startswith('Finger'): f = int(n[6]); k = int(n[7]) + 1 if len(n) > 7 else 1; return ['thumb', 'index', 'middle', 'ring', 'pinky'][f] + f'_0{k}' + s
    return 'head'
class Photo:
    def __init__(s, name):
        d = json.load(open(f'{SRC}{name}.json')); s.name = name; s.pic = pictures(name); s.bones = [bone_name(b['name']) for b in d['bones']]; s.j = {}
        for b, n in zip(d['bones'], s.bones): s.j.setdefault(n, np.array(b['m'][12:15]))
        up = np.argmax(np.abs(s.j['neck_01'] - s.j['pelvis'])); sg = np.sign((s.j['neck_01'] - s.j['pelvis'])[up]); f = s.j['ball_l'] - s.j['foot_l']; f[up] = 0; fr = np.argmax(np.abs(f)); sf = np.sign(f[fr]); A_ = np.zeros((3, 3)); A_[1, up] = sg; A_[2, fr] = sf; A_[0] = np.cross(A_[1], A_[2]); unit_ = 0.01 if np.linalg.norm(s.j['neck_01'] - s.j['pelvis']) > 5 else 1.0; low_ = min((np.array(p['pos']).reshape(-1, 3) @ A_.T[:, 1]).min() for p in d['parts']) * unit_; to = lambda v: np.asarray(v) @ A_.T * unit_ - [0, low_, 0]
        s.j = {n: to(q) for n, q in s.j.items()}; assert s.j['hand_l'][0] > 0; s.parts = []
        for p in d['parts']:
            v = to(np.array(p['pos']).reshape(-1, 3)); si = np.array(p['si'], int).reshape(-1, 4); sw = np.array(p['sw']).reshape(-1, 4); w = np.zeros((len(v), len(NAMES)))
            for k in range(4): np.add.at(w, (np.arange(len(v)), np.array([BI[n] for n in s.bones])[si[:, k]]), sw[:, k])
            s.parts.append(dict(mat=p['mat'], v=v, n=np.array(p['nor']).reshape(-1, 3) @ A_.T, uv=np.array(p['uv']).reshape(-1, 2), t=np.array(p['idx'], int).reshape(-1, 3), w=w / np.maximum(w.sum(1, keepdims=True), 1e-9)))
    def part(s, end): return next(p for p in s.parts if p['mat'].endswith(end))
    def on(s, B, p, slim=1.0):
        """the points of a part, moved from the pose it was made in onto the joints of our body"""
        J, M = s.j, B.j; T_ = {}; sgn = {}
        yr = np.array([J['thigh_l'][1], J['spine_03'][1], J['neck_01'][1], J['head'][1]]); ym = np.array([M['thigh_l'][1], np.interp((J['spine_03'][1] - yr[0]) / (yr[2] - yr[0]), [0, 1], [M['thigh_l'][1], M['neck_01'][1]]), M['neck_01'][1], M['head'][1]]); zr = [J['pelvis'][2], J['spine_03'][2], J['neck_01'][2], J['head'][2]]; zm = [M['pelvis'][2] + 0.02, np.interp(ym[1], [M['spine_02'][1], M['spine_03'][1]], [M['spine_02'][2], M['spine_03'][2]]), M['neck_01'][2], M['head'][2]]
        def trunk(v): y = v[:, 1]; k = (ym[2] - ym[0]) / (yr[2] - yr[0]); Y = np.where(y < yr[0], ym[0] + (y - yr[0]) * k, np.where(y > yr[2], ym[2] + (y - yr[2]), np.interp(y, yr, ym))); kx = 1 + 0 * y; return np.stack([v[:, 0] * kx, Y, v[:, 2] - np.interp(y, yr, zr) + np.interp(y, yr, zm)], 1)
        def limb(v, a, b, a2, b2):
            d, e = b - a, b2 - a2; l, m = np.linalg.norm(d), np.linalg.norm(e); d, e = d / l, e / m; c = np.cross(d, e); k = d @ e; K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]]); R = np.eye(3) + K + K @ K / (1 + k); q = v - a; al = q @ d; q = q + np.outer(al * (m / l - 1), d); return a2 + q @ R.T
        out = np.zeros_like(p['v']); v = p['v']; done = np.zeros(len(NAMES), bool)
        for n in NAMES:
            i = BI[n]; w = p['w'][:, i:i + 1]
            if not w.any(): continue
            if n in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'): q = trunk(v)
            else:
                sd = n[-2:]; b = n[:-2]; nx = dict(clavicle='upperarm', upperarm='lowerarm', lowerarm='hand', hand='middle_01', thigh='calf', calf='foot', foot='ball').get(b)
                if b == 'clavicle': q = trunk(v) + (M['upperarm' + sd] - trunk(J['upperarm' + sd][None])[0]) * np.clip((np.abs(v[:, :1]) - abs(J['clavicle' + sd][0]) * 0.6) / (abs(J['upperarm' + sd][0]) - abs(J['clavicle' + sd][0]) * 0.6), 0, 1.1)
                elif nx: q = limb(v, J[n], J[nx + sd], M[n], M[nx + sd])
                elif b == 'ball': q = v - J[n] + M[n]
                else: k = int(b[-1]); f = b[:-2]; up = f'{f}0{k + 1}' if k < 3 else None; q = limb(v, J[n], J[up + sd], M[n], M[up + sd]) if up and up + sd in J else v - J[n] + M[n]
            out += w * q
        return out
def islands(p):
    """the pieces the picture is cut into"""
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    t = p['t']; m = sp.coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (len(p['v']),) * 2); _, c = connected_components(m, False); return c[t[:, 0]]
HANDS = [n for n in NAMES if n[:4] in ('hand', 'thum', 'inde', 'midd', 'ring', 'pink')]
def classes(p):
    """what each triangle belongs to: 0 top, 1 legs, 2 shoes, 3 hands"""
    c = islands(p); o = np.zeros(len(p['t']), int); s = lambda q, *n: q[[BI[x] for x in n]].sum()
    for i in np.unique(c):
        m = c == i; w = p['w'][p['t'][m]].mean((0, 1)); y = p['v'][p['t'][m]][..., 1]; h = s(w, *HANDS); f = s(w, 'foot_l', 'foot_r', 'ball_l', 'ball_r'); l = s(w, 'thigh_l', 'thigh_r', 'calf_l', 'calf_r')
        o[m] = 3 if h > 0.6 or (h > 0.45 and s(w, 'upperarm_l', 'upperarm_r') < 0.12) else 2 if f > 0.45 and y.max() < 0.22 else 1 if l + f > 0.5 else 0
    return o, c
def pick(img, uv):
    from scipy.ndimage import map_coordinates
    h, w = img.shape[:2]; q = np.stack([uv[..., 1] * h - 0.5, uv[..., 0] * w - 0.5]); return np.stack([map_coordinates(img[..., k], q.reshape(2, -1), order=1, mode='nearest').reshape(uv.shape[:-1]) for k in range(img.shape[2])], -1)
def pack_islands(uv, isl, S=512, gap=5):
    """lays the pieces out again so that they fill their own picture. -> uv, and for each piece (scale, shift): new = old * scale + shift"""
    ids = np.unique(isl); box = {i: (uv[isl == i].reshape(-1, 2).min(0), uv[isl == i].reshape(-1, 2).max(0)) for i in ids}; size = {i: b[1] - b[0] for i, b in box.items()}; order = sorted(ids, key=lambda i: -size[i][1]); g = gap / S
    def tryit(k):
        x = y = g; row = 0; at = {}
        for i in order:
            w, h = size[i] * k
            if x + w + g > 1: x = g; y += row + g; row = 0
            if x + w + g > 1 or y + h + g > 1: return None
            at[i] = (x, y); x += w + g; row = max(row, h)
        return at
    lo, hi = 0.2, 6.0
    for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if tryit(m) else (lo, m)
    at = tryit(lo); return lo, {i: np.array(at[i]) - box[i][0] * lo for i in ids}
def two_colours(c, w):
    """the two colours that a cloth is mixed from: its own, and what is woven or worn into it"""
    q = c[w > 0]; l = q @ [0.3, 0.59, 0.11]; base = np.median(q[(l > np.quantile(l, 0.3)) & (l < np.quantile(l, 0.8))], 0); return base
def lin(c): return np.where(c <= 0.04045, c / 12.92, ((np.maximum(c, 0.04045) + 0.055) / 1.055) ** 2.4)
def feet(P, B, p):
    """shoes keep their own shape: they are only scaled and set down round our feet, sole on the ground"""
    c, _ = classes(p); us = np.unique(p['t'][c == 2]); kk = np.unique(np.round(p['v'] * 5e3).astype(int), axis=0, return_inverse=True)[1].ravel(); us = np.nonzero(np.isin(kk, kk[us]))[0]; v = p['v'].copy(); w = np.zeros_like(p['w']); ss = lambda x, a, b: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))
    for sd, g in (('_l', 1), ('_r', -1)):
        ids = us[v[us, 0] * g > 0]; q = p['v'][ids]; fr = lambda j: (lambda d: d / np.linalg.norm(d))((j['ball' + sd] - j['foot' + sd]) * [1, 0, 1]); d0, d1 = fr(P.j), fr(B.j); s0, s1 = np.array([d0[2], 0, -d0[0]]), np.array([d1[2], 0, -d1[0]]); A0, A1 = P.j['foot' + sd], B.j['foot' + sd]
        a, b, y = (q - A0) @ d0, (q - A0) @ s0, q[:, 1] - q[:, 1].min(); m = (B.V[:, 0] * g > 0) & (B.V[:, 1] < 0.07); o = B.V[m]; oa, ob = (o - A1) @ d1, (o - A1) @ s1; lowq = y < 0.09
        k = (oa.max() - oa.min() + 0.020) / (a[lowq].max() - a[lowq].min()); a = (a - a[lowq].min()) * k + oa.min() - 0.009; wide = lambda a_, b_, c_: (lambda z: (z.min(), z.max()))(b_[np.abs(a_ - c_) < 0.03]); bz = (B.j['ball' + sd] - A1) @ d1; (l0, h0), (l1, h1) = wide(a[lowq], b[lowq], bz), wide(oa, ob, bz); kb = max(k * 0.95, (h1 - l1 + 0.010) / (h0 - l0)); b = (b - (l0 + h0) / 2) * kb + (l1 + h1) / 2 * ss(a, -0.03, 0.05) + (1 - ss(a, -0.03, 0.05)) * np.median(ob[oa < 0]); y = y * k
        H = max(0.0, (A0[1] - q[:, 1].min()) * k - A1[1] - 0.006); lift = H * (1 - ss(a, bz - 0.09, bz - 0.01)); y = np.where(y > lift + 0.012, y - lift, np.minimum(y, 0.012) * 0.6 + np.maximum(0, y - lift) * 0.4); v[ids] = A1 * [1, 0, 1] + np.outer(a, d1) + np.outer(b, s1) + np.outer(y, [0, 1, 0]); t_ = ss(a, bz - 0.022, bz + 0.022); u = ss(y, 0.085, 0.15); w[ids, BI['ball' + sd]] = t_; w[ids, BI['calf' + sd]] = (1 - t_) * u; w[ids, BI['foot' + sd]] = (1 - t_) * (1 - u)
    p = {**p, 'w': np.where(w.sum(1, keepdims=True) > 0, w, p['w'])}; return v, p
def garment(P, B, cls, part='body', cut_=None, off=0.004):
    """one piece of clothing from a photographed person: cls: which triangles; cut_: (v, t) -> keep per point, in the pose of our own body"""
    p = P.part(part) if isinstance(part, str) else part; c, isl = classes(p); m = np.isin(c, cls) if cls is not None else np.ones(len(c), bool); t = p['t'][m]; isl = isl[m]; v0, p = (P.on(B, p), p) if cls != [2] else feet(P, B, p); key = np.round(p['v'] * 5e3).astype(int); _, first_, weld = np.unique(key, axis=0, return_index=True, return_inverse=True); weld = weld.ravel(); v = v0[first_]; w = p['w'][first_]; uv = p['uv'][t]; t = weld[t]; ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); t, uv, isl = t[ok], uv[ok], isl[ok]
    return dict(v=v, t=t, w=w, uv=uv, isl=isl, mat=p['mat'])
def push(B, v, t, off, reach=0.035):
    """cloth that would lie inside our body comes out of it, softly, and whatever lies over or under it moves along"""
    from scipy.spatial import cKDTree
    def need(v): i, c, _ = B.mesh.nearest(v); q = (B.V[T[i]] * c[:, :, None]).sum(1); n = (B.N[T[i]] * c[:, :, None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True); return np.maximum(off - ((v - q) * n).sum(1), 0), n
    for _ in range(2):
        s, n = need(v); tr = cKDTree(v); nb = tr.query_ball_point(v, reach); far = np.array([max((s[j] * max(0.0, 1 - np.linalg.norm(v[j] - v[i]) / (reach * 1.6)) for j in q), default=0.0) for i, q in enumerate(nb)]); g = np.array([far[q].mean() for q in tr.query_ball_point(v, 0.015)]); v = v + n * np.maximum(s, 0.5 * far + 0.5 * g)[:, None]
    s, n = need(v); return v + n * s[:, None]
def outside(B, v, t):
    """drops the lining: triangles that look at the body. Cloth is drawn from both sides anyway"""
    c = v[t].mean(1); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); f /= np.linalg.norm(f, axis=1, keepdims=True) + 1e-12; i, w, d = B.mesh.nearest(c); q = (B.V[T[i]] * w[:, :, None]).sum(1); n = (c - q); l = np.linalg.norm(n, axis=1, keepdims=True); bn = (B.N[T[i]] * w[:, :, None]).sum(1); inside = (n * bn).sum(1) < 0; n = np.where(inside[:, None] | (l < 0.004), bn, n / (l + 1e-9)); return (f * n).sum(1) > -0.15
def nape(g, B, top=-0.026, up=0.030, gap=0.003):
    """a piece for the back of the neck, where long hair hid the shirt in the photograph"""
    n = B.neck; t = T[(np.abs(B.V[T].mean(1)[:, 0]) < 0.092) & (B.V[T].mean(1)[:, 1] > n - 0.17) & (B.V[T].mean(1)[:, 1] < n + 0.05) & (B.N[T].mean(1)[:, 2] < 0.25) & (B.head[T].mean(1) < 0.2)]; q = refine(dict(v=B.V + B.N * gap, t=t, w=W[:NB], uv=np.zeros((len(t), 3, 2)), isl=np.zeros(len(t), int), mat=g['mat']), 0.012, 3)
    q = clip(q, q['v'][:, 1] - (n + top + up * np.clip(np.abs(q['v'][:, 0]) / 0.085, 0, 1.3) ** 2)); used = np.unique(q['t']); re = np.full(len(q['v']), -1); re[used] = np.arange(len(used)); v, w, t = q['v'][used], q['w'][used], re[q['t']]
    c = g['v'][g['t']].mean(1); d = np.linalg.norm((c - [0, n - 0.20, B.V[(np.abs(B.V[:, 0]) < 0.03) & (np.abs(B.V[:, 1] - n + 0.2) < 0.02), 2].min()]), axis=1); i = d.argmin(); uv = g['uv'][i].mean(0) + (v[t][..., :2] - [0, n - 0.08]) * 0.05
    return {**g, 'v': np.concatenate([g['v'], v]), 'w': np.concatenate([g['w'], w]), 't': np.concatenate([g['t'], t + len(g['v'])]), 'uv': np.concatenate([g['uv'], uv]), 'isl': np.concatenate([g['isl'], np.full(len(t), g['isl'].max() + 1)])}
def refine(g, longest=0.042, rounds=2):
    """cuts long edges in two, so that the cloth can follow a body it was not made on"""
    v, t, w, uv, isl = g['v'], g['t'], g['w'], g['uv'], g['isl']
    for _ in range(rounds):
        e = np.sort(np.stack([t, np.roll(t, -1, 1)], 2), 2); L = np.linalg.norm(v[e[..., 0]] - v[e[..., 1]], axis=2) > longest
        if not L.any(): break
        q, back = np.unique(e[L], axis=0, return_inverse=True); mid = np.full(t.shape, -1); mid[L] = back.ravel() + len(v); v = np.concatenate([v, v[q].mean(1)]); w = np.concatenate([w, w[q].mean(1)]); T2, U2, I2 = [], [], []; n = L.sum(1); mu = (uv + np.roll(uv, -1, 1)) / 2
        def put(m, P, X): T2.append(np.stack(P, 1)); U2.append(np.stack(X, 1)); I2.append(isl[m])
        m = n == 0; T2.append(t[m]); U2.append(uv[m]); I2.append(isl[m]); m = n == 3; c = lambda i: (t[m][:, i], uv[m][:, i]); d = lambda i: (mid[m][:, i], mu[m][:, i])
        for tri_ in ((c(0), d(0), d(2)), (d(0), c(1), d(1)), (d(2), d(1), c(2)), (d(0), d(1), d(2))): put(m, [x[0] for x in tri_], [x[1] for x in tri_])
        for k in range(3):
            i, j, l = k, (k + 1) % 3, (k + 2) % 3; m = (n == 1) & L[:, i]; c = lambda a_: (t[m][:, a_], uv[m][:, a_]); d = lambda a_: (mid[m][:, a_], mu[m][:, a_])
            for tri_ in ((c(i), d(i), c(l)), (d(i), c(j), c(l))): put(m, [x[0] for x in tri_], [x[1] for x in tri_])
            m = (n == 2) & ~L[:, i]  # edges j and l are cut
            for tri_ in ((c(i), c(j), d(j)), (c(i), d(j), d(l)), (d(l), d(j), c(l))): put(m, [x[0] for x in tri_], [x[1] for x in tri_])
        t, uv, isl = np.concatenate(T2), np.concatenate(U2), np.concatenate(I2)
    return {**g, 'v': v, 't': t, 'w': w, 'uv': uv, 'isl': isl}
def clip(g, f, lv=0.0):
    """cuts a sheet along the line where f is lv; what lies below stays"""
    v, t, w, uv, isl = g['v'], g['t'], g['w'], g['uv'], g['isl']; f = f - lv; f = np.where(np.abs(f) < 1e-6, 1e-6, f); keep = f[t] < 0; n = keep.sum(1); nv, nw, T2, U2, I2, mids = [], [], [t[n == 3]], [uv[n == 3]], [isl[n == 3]], {}
    def cut(a, b):
        k = (min(a, b), max(a, b))
        if k not in mids: s_ = f[k[0]] / (f[k[0]] - f[k[1]]); mids[k] = len(v) + len(nv); nv.append(v[k[0]] * (1 - s_) + v[k[1]] * s_); nw.append(w[k[0]] * (1 - s_) + w[k[1]] * s_)
        return mids[k]
    for i in np.nonzero((n == 1) | (n == 2))[0]:
        r = int(np.nonzero(keep[i] == (n[i] == 1))[0][0]); a, b, c = np.roll(t[i], -r); ua, ub, uc = np.roll(uv[i], -r, 0); sb, sc = f[a] / (f[a] - f[b]), f[a] / (f[a] - f[c]); p, q = cut(a, b), cut(a, c); up, uq = ua * (1 - sb) + ub * sb, ua * (1 - sc) + uc * sc; L = [((a, p, q), (ua, up, uq))] if n[i] == 1 else [((p, b, c), (up, ub, uc)), ((p, c, q), (up, uc, uq))]
        for x, y in L: T2.append(np.array([x])); U2.append(np.array([y])); I2.append(isl[i:i + 1])
    return {**g, 'v': np.concatenate([v, nv]) if nv else v, 'w': np.concatenate([w, nw]) if nw else w, 't': np.concatenate(T2), 'uv': np.concatenate(U2), 'isl': np.concatenate(I2)}
def bare(P, mat, fine=False):
    """how surely each pixel of a picture is somebody's skin"""
    from faces import skin_of, Head; from paint import blur
    c = lin(P.pic[mat]['col'][..., :3]); sk = P.__dict__.setdefault('skin', None)
    if sk is None: sk = P.skin = skin_of(Head(P.name))
    lg = lambda c: (lambda s: np.concatenate([0.45 * np.log(s + 0.004), 2.4 * np.log((c[..., :2] + 0.002) / (c[..., 2:] + 0.002))], -1))(c.sum(-1, keepdims=True)); d = np.linalg.norm(lg(c) - lg(sk[None]), axis=-1); return blur(np.clip((1.15 - d) / 0.5, 0, 1), 2.0)
def tuck_in(B, v, t, w, off, down=None, band=0.16):
    """a short shirt is drawn down until the trousers hold it"""
    e = np.sort(np.stack([t, np.roll(t, -1, 1)], 2).reshape(-1, 2), 1); u, c = np.unique(e, axis=0, return_counts=True); r = np.unique(u[c == 1]); arm = w[:, [BI[b + s] for b in ('upperarm', 'lowerarm', 'hand') for s in ('_l', '_r')]].sum(1); r = r[(arm[r] < 0.2) & (v[r, 1] < 1.2)]
    if not len(r): return v
    a = np.arctan2(v[:, 0], v[:, 2]); ra = np.arctan2(v[r, 0], v[r, 2]); bins = np.linspace(-np.pi, np.pi, 25); mid = (bins[1:] + bins[:-1]) / 2; low_ = np.array([v[r, 1][np.abs(np.angle(np.exp(1j * (ra - m)))) < 0.25].min() if (np.abs(np.angle(np.exp(1j * (ra - m)))) < 0.25).any() else np.nan for m in mid]); low_ = np.where(np.isnan(low_), np.nanmedian(low_), low_); rim_ = np.interp(a, np.r_[mid - 2 * np.pi, mid, mid + 2 * np.pi], np.tile(low_, 3)); goal = B.j['thigh_l'][1] + (-0.012 if B.g == 'm' else 0.0); goal = goal if down is None else down; d = np.maximum(rim_ - goal, 0)
    if d.max() < 0.005: return v
    k = np.clip((rim_ + band - v[:, 1]) / band, 0, 1); k = k * (arm < 0.2); print('drawn down', round(float(d.max()), 3)); o = v.copy(); o[:, 1] -= d * k; return push(B, o, None, off + 0.010 * np.clip((B.j['thigh_l'][1] + 0.13 - o[:, 1]) / 0.08, 0, 1))
def drape(B, v, w):
    """cloth does not cling: it spans from one high point to the next and falls nearly straight below the chest"""
    arm = w[:, [BI[b + s] for b in ('upperarm', 'lowerarm', 'hand', 'clavicle') for s in ('_l', '_r')]].sum(1); hi, lo = B.j['neck_01'][1] - 0.05, B.j['thigh_l'][1] - 0.05; m = (v[:, 1] < hi) & (v[:, 1] > lo); c = np.array([0, B.j['spine_02'][2]]); a = np.arctan2(v[:, 0] - c[0], v[:, 2] - c[1]); r = np.hypot(v[:, 0] - c[0], v[:, 2] - c[1])
    from scipy.interpolate import RegularGridInterpolator; from scipy.ndimage import gaussian_filter1d; from scipy.spatial import ConvexHull
    A = np.linspace(-np.pi, np.pi, 73); Y = np.linspace(lo, hi, 45); G = np.zeros((45, 73)); u = m & (arm < 0.45)
    for i, y in enumerate(Y):
        q = u & (np.abs(v[:, 1] - y) < 0.03); p = np.stack([v[q, 0] - c[0], v[q, 2] - c[1]], 1)
        if len(p) < 8: continue
        h = p[ConvexHull(p).vertices]; h2 = np.roll(h, -1, 0); d = np.stack([np.sin(A), np.cos(A)], 1); e = h2 - h; den = d[:, None, 0] * e[None, :, 1] - d[:, None, 1] * e[None, :, 0]; t = (h[None, :, 0] * e[None, :, 1] - h[None, :, 1] * e[None, :, 0]) / np.where(np.abs(den) < 1e-9, 1e-9, den); k = (h[None, :, 0] * d[:, None, 1] - h[None, :, 1] * d[:, None, 0]) / np.where(np.abs(den) < 1e-9, 1e-9, den); ok = (t > 0) & (k >= -1e-6) & (k <= 1 + 1e-6); G[i] = np.where(ok, t, 0).max(1)
    dy = Y[1] - Y[0]
    for i in range(43, -1, -1): G[i] = np.maximum(G[i], G[i + 1] - 0.30 * dy)
    G = gaussian_filter1d(G, 1.6, axis=0, mode='nearest'); f = RegularGridInterpolator((Y, A), G, bounds_error=False, fill_value=None)(np.stack([np.clip(v[:, 1], lo, hi), a], 1)); k = 0.8 * np.clip(1 - arm * 1.6, 0, 1) * np.clip((hi - v[:, 1]) / 0.06, 0, 1); s_ = np.where(v[:, 1] <= hi, 1 + np.minimum(k * np.maximum(0, f - r), 0.03) / np.maximum(r, 1e-3), 1); # never further than 3 cm: a sleeve beside the hip is no part of the jacket
    o = v.copy(); o[:, 0] = c[0] + (v[:, 0] - c[0]) * s_; o[:, 2] = c[1] + (v[:, 2] - c[1]) * s_; print('hangs away', round(float(np.linalg.norm(o - v, axis=1).max()), 3)); return o
def make(name, look, P, B, g, lay, tris=(2600, 620, 190), off=0.007, base=None, S=1024, hem=0.012, skin=False, sleeves=None, long=None, cut=0, level=None, neck=0, sink=0, shirt=None, find='near'):
    if skin:
        # what looks like skin is skin only where it goes on to an arm, a leg or the neck
        from scipy.ndimage import label, binary_opening
        sk = bare(P, g['mat']); H = sk.shape[0]; lb, nl = label(binary_opening(sk > 0.5, iterations=9)); area = np.bincount(lb.ravel(), minlength=nl + 1); W_ = g['w'][g['t']].mean(1); ends = W_[:, [BI[b + s_] for b in ('upperarm', 'lowerarm', 'hand', 'calf', 'foot', 'ball', 'thigh') for s_ in ('_l', '_r')]].sum(1) > 0.6; ed = np.sort(np.stack([g['t'], np.roll(g['t'], -1, 1)], 2).reshape(-1, 2), 1); u_, ct = np.unique(ed, axis=0, return_counts=True); rims = np.unique(u_[ct == 1]); ends |= np.isin(g['t'], rims).any(1); tx = (np.stack([g['uv'][ends][..., 0], g['uv'][ends][..., 1]], -1)); q_ = np.random.default_rng(1).dirichlet([1, 1, 1], 40); u = np.einsum('kc,tcd->tkd', q_, tx).reshape(-1, 2); hit = np.bincount(lb[np.clip((u[:, 1] * H).astype(int), 0, H - 1), np.clip((u[:, 0] * H).astype(int), 0, H - 1)], minlength=nl + 1); good = np.nonzero((hit > 60) & (area > 400))[0]; good = good[good > 0]; from scipy.ndimage import binary_dilation; sk = np.where(binary_dilation(np.isin(lb, good), iterations=12) | (sk <= 0.5), sk, 0.0)
        if skin == 'short': g = (lambda q: clip(q, np.abs(q['v'][:, 0]), B.j['lowerarm_l'][0] - 0.01))(refine(g, 0.04, 2))
        q3 = np.random.default_rng(2).dirichlet([1, 1, 1], 24); u = np.einsum('kc,tcd->tkd', q3, g['uv']); a = sk[np.clip((u[..., 1] * H).astype(int), 0, H - 1), np.clip((u[..., 0] * H).astype(int), 0, H - 1)]; ok = (a > 0.5).mean(1) < 0.93; print(name, 'skin', (~ok).sum()); g = {**g, 't': g['t'][ok], 'uv': g['uv'][ok], 'isl': g['isl'][ok]}
    if lay == 6:
        # single scraps that hang on nothing go
        from scipy.sparse.csgraph import connected_components; from scipy.sparse import coo_matrix
        _, wd = np.unique(np.round(g['v'] * 400).astype(int), axis=0, return_inverse=True); q_ = wd.ravel()[g['t']]; n_ = q_.max() + 1; _, lb_ = connected_components(coo_matrix((np.ones(len(q_) * 2), (np.r_[q_[:, 0], q_[:, 1]], np.r_[q_[:, 1], q_[:, 2]])), (n_, n_))); c_ = lb_[q_[:, 0]]; e_ = g['v'][g['t']]; ar = np.linalg.norm(np.cross(e_[:, 1] - e_[:, 0], e_[:, 2] - e_[:, 0]), axis=1); sz = np.bincount(c_, ar); ok = sz[c_] > 0.012 * ar.sum(); print(name, B.g, 'scraps', (~ok).sum()); g = {**g, 't': g['t'][ok], 'uv': g['uv'][ok], 'isl': g['isl'][ok]}
    if cut: g = (lambda q: clip(q, -q['v'][:, 1], -cut))(refine(g, 0.04, 2))
    if sleeves is not None: J_ = B.j['upperarm_l']; g = refine(g, 0.03, 3); q_ = np.abs(g['v'][:, 0]); g = clip(g, q_ + 0.25 * np.maximum(0, J_[1] - 0.06 - g['v'][:, 1]) * 0, J_[0] + sleeves)
    k_ = outside(B, g['v'], g['t']) if lay != 3 else np.ones(len(g['t']), bool); k_ |= (g['v'][g['t']][..., 1].mean(1) > B.neck - 0.075) if name in LIGHTCOLLAR | COLLAR else False; print(name, B.g, 'lining', (~k_).sum(), 'of', len(k_)); g = {**g, 't': g['t'][k_], 'uv': g['uv'][k_], 'isl': g['isl'][k_]}; g = refine(g); used = np.unique(g['t']); v = g['v'].copy(); v0_ = v[used]; off_ = off + 0.010 * np.clip((B.j['thigh_l'][1] + 0.13 - v0_[:, 1]) / 0.08, 0, 1) if lay == 6 else 0.003 if lay == 3 else off; v[used] = push(B, v0_, None, off_); v[used] = v0_ + (v[used] - v0_) * (np.clip((v0_[:, 1:2] - 0.03) / 0.03, 0, 1) if lay == 3 else 1); used = np.unique(g['t']); re = np.full(len(v), -1); re[used] = np.arange(len(used)); v, t, w = v[used], re[g['t']], g['w'][used]
    if lay == 6 and B.g == 'f': v = drape(B, v, w)
    if lay == 6: v = tuck_in(B, v, t, w, off, *(long or ()))
    if level and B.g in level:
        # the lower edge cut level, where it was ragged in the photograph
        arm_ = w[:, [BI[b + s_] for b in ('upperarm', 'lowerarm', 'hand') for s_ in ('_l', '_r')]].sum(1); q = clip({**g, 'v': v, 't': t, 'w': w}, np.where(arm_ > 0.3, -1.0, B.j['thigh_l'][1] + level[B.g] - v[:, 1])); used = np.unique(q['t']); re = np.full(len(q['v']), -1); re[used] = np.arange(len(used)); g = {**q, 't': re[q['t']]}; v, t, w = q['v'][used], g['t'], q['w'][used]
    if neck:
        # the collar keeps clear of the body as the game draws it, which is coarser than the one the cloth was fitted on
        from tailor import low; L = low(B.g); m_ = (v[:, 1] > B.neck - 0.07) & (np.abs(v[:, 0]) < 0.11); i_, c_, _ = L['mesh'].nearest(v[m_]); bi_ = L['t'][i_]; on_ = (L['v'][bi_] * c_[..., None]).sum(1); nn = (L['n'][bi_] * c_[..., None]).sum(1); nn /= np.linalg.norm(nn, axis=1, keepdims=True); d_ = ((v[m_] - on_) * nn).sum(1); fade = np.clip((v[m_, 1] - B.neck + 0.07) / 0.03, 0, 1); v[m_] += nn * (np.maximum(0, neck - d_) * fade)[:, None]; print(name, B.g, 'collar moved', round(float(np.maximum(0, neck - d_).max()), 4))
    shirts = []
    if sink:
        # the white shirt under a dark jacket lies deeper, so it never looks through the lapels
        pc_ = P.pic[g['mat']]; q_ = g['uv'].mean(1); im_ = pc_['col']; H_, W_ = im_.shape[:2]; c_ = lin(np.asarray(im_[(q_[:, 1] % 1 * H_).astype(int) % H_, (q_[:, 0] % 1 * W_).astype(int) % W_, :3], float)); lg_ = lambda c: np.log(np.maximum(c, 0) + 0.006); gap_ = lambda c: np.abs(lg_(c_) - lg_(c)).sum(1); near_b = colours(dict(col=c_[None], on=np.ones((1, len(c_)), bool)), None, shirt)[1][0] > 0.5 if find == 'mask' else c_.mean(1) > 5 * np.median(c_.mean(1)) if find == 'bright' else gap_(shirt) < gap_(np.median(c_, 0)); w_ = np.array([near_b[g['isl'] == i].mean() > (0.3 if find == 'mask' else 0.5) if (g['isl'] == i).any() else False for i in range(g['isl'].max() + 1)]); shirts = np.flatnonzero(w_); own_ = np.zeros(len(v), bool); own_[t[w_[g['isl']]]] = True; own_[t[~w_[g['isl']]]] = False
        from tailor import low; L = low(B.g); i_, c_, _ = L['mesh'].nearest(v[own_]); bi_ = L['t'][i_]; on_ = (L['v'][bi_] * c_[..., None]).sum(1); nn = (L['n'][bi_] * c_[..., None]).sum(1); nn /= np.linalg.norm(nn, axis=1, keepdims=True); d_ = ((v[own_] - on_) * nn).sum(1); down_ = np.minimum(sink, np.maximum(d_ - 0.0015, 0)) * np.clip((B.neck - 0.02 - v[own_, 1]) / 0.05, 0, 1); v = v.copy(); v[own_] -= nn * down_[:, None]; print(name, B.g, 'shirt lies deeper', own_.sum(), 'of', len(v), round(float(down_.mean()), 4))
    k, sh = pack_islands(g['uv'], g['isl'], S); uv = np.stack([g['uv'][i] * k + sh[g['isl'][i]] for i in range(len(t))]); uvc = np.stack([uv[..., 0], 1 - uv[..., 1]], -1)
    r = finish(name, B, v, t, uvc, w, tris=tris, lay=lay, hem=hem, paintf=None, deep=0.008, thick=0.0026, inside=0.022, hidef=(lambda h, V, L: h | ((V[:, 1] < 0.05) & (L['part'] < 2))) if lay == 3 else None)
    # the picture: every place in the new layout looks up its place in the old one
    gr = (np.arange(S) + 0.5) / S; U, V_ = np.meshgrid(gr, gr); who, bw_ = geo.raster(np.concatenate([uvc.reshape(-1, 2)]), np.arange(len(t) * 3).reshape(-1, 3), S); full = geo.grow(np.where(who >= 0, g['isl'][np.maximum(who, 0)], -1)[..., None], who)[..., 0]; src = np.zeros((S, S, 2))
    for i in np.unique(g['isl']): m = full == i; src[m] = (np.stack([U[m], 1 - V_[m]], -1) - sh[i]) / k
    pc = P.pic[g['mat']]; col = lin(pick(pc['col'], src)[..., :3]) * np.array(pc['tint'][:3]); on = who >= 0; nm = pick(pc['nor'], src) * 2 - 1 if pc['nor'] is not None else np.zeros((S, S, 3)) + [0, 0, 1]; nz = np.maximum(nm[..., 2], 0.25); bx, by = nm[..., 0] / nz, nm[..., 1] / nz
    hole = pick(sk[..., None], src)[..., 0] > 0.5 if skin else None
    return r, dict(shirt=np.isin(full, shirts) if len(shirts) else None, col=col, on=on if hole is None else on & ~hole, bx=bx, by=by, hole=hole, near=__import__('scipy.ndimage', fromlist=['x']).distance_transform_edt(who < 0) < 9, at=np.where(on[..., None], (v[t[np.maximum(who, 0)]] * bw_[..., None]).sum(2), np.nan))
def colours(pic, a=None, b=None):
    """splits the picture into light and dark, and how much of the second colour is in it"""
    c = pic['col']; q = c[pic['on']]; l = q @ [0.2126, 0.7152, 0.0722]; a = np.median(q[(l >= np.quantile(l, 0.35)) & (l <= np.quantile(l, 0.75))], 0) if a is None else np.array(a, float); a = np.maximum(a, 0.004)
    if b is None: return np.clip((c @ [0.2126, 0.7152, 0.0722]) / (a @ [0.2126, 0.7152, 0.0722]), 0, 2), np.zeros(c.shape[:2]), a, a
    b = np.maximum(np.array(b, float), 0.004); lg = lambda c: (lambda s: np.concatenate([0.7 * np.log(s + 0.004), 1.4 * np.log((c[..., :2] + 0.002) / (c[..., 2:] + 0.002))], -1))(c.sum(-1, keepdims=True)); fa, fb = lg(a[None])[0], lg(b[None])[0]; d = fb - fa; m = np.clip(((lg(c) - fa) @ d) / (d @ d), 0, 1); m = np.clip((m - 0.38) / 0.24, 0, 1); lum = np.array([0.2126, 0.7152, 0.0722]); mix = (a + (b - a) * m[..., None]) @ lum; return np.clip((c @ lum) / mix, 0, 2), m, a, b
unhex = lambda s: lin(np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)]) / 255)
hexa = lambda c: '#%02x%02x%02x' % tuple(int(round(np.clip(1.055 * x ** (1 / 2.4) - 0.055 if x > 0.0031 else x * 12.92, 0, 1) * 255)) for x in c)
A_, B_, C_, D_ = 'Male_Adult_', 'Female_Adult_', 'Business_Male_', 'Business_Female_'
T0, L1, S2 = [0], [1], [2]
MADE = {  # name: (layer, (man's, woman's source), which triangles, extra: b = the second colour in the picture, skin = bare arms and neck are cut away)
    'shirt': (6, (A_ + '08', B_ + '15'), T0, {}), 'shirt_short': (6, (A_ + '11', B_ + '01'), T0, dict(skin='short')), 'shirt_plain': (6, (A_ + '14', B_ + '15'), T0, {}), 'shirt_white': (6, (C_ + '06', B_ + '15'), T0, {}), 'shirt_tie': (6, (C_ + '07', C_ + '07'), T0, dict(b='#5a5f78')), 'plaid': (6, ('Delivery_Male_01',) * 2, T0, dict(b='#1d1a1c')),
    'tee': (6, (A_ + '09', A_ + '09'), T0, dict(skin='short', plain=True, level=dict(f=0.0045, m=-0.006))), 'tee_print': (6, (A_ + '16', A_ + '16'), T0, dict(skin='short', plain=True)), 'polo': (6, (A_ + '01', A_ + '01'), T0, dict(skin='short', b='#5b4a42', clean=True, plain=True)), 'henley': (6, (A_ + '06', B_ + '02'), T0, dict(skin=True)), 'tank': (6, (A_ + '09', 'Sports_Female_02'), T0, dict(skin='short', plain=True, sleeves=0.0)), 'tunic': (6, (A_ + '15', B_ + '03'), T0, dict(skin='short')),
    'sweater': (6, (A_ + '02', B_ + '02'), T0, {}), 'argyle': (6, (A_ + '13', B_ + '14'), T0, dict(b='#d9d9d9')), 'cardigan': (6, (A_ + '02', B_ + '09'), T0, {}), 'wrap': (6, (A_ + '13', B_ + '14'), T0, {}),
    'leather': (6, (A_ + '04', B_ + '07'), T0, {}), 'denim': (6, (A_ + '12', B_ + '13'), T0, dict(b='#d9d9d6')), 'zip': (6, (A_ + '10', B_ + '12'), T0, dict(b='#c9c9c9')), 'track': (6, (A_ + '17', B_ + '12'), T0, dict(b='#d5d8dc')), 'hoodie': (6, (A_ + '20', B_ + '12'), T0, {}), 'sweat': (6, (A_ + '18', B_ + '02'), T0, {}), 'fieldvest': (6, (A_ + '05', B_ + '13'), T0, dict(b='#3a3f2c')),
    'blazer': (6, (A_ + '07', B_ + '05'), T0, dict(b='#8a4a3c', sink=0.007, find=('mask', 'mask'))), 'tweed': (6, (A_ + '03', B_ + '05'), T0, dict(b='#5a1f28')), 'suit': (6, (C_ + '02', D_ + '04'), T0, dict(b='#d8d6d0', sink=0.007, find=('near', 'bright'))), 'suit_dark': (6, (C_ + '01', D_ + '01'), T0, dict(b='#d8d6d0', sink=0.007)), 'suit_check': (6, (C_ + '05', D_ + '04'), T0, dict(b='#8a4f9c', sink=0.007, find=('near', 'bright'))), 'waistcoat': (6, (C_ + '04', D_ + '02'), T0, {}),
    'kurti': (6, (A_ + '15', A_ + '15'), T0, dict(trim=True)), 'kurta': (6, (A_ + '15', A_ + '15'), T0, {}), 'dress': (6, (A_ + '15', B_ + '11'), T0, {}), 'party': (6, (A_ + '09', 'Female_Party_02'), T0, dict(skin=True, b='#a08aa0')),
    'jeans': (5, (A_ + '11', B_ + '01'), L1, {}), 'jeans_dark': (5, (A_ + '06', B_ + '05'), L1, {}), 'jeans_worn': (5, (A_ + '09', B_ + '08'), L1, {}), 'jeans_slim': (5, (A_ + '16', B_ + '17'), L1, {}), 'chinos': (5, (A_ + '14', B_ + '03'), L1, {}), 'cargo': (5, (A_ + '04', B_ + '04'), L1, dict(cut=(0, 0.30))), 'suitpants': (5, (C_ + '02', D_ + '04'), L1, {}), 'pajama': (5, (A_ + '15', A_ + '15'), L1, {}), 'joggers': (5, (A_ + '10', 'Sports_Female_02'), L1, {}),
    'shorts': (5, (A_ + '14', B_ + '12'), L1, dict(cut=(0.53, 0.476))), 'skirt': (5, (A_ + '14', B_ + '02'), L1, dict(cut=(0.5, 0.465))),
    'sneakers': (3, (A_ + '01', B_ + '12'), S2, {}), 'runners': (3, (A_ + '10', 'Sports_Female_02'), S2, {}), 'hightops': (3, (A_ + '04', B_ + '12'), S2, {}), 'formals': (3, (C_ + '05', B_ + '17'), S2, {}), 'loafers': (3, (A_ + '02', B_ + '09'), S2, {}), 'boots': (3, (A_ + '05', B_ + '04'), S2, {}), 'ankleboots': (3, (A_ + '13', B_ + '14'), S2, {}), 'heels': (3, (C_ + '04', B_ + '02'), S2, dict(skin=True)),
    'skirtsuit': (6, (C_ + '02', D_ + '03'), T0, {}), 'pencil': (5, (C_ + '02', D_ + '03'), L1, dict(cut=(0, 0.395))), 'longskirt': (5, (A_ + '15', B_ + '15'), L1, dict(cut=(0, 0.405))), 'capris': (5, (A_ + '05', B_ + '07'), L1, dict(cut=(0.3, 0.3))),
    'police_shirt': (6, ('Police_Male_01', 'Security_Female_01'), T0, dict(b='#1d2a6e')), 'police_pants': (5, ('Police_Male_01', 'Security_Female_01'), L1, {}), 'police_coat': (6, ('Police_Male_03', 'Security_Female_01'), T0, {}), 'police_vest': (6, ('Police_Male_07', 'Police_Male_07'), T0, dict(b='#d9dbe0')), 'swat': (6, ('Police_Male_02', 'Police_Female_01'), T0, {}), 'swat_pants': (5, ('Police_Male_02', 'Police_Female_01'), L1, {}),
    'doctor': (6, ('Medical_Male_03', 'Medical_Female_02'), T0, dict(b='#8aa3bd', sink=0.007)), 'nurse': (6, ('Medical_Male_04', 'Medical_Female_01'), T0, dict(skin='short', b='#8fa0ad')), 'nurse_pants': (5, ('Medical_Male_04', 'Medical_Female_01'), L1, {}), 'scrubs': (6, ('Medical_Male_04',) * 2, T0, dict(skin='short')), 'scrubs_pants': (5, ('Medical_Male_04',) * 2, L1, {}), 'medic': (6, ('Medical_Male_02', 'Medical_Female_03'), T0, dict(b='#c9cdd2')), 'medic_pants': (5, ('Medical_Male_02', 'Medical_Female_03'), L1, dict(b='#c9cdd2')),
    'fire': (6, ('Fire_Male_03', 'Fire_Female_01'), T0, dict(b='#c7d23c')), 'fire_pants': (5, ('Fire_Male_03', 'Fire_Female_01'), L1, dict(b='#c7d23c')), 'army': (6, ('Military_Male_05', 'Military_Male_05'), T0, dict(b='#4d5348')), 'army_pants': (5, ('Military_Male_02', 'Military_Male_02'), L1, dict(b='#4d5348')), 'army_vest': (6, ('Military_Male_04', 'Military_Male_04'), T0, dict(b='#4d5348')),
    'roads': (6, ('Construction_Male_08', 'Construction_Female_01'), T0, dict(b='#0d3c73')), 'roads_pants': (5, ('Construction_Male_08', 'Construction_Female_01'), L1, {}), 'overall': (6, ('Gardener_Male_01',) * 2, T0, {}), 'police_white': (6, ('Police_Male_05', 'Pilot_Female_01'), T0, dict(skin='short', b='#1b1d2a')),
    'workboots': (3, ('Police_Male_02', 'Police_Female_01'), S2, {}), 'armyboots': (3, ('Military_Male_02',) * 2, S2, {})}
# badges and flags of real services are taken off: (place in the picture, in thousandths; where the cloth to cover it comes from; our own sign on top)
# shirts whose photograph holds a black hole between collar and neck: the cloth there is never darker than in a fold
COLLAR = {'plaid', 'leather', 'denim'} # these keep the inner side of the collar
LIGHTCOLLAR = {'shirt', 'shirt_short', 'shirt_plain', 'shirt_white'}
SIGNS = {'police_shirt_m': [(496, 880, 572, 936, -110, 0, None), (800, 865, 882, 948, -100, -20, 'police')], 'medic_m': [(228, 380, 304, 455, 0, 110, 'medic') , (798, 865, 875, 945, -85, 0, 'medic')], 'medic_f': [(228, 380, 304, 455, 0, 110, 'medic'), (798, 865, 875, 945, -85, 0, 'medic')], 'fire_m': [(470, 850, 550, 955, 0, -100, 'fire'), (795, 850, 880, 955, 0, -100, 'fire')],
         'army_m': [(60, 420, 130, 448, 0, -150, None), (690, 820, 800, 955, -112, 0, None), (0, 0, 178, 124, 0, 150, None), (585, 0, 750, 126, -520, 250, None), (158, 360, 198, 396, 0, -60, None)], 'army_vest_m': [(455, 850, 545, 960, -88, 0, None), (662, 840, 752, 960, 88, 0, None), (0, 8, 165, 205, 250, 325, None)]}
SIGNS['army_f'], SIGNS['army_vest_f'] = SIGNS['army_m'], SIGNS['army_vest_m']
def sign(kind, n):
    """our own signs: shield and star, heart with a pulse, flame. -> how much of the second colour, how bright"""
    from PIL import Image, ImageDraw
    k = 6; N = n * k; a, b = Image.new('L', (N, N)), Image.new('L', (N, N), 255); d, e = ImageDraw.Draw(a), ImageDraw.Draw(b); P = lambda pts: [(x * N, y * N) for x, y in pts]; t = np.linspace(0, 2 * np.pi, 80)
    if kind == 'police': d.polygon(P([(0.5, 0.03), (0.92, 0.16), (0.9, 0.55), (0.72, 0.82), (0.5, 0.98), (0.28, 0.82), (0.1, 0.55), (0.08, 0.16)]), 255); d.polygon(P([(0.5 + (0.27 if i % 2 == 0 else 0.11) * np.sin(i * np.pi / 5), 0.46 - (0.27 if i % 2 == 0 else 0.11) * np.cos(i * np.pi / 5)) for i in range(10)]), 0)
    if kind == 'medic': d.polygon(P(zip(0.5 + 0.029 * 16 * np.sin(t) ** 3, 0.46 - 0.029 * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)))), 255); d.line(P([(0.05, 0.47), (0.34, 0.47), (0.42, 0.3), (0.53, 0.66), (0.6, 0.47), (0.95, 0.47)]), 0, int(N * 0.05))
    if kind == 'fire': d.ellipse(P([(0.02, 0.02), (0.98, 0.98)]), 255); d.polygon(P([(0.52, 0.1), (0.66, 0.32), (0.78, 0.55), (0.72, 0.78), (0.5, 0.88), (0.28, 0.78), (0.24, 0.55), (0.36, 0.42), (0.42, 0.52), (0.5, 0.36)]), 0)
    f = lambda i: np.asarray(i.resize((n, n), Image.LANCZOS), float)[::-1] / 255; full = Image.new('L', (N, N)); ImageDraw.Draw(full).ellipse((0, 0, N, N), 255); return f(a)
def clean_signs(key, sh, m, pic):
    S = len(sh); bx, by = pic['bx'], pic['by']; L = [sh, m, bx, by]
    for x0, y0, x1, y1, dx, dy, kind in SIGNS.get(key, []):
        x0, y0, x1, y1, dx, dy = (int(v * S / 1000) for v in (x0, y0, x1, y1, dx, dy)); h, w = y1 - y0, x1 - x0; ed = lambda n: np.clip(np.minimum(np.arange(n) + 1, n - np.arange(n)) / 6, 0, 1); k = np.outer(ed(h), ed(w))
        for a in L: a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - k) + a[y0 + dy:y1 + dy, x0 + dx:x1 + dx] * k
        if kind: n = int(min(h, w) * 0.86); q = sign(kind, n); a0, b0 = (y0 + y1 - n) // 2, (x0 + x1 - n) // 2; sl = (slice(a0, a0 + n), slice(b0, b0 + n)); m[sl] = np.maximum(m[sl], q); sh[sl] = sh[sl] * (1 - q) + 0.95 * q
    pic['bx'], pic['by'] = bx, by; return sh, m
def big_only(m, least=0.004):
    from scipy.ndimage import label, binary_dilation; lb, n = label(m > 0.3); a = np.bincount(lb.ravel(), minlength=n + 1); ok = np.nonzero(a > least * m.size)[0]; return m * binary_dilation(np.isin(lb, ok[ok > 0]), iterations=4)
def all_shirt(pic, sh, m):
    """the pieces that are the shirt under a jacket take the second colour all over, the jacket takes none of it"""
    k = pic['shirt']; l = pic['col'] @ [0.2126, 0.7152, 0.0722]; med = np.median(l[k & pic['on']]); return np.where(k, np.clip(0.92 * l / med, 0.3, 1.25), sh), np.where(k, 1.0, m)
def plain(sh):
    """takes a printed picture off a shirt: the cloth keeps its folds, not its ink"""
    from paint import blur; med = np.median(sh[sh > 0.05]); k = np.clip(1 - np.abs(np.log(np.maximum(sh, 0.02) / med)) / 0.35, 0.02, 1); s = blur(sh * k, 22) / blur(k, 22); return s
def smooth(pic, sh, m, trim, B):
    """closes the slit of a kurta. trim: also takes the pocket and the buttons off and sews a border in the second colour round neck, cuffs and hem"""
    from paint import blur; q = pic['at']; x, y, z = (np.nan_to_num(q[..., i], nan=9.0) for i in range(3)); front = (z > 0) & (z < 1) & (np.abs(x) < 0.07) & (y > 0.9); sh = np.where(front, np.maximum(sh, 0.8), sh)
    on = pic['on']
    if not trim: return sh, m
    top = np.nanmax(q[..., 1]); wide = np.nanmax(np.abs(q[..., 0])); low = np.nanmin(q[..., 1]); k = np.clip((np.abs(x) < 0.2) * (z > -0.02) * (z < 1) * (y > 0.92) * 1.0, 0, 1) * on; k = blur(k, 6) * on; a = blur(sh * on, 16) / np.maximum(blur(on * 1.0, 16), 1e-3); sh = sh * (1 - k) + a * k
    for n in ('bx', 'by'): b = blur(pic[n] * on, 12) / np.maximum(blur(on * 1.0, 12), 1e-3); pic[n] = pic[n] * (1 - k) + b * k
    def band(d, w, u):
        """a border: two lines with a row of leaves between them. d: 0..w across, u: along, metres"""
        e = d / w; line = ((e > 0.0) & (e < 0.12)) | ((e > 0.80) & (e < 1.0)); p = (u / (w * 0.75)) % 1 - 0.5; f = (np.abs(p) / 0.34) ** 1.5 + np.abs((e - 0.46) / 0.27) ** 1.5 < 1; g = (np.abs(p) / 0.10) ** 2 + ((e - 0.46) / 0.09) ** 2 < 1; h = (np.abs(np.abs(p) - 0.5) / 0.07) ** 2 + ((e - 0.46) / 0.1) ** 2 < 1; return (e > 0) & (e < 1) & (line | (f & ~g) | h)
    ang = np.arctan2(x, z) * 0.17; el, wr = (B.j[b + '_l'] for b in ('lowerarm', 'hand')); u = (wr - el) / np.linalg.norm(wr - el); p3 = np.stack([np.abs(x), y, z], -1) - el; al = p3 @ u; far = np.linalg.norm(p3 - al[..., None] * u, axis=-1); sl = (al > 0.02) & (far < 0.12); cuff = np.where(sl, al[sl & on].max() - al, -1) if (sl & on).any() else -np.ones_like(al); ring = np.arctan2(p3[..., 2], p3[..., 1] * u[0] - p3[..., 0] * u[1]); new = band(y - low, 0.06, ang) | band(cuff, 0.05, ring * 0.05) | ((z > 0) & (z < 1) & (np.abs(x) < 0.048) & (y > 1.12) & (y < top - 0.01) & band(0.048 - np.abs(x), 0.048, y)) | (y > top - 0.035)
    r = blur((new & on) * 1.0, 0.8); pic['bx'] = pic['bx'] + np.gradient(blur(r, 1.0), axis=1) * -0.9; pic['by'] = pic['by'] + np.gradient(blur(r, 1.0), axis=0) * -0.9; return sh, np.maximum(m, r)
# marks of real makers and other people's drawings come off: (left, top, right, bottom, in thousandths of the picture as one looks at it; how)
MARKS = {'jeans_m': [(60, 60, 195, 155, 'soft'), (795, 60, 905, 155, 'soft')], 'jeans_worn_m': [(100, 90, 215, 245, 'soft'), (780, 90, 905, 245, 'soft')], 'jeans_slim_m': [(110, 80, 228, 175, 'soft'), (800, 80, 912, 175, 'soft')], 'jeans_f': [(105, 72, 222, 148, 'soft'), (752, 72, 878, 148, 'soft')],
         'loafers_m': [(10, 100, 125, 225, 'soft'), (140, 100, 262, 225, 'soft')], 'track_m': [(170, 380, 0, 0, 'band')], 'army_m': [(470, 45, 575, 180, 'copy')], 'army_f': [(470, 45, 575, 180, 'copy')]}
for n_ in ('zip_f', 'hoodie_f', 'track_f'): MARKS[n_] = [(195, 515, 300, 640, 'fill'), (60, 240, 360, 440, 'lines'), (640, 240, 960, 440, 'lines'), (420, 20, 680, 210, 'lines'), (0, 640, 350, 790, 'lines')]
def unbrand(key, pic, sh, m):
    from paint import blur; from scipy.ndimage import median_filter; S = len(sh); L = [sh.copy(), m.copy(), pic['bx'].copy(), pic['by'].copy()]
    for x0, y0, x1, y1, how in MARKS.get(key, []):
        if how == 'band':
            # the name on the dark band of the jacket
            from PIL import Image, ImageDraw
            q = Image.new('L', (S, S)); ImageDraw.Draw(q).polygon([((x / 5) / 1024 * S, (440 + y / 5) / 1024 * S) for x, y in ((893, 452), (893, 424), (945, 396), (1045, 390), (1100, 390), (1100, 422), (990, 452), (900, 474))], 255); k = blur(np.asarray(q, float)[::-1] / 255, 0.8); dark = np.median(L[0][k > 0.9]); L[0] = L[0] * (1 - k) + dark * k; L[1] = L[1] * (1 - k) + np.median(L[1][k > 0.9]) * k; L[2] = L[2] * (1 - k); L[3] = L[3] * (1 - k); continue
        sl = (slice(int((1 - y1 / 1000) * S), int((1 - y0 / 1000) * S)), slice(int(x0 / 1000 * S), int(x1 / 1000 * S))); h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start; ed = lambda n: np.clip(np.minimum(np.arange(n) + 1, n - np.arange(n)) / 8, 0, 1); k = np.outer(ed(h), ed(w)); d = int(0.15 * S)
        if how == 'fill':
            # what is brighter than the cloth, or of the second colour, is painted over with the cloth around it
            bad = (L[0] > 1.3 * np.median(L[0][sl])) | (L[1] > 0.12); w0 = 1.0 - (blur(bad * 1.0, 2) > 0.08); N_ = blur(w0, 13)
            for i, a in enumerate(L): a[sl] = a[sl] * (1 - k) + (blur(a * w0, 13) / np.maximum(N_, 1e-3))[sl] * k
            continue
        for i, a in enumerate(L): z = a[sl[0].start - d:sl[0].stop - d, sl[1]] if how == 'copy' else blur(a, 11)[sl] if how == 'soft' else median_filter(a, 9)[sl]; a[sl] = a[sl] * (1 - k) + z * k
    pic['bx'], pic['by'] = L[2], L[3]; return L[0], L[1]
def emblem(pic, sh, m):
    """our own print for the T-shirt: a sun with twelve rays over two waves"""
    from paint import blur; x, y, z = (np.nan_to_num(pic['at'][..., i], nan=9.0) for i in range(3)); on = pic['on'] & (z > 0) & (z < 1); y0 = 1.27; dx, dy = x, y - y0; r = np.hypot(dx, dy); a = np.arctan2(dx, dy); sun = (r < 0.030) & (dy > -0.012); ray = (np.abs(((a / (2 * np.pi) * 12) % 1) - 0.5) < 0.16) & (r > 0.038) & (r < 0.060) & (dy > -0.008); wave = (np.abs(dx) < 0.075) & ((np.abs(dy + 0.026 - 0.005 * np.sin(dx * 125)) < 0.0035) | (np.abs(dy + 0.041 - 0.005 * np.sin(dx * 125 + 1.2)) < 0.0035)); k = blur(((sun | ray | wave) & on) * 1.0, 0.7); return sh, np.maximum(m, k * 0.92)
def waisted(g, B):
    """a man's straight shirt gets a waist"""
    v = g['v'].copy(); arm = g['w'][:, [BI[b + s] for b in ('upperarm', 'lowerarm', 'hand') for s in ('_l', '_r')]].sum(1); y = B.j['spine_01'][1] + 0.06; k = np.exp(-((v[:, 1] - y) / 0.13) ** 2) * np.clip(1 - arm * 3, 0, 1); low = np.clip((B.j['thigh_l'][1] + 0.02 - v[:, 1]) / 0.3, 0, 1) * np.clip(1 - arm * 3, 0, 1); v[:, 0] *= 1 - 0.17 * k + 0.05 * low; v[:, 2] *= 1 - 0.10 * k; return {**g, 'v': v}
def build(name):
    from raw import Raw; from PIL import Image
    lay, src, cls, k_ = MADE[name]; r = {}; cols = {}
    for g, s in zip('mf', src): P = Raw(s); B = Body(g); r[g], pic = make(name, name, P, B, waisted(garment(P, B, cls), B) if name == 'kurti' else garment(P, B, cls), lay, skin=k_.get('skin', False), sleeves=k_.get('sleeves'), long=k_.get('long'), level=k_.get('level'), neck=k_.get('neck', 0), sink=k_.get('sink', 0), shirt=unhex(k_['b']) if 'b' in k_ else None, find=k_.get('find', ('near', 'near'))['mf'.index(g)], cut=k_['cut']['mf'.index(g)] if 'cut' in k_ else 0); sh, m, a, b = colours(pic, None, unhex(k_['b']) if 'b' in k_ else None); sh, m = all_shirt(pic, sh, m) if pic.get('shirt') is not None else (sh, m); sh = plain(sh) if k_.get('plain') else sh; m = m * 0 if k_.get('plain') else m; m = big_only(m) if k_.get('clean') else m; sh, m = emblem(pic, sh, m) if name == 'tee_print' else (sh, m); sh, m = clean_signs(f'{name}_{g}', sh.copy(), m.copy(), pic); sh, m = smooth(pic, sh, m, k_.get('trim'), B) if name in ('kurta', 'kurti') else (sh, m); sh, m = unbrand(f'{name}_{g}', pic, sh, m); sh = np.maximum(sh, 0.17); sh = np.where(pic['at'][..., 1] > B.neck - 0.24, np.maximum(sh, 0.5 + 0.1 * sh), sh) if name in LIGHTCOLLAR else sh; sh = np.where(pic['hole'], 0, sh) if pic['hole'] is not None else sh; far_ = ~pic['near']; sh = np.where(far_, 1.0, sh); m = np.where(far_, 0, m); pic['bx'] = np.where(far_, 0, pic['bx']); pic['by'] = np.where(far_, 0, pic['by']); Image.fromarray((np.clip(np.stack([sh / 2, m, pic['bx'] * 0.25 + 0.5, pic['by'] * 0.25 + 0.5], -1), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{mh.W}fine/{name}_{g}.png'); cols[g] = (hexa(a), hexa(b)); print(name, g, hexa(a), hexa(b))
    write(name, r); os.makedirs(mh.W + 'cols', exist_ok=True); json.dump(cols, open(f'{mh.W}cols/{name}.json', 'w'))
if __name__ == '__main__' and sys.argv[1] == 'list':
    for n in sys.argv[2:]:
        P = Photo(n); p = P.part('body'); c = islands(p); print(n, 'hip', P.j['thigh_l'][1].round(3), 'neck', P.j['neck_01'][1].round(3))
        for i in np.unique(c):
            q = p['t'][c == i]; vv = p['v'][q].reshape(-1, 3); w = p['w'][q].mean((0, 1)); b = np.argsort(-w)[:3]; u = p['uv'][q].reshape(-1, 2)
            if len(q) > 12: print('  ', i, len(q), 'x %.2f..%.2f y %.2f..%.2f z %.2f..%.2f' % (vv[:, 0].min(), vv[:, 0].max(), vv[:, 1].min(), vv[:, 1].max(), vv[:, 2].min(), vv[:, 2].max()), [(NAMES[k], round(w[k], 2)) for k in b], 'uv %.2f %.2f .. %.2f %.2f' % (*u.min(0), *u.max(0)))
elif __name__ == '__main__':
    for n in sys.argv[1:] or list(MADE): build(n)
