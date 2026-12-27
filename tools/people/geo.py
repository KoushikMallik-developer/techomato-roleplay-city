"""Rays, nearest points and cloth, from geo.c (compiled on first use)."""
import ctypes, os, subprocess, tempfile, numpy as np
_d = os.path.dirname(os.path.abspath(__file__)); _so = os.path.join(tempfile.gettempdir(), 'citizens_geo.so')
if not os.path.exists(_so) or os.path.getmtime(_so) < os.path.getmtime(_d + '/geo.c'): subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', '-o', _so, _d + '/geo.c', '-lm'])
L = ctypes.CDLL(_so); L.bvh_new.restype = ctypes.c_void_p
f32 = lambda a: np.ascontiguousarray(a, np.float32); i32 = lambda a: np.ascontiguousarray(a, np.int32); p = lambda a: a.ctypes.data_as(ctypes.c_void_p)
class Mesh:
    def __init__(s, v, t): s.v, s.t = f32(v), i32(t); s.b = L.bvh_new(p(s.v), p(s.t), len(s.t))
    def rays(s, o, d, tmin=1e-5, tmax=1e3):
        o, d = f32(o), f32(d); r = np.zeros(len(o), np.float32); w = np.zeros(len(o), np.int32); L.rays(ctypes.c_void_p(s.b), p(o), p(d), len(o), ctypes.c_float(tmin), ctypes.c_float(tmax), p(r), p(w)); return r, w
    def nearest(s, q):
        q = f32(q); w = np.zeros(len(q), np.int32); c = np.zeros((len(q), 3), np.float32); d = np.zeros(len(q), np.float32); L.nearest(ctypes.c_void_p(s.b), p(q), len(q), p(w), p(c), p(d)); return w, c, d
    def __del__(s): L.bvh_free(ctypes.c_void_p(s.b))
def normals(v, t):
    n = np.zeros_like(v, dtype=float); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], f)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-20)
def cloth(x, w, links, rest, stiff, body, bn, gap, steps=200, iters=12, g=6.0, damp=0.97):
    x = f32(x).copy(); L.cloth(p(x), p(f32(w)), len(x), p(i32(links)), p(f32(rest)), p(f32(stiff)), len(links), ctypes.c_void_p(body.b), p(f32(bn)), p(f32(gap)), steps, iters, ctypes.c_float(g), ctypes.c_float(damp)); return x
_rng = np.random.default_rng(7)
def sphere(n):
    i = np.arange(n) + 0.5; ph = np.arccos(1 - 2 * i / n); th = np.pi * (1 + 5 ** 0.5) * i; return np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1)
def openness(mesh, v, n, k=160, reach=0.35, eps=5e-4):
    """How much of the sky each point sees, 0..1 (cosine weighted)."""
    D = sphere(k); s = np.zeros(len(v)); W = np.zeros(len(v))
    for d in D:
        c = np.clip(n @ d, 0, None); on = c > 0.02; r, _ = mesh.rays(v[on] + n[on] * eps, np.repeat(d[None], on.sum(), 0), 1e-5, reach); f = np.where(r < 0, 1.0, np.clip(r / reach, 0, 1) ** 1.5); s[on] += c[on] * f; W[on] += c[on]
    return s / np.maximum(W, 1e-6)
def raster(uv, t, S, order=None):
    """row 0 is v = 0. who: triangle per pixel or -1"""
    who = np.full(S * S, -1, np.int32); bw = np.zeros((S * S, 3), np.float32); L.raster(p(f32(uv)), p(i32(t)), len(t), S, p(who), p(bw), p(i32(order)) if order is not None else None); return who.reshape(S, S), bw.reshape(S, S, 3)
def grow(img, who, k=8):
    """spreads the colours past the edges of the layout, so small versions of the picture do not show gaps"""
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(who < 0, return_distances=False, return_indices=True); return img[i[0], i[1]]
