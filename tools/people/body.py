"""Step 2. The two bodies: MakeHuman's adult shape with the underwear modelled in, moved onto the Mesh2Motion skeleton's joints.
The skin under the underwear is replaced by the cloth itself, so nothing that ships has a bare body in it."""
import json, numpy as np, mh, geo
import scipy.sparse as sp
V0, VT, F = mh.base(); NB = 13380
Q = F['body'][:, :, 0]; T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
# ---------- weights on the 53 bones of the game ----------
BONES = json.load(open(mh.W + 'rest.json')); NAMES = BONES['bones']; REST = BONES['rest']; BI = {b: i for i, b in enumerate(NAMES)}
def bone_of(n):
    s = '_' + n[-1].lower() if n[-2:] in ('.L', '.R') else ''; b = n[:-2] if s else n
    m = {'root': 'pelvis', 'spine05': 'pelvis', 'pelvis': 'pelvis', 'spine04': 'spine_01', 'spine03': 'spine_02', 'spine02': 'spine_03', 'spine01': 'spine_03', 'breast': 'spine_03', 'neck01': 'neck_01', 'neck02': 'neck_01', 'neck03': 'neck_01', 'clavicle': 'clavicle', 'shoulder01': 'clavicle', 'upperarm01': 'upperarm', 'upperarm02': 'upperarm', 'lowerarm01': 'lowerarm', 'lowerarm02': 'lowerarm', 'wrist': 'hand', 'upperleg01': 'thigh', 'upperleg02': 'thigh', 'lowerleg01': 'calf', 'lowerleg02': 'calf', 'foot': 'foot'}
    if b in m: r = m[b]; return r if r in ('pelvis', 'neck_01') or r.startswith('spine') else r + s
    if b.startswith('metacarpal'): return 'hand' + s
    if b.startswith('toe'): return 'ball' + s
    if b.startswith('finger'): f, k = b[6:].split('-'); return ['thumb', 'index', 'middle', 'ring', 'pinky'][int(f) - 1] + '_0' + k + s
    return 'head'
W = np.zeros((19158, len(NAMES)))
for n, l in mh.weights().items():
    b = BI[bone_of(n)]
    for i, w in l: W[i, b] += w
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
# ---------- joints ----------
RIG = mh.rig(); J = RIG['joints']; RB = RIG['bones']
def mhj(V, bone, end='head'): return V[J[RB[bone][end]]].mean(0)
def joints(V):
    """Where each of the 53 bones starts, and which way its child lies, for a body V."""
    j = {}; tip = {}
    hip = (mhj(V, 'upperleg01.L') + mhj(V, 'upperleg01.R')) / 2; neck = mhj(V, 'neck01'); line = [hip] + [mhj(V, b) for b in ('spine04', 'spine03', 'spine02', 'spine01')] + [neck]
    ref = [REST[b]['p'][1] for b in ('thigh_l', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01')]; at = lambda f: np.array([np.interp(hip[1] + f * (neck[1] - hip[1]), [p[1] for p in line], [p[a] for p in line]) for a in range(3)])
    for b, y in zip(('pelvis', 'spine_01', 'spine_02', 'spine_03'), ref[1:5]): f = (y - ref[0]) / (ref[5] - ref[0]); j[b] = at(max(f, 0.0)); j[b][0] = 0
    j['pelvis'][1] = hip[1] - 0.012; j['pelvis'][2] = hip[2] - 0.02; j['neck_01'] = neck * [0, 1, 1]; j['head'] = mhj(V, 'head') * [0, 1, 1]; tip['head'] = mhj(V, 'head', 'tail'); j['root'] = np.array([0, 0, 0.0])
    for s, S in (('_l', '.L'), ('_r', '.R')):
        j['clavicle' + s] = mhj(V, 'clavicle' + S); j['upperarm' + s] = mhj(V, 'upperarm01' + S); j['lowerarm' + s] = mhj(V, 'lowerarm01' + S); j['hand' + s] = mhj(V, 'wrist' + S)
        j['thigh' + s] = mhj(V, 'upperleg01' + S); j['calf' + s] = mhj(V, 'lowerleg01' + S); j['foot' + s] = mhj(V, 'foot' + S); j['ball' + s] = np.mean([mhj(V, f'toe{k}-1' + S) for k in (1, 2, 3)], 0); tip['ball' + s] = np.mean([mhj(V, f'toe{k}-2' + S, 'tail') for k in (1, 2, 3)], 0)
        for f, n in enumerate(('thumb', 'index', 'middle', 'ring', 'pinky')):
            for k in (1, 2, 3): j[f'{n}_0{k}{s}'] = mhj(V, f'finger{f + 1}-{k}' + S)
            tip[f'{n}_03{s}'] = mhj(V, f'finger{f + 1}-3' + S, 'tail')
    return j, tip
# ---------- the underwear: a vest and shorts, drawn over the body shape and pulled tight ----------
E_ = np.unique(np.sort(np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]]), 1), axis=0)
A = sp.coo_matrix((np.ones(len(E_) * 2), (np.r_[E_[:, 0], E_[:, 1]], np.r_[E_[:, 1], E_[:, 0]])), (19158, 19158)).tocsr(); DEG = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
avg = lambda x: (A @ x) / DEG[:, None]
def spread(m, k):
    for _ in range(k): m = np.maximum(m, (A @ m > 0) * 1.0)
    return m
