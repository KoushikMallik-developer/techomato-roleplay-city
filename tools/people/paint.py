"""Step 4. Skin, underwear, brows, beards and eyes, all painted here from the shape of the body: no photos.
Every picture has four channels: shade (128 = as it is), mask, and the direction of small bumps (x, y)."""
import os, pickle, numpy as np, mh, geo, body, parts
from body import NB, Q, W, BI, NAMES
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, zoom
OUT = mh.W + 'layers/'; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(11); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(S, f, seed=0, oct=3):
    r = np.random.default_rng(seed); o = np.zeros((S, S)); a = 1.0
    for _ in range(oct):
        n = min(S, int(f)); g = r.standard_normal((n + 3, n + 3)); z = zoom(g, (S + 8) / n, order=3)[4:4 + S, 4:4 + S]; o += a * z[:S, :S]; a *= 0.5; f *= 2.1
    return o / o.std()
def bump(h, metre):
    """heights in metres, metre: how many metres one pixel is across -> x, y of the small bumps"""
    gy, gx = np.gradient(h); m = metre if np.ndim(metre) else max(metre, 1e-5); return np.clip(-gx / m, -1.6, 1.6), np.clip(-gy / m, -1.6, 1.6)
def save(name, shade, mask, nx=None, ny=None, size=512, alpha=None):
    z = np.zeros_like(shade); nx = z if nx is None else nx; ny = z if ny is None else ny; a = np.stack([np.clip(shade / 2, 0, 1), np.clip(mask, 0, 1), nx * 0.25 + 0.5, (ny * 0.25 + 0.5) if alpha is None else alpha], 2)
    k = a.shape[0] // size; a = a.reshape(size, k, size, k, 4).mean((1, 3)) if k > 1 else a; im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA"); im.save(f'{OUT}{name}.png'); return a
first = pickle.load(open(mh.W + 'cache/first.pkl', 'rb')); PT = pickle.load(open(mh.W + 'cache/parts.pkl', 'rb')); C = PT['globe']; M, FM = first['male']['X'], first['female']['X']; A = first['middle']
tri = lambda q: np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
seam = lambda t, P: parts.seam(t, P, C)
def spots(P):
    E = parts.eye_quads(); n = len(E) // 2; e = P[np.unique(E[:n])]; l = (e.min(0) + e.max(0)) / 2; r = (e[:, 2].max() - e[:, 2].min()) / 2; li = {k: np.linalg.norm(mh.both('mouth/mouth-' + k)[:NB], axis=1) for k in ('upperlip-volume-incr', 'lowerlip-volume-incr')}
    h = np.maximum(*[x / x.max() for x in li.values()]) > 0.12; m = P[:NB][h]; return dict(eye=l, er=r, mouth=m.mean(0), mw=m[:, 0].max(), mt=m[:, 1].max(), mb=m[:, 1].min())
K = {k: spots(v) for k, v in dict(m=M, f=FM, a=A).items()}

# ---------- where every pixel of a layer lies on the body ----------
def bake(t, uvc, S, V, extra=(), order=None):
    """t: triangles, uvc: uv per corner. -> who, position, normal, then each of extra (values per point)"""
    n = len(t); f = np.arange(n * 3).reshape(-1, 3); uv = uvc.reshape(-1, 2); q = np.concatenate([uv, uv - [1, 0]]); T2 = np.concatenate([f, f + n * 3]); src = np.tile(t.ravel(), 2)
    who, bw = geo.raster(q, T2, S, None if order is None else np.concatenate([order, order + n]).reshape(2, -1).T.ravel()); N = geo.normals(V[:NB], body.T); N = np.concatenate([N, np.zeros((len(V) - NB, 3))]); pick = lambda a: (a[src[T2[np.maximum(who, 0)]]] * bw.reshape(S, S, 3, *([1] * (a.ndim - 1)))).sum(2)
    r = [who] + [geo.grow(pick(a), who) for a in (V, N, *extra)]; r[2] /= np.linalg.norm(r[2], axis=2, keepdims=True) + 1e-9; return r
