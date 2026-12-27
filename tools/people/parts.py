"""Step 3. Cuts the body into the triangles the game draws, at three levels of detail, and lays its skin out flat."""
import json, os, subprocess, numpy as np, mh, geo, body
from body import NB, Q, T, W, BI, NAMES, F, VT
OUT = mh.W + 'cache/'; HERE = os.path.dirname(os.path.abspath(__file__))
def simplify(v, jobs, attrs=None, w=None):
    d = f'{mh.W}tmp/{os.getpid()}/'; os.makedirs(d, exist_ok=True); np.asarray(v, np.float32).tofile(d + 'v'); J = dict(v=d + 'v', jobs=[])
    if attrs is not None: np.asarray(attrs, np.float32).tofile(d + 'a'); J.update(a=d + 'a', w=w)
    for i, j in enumerate(jobs):
        np.asarray(j['t'], np.uint32).tofile(f'{d}t{i}'); q = {**j, 't': f'{d}t{i}', 'out': f'{d}o{i}'}
        if 'lock' in j: np.asarray(j['lock'], np.uint8).tofile(f'{d}l{i}'); q['lock'] = f'{d}l{i}'
        J['jobs'].append(q)
    json.dump(J, open(d + 'job.json', 'w')); print(subprocess.check_output(['node', HERE + '/simplify.mjs', d + 'job.json'], text=True).strip().replace('\n', ' | ')); return [np.fromfile(q['out'], np.uint32).reshape(-1, 3).astype(int) for q in J['jobs']]
def islands():
    """connected pieces of MakeHuman's own flat layout"""
    q = F['body'][:, :, 1]; import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    m = sp.coo_matrix((np.ones(len(q) * 3), (np.repeat(q[:, 0], 3), q[:, 1:].ravel())), (len(VT), len(VT))); _, c = connected_components(m, False); return c[q[:, 0]]
def eye_quads(): return np.concatenate([F['helper-l-eye'][:, :, 0], F['helper-r-eye'][:, :, 0]])
warp = lambda t, a, b: np.sign(t) * np.where(np.abs(t) < a, np.abs(t) / a * b, b + (np.abs(t) - a) / (1 - a) * (1 - b))
def head_uv(P, c):
    """round the head like a label round a bottle, closed over the crown and tucked in under the chin: most of the picture goes to the face"""
    d = P - c; th = np.arctan2(d[:, 0], d[:, 2]) / np.pi; r = np.hypot(d[:, 0], d[:, 2]); y = d[:, 1]; k = lambda t: np.interp(np.abs(t), [0, 0.1, 0.25, 0.36, 0.55, 1], [0, 0.30, 0.66, 0.80, 0.90, 1]) * np.sign(t); s = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
    h = y + 0.9 * s(0.05, 0.11, y) * np.clip(0.095 - r, 0, 1) - 0.75 * s(-0.075, -0.115, y) * np.clip(0.10 - r, 0, 1); v = np.interp(h, [-0.23, -0.13, -0.095, 0.05, 0.09, 0.22], [0, 0.10, 0.17, 0.80, 0.90, 1]); return np.stack([0.5 + 0.5 * k(th), v], 1)
def seam(t, P, c):
    """triangles or faces that cross the seam at the back of the head get their own points: returns uv per corner"""
    uv = head_uv(P[t].reshape(-1, 3), c).reshape(*t.shape, 2); w = (uv[..., 0].max(1) - uv[..., 0].min(1)) > 0.5; u = uv[w][..., 0]; uv[w, :, 0] = np.where(u < 0.5, u + 1, u); return uv
def split(P, c, hq):
    """every body point once for each place it has in the flat layouts -> which body point, uv, part, and the faces in those numbers"""
    uv = body_uv(); uv[hq] = seam(Q[hq], P, c); prt = np.repeat(hq[:, None], 4, 1).astype(int); key = np.concatenate([Q.reshape(-1, 1), prt.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 1e5).astype(int)], 1); u, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); return u[:, 0], uv.reshape(-1, 2)[first], u[:, 1], back.reshape(-1, 4)