def soft(m, k):
    for _ in range(k): m = 0.5 * m + 0.5 * (A @ m) / DEG
    return m
def hem(P, j, arms=None):
    """how far inside the vest or the shorts a point lies, in metres; below 0: bare skin"""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; hip, knee, neck, sh = j['thigh_l'][1], j['calf_l'][1], j['neck_01'][1], j['upperarm_l']; k = np.clip((z - j['spine_03'][2] + 0.03) / 0.06, 0, 1); front = k * k * (3 - 2 * k)
    leg = y - (knee + 0.56 * (hip - knee)); top = neck - (0.050 + 0.050 * front) + np.clip(x / (0.62 * sh[0]), 0, 1.6) ** 3 * (0.10 + 0.03 * front) - y; pit = sh[1] - 0.115; low = np.log1p(np.exp((pit - y) / 0.012)) * 0.012; arm = 0.80 * sh[0] - 0.012 * np.exp(-(((y - sh[1] + 0.05) / 0.04) ** 2)) + 3.0 * low - x
    vest = -np.log(np.exp(-np.clip(top, -0.2, 0.2) / 0.006) + np.exp(-np.clip(arm, -0.2, 0.2) / 0.006)) * 0.006; d = np.minimum(vest, leg); d = np.where((arms > 0.5) & (y < pit - 0.02), -0.05, d) if arms is not None else d; return np.where(x > 0.45, -1, d)
def zones(V):
    """1 inside the vest and shorts, by where a point is on the body"""
    j, _ = joints(V); w = {n: W[:, BI[n]] for n in NAMES}; torso = sum(w[n] for n in ('pelvis', 'spine_01', 'spine_02', 'spine_03')); z = np.zeros(len(V)); y, x, zz = V[:, 1], np.abs(V[:, 0]), V[:, 2]
    hip, knee, neck, sh = j['thigh_l'][1], j['calf_l'][1], j['neck_01'][1], j['upperarm_l']
    hem = knee + 0.56 * (hip - knee); low = np.isin(np.arange(len(V)), np.arange(NB)) & (y > hem) & (y < hip + 0.1) & (w['hand_l'] + w['hand_r'] + w['lowerarm_l'] + w['lowerarm_r'] + w['upperarm_l'] + w['upperarm_r'] < 0.3) & (x < 0.3)
    front = zz > j['spine_03'][2] + 0.01; depth = np.where(front, 0.115, 0.075); strap = 0.38 * sh[0]; neckline = neck - depth + (np.clip(x / (0.62 * sh[0]), 0, 1) ** 2.4) * (depth + 0.05)
    arm = sh[0] * 0.8 - 0.13 * sh[0] * np.exp(-(((y - (sh[1] - 0.07)) / 0.06) ** 2)); up = (y >= hip + 0.1) & (y < neckline) & ((x < arm) | (y < sh[1] - 0.17)) & (torso + w['clavicle_l'] + w['clavicle_r'] + w['upperarm_l'] + w['upperarm_r'] > 0.5) & (w['lowerarm_l'] + w['lowerarm_r'] + w['hand_l'] + w['hand_r'] < 0.01) & (w['neck_01'] < 0.6)
    z[:NB] = (low | up)[:NB]; _ = strap; return z
def cot(V, t):
    I, J_, C = [], [], []
    for a, b, c in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        u, v = V[t[:, a]] - V[t[:, c]], V[t[:, b]] - V[t[:, c]]; k = np.clip((u * v).sum(1) / (np.linalg.norm(np.cross(u, v), axis=1) + 1e-12), 0.02, 8) / 2; I += [t[:, a], t[:, b]]; J_ += [t[:, b], t[:, a]]; C += [k, k]
    M = sp.coo_matrix((np.concatenate(C), (np.concatenate(I), np.concatenate(J_))), (len(V), len(V))).tocsr(); return sp.diags(np.asarray(M.sum(1)).ravel()) - M
# the middles of the mesh's fine rings on the chest and at the navel: this is where a bare body has its details
_deg = np.bincount(E_.ravel(), minlength=19158)
def _spots(V, Z):
    L_ = np.linalg.norm(V[E_[:, 0]] - V[E_[:, 1]], axis=1); size = np.zeros(len(V)); np.add.at(size, E_[:, 0], L_); np.add.at(size, E_[:, 1], L_); size /= np.maximum(_deg, 1); j, _ = joints(V); hip, neck = j['thigh_l'][1], j['neck_01'][1]; H = neck - hip
    ok = (Z > 0) & (V[:, 2] > j['spine_02'][2]) & (np.arange(len(V)) < NB); spots = []
    for side in (1, -1): k = ok & (V[:, 0] * side > 0.05) & (V[:, 1] > hip + 0.55 * H) & (V[:, 1] < neck - 0.2 * H); spots.append((np.where(k)[0][np.argmin(size[k])], 0.024, 0.060))
    k = ok & (np.abs(V[:, 0]) < 0.02) & (V[:, 1] > hip + 0.05) & (V[:, 1] < hip + 0.5 * H); spots.append((np.where(k)[0][np.argmin(size[k])], 0.024, 0.055))
    return spots