def metres(P):
    """how many metres one pixel is across"""
    a = np.linalg.norm(np.gradient(P, axis=1), axis=2); b = np.linalg.norm(np.gradient(P, axis=0), axis=2); return np.clip((a + b) / 2, 5e-5, 4e-3)
HT = tri(Q[PT['g']['head']]); HUV = seam(HT, A); EYES = tri(parts.eye_quads())
front = geo.Mesh(A, np.concatenate([HT, EYES]))
def surface(x, y):
    """the point of the face at x, y seen from the front"""
    o = np.stack([x, y, np.full_like(x, 0.6)], 1); r, _ = front.rays(o, np.repeat([[0, 0, -1.0]], len(x), 0)); return np.stack([x, y, 0.6 - r], 1)
def strokes(lines, S=2048, width=1.6, dark=None):
    """hairs: (n, k, 3) points on the head -> how much hair covers each pixel"""
    im = Image.new('L', (S * 2, S * 2), 0); d = ImageDraw.Draw(im); n, k, _ = lines.shape; uv = parts.head_uv(lines.reshape(-1, 3), C).reshape(n, k, 2) * S * 2
    for i in range(n):
        if np.abs(np.diff(uv[i, :, 0])).max() > S * 0.5: continue
        for j in range(k - 1): d.line([tuple(uv[i, j]), tuple(uv[i, j + 1])], fill=int((dark[i] if dark is not None else 1) * 255 * (1 - 0.55 * j / k)), width=max(1, int(round(width * 2 * (1 - 0.6 * j / k)))))
    a = np.asarray(im, float) / 255; return a.reshape(512, S * 2 // 512, 512, S * 2 // 512).mean((1, 3))
def pack(name, four): a = np.stack(four, 2); Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(f'{OUT}{name}.png')
L = K['a']; EX, EY = L['eye'][0], L['eye'][1]
def lids(x, y, z):
    """how far a point is from the opening of the eye, seen from the front, and how far above it"""
    from scipy.ndimage import distance_transform_edt, map_coordinates
    n = 600; h = 0.06 / n; g = (np.arange(n) + 0.5) * h; X, Y = np.meshgrid(EX - 0.03 + g, EY - 0.03 + g); o = np.stack([X.ravel(), Y.ravel(), np.full(n * n, 0.6)], 1); _, w = front.rays(o, np.repeat([[0, 0, -1.0]], n * n, 0)); see = (w >= len(HT)).reshape(n, n); d = blur(distance_transform_edt(~see) - distance_transform_edt(see), 3) * h
    c = np.stack([(y - EY + 0.03) / h, (x - EX + 0.03) / h]); e = map_coordinates(d, c.reshape(2, -1), order=1, mode='nearest').reshape(x.shape); far = np.maximum(np.abs(x - EX) - 0.029, np.abs(y - EY) - 0.029).clip(0); return e + far + 0.05 * (z < C[2] + 0.03), y - EY
def face():
    S = 1024; op = PT['open']
    li = [np.linalg.norm(mh.both('mouth/mouth-' + k)[:NB], axis=1) for k in ('upperlip-volume-incr', 'lowerlip-volume-incr', 'upperlip-height-incr')]; lip = np.maximum(*[x / x.max() for x in li[:2]]); lip = np.concatenate([lip, np.zeros(len(A) - NB)]); ao = np.concatenate([op.mean(0), np.ones(len(A) - NB)])
    who, P, N, lp, ao = bake(HT, HUV, S, A, (lip, ao), np.argsort(ao[HT].min(1))); m = metres(P); x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(x)
    g = lambda cx, cy, rx, ry: np.exp(-(((ax - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)) * ss(0.02, 0.05, z - C[2] + 0.02)
    lips = ss(0.09, 0.34, lp) * ss(0.045, 0.02, ax); room = np.clip(1 - (ax / 0.030) ** 2, 0, 1) ** 0.7; off = y - L['mb'] - 0.001; lips *= np.where(off > 0, 1, ss(0.0145 * room + 0.004, 0.0120 * room, -off)); rim, up = lids(ax, y, z)
    pores = noise(S, 330, 1, 2) * 0.5 + noise(S, 160, 2, 2) * 0.5; blot = noise(S, 14, 3, 4); shade = 1 + 0.018 * pores + 0.03 * blot; occ = np.clip(ao / 0.75, 0, 1) ** 0.8; occ = np.where(ax > 0.066, np.maximum(occ, 0.5), occ); shade *= 0.42 + 0.58 * occ
    shade *= 1 - 0.10 * g(EX, EY - 0.013, 0.014, 0.005) - 0.05 * g(EX + 0.004, EY + 0.010, 0.018, 0.006); shade *= 1 + 0.05 * g(0, EY + 0.04, 0.03, 0.02) + 0.05 * g(0, EY - 0.02, 0.004, 0.02) + 0.03 * g(EX + 0.012, EY - 0.022, 0.014, 0.008)
    warm = 0.55 * g(0, 1.518, 0.013, 0.010) + 0.42 * g(EX + 0.014, EY - 0.034, 0.02, 0.016) + 0.35 * g(EX, EY, 0.02, 0.012) + 0.3 * g(0, L['mb'] - 0.02, 0.012, 0.01) + 0.55 * ss(0.066, 0.075, ax) * ss(0.02, -0.01, np.abs(y - EY + 0.015) - 0.03) + 0.05 * (blot + 1)
    h = pores * 2.2e-5 * (1 - lips) - 9e-5 * np.abs(np.sin(x * 2600 + 0.6 * noise(S, 40, 5, 1))) * lips * ss(0.03, 0.008, ax); nx, ny = bump(blur(h, 0.8), m); save('head', shade, warm, nx, ny)
    lid = ss(0.011, 0.003, rim) * ss(-0.001, 0.004, up + 0.10 * (ax - EX)); blush = g(EX + 0.018, EY - 0.036, 0.022, 0.016)
    edge = ss(0.0016, 0.0006, rim) * np.where(up > 0, 1, 0.75); wing = 0 * edge; k = lambda a: a.reshape(512, 2, 512, 2).mean((1, 3)); pack('mask', [k(lips), k(lid), k(blush), k(np.maximum(edge, wing))])
def brows():
    def style(x0, x1, base, arch, peak, thick, tail, n, ln, seed, gap=0.0):
        r = np.random.default_rng(seed); t = r.beta(1.15, 1.35, n); w = thick * np.interp(t, [0, 0.12, 0.55, 1], [0.62, 1, 0.82, tail]); X = EX + x0 + (x1 - x0) * t; Y = EY + base - 0.0024 + arch * np.exp(-(((t - peak) / 0.38) ** 2)) - 0.0030 * (1 - t) ** 2 - 0.002 * t ** 3 + w * (r.random(n) - 0.5); ang = np.interp(t, [0, 0.2, 0.6, 1], [1.25, 0.75, 0.18, -0.35]) + r.normal(0, 0.16, n); l = ln * r.uniform(0.6, 1.1, n) * np.interp(t, [0, 1], [1, 0.75]); q = []
        for s in np.linspace(0, 1, 5): a = ang - 0.5 * s; q.append(surface(X + np.cos(a) * l * s, Y + np.sin(a) * l * s))
        q = np.stack(q, 1); q = q[np.abs(np.diff(q[:, :, 2], axis=1)).max(1) < 0.01]; f = r.uniform(0.6, 1, len(q)); soft = blur(strokes(np.concatenate([q, q * [-1, 1, 1]]), 2048, 1.5, np.tile(f, 2)), 0.35); return np.clip(soft * 1.5, 0, 1)
    pack('brows', [style(-0.019, 0.0245, 0.0205, 0.0035, 0.62, 0.0068, 0.30, 330, 0.0078, 1), style(-0.021, 0.026, 0.0195, 0.0030, 0.60, 0.0098, 0.36, 560, 0.0088, 2), style(-0.017, 0.0265, 0.0215, 0.0052, 0.62, 0.0040, 0.22, 230, 0.0062, 3), style(-0.0195, 0.0235, 0.0200, 0.0012, 0.55, 0.0074, 0.5, 380, 0.0078, 4)])
TH, LN = [0, 18, 34, 48, 58, 66, 78, 88, 96, 112, 126, 145, 180], [1.614, 1.613, 1.610, 1.596, 1.586, 1.566, 1.552, 1.550, 1.566, 1.566, 1.52, 1.492, 1.488]
def lash():
    S = 1024; im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im); r = np.random.default_rng(4)
    for i in range(150):
        x = r.random() * S; h = S * r.uniform(0.3, 0.6); b = r.normal(0, 40); p = [(x + b * t * t, S * (1 - 0.02) - h * t) for t in np.linspace(0, 1, 8)]
        for k in range(7): d.line([p[k], p[k + 1]], fill=255, width=int(11 - 8 * k / 7))
    a = np.asarray(im, float)[::-1] / 255; z = np.ones((S, S)); save('lash', z, 0 * z, 0 * z, alpha=a, size=256)
def beards():
    N = geo.normals(A[:NB], body.T); r = np.random.default_rng(5); v = A[HT]; a = np.linalg.norm(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]), axis=1); n = 90000; f = r.choice(len(HT), n, p=a / a.sum()); b = r.dirichlet([1, 1, 1], n); P = (v[f] * b[:, :, None]).sum(1); Nn = (N[HT[f]] * b[:, :, None]).sum(1)
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; th = np.degrees(np.arctan2(x, z - C[2])); mt, mb = L['mt'], L['mb']; nose = 1.5035; low = np.interp(th, [0, 30, 60, 90, 100], [mb - 0.045, mb - 0.043, mb - 0.03, 1.487, 1.50]); jaw = np.interp(th, [0, 12, 22, 32, 50, 68, 80, 88], [mb - 0.004, mb - 0.003, mt - 0.012, mt - 0.004, 1.500, 1.520, 1.545, 1.566])
    out = ss(-0.004, 0.004, jaw - y) * ss(-0.003, 0.010, y - low) * ss(93, 84, th); lipd = np.sqrt((x / 0.0265) ** 2 + ((y - (mt + mb) / 2) / 0.0165) ** 2); off = ss(0.93, 1.08, lipd); mous = ss(nose + 0.002, nose - 0.003, y) * ss(mt - 0.012, mt - 0.004, y) * ss(0.031, 0.024, x) * (z > C[2] + 0.02) * off; link = ss(0.034, 0.029, x) * ss(0.017, 0.022, x) * (y < mt + 0.002) * (y > mb - 0.012) * (z > C[2] + 0.02) * off; chin = ss(0.027, 0.020, x) * ss(mb - 0.006, mb - 0.012, y) * ss(low - 0.002, low + 0.006, y) * (z > C[2] + 0.01); patch = ss(0.007, 0.004, x) * (y < mb + 0.002) * (y > mb - 0.014) * off
    full = np.clip(np.maximum.reduce([out, mous, link, patch * 0.8, chin]) * off, 0, 1); strap = full * np.maximum(ss(low + 0.026, low + 0.018, y), ss(74, 80, th)) * (y < 1.57)
    down = np.array([0, -1.0, 0]) + np.stack([np.sign(P[:, 0]) * np.where(mous > 0.3, 0.9, 0.1), 0 * x, 0 * x], 1); Tn = down - Nn * (down * Nn).sum(1, keepdims=True); Tn /= np.linalg.norm(Tn, axis=1, keepdims=True) + 1e-9
    def draw(den, k, ln, wd, seed, a=(0.55, 1)):
        q = np.random.default_rng(seed); on = np.where(q.random(n) < den * k)[0]; l = ln * q.uniform(0.5, 1.2, len(on)); d = Tn[on] + q.normal(0, 0.16, (len(on), 3)); return strokes(np.stack([P[on] + d * (l * s)[:, None] for s in (0, 0.5, 1)], 1), 2048, wd, q.uniform(*a, len(on)))
    stub = blur(draw(full, 1.0, 0.0016, 1.0, 1, (0.4, 0.8)), 0.5); pack('beards1', [np.clip(stub * 0.9 + 0.0, 0, 0.62), np.clip(draw(mous, 1, 0.0065, 1.3, 2) * 1.25, 0, 1), np.clip(draw(np.clip(mous + link + chin + patch, 0, 1), 0.9, 0.006, 1.3, 3) * 1.25, 0, 1), np.clip(draw(full, 0.75, 0.0055, 1.3, 4) * 1.15, 0, 1)])
    pack('beards2', [np.clip(draw(full, 1.0, 0.008, 1.5, 5) * 1.5, 0, 1), np.clip(draw(strap, 0.95, 0.0055, 1.3, 6) * 1.3, 0, 1), np.clip(draw(chin + patch, 1, 0.006, 1.3, 7) * 1.25, 0, 1), np.clip(draw(np.maximum(mous, 0.5 * full), 0.9, 0.0045, 1.2, 8) * 1.1, 0, 1)])
    # hair cut to the skin, and what is seen of the scalp under longer hair
    top = A[:NB][:, 1].max(); back = th > 95; line = np.interp(th, TH, LN) + 0.0007 * np.sin(th * 0.9); rec = line + np.interp(th, [0, 14, 30, 45, 60, 80], [0.006, 0.010, 0.026, 0.020, 0.006, 0]); ear = (np.abs(th - 98) < 9) & (y < 1.562); _ = back
    hair = ss(-0.003, 0.005, y - line) * ~ear; hr = ss(-0.003, 0.006, y - rec) * ~ear; crown = np.linalg.norm(P - [0, top, C[2] - 0.035], axis=1); bald = hair * np.maximum(ss(0.105, 0.125, crown), 0) * ss(1.625, 1.60, y); fade = hair * np.interp(y, [1.50, 1.545, 1.60], [0.12, 0.35, 1])
    away = P - np.array([0, top - 0.01, C[2] - 0.05]); away -= Nn * (away * Nn).sum(1, keepdims=True); Tn = away / (np.linalg.norm(away, axis=1, keepdims=True) + 1e-9)
    hx = [np.clip(sum(draw(d, 1.0, ln, 1.5, 20 + i * 3 + e, (0.6, 1)) for e in range(1)) * 1.7, 0, 1) for i, (d, ln) in enumerate(((hair, 0.004), (fade, 0.004), (hr, 0.004), (bald, 0.004)))]; who, Pt, _ = bake(HT, HUV, 512, A); xx, yy, zz = np.abs(Pt[..., 0]), Pt[..., 1], Pt[..., 2]; tt = np.degrees(np.arctan2(xx, zz - C[2])); ln = np.interp(tt, TH, LN) + 0.0007 * np.sin(tt * 0.9); re = ln + np.interp(tt, [0, 14, 30, 45, 60, 80], [0.006, 0.010, 0.026, 0.020, 0.006, 0]); er = ~((np.abs(tt - 98) < 9) & (yy < 1.562)); cr = np.linalg.norm(Pt - np.array([0, top, C[2] - 0.035]), axis=2); full_ = ss(-0.004, 0.007, yy - ln) * er; coat = [full_, full_ * np.interp(yy, [1.50, 1.545, 1.60], [0.05, 0.35, 1]), ss(-0.004, 0.008, yy - re) * er, full_ * ss(0.105, 0.13, cr) * ss(1.625, 1.60, yy)]; grain = 0.80 + 0.10 * noise(512, 200, 31, 2)
    from scipy.ndimage import grey_closing; sidepx = (np.arange(512) < 26) | (np.arange(512) > 485); shut = lambda c: np.where(sidepx, grey_closing(c, (41, 9)), c); coat = [shut(c) for c in coat]
    pack('scalp', [np.clip(np.maximum(c * grain, blur(h, 0.6) * c ** 0.5), 0, 1) for c, h in zip(coat, hx)])