def body_uv():
    """MakeHuman's layout for everything below the neck, moved to use the whole picture. -> uv for each corner of each four-sided face"""
    q = F['body'][:, :, 1]; uv = VT[q].copy(); isl = islands(); big = np.argmax(np.bincount(isl)); m = isl == big; u, v = uv[..., 0], uv[..., 1]; lo, hi = uv[m].reshape(-1, 2).min(0), uv[m].reshape(-1, 2).max(0); r = uv.copy()
    r[m] = (uv[m] - lo) / (hi - lo) * [0.99, 0.775] + [0.005, 0.22]; k = ~m & (v.mean(1) < 0.2) & (u.mean(1) < 0.77); r[k] = uv[k] * [1 / 0.775, 1.03] + [-0.02, 0.003]; return r
if __name__ == '__main__':
    import pickle; first = pickle.load(open(OUT + 'first.pkl', 'rb')); M, Fm = first['male']['X'], first['female']['X']; A = first['middle']
    isl = islands(); cen = np.array([VT[F['body'][isl == i][:, :, 1].ravel()].mean(0) for i in range(isl.max() + 1)]); area = np.bincount(isl); print([(i, area[i], cen[i].round(2).tolist()) for i in range(len(area))])
    qh = np.array([W[q].mean(0)[BI['head']] for q in Q]); headisl = isl[np.argmax((A[Q].mean(1)[:, 1] > 1.4) * qh)]
    # outside only: what no light reaches is dropped (inside of mouth, nose and eye sockets)
    e = eye_quads(); allT = np.concatenate([T, e[:, [0, 1, 2]], e[:, [0, 2, 3]]]); op = np.zeros(NB); fac = np.zeros((2, NB))
    for n, X in enumerate((M, Fm)): m = geo.Mesh(X, allT); fac[n] = geo.openness(m, X[:NB], geo.normals(X[:NB], T), 200, 0.25)
    op = fac.max(0); keep = op[Q].max(1) > 0.008; headq = qh > 0.5; keep |= ~headq; print('dropped', (~keep).sum())
    hq = np.isin(isl, [i for i in range(len(area)) if A[Q[isl == i]].mean((0, 1))[1] > 1.38 and i != np.argmax(area)]) ; tri = lambda s: np.concatenate([Q[s][:, [0, 1, 2]], Q[s][:, [0, 2, 3]]])
    w = lambda b: W[Q][:, :, BI[b]].mean(1); hand = sum(w(b) for b in NAMES if any(k in b for k in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))) > 0.5; foot = w('foot_l') + w('foot_r') + w('ball_l') + w('ball_r') > 0.5
    g = {'head': hq & keep, 'hand': hand & ~hq, 'foot': foot & ~hq & ~hand}; g['trunk'] = ~hq & ~hand & ~foot
    # the head's own seam at the back: points there are doubled
    c = np.array([0, 1.54, 0.062]); print('globe', c)
    # detail that must survive in the face
    lm = np.zeros(NB); 
    for t in ('mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr', 'eyes/*-eye-height2-incr', 'nose/nose-nostrils-width-incr'): d = np.linalg.norm(mh.both(t.replace('*-', '*-'))[:NB], axis=1); lm = np.maximum(lm, d / d.max())
    vi, uv, prt, SQ = split(A, c, hq); tri = lambda s: np.concatenate([SQ[s][:, [0, 1, 2]], SQ[s][:, [0, 2, 3]]]); nn = geo.normals(A[:NB], T); at = np.concatenate([lm[:, None] * 0.05, nn * 0.012], 1)[vi]; lods = []
    for n in ({'head': 3400, 'hand': 1000, 'foot': 360, 'trunk': 2300}, {'head': 1100, 'hand': 220, 'foot': 100, 'trunk': 760}, {'head': 280, 'hand': 48, 'foot': 32, 'trunk': 320}):
        src = [lods[-1][k] if lods else tri(g[k]) for k in n]; o = simplify(A[vi], [dict(t=s, n=n[k], err=1) for s, k in zip(src, n)], at, [1.0, 1.0, 1.0, 1.0]); lods.append(dict(zip(n, o)))
    pickle.dump(dict(lods=lods, g=g, globe=c, isl=isl, open=fac, vi=vi, uv=uv, part=prt), open(OUT + 'parts.pkl', 'wb'))