def fill(V, Z, spots=None):
    """cuts out everything inside those rings and closes the gap with one smooth sheet laid over the surroundings"""
    from scipy.interpolate import RBFInterpolator
    X = V.copy(); spots = spots or _spots(V, Z)
    for a, r0, r1 in spots:
        n0 = geo.normals(X[:NB], T); d = np.linalg.norm(X - X[a], axis=1); d[NB:] = 9; ring = np.where((d > r0) & (d < r1))[0]; n = n0[ring].mean(0); n /= np.linalg.norm(n); u = np.cross([0, 1, 0], n); u /= np.linalg.norm(u); w = np.cross(n, u); c = X[ring].mean(0); loc = lambda i: np.stack([(X[i] - c) @ u, (X[i] - c) @ w], 1)
        f = RBFInterpolator(loc(ring), (X[ring] - c) @ n, kernel='thin_plate_spline', smoothing=1e-5, degree=1); i = np.where(d < r1)[0]; t = np.clip((r1 - d[i]) / (r1 - r0), 0, 1)[:, None]; q = loc(i); X[i] = X[i] * (1 - t) + t * (c + q[:, :1] * u + q[:, 1:] * w + f(q)[:, None] * n)
    return X
def clothe(V, Z, tight=60):
    """smooths the body where the underwear is, and lets the cloth span hollows instead of following them"""
    X = fill(V, Z); j, _ = joints(V); hip, knee = j['thigh_l'][1], j['calf_l'][1]; L = cot(X[:NB], T); D_ = np.maximum(L.diagonal(), 1e-9); C = sp.diags(1 / D_) @ (sp.diags(L.diagonal()) - L); av = lambda x: C @ x
    inner = (soft(Z, 3) * Z)[:NB]; leg = np.clip((X[:NB, 1] - (knee + 0.75 * (hip - knee))) / 0.1, 0.12, 1); s = (inner * leg)[:, None]; Y = X[:NB].copy()
    for _ in range(9): Y += s * 0.8 * (av(Y) - Y)
    n = geo.normals(Y, T); m = inner[:, None]; mid = np.clip(1 - (np.abs(Y[:, :1]) - 0.03) / 0.05, 0, 1)  # only the hollows along the middle are spanned, the waist keeps its shape
    for k in range(tight):
        d = av(Y) - Y; Y += m * mid * 0.9 * np.clip((d * n).sum(1, keepdims=True), 0, None) * n
        if k % 10 == 9: n = geo.normals(Y, T)
    for _ in range(8): Y += s * 0.6 * (av(Y) - Y)
    X[:NB] = Y; spots = _spots(V, Z); Y = fill(fill(X, Z, spots), Z, spots)[:NB]; n = geo.normals(Y, T); X[:NB] = Y + n * 0.0022 * np.clip(hem(V[:NB], j, sum(W[:NB, BI[b + q]] for b in ('upperarm', 'lowerarm', 'hand') for q in ('_l', '_r'))) / 0.005, 0, 1)[:, None]; return X
def ground(V): V = V.copy(); V[:, 1] -= V[:NB, 1].min(); return V
def larger(V, k=1.075):
    """the head a little larger, growing out of the neck"""
    c = joints(V)[0]['head'] - [0, 0.01, 0]; w = np.concatenate([W[:NB, BI['head']], np.ones(len(V) - NB) * (V[NB:, 1] > c[1] - 0.05)]); w = np.concatenate([soft(np.concatenate([w[:NB], np.zeros(len(V) - NB)]), 4)[:NB], w[NB:]]); near = np.linalg.norm(V[NB:] - c, axis=1) < 0.35; w[NB:] *= near; return V + (V - c) * ((k - 1) * w)[:, None]
def full(g, d): return ground(larger(V0 + d, 1.04) * dict(male=1.034, female=1.055)[g])
def body(g, plain=False, **k): return ground(V0 + mh.shape(g, form=False, **k)) if plain else full(g, mh.shape(g, **k))
if __name__ == '__main__':
    import pickle; out = {}
    for g in ('male', 'female'):
        V = body(g); Z = zones(V); X = clothe(V, Z); print(g, 'height', V[:NB, 1].max(), 'zone', Z.sum()); out[g] = dict(X=X, Z=Z)
    out['middle'] = sum(clothe(v, zones(v)) for v in (body(g, plain=True) for g in ('male', 'female'))) / 2  # between the two, as MakeHuman drew them: faces and hair are laid out on it
    pickle.dump(out, open(mh.W + 'cache/first.pkl', 'wb'))