def eye():
    S = 1024; g = (np.arange(S) + 0.5) / S * 2 - 1; X, Y = np.meshgrid(g, g); r = np.hypot(X, Y); a = np.arctan2(Y, X); q = np.random.default_rng(3); ir = 0.46; pu = 0.17
    fib = sum(np.sin(a * k + q.random() * 7 + 2 * np.sin(r * 9 + k)) / 3 for k in (31, 47, 73, 113)); iris = ss(ir + 0.012, ir - 0.012, r); shade = np.where(r < ir, 0.72 + 0.16 * fib * ss(pu, 0.3, r) + 0.45 * ss(0.36, 0.2, r) * ss(pu, pu + 0.05, r), 1.0); shade *= 1 - 0.72 * ss(ir - 0.07, ir, r) * iris; shade *= 1 - 0.97 * ss(pu + 0.015, pu - 0.015, r); shade = np.where(r > ir, 0.98 - 0.42 * ss(0.62, 1.0, r) - 0.10 * ss(0.03, 0.0, r - ir), shade); shade *= 1 - 0.34 * ss(0.12, 0.62, Y); veins = ss(0.9, 1.6, noise(S, 60, 9, 2)) * ss(0.6, 0.95, r); save('eye', shade - 0.05 * veins, iris, 0 * r, 0 * r, 256)
