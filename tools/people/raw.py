"""The original figures of Microsoft Rocketbox (MIT) at full quality: shape, fine pictures, folds, and the expressions of their faces.
Get them with: git clone https://github.com/microsoft/Microsoft-Rocketbox, then rocketbox_dump.mjs and rocketbox_conv.py (here)."""
import glob, json, os, re, sys, numpy as np, mh
import photo
from photo import Photo, bone_name, NAMES, BI
RAW = os.environ.get('ROCKETBOX', '/root/work/rb/raw') + '/'; HERE = os.path.dirname(os.path.abspath(__file__))
ALIAS = {k: v.split('/')[-1] for k, v in re.findall(r'\| `(\w+)` \| ([\w/]+)', open(HERE + '/../../ASSETS.md').read())}
SHAPES = ['blink', 'jaw', 'smile', 'squint', 'brow', 'aa', 'oo']
_img = {}
def image(name, k, mode):
    from PIL import Image
    f = f'{RAW}{name}__{k}.png'
    if not os.path.exists(f): f = next(iter(sorted(glob.glob(f'{RAW}{name}__{k}_*.png'))), f)
    if f not in _img: _img[f] = np.asarray(Image.open(f).convert(mode), np.float32) / 255 if os.path.exists(f) else None
    return _img[f]
_flip = {}
def folds(name, k):
    """the fold picture, always with green meaning up. The originals are of both kinds: the light and dark of hair and weave tells which"""
    from scipy.ndimage import gaussian_filter as G
    m = image(name, k + '_normal', 'RGB'); c = image(name, k + '_color', 'RGB')
    if m is None or c is None: return m
    if (name, k) not in _flip:
        L = G(np.log(c.mean(-1) + 0.02), 1.0); L = L - G(L, 8); ok = c.mean(-1) > 0.02; gx, gy = np.gradient(L, axis=1), np.gradient(L, axis=0); r, g = m[..., 0] - G(m[..., 0], 8), m[..., 1] - G(m[..., 1], 8); cc = lambda a, b: np.corrcoef(a[ok], b[ok])[0, 1]; a, b = cc(r, -gx), cc(g, gy); _flip[name, k] = a * b < 0; print(name, k, 'folds', a.round(2), b.round(2), 'turned' if a * b < 0 else '')
    return np.stack([m[..., 0], 1 - m[..., 1], m[..., 2]], -1) if _flip[name, k] else m
class Raw(Photo):
    def __init__(s, name):
        s.name = name; a = s.avatar = ALIAS.get(name, name); d = json.load(open(f'{RAW}{a}.json')); b = open(f'{RAW}{a}.dat', 'rb').read(); g = {k: np.frombuffer(b, dict(Float32Array=np.float32, Uint16Array=np.uint16)[t], c, o) for k, (t, o, c) in d['at'].items()}; n = d['n']
        s.bones = [bone_name(x) for x in d['bones']]; s.eye_bone = [('LEye' in x.replace('_', '')) * 1 + ('REye' in x.replace('_', '')) * 2 for x in d['bones']]; s.j = {}
        for q, x, o_ in zip(d['pos'], s.bones, d['bones']):
            if x != 'head' or o_.endswith('Head'): s.j.setdefault(x, np.array(q))
        P = g['P'].reshape(-1, 3).astype(float); low_ = P[:, 1].min(); to = lambda v: np.asarray(v, float) * 0.01 - [0, low_ * 0.01, 0]; s.j = {k: to(q) for k, q in s.j.items()}; assert s.j['hand_l'][0] > 0; si = g['si'].reshape(-1, 4).astype(int); sw = g['sw'].reshape(-1, 4).astype(float); uv = g['uv'].reshape(-1, 2).astype(float); uv = np.stack([uv[:, 0], 1 - uv[:, 1]], 1); N = g['N'].reshape(-1, 3).astype(float); s.parts, s.pic = [], {}; names = {}
        for st, ct, m in d['groups']: names.setdefault(m, []).append(np.arange(st, st + ct))
        for m, ids in names.items():
            c = np.concatenate(ids); key = np.concatenate([np.round(P[c] * 200), np.round(uv[c] * 8192), np.round(N[c] * 20)], 1).astype(int); _, first_, back = np.unique(key, axis=0, return_index=True, return_inverse=True); i = c[first_]; w = np.zeros((len(i), len(NAMES))); ey = np.zeros((len(i), 3))
            for k in range(4): bn = si[i, k]; np.add.at(w, (np.arange(len(i)), np.array([BI[x] for x in s.bones])[bn]), sw[i, k]); np.add.at(ey, (np.arange(len(i)), np.array(s.eye_bone)[bn]), sw[i, k])
            s.parts.append(dict(mat=m, v=to(P[i]), n=N[i], uv=uv[i], t=back.reshape(-1, 3), w=w / np.maximum(w.sum(1, keepdims=True), 1e-9), eye=ey[:, 1:], mo={k: g[k].reshape(-1, 3)[i].astype(float) * 0.01 for k in SHAPES})); k = '_'.join(m.split('_')[1:]); s.pic[m] = dict(col=image(a, k + '_color', 'RGBA'), nor=folds(a, k), spec=image(a, k + '_specular', 'L'), tint=[1, 1, 1, 1])
