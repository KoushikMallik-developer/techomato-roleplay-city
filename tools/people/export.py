"""Step 5. Writes public/assets/people/bodies.bin: both bodies, their shapes, weights, flat layout and three levels of detail."""
import json, os, pickle, struct, numpy as np, mh, geo, body, parts, paint
from body import NB, Q, W, NAMES, BI, REST
from paint import HT, M, FM, A, seam, tri, tri_c, BQ, PT
HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.normpath(HERE + '/../../public/assets/people/'); K = 1 / 16000
class Bin:
    """a file of number lists behind a short table of contents"""
    def __init__(s): s.h, s.b, s.n = {}, [], 0
    def add(s, name, a, t):
        a = np.ascontiguousarray(a, t).ravel(); s.h[name] = [np.dtype(t).str[1:], s.n, len(a)]; r = a.tobytes(); r += b'\0' * (-len(r) % 4); s.b.append(r); s.n += len(r)
    def write(s, _file, **meta):
        j = json.dumps({'at': s.h, **meta}, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); open(_file, "wb").write(struct.pack("<I", len(j)) + j + b"".join(s.b)); print(_file, os.path.getsize(_file) // 1024, 'KB')
mm = lambda a: np.round(np.asarray(a) / K).clip(-32767, 32767)
def turn(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); c = np.cross(a, b); d = a @ b; q = np.array([*c, 1 + d]); return q / np.linalg.norm(q)
def qmul(a, b): x, y, z, w = a; X, Y, Z, U = b; return np.array([w * X + x * U + y * Z - z * Y, w * Y - x * Z + y * U + z * X, w * Z + x * Y - y * X + z * U, w * U - x * X - y * Y - z * Z])
def qmat(q): x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def mquat(m):
    from scipy.spatial.transform import Rotation as R; return R.from_matrix(m).as_quat()
def frames(j, tip):
    """how each bone lies in this body when it stands as MakeHuman drew it, in the sense of the Mesh2Motion skeleton"""
    R = {n: np.array(REST[n]['q']) for n in NAMES}; P = {n: np.array(REST[n]['p']) for n in REST}; o = {}; child = {}  # the trunk stands the same way in both
    for s in ('_l', '_r'): child.update({'upperarm' + s: 'lowerarm' + s, 'lowerarm' + s: 'hand' + s, 'thigh' + s: 'calf' + s, 'calf' + s: 'foot' + s, **{f'{f}_0{k}{s}': f'{f}_0{k + 1}{s}' for f in ('thumb', 'index', 'middle', 'ring', 'pinky') for k in (1, 2)}})
    for n in NAMES:
        if n in child: o[n] = qmul(turn(P[child[n]] - P[n], j[child[n]] - j[n]), R[n])
        else: o[n] = R[n]
    basis = lambda a, b: (lambda x: (lambda z: np.stack([x, np.cross(z, x), z], 1))(np.cross(x, b) / np.linalg.norm(np.cross(x, b))))(a / np.linalg.norm(a))
    for s in ('_l', '_r'):
        a = basis(P['middle_01' + s] - P['hand' + s], P['index_01' + s] - P['pinky_01' + s]); b = basis(j['middle_01' + s] - j['hand' + s], j['index_01' + s] - j['pinky_01' + s]); T = b @ a.T; o['hand' + s] = mquat(T @ qmat(R['hand' + s]))
        # the fingers follow the hand first, then their own direction; the forearm takes half of the hand's turn
        for f in ('thumb', 'index', 'middle', 'ring', 'pinky'):
            for k in (1, 2, 3):
                n = f'{f}_0{k}{s}'; to = (j[f'{f}_0{k + 1}{s}'] if k < 3 else tip[n]) - j[n]; fr = T @ (P[f'{f}_0{k + 1}{s}' if k < 3 else f'{f}_04_leaf{s}'] - P[n]); o[n] = qmul(turn(fr, to), mquat(T @ qmat(R[n])))
        from scipy.spatial.transform import Rotation as Ro, Slerp
        ax = j['hand' + s] - j['lowerarm' + s]; ax /= np.linalg.norm(ax); la, lh = Ro.from_quat(o['lowerarm' + s]), Ro.from_quat(o['hand' + s]); rel = (lh * Ro.from_quat(R['hand' + s]).inv() * Ro.from_quat(R['lowerarm' + s])) * la.inv(); q = rel.as_quat(); tw = 2 * np.arctan2(q[:3] @ ax, q[3]); tw = (tw + np.pi) % (2 * np.pi) - np.pi; o['lowerarm' + s] = (Ro.from_rotvec(ax * tw * 0.5) * la).as_quat(); print(s, 'forearm twist', round(np.degrees(tw), 1))
        d = j['ball' + s] - j['foot' + s]; D = P['ball' + s] - P['foot' + s]; yaw = np.arctan2(d[0], d[2]) - np.arctan2(D[0], D[2]); Y = Ro.from_euler('y', yaw)
        for n in ('foot', 'ball'): o[n + s] = (Y * Ro.from_quat(R[n + s])).as_quat()
    return o
FACE = {  # slider: (towards -1, towards +1), files of MakeHuman's own shapes; * stands for left and right
    'width': ('head/head-scale-horiz-decr', 'head/head-scale-horiz-incr'), 'length': ('head/head-scale-vert-decr', 'head/head-scale-vert-incr'), 'round': ('head/head-fat-decr', 'head/head-fat-incr'), 'shape': ('head/head-oval', 'head/head-square'),
    'jaw': ('chin/chin-width-decr', 'chin/chin-width-incr'), 'jawbone': ('chin/chin-bones-decr', 'chin/chin-bones-incr'), 'chin': ('chin/chin-height-decr', 'chin/chin-height-incr'), 'chinout': ('chin/chin-prominent-decr', 'chin/chin-prominent-incr'),
    'cheekbone': ('cheek/*-cheek-bones-decr', 'cheek/*-cheek-bones-incr'), 'cheek': ('cheek/*-cheek-volume-decr', 'cheek/*-cheek-volume-incr'), 'forehead': ('forehead/forehead-trans-backward', 'forehead/forehead-trans-forward'),
    'nosewidth': ('nose/nose-scale-horiz-decr', 'nose/nose-scale-horiz-incr'), 'noselength': ('nose/nose-scale-vert-decr', 'nose/nose-scale-vert-incr'), 'nosesize': ('nose/nose-scale-depth-decr', 'nose/nose-scale-depth-incr'), 'nosebridge': ('nose/nose-hump-decr', 'nose/nose-hump-incr'), 'nosetip': ('nose/nose-point-down', 'nose/nose-point-up'), 'nostrils': ('nose/nose-flaring-decr', 'nose/nose-flaring-incr'),
    'eyesize': ('eyes/*-eye-scale-decr', 'eyes/*-eye-scale-incr'), 'eyeopen': ('eyes/*-eye-height2-decr', 'eyes/*-eye-height2-incr'), 'eyespace': ('eyes/*-eye-trans-in', 'eyes/*-eye-trans-out'), 'eyetilt': ('eyes/*-eye-corner2-down', 'eyes/*-eye-corner2-up'), 'eyefold': ('eyes/*-eye-eyefold-up', 'eyes/*-eye-eyefold-down'),
    'browheight': ('eyebrows/eyebrows-trans-down', 'eyebrows/eyebrows-trans-up'), 'brow': ('eyebrows/eyebrows-trans-backward', 'eyebrows/eyebrows-trans-forward'),
    'mouthwidth': ('mouth/mouth-scale-horiz-decr', 'mouth/mouth-scale-horiz-incr'), 'upperlip': ('mouth/mouth-upperlip-volume-decr', 'mouth/mouth-upperlip-volume-incr'), 'lowerlip': ('mouth/mouth-lowerlip-volume-decr', 'mouth/mouth-lowerlip-volume-incr'), 'mouthcorner': ('mouth/mouth-angles-down', 'mouth/mouth-angles-up'), 'mouthheight': ('mouth/mouth-trans-down', 'mouth/mouth-trans-up'),
    'ears': ('ears/*-ear-scale-decr', 'ears/*-ear-scale-incr'), 'earsout': ('ears/*-ear-wing-decr', 'ears/*-ear-wing-incr')}
def points():
    """the points the game draws: (body point, place in the flat layout, part) and triangles for each level"""
    keys, uvs, prt = {}, [], []
    def add(v, uv, p):
        k = (int(v), round(float(uv[0]), 5), round(float(uv[1]), 5), p)
        if k not in keys: keys[k] = len(uvs); uvs.append(uv); prt.append(p)
        return keys[k]
    old = lambda i: add(PT['vi'][i], PT['uv'][i], int(PT['part'][i]))
    e = parts.eye_quads(); et = tri(e); en = len(e) // 2; X = A; vis = geo.Mesh(X, np.concatenate([HT, et])); levels = []
    n = np.zeros_like(X); n[:len(X)] = geo.normals(X, et); op = geo.openness(vis, X[np.unique(et)], n[np.unique(et)], 160, 0.2); ok = np.zeros(len(X), bool); ok[np.unique(et)] = op > 0.03
    for L in PT['lods']:
        out = [[old(i) for i in t] for r in ('head', 'hand', 'foot', 'trunk') for t in L[r]]
        for k in (0, 1):
            q = e[k * en:(k + 1) * en]; vs = np.unique(q); cx = X[vs]; mid = (cx.min(0) + cx.max(0)) / 2; r = (cx.max(0) - cx.min(0)) / 2; lo = len(levels) > 1
            for a in tri(q):
                if not ok[a].any() or (lo and False): continue
                out.append([add(v, 0.5 + 0.5 * (lambda d: d / max(np.linalg.norm(d), 1e-6) * np.arcsin(min(1, np.linalg.norm(d))) / (np.pi / 2) * 1.55)((X[v] - mid)[:2] / r[:2]), 2) for v in a])
        levels.append(np.array(out)); print('level', len(out), 'triangles')
    # lashes: MakeHuman's own strips, only near by
    from body import F, VT
    for g in ('helper-l-eyelashes-2', 'helper-r-eyelashes-2'):
        q = F[g]; m = VT[q[:, :, 1]]; lo, hi = m.reshape(-1, 2).min(0), m.reshape(-1, 2).max(0)
        for f, u in zip(q, (m - lo) / (hi - lo)): c = [add(v, t, 3) for v, t in zip(f[:, 0], u)]; levels[0] = np.concatenate([levels[0], [[c[0], c[1], c[2]], [c[0], c[2], c[3]]]])
    return np.array([k[0] for k in keys]), np.array(uvs), np.array(prt), levels
if __name__ == '__main__':
    os.makedirs(PUB, exist_ok=True); vi, uv, prt, lv = points(); B = Bin(); print(len(vi), 'points'); w = W[vi].copy()
    eyes = prt >= 2; w[eyes] = 0; w[eyes, BI['head']] = 1; i4 = np.argsort(-w, 1)[:, :4]; w4 = np.take_along_axis(w, i4, 1); w4 /= w4.sum(1, keepdims=True); q8 = np.round(w4 * 255).astype(int); q8[:, 0] += 255 - q8.sum(1); i4[q8 == 0] = 0
    B.add('uv', uv.clip(0, 1.999) * 32767, 'u2'); B.add('part', prt, 'u1'); B.add('bone', i4, 'u1'); B.add('weight', q8, 'u1'); B.add('of', vi, 'u2')
    for k, t in enumerate(lv): B.add(f'lod{k}', t, 'u2')
    meta = {'bones': NAMES, 'parent': [NAMES.index(REST[n]['parent']) if REST[n]['parent'] in NAMES else -1 for n in NAMES], 'k': K, 'morph': {}, 'face': list(FACE), 'height': {}}; jl = lambda V: np.array([body.joints(V)[0][n] for n in NAMES])
    for s, g in (('m', 'male'), ('f', 'female')):
        V0 = body.body(g); X0 = body.clothe(V0, body.zones(V0)); J0 = jl(V0); B.add('pos_' + s, mm(X0[vi]), 'i2'); B.add('joint_' + s, mm(J0), 'i2'); fr = frames(*body.joints(V0)); B.add('rest_' + s, np.array([fr[n] for n in NAMES]), 'f4'); n = np.zeros_like(X0); n[:NB] = geo.normals(X0[:NB], body.T); et = tri(parts.eye_quads()); n += geo.normals(X0, et) * (np.arange(len(X0)) >= NB)[:, None]; B.add('nor_' + s, np.round(n[vi] * 127), 'i1'); meta['height'][s] = float(X0[:NB, 1].max())
        h = lambda e, b='average', c='average': mh.target(f'macrodetails/height/{g}-young-{b}muscle-{c}weight-{e}height')
        forms = {'thin': mh.shape(g, weight='min'), 'heavy': mh.shape(g, weight='max'), 'soft': mh.shape(g, muscle='min'), 'strong': mh.shape(g, muscle='max'), 'old': mh.shape(g, age='old'), 'short': mh.shape(g) + h('min'), 'tall': mh.shape(g) + h('max')}; forms.update({r: mh.shape(g, race=r) for r in mh.RACES})
        for f, d in forms.items():
            V = body.full(g, d); D = body.clothe(V, body.zones(V0)) - X0; name = {'african': 'face1', 'asian': 'face2', 'caucasian': 'face3'}.get(f, f)
            B.add(f'{name}_{s}', mm(D[vi]), 'i2'); B.add(f'{name}_j{s}', mm(jl(V) - J0), 'i2')
    def sparse(name, D):
        D = D[vi]; on = np.where(np.abs(D).max(1) > 6e-5)[0]; k = float(np.abs(D).max() / 127); B.add(name + '_i', on, 'u2'); B.add(name + '_d', np.round(D[on] / k), 'i1'); meta['morph'][name] = k
    for n, (a, b) in FACE.items(): k_ = {'upperlip': 0.55, 'lowerlip': 0.55, 'nosewidth': 0.8, 'nosetip': 0.7, 'mouthheight': 0.6}.get(n, 1); sparse(n + '-', mh.both(a) * k_); sparse(n + '+', mh.both(b) * k_)
    import faces; fit_ = pickle.load(open(mh.W + 'cache/fit.pkl', 'rb')); meta['faces'] = {}
    for s, g, who in (('m', 'male', faces.MEN), ('f', 'female', faces.WOMEN)):
        V0 = body.body(g); X0 = body.clothe(V0, body.zones(V0)); meta['faces'][s] = who
        for i, (n, D) in enumerate(faces.shapes(fit_, s, who, X0).items()): sparse(f'own_{s}{i}', D)
    un = lambda x: sum(mh.target(f'expression/units/{r}/{x}') for r in mh.RACES) / 3
    sparse('blink', un('eye-left-closure') + un('eye-right-closure')); sparse('talk', un('mouth-open')); sparse('smile', un('mouth-corner-puller')); B.write(PUB + '/bodies.bin', **meta); print({k: round(v * 127 * 1000, 1) for k, v in meta['morph'].items()})