BQ = ~PT['g']['head'] & (PT['g']['hand'] | PT['g']['foot'] | PT['g']['trunk'])
def edges(P, j, g, arms=None):
    """how far inside the vest or the shorts a point lies, in metres (below 0: bare skin), and how far from the nearest hem"""
    y = P[..., 1]; waist = j['thigh_l'][1] + 0.075; return body.hem(P, j, arms), np.where(y > waist, 1, 0), y - waist
def skin():
    uvq = parts.body_uv()[BQ]; uvc = tri_c(uvq); t = tri(Q[BQ]); N0 = NAMES
    for g, V in (('m', M), ('f', FM)):
        S = 1024; j, _ = body.joints(V); ww = lambda *b: sum(np.concatenate([W[:NB, BI[k]], np.zeros(len(V) - NB)]) for k in b); fing = ww(*[k for k in N0 if k[:4] in ('inde', 'midd', 'ring', 'pink', 'thum')]); arm_ = ww('upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r') + fing; ao = np.concatenate([geo.openness(geo.Mesh(V, body.T), V[:NB], geo.normals(V[:NB], body.T), 160, 0.3), np.ones(len(V) - NB)])
        V1 = body.body('male' if g == 'm' else 'female'); who, P, N, fi, ao, am, Pr = bake(t, uvc, S, V, (fing, ao, arm_, V1)); m = metres(P); x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; near = lambda b, r, o=(0, 0, 0): np.exp(-((np.linalg.norm(np.stack([x, y, z], 2) - np.abs(j[b]) * [1, 1, 1] - np.array(o), axis=2) / r) ** 2))
        # the line of the hem is drawn through the triangles that the game draws: on the finer ones it was made on it came out wavy
        T0 = np.concatenate([np.asarray(PT['lods'][0][r]) for r in ('trunk', 'hand', 'foot')]); _, _, _, am, Pr = bake(PT['vi'][T0], PT['uv'][T0], S, V, (arm_, V1))
        d, up, w = edges(Pr, j, g, am); cloth = ss(-0.0004, 0.0008, d); pores = noise(S, 300, 21, 2); blot = noise(S, 18, 22, 4); occ = np.clip(ao / 0.8, 0, 1) ** 0.7; s = (1 + 0.014 * pores + 0.03 * blot) * (0.62 + 0.38 * occ); s *= 1 - 0.30 * ss(-0.007, 0.0, d) * (1 - cloth)
        warm = 0.45 * near('lowerarm_l', 0.045, (0, 0, -0.035)) + 0.4 * near('calf_l', 0.055, (0, 0, 0.045)) + 0.28 * ss(0.4, 0.9, fi) + 0.25 * near('ball_l', 0.07) + 0.08 * blot + 0.04
        nail = np.zeros((S, S)); hem = np.exp(-(((d - 0.011) / 0.0009) ** 2)); belt = ss(0.019, 0.017, np.abs(w)) * (d > 0.012); rib = np.sin(np.arctan2(P[..., 0], z - j['spine_01'][2]) * 260) * (1 - belt) * up + np.sin(y * 2300) * belt; fold = noise(S, 9, 23, 3)
        cs = 1.0 + 0.03 * fold - 0.05 * hem + 0.02 * rib - 0.10 * np.exp(-(((np.abs(w) - 0.018) / 0.0012) ** 2)); cs *= 0.55 + 0.45 * occ; h = np.where(cloth > 0.5, 0.00035 * rib - 0.0006 * hem + 0.0012 * fold + 0.0003 * ss(0, 0.004, d) + 0.0009 * belt, 2.0e-5 * pores); nx, ny = bump(blur(h, 0.8), m); _ = nail; from scipy.ndimage import distance_transform_edt as far; k_ = np.clip((np.minimum(far(who >= 0), 99) - 3) / 7, 0, 1); nx, ny = nx * k_, ny * k_  # flat where two sheets of the layout meet, or the seam shows as a row of dents
        # light and dark, hair and veins of real arms and legs
        L, K = photographed(g, P, N); K = K * (1 - cloth) * ss(0.02, 0.0, y - j['neck_01'][1] + 0.06); lum = L @ [0.2126, 0.7152, 0.0722]; big = lambda x, r: blur(x * K, r) / np.maximum(blur(K, r), 1e-3); med = np.median(lum[K > 0.5]); far_ = big(lum, 90) / med; light = lum / np.maximum(med * far_ ** 0.55, 1e-4); K = blur(K, 3) * (K > 0.02); red = np.log((L[..., 0] + 0.004) / (L[..., 1] + 0.004)); red = red - np.median(red[K > 0.5]); print(g, 'photographed skin', round(float((K > 0.5).mean()), 3), 'light', np.percentile(light[K > 0.5], [2, 50, 98]).round(2), 'red', np.percentile(red[K > 0.5], [2, 98]).round(2))
        s = s * (1 - K) + np.clip(light, 0.45, 1.45) ** 0.9 * (0.80 + 0.20 * occ) * K; warm = warm * (1 - K) + np.clip(0.30 + red * 1.6, 0, 1) * K; fine_ = lum / np.maximum(blur(lum, 5), 1e-4) - 1; rx, ry = bump(blur(np.clip(fine_, -0.3, 0.3) * 0.0011 * K * (cloth < 0.5), 0.9), m); nx, ny = nx + rx, ny + ry
        save('body_' + g, s * (1 - cloth) + cs * cloth, np.maximum(np.clip(warm, 0, 1) * 0.25, np.clip(0.5 + d / 0.02, 0, 1)), nx, ny)
BARE = dict(m='Sports_Male_01', f='Sports_Female_01')  # two people of Rocketbox who were photographed in shorts
def photographed(g, P, N):
    """the bare arms, hands and legs of a photograph, laid on our body. P, N: place and direction of every pixel. -> how light, how red, how sure"""
    from raw import Raw; from photo import bare, lin, pick; from tailor import Body
    r = Raw(BARE[g]); B = Body(g); p = r.part('body'); v = r.on(B, p); sk = bare(r, p['mat']); m = geo.Mesh(v, p['t']); vn = geo.normals(v, p['t']); S = P.shape[0]; ok = np.isfinite(P).all(2) & (np.abs(P).sum(2) > 0); q = P[ok].astype(float); w, c, d = m.nearest(q + N[ok] * 0.012); uv = (p['uv'][p['t'][w]] * c[..., None]).sum(1); n = (vn[p['t'][w]] * c[..., None]).sum(1); same = (n * N[ok]).sum(1) > 0.35
    col = lin(pick(r.pic[p['mat']]['col'][..., :3], uv[None])[0]); sure = pick(sk[..., None], uv[None])[0, :, 0]; L = np.zeros((S, S, 3)); K = np.zeros((S, S)); L[ok] = col; K[ok] = ss(0.35, 0.7, sure) * same * (d < 0.045); return L, K
tri_c = lambda uv: np.concatenate([uv[:, [0, 1, 2]], uv[:, [0, 2, 3]]])
if __name__ == '__main__':
    import sys
    for n in sys.argv[1:] or ['face', 'brows', 'beards', 'eye', 'lash', 'skin']: globals()[n]()
