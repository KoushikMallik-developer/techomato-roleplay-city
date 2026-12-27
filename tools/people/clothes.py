"""Every garment, cut from the bodies by the tailor. python clothes.py [names]"""
import sys, numpy as np, geo
from tailor import *
az = lambda x, z: np.arctan2(x, z) / (2 * np.pi) + 0.5  # 0.5 in front, 0 and 1 at the back
def sheet(B, field, ease, attrs=()):
    """the part of the body where field > 0, moved away from the skin by ease"""
    v, t, a = cut(B.V, T, field, [B.N, ease, *attrs]); v, t, a = tidy(v, t, a, 0.004); t = parts.simplify(v, [dict(t=t, n=min(len(t), 2600), err=0.02)], a[0] * 0.01, [1.0, 1.0, 1.0])[0]; u = np.unique(t); m = np.full(len(v), -1); m[u] = np.arange(len(u)); v, t, a = v[u], m[t], [x[u] for x in a]; n = a[0] / np.linalg.norm(a[0], axis=1, keepdims=True); return v + n * a[1][:, None], t, a[2:]
def top_field(B, sleeve, hem, neck=(0.055, 0.075), back=0.03, wide=0.62, vee=None):
    """shirts: down to height hem, sleeves of a length in metres (0 = none), and how deep the neck opening is in front"""
    V = B.raw; y = V[:, 1]; f = np.minimum(y - hem, 0.4)
    for q in ('_l', '_r'):
        s, _ = B.arms(V, q); a = B.arm[q]; f = np.where(a > 0.5, np.minimum(f, sleeve - s), f)
    r = np.abs(V[:, 0]) / (wide * B.sh[0]); front = sm(-0.03, 0.03, V[:, 2] - B.j['neck_01'][2] + 0.005); low_ = B.neck + 0.035 - back - (neck[0] + neck[1] * 0 - back) * front; nl = low_ + 0.085 * np.clip(r, 0, 1.3) ** 2.2; nl = np.where(V[:, 2] > B.j['neck_01'][2] + 0.0, vee + (B.neck + 0.045 - vee) * np.clip(np.abs(V[:, 0]) / 0.072, 0, 1.6), low_ + 0.085 * np.clip(r, 0, 1.3) ** 2.2) if vee else nl; return np.minimum(f, nl - y + 0.3 * np.clip(r - 1.15, 0, 9)) * 1.0
def torso_axis(B, v): return az(v[:, 0], (v[:, 2] - B.cz) * 1.25)
def top_charts(B, v, t, hem, sleeve, long=False):
    q = v[t].mean(1); lf = sheet_side(B, q); ch = lf
    def cen(k, p):
        if k == 0: return torso_axis(B, p), (p[:, 1] - hem + 0.005) / (B.neck + 0.05 - hem)
        s = '_l' if k == 1 else '_r'; at, ax = B.arms(p, s); d = p - ax; e = B.j['lowerarm' + s] - B.j['upperarm' + s]; e /= np.linalg.norm(e); up = np.array([0, 1, 0]) - e * e[1]; up /= np.linalg.norm(up); fw = np.cross(e, up) * (1 if k == 1 else -1); return az(d @ fw, -(d @ up)), 1 - (at + 0.09) / (sleeve + 0.10)
    return charts(v, t, ch, cen, {0: (0, 0.36, 1, 1), 1: (0, 0.0, 1, 0.345), 2: (0, 0.0, 1, 0.345)} if sleeve > 0.05 else {0: (0, 0, 1, 1), 1: (0, 0, 0.1, 0.1), 2: (0, 0, 0.1, 0.1)})
def sheet_side(B, p):
    """0 body, 1 left arm, 2 right arm: cut at the arm hole"""
    i, c, _ = on_body(B, p); L = (B.arm['_l'][i] * c).sum(1); R = (B.arm['_r'][i] * c).sum(1); return np.where(L > 0.5, 1, np.where(R > 0.5, 2, 0))
line = lambda d, w: np.exp(-((d / w) ** 2)); fabric = lambda X, k=1.0: 1 + k * (0.018 * noise(X['S'], 420, 41, 1) + 0.02 * noise(X['S'], 24, 42, 3))
def stitch(d, X, at=0.018): return line(d - at, 0.0011)
def skirt_rows(B, v, t, attrs, hem, flare=0.10, gap=0.040, step=0.024):
    """lengthens a sheet below the hips: rows of cloth that go round both legs. attrs of new points are copied from the row above"""
    L_ = [q for q in loops(t) if v[q][:, 1].mean() < B.hip + 0.08 and len(q) > 8]; r = max(L_, key=len); assert len(L_) == 1 and np.ptp(v[r][:, 0]) > 0.25, [len(q) for q in L_]; p = v[r]; cz = B.cz; a = np.arctan2(p[:, 0], p[:, 2] - cz); rad = np.hypot(p[:, 0], p[:, 2] - cz); y = p[:, 1].mean(); k = len(r); prev = r; V, TT, A = [v], [t], [[x] for x in attrs]; m = len(v); y0 = p[:, 1]; n = max(1, int(round((y - hem) / step))); ua = np.unwrap(a); sg = np.sign(ua[-1] - ua[0]); arc = np.arange(k) / k * 2 * np.pi * sg; ea = arc + np.angle(np.mean(np.exp(1j * (ua - arc)))); ea = ea + np.round((ua - ea).mean() / (2 * np.pi)) * 2 * np.pi
    for i in range(1, n + 1):
        f = i / n; bl = min(1, i / 5); aa = ua * (1 - bl) + ea * bl; d = np.stack([np.sin(aa), 0 * aa, np.cos(aa)], 1); yy = y0 * (1 - f) + hem * f; o = np.stack([d[:, 0] * 0.9, yy, cz + d[:, 2] * 0.9], 1); hit, _ = B.mesh.rays(o, -d); leg = np.where(hit > 0, 0.9 - hit, 0); hands = leg > 0.34; leg = np.where(hands, 0, leg)
        for _k in range(3): leg = np.maximum(leg, 0.5 * leg + 0.25 * (np.roll(leg, 1) + np.roll(leg, -1)))
        rad = np.maximum(rad + flare * (y - hem) / n, leg + gap); rad = 0.5 * rad + 0.25 * (np.roll(rad, 1) + np.roll(rad, -1)); q = np.stack([d[:, 0] * rad, yy, cz + d[:, 2] * rad], 1); new = m + np.arange(k); j = (np.arange(k) + 1) % k; TT += [np.stack([prev[j], prev, new], 1), np.stack([prev[j], new, new[j]], 1)]; V.append(q); [x.append(b[r]) for x, b in zip(A, attrs)]; prev = new; m += k
    return np.concatenate(V), np.concatenate(TT), [np.concatenate(x) for x in A]
def one_way(v, t, B):
    """all triangles facing outwards"""
    n = geo.normals(v, t); i, c, _ = on_body(B, v); s = ((B.N[i] * c[:, :, None]).sum(1) * n).sum(1).mean(); return t if s > 0 else t[:, ::-1]
def ring_at(B, mesh, a, y, gap, cz, far=0.22, fall=0.06):
    """points round the neck: at angle a and height y, gap metres off the surface of mesh"""
    d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); o = np.stack([d[:, 0] * far, y + 0 * a, cz + d[:, 2] * far], 1); r, _ = mesh.rays(o, -d); r = np.where(r > 0, far - r, fall)
    for _ in range(2): r = 0.5 * r + 0.25 * (np.roll(r, 1) + np.roll(r, -1))
    return np.stack([d[:, 0] * (r + gap), y + 0 * a, cz + d[:, 2] * (r + gap)], 1)
def collar(B, v, t, attrs, kind='shirt', gapf=0.012):
    """a collar on the edge of the neck opening. returns the longer sheet and which triangles belong to it"""
    r = max(loops(t), key=lambda q: v[q][:, 1].mean()); p = v[r]; cz = B.j['neck_01'][2] + 0.012; c = np.array([0, 0, cz]); o = p - c; o[:, 1] = 0; o /= np.linalg.norm(o, axis=1, keepdims=True); a = np.arctan2(p[:, 0], p[:, 2] - cz); fr = np.exp(-((a / 0.6) ** 2)); bk = 1 - fr; k = len(r); up = np.tile([0, 1.0, 0], (k, 1)); y = p[:, 1]; skin = lambda yy, g: ring_at(B, B.mesh, a, yy, g, cz); cloth_ = geo.Mesh(v, t); on = lambda yy, aa, g: ring_at(B, cloth_, aa, yy, g, cz, 0.26, 0.0)
    if kind == 'lapel':
        for _ in range(30): p = np.where((y > y.min() + 0.012)[:, None], 0.5 * p + 0.25 * (np.roll(p, 1, 0) + np.roll(p, -1, 0)), p); y = p[:, 1]
        v = v.copy(); v[r] = p
    if kind == 'shirt':
        top_ = y + 0.030 - 0.007 * fr; q1 = skin(y + 0.012, 0.0085); q2 = skin(top_, 0.0075); q3 = skin(top_ + 0.0025, 0.0115); q4 = skin(top_ - 0.016, 0.018); low = y - 0.012 - 0.034 * fr; aa = a + np.sign(a) * 0.22 * np.exp(-((np.abs(a) / 0.35) ** 2)); e1, e2 = on(low, aa, 0.0055), ring_at(B, B.mesh, aa, low, 0.022, cz); w5 = np.hypot(e1[:, 0], e1[:, 2] - cz) > np.hypot(e2[:, 0], e2[:, 2] - cz); q5 = np.where(w5[:, None], e1, e2); rows = [q1, q2, q3, 0.5 * (q4 + q4 * 0) + 0.5 * q4, q5]; turn = 1
    elif kind == 'band': rows = [skin(y + 0.012, 0.007), skin(y + 0.026, 0.0065), skin(y + 0.0265, 0.0035)]; turn = 99
    elif kind == 'high': rows = [skin(y + 0.018, 0.013), skin(y + 0.040, 0.015), skin(y + 0.0425, 0.0105), skin(y + 0.020, 0.008)]; turn = 99
    elif kind == 'hood':
        b = 0.5 - 0.5 * np.cos(np.pi * np.clip((np.abs(a) - 0.5) / 2.0, 0, 1)); rows = [p + up * (h * (0.35 + 0.65 * b))[:, None] + o * w_ * (0.18 + 0.82 * b)[:, None] for h, w_ in ((0.018, 0.010), (0.036, 0.028), (0.040, 0.050), (0.016, 0.068), (-0.03, 0.064), (-0.06, 0.040))]; turn = 1
    elif kind == 'lapel':
        n = geo.normals(v, t); inn = np.zeros((len(v), 3)); e = {}
        for q in t:
            for i in range(3): u_, w_ = q[i], q[(i + 1) % 3]; e.setdefault((min(u_, w_), max(u_, w_)), []).append((u_, w_, q[(i + 2) % 3]))
        for x in e.values():
            if len(x) == 1: u_, w_, z_ = x[0]; g = v[w_] - v[u_]; m_ = v[z_] - v[u_]; m_ = m_ - g * (m_ @ g) / (g @ g); m_ /= np.linalg.norm(m_) + 1e-9; inn[u_] += m_; inn[w_] += m_
        d = inn[r]
        for _ in range(14): d = d / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9); d = 0.5 * d + 0.25 * (np.roll(d, 1, 0) + np.roll(d, -1, 0))
        d /= np.linalg.norm(d, axis=1, keepdims=True); front = p[:, 2] > cz - 0.01; lo, hi = y[front].min(), y.max(); f = np.clip((y - lo) / (hi - lo), 0, 1); wd = np.where(front, np.interp(f, [0, 0.05, 0.30, 0.66, 0.70, 0.74, 1], [0.002, 0.014, 0.050, 0.080, 0.078, 0.052, 0.044]), 0.044)
        for _ in range(1): wd = 0.6 * wd + 0.2 * (np.roll(wd, 1) + np.roll(wd, -1))
        rise = np.where(front, 0.018 * np.clip((f - 0.72) / 0.28, 0, 1), 0.020); N_ = n[r]
        def lay_(q, g):
            w_, c_, _ = cloth_.nearest(q); s_ = (v[t[w_]] * c_[:, :, None]).sum(1); m_ = (n[t[w_]] * c_[:, :, None]).sum(1); m_ /= np.linalg.norm(m_, axis=1, keepdims=True); h_ = ((q - s_) * m_).sum(1); return q + m_ * np.maximum(g - h_, 0)[:, None]
        q1 = p + up * rise[:, None] + N_ * 0.003; q2 = p + up * (rise * 0.9)[:, None] + d * (wd * 0.12)[:, None] + N_ * 0.009; q3 = lay_(p + d * (wd * 0.55)[:, None] + N_ * 0.010 + up * (rise * 0.4)[:, None], 0.009); q4 = lay_(p + d * wd[:, None], 0.0055); rows = [q1, q2, q3, q4]; turn = 0; calm = lambda q: q if False else 0.5 * q + 0.25 * (np.roll(q, 1, 0) + np.roll(q, -1, 0)); rows = [q1, *[calm(calm(calm(q))) for q in rows[1:]]]
    V, TT, A = [v], [t], [[x] for x in attrs]; m = len(v); prev = r; first_ = len(t); over = False
    for i, q in enumerate(rows):
        new = m + np.arange(k); j = (np.arange(k) + 1) % k; f_ = [np.stack([prev[j], prev, new], 1), np.stack([prev[j], new, new[j]], 1)]; TT += [x[:, ::-1] for x in f_] if over else f_; V.append(q); [x.append(b_[r]) for x, b_ in zip(A, attrs)]; prev = new; m += k
        if i == turn: V.append(q); [x.append(b_[r]) for x, b_ in zip(A, attrs)]; prev = m + np.arange(k); m += k; over = True
    v2, t2 = np.concatenate(V), np.concatenate(TT); is_c = np.zeros(len(t2), bool); is_c[first_:] = True
    if kind in ('shirt', 'band', 'high'): rel = np.concatenate([np.full(len(v), 9.0), *[np.abs(a) for _ in range(len(V) - 1)]]); mid = v2[t2].mean(1); drop = is_c & (np.abs(np.where(t2 < len(v), 0, 1) * 0 + rel[t2]).min(1) < 0.10) & (mid[:, 2] > cz) & (np.sign(v2[t2][:, :, 0]).ptp(1) > 0 if hasattr(np.ndarray, 'ptp') else np.ptp(np.sign(v2[t2][:, :, 0]), axis=1) > 0); t2, is_c = t2[~drop], is_c[~drop]
    return v2, t2, [np.concatenate(x) for x in A], is_c
def text(X, words, cx, cy, w, back=False, bold=True):
    """letters or a drawing laid flat on the front or the back: 0..1. words: text, or a list of outlines in 0..1"""
    from PIL import Image, ImageDraw, ImageFont
    n = 512; im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im)
    if isinstance(words, str):
        f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 200); b = d.textbbox((0, 0), words, font=f); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(200 * 480 / max(b[2] - b[0], b[3] - b[1]))); b = d.textbbox((0, 0), words, font=f); d.text((n / 2 - (b[0] + b[2]) / 2, n / 2 - (b[1] + b[3]) / 2), words, fill=255, font=f)
    else:
        for poly, val in words: d.polygon([(x * n, y * n) for x, y in poly], fill=int(val * 255))
    a = np.asarray(im, float) / 255; from scipy.ndimage import map_coordinates; x = (X['x'] - cx) * (-1 if back else 1); u = (x / w + 0.5) * n; v = (0.5 - (X['y'] - cy) / w) * n; return map_coordinates(blur(a, 1.2), [v, u], order=1, cval=0) * ((X['z'] < X['B'].cz - 0.02) if back else (X['z'] > X['B'].cz)) * (X['side'] < 0.5)
star = lambda cx, cy, r, n=5, k=0.42: [(cx + (r if i % 2 == 0 else r * k) * np.sin(np.pi * i / n), cy - (r if i % 2 == 0 else r * k) * np.cos(np.pi * i / n)) for i in range(2 * n)]
SHIELD = [([(0.5, 0.02), (0.88, 0.14), (0.86, 0.56), (0.5, 0.98), (0.14, 0.56), (0.12, 0.14)], 1), ([(0.5, 0.10), (0.80, 0.20), (0.78, 0.53), (0.5, 0.86), (0.22, 0.53), (0.20, 0.20)], 0), (star(0.5, 0.45, 0.22, 8, 0.55), 1)]
_h = [(0.5 + 0.03 * 16 * np.sin(t) ** 3 * 1.0, 0.47 - 0.03 * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t))) for t in np.linspace(0, 2 * np.pi, 60)]; _p = [(-0.02, 0.44), (0.30, 0.44), (0.38, 0.30), (0.50, 0.66), (0.60, 0.36), (0.67, 0.44), (1.02, 0.44)]
HEART = [(_h, 1), ([(x, y - 0.035) for x, y in _p] + [(x, y + 0.045) for x, y in _p[::-1]], 0)]  # an invented sign: a heart with a pulse line
def clear(B, v, a2, far, hem, sl, cf=0.0075):
    """keeps the lower edge off the trousers and the cuffs off the wrist"""
    i, c, d = B.mesh.nearest(v); p = (B.V[T[i]] * c[:, :, None]).sum(1); u = v - p; n = (B.N[T[i]] * c[:, :, None]).sum(1); u = np.where(((u * n).sum(1) > 0)[:, None], u, n); u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-9; g = np.where((a2 < 0.05) & (v[:, 1] > B.crotch - 0.02), far * sm(B.waist + 0.10, B.waist - 0.02, v[:, 1]), np.where(a2 > sl - 0.06, cf, cf * 0.8 * (a2 > 0.1))); q = p + u * np.maximum(d, g)[:, None]; return np.where((g > d)[:, None], q, v)
def wrist(B, v, t, a2):
    """how much of the hand's turn the cloth takes: as much as the skin right under it"""
    i, c, _ = on_body(B, v); h = np.maximum(B.arm['_l'], B.arm['_r']) - sum(W[:NB, BI[k + q]] for k in ('upperarm', 'lowerarm') for q in ('_l', '_r')); w = (np.clip(h, 0, 1)[i] * c).sum(1) * (a2 > B.la + 0.04); a = adj(len(v), t)
    for _ in range(3): w = 0.5 * w + 0.5 * (a @ w)
    return w
def top(B, name, sleeve, hem, neck=0.068, loose=0.0, arm_loose=0.0, col=None, looks=None, tris=(1700, 480, 150), lay=6, wide=0.62, back=0.03, flare=0.1, long=None, cuff=0.0, rib=False, base=0.006, extra_neck=0.0, vee=None):
    """anything worn on the upper body. sleeve, hem: where it ends; loose: more room; col: collar; looks: {layer name: painter}"""
    sl = max(sleeve, 0.0); low_hem = max(hem, B.crotch + 0.045); f = top_field(B, sl if sl > 0.01 else 0.015, low_hem, (neck, 0), back, wide, vee); V = B.V; at = np.maximum(np.where(B.arm['_l'] > 0.4, B.arms(V, '_l')[0], -1), np.where(B.arm['_r'] > 0.4, B.arms(V, '_r')[0], -1)); body_ = np.clip((B.neck - 0.10 - V[:, 1]) / 0.35, 0, 1); cf = np.clip((sl - at) / 0.05, 0, 1) if cuff else 1
    long_ = sl > B.la + 0.6 * B.lf; prof = np.interp(at / max(sl, 0.12), [0, 0.35, 0.6, 0.86, 1], [0.3, 0.8, 0.8, 0.6, 0.6] if long_ else [0.2, 0.7, 0.9, 1, 1]); ease = base + (0.012 + loose) * body_ + (0.008 + arm_loose) * prof * (at > 0); v, t, (fd, a2) = sheet(B, f, ease, (f, at))
    if hem < low_hem - 0.01: v, t, (fd, a2) = skirt_rows(B, v, t, (fd, a2), hem, flare)
    t = one_way(v, t, B); gap = np.full(len(v), base + 0.002); under = np.clip((B.neck - 0.25 - v[:, 1]) / 0.2, 0, 1); sh = np.where(a2 > 0.02, 0.99, 1.0) + (0.05 + loose) * under * (v[:, 1] > B.crotch)
    if rib: sh = np.where((v[:, 1] < low_hem + 0.045) & (a2 < 0.05), 0.90, sh); sh = np.where((a2 > sl - 0.045), 0.86, sh)
    if cuff: sh = np.where(a2 > sl - 0.05, 0.90, sh)
    v = drape(v, t, B, gap, 150, sh, grav=6.0 if hem < low_hem else 2.0); i_, c_, d_ = B.mesh.nearest(v); sp_ = (B.V[T[i_]] * c_[:, :, None]).sum(1); cap_ = base + (0.004 + 0.6 * arm_loose) + np.interp(a2 / max(sl, 0.12), [0, 0.3, 0.6, 0.9, 1], [0.03, 0.010, 0.009, 0.007, 0.007] if long_ else [0.03, 0.012, 0.012, 0.012, 0.012]); k_ = np.where((a2 > 0.03) & (d_ > cap_), cap_ / np.maximum(d_, 1e-6), 1); v = sp_ + (v - sp_) * k_[:, None]; v = ironed(even(v, t, 16), t, 3); v = clear(B, v, a2, 0.0105 + base * 0.6, hem, sl, 0.0075 + (base - 0.006) * 0.9); v = settle(v, t, B); t = trim(v, t); isc = np.zeros(len(t), bool)
    if col: v, t, (fd, a2), isc = collar(B, v, t, (np.where(True, fd, fd), a2), col)
    w = weights_for(B, v, t, 6 if long is None and hem >= low_hem else 12); kw = sm(0.10, 0.17, a2)[:, None] if sl > 0.05 else 0 * a2[:, None]; el = sm(B.la - 0.05, B.la + 0.05, a2); hw_ = wrist(B, v, t, a2); wa = np.zeros_like(w); L_ = v[:, 0] > 0; [wa.__setitem__((on_, BI[b + q]), x[on_]) for q, on_ in (('_l', L_), ('_r', ~L_)) for b, x in (('upperarm', 1 - el), ('lowerarm', el * (1 - hw_)), ('hand', el * hw_))]; w = w * (1 - kw) + wa * kw; nl = B.neck - 0.13
    if col: # the collar goes with the chest and neck
        cv = np.unique(t[isc]); w[cv] = 0; w[cv, BI['spine_03']] = 0.75; w[cv, BI['neck_01']] = 0.25
    q = v[t].mean(1); ch = np.where(isc, 3, sheet_side(B, q)); hh = min(hem, low_hem); neckax = B.j['neck_01'][2] + 0.01
    if sl < 0.05: ch = np.where(isc, 3, 0)
    def cen(k, p):
        if k == 0: return torso_axis(B, p), (p[:, 1] - hh + 0.03) / (B.neck + 0.06 - hh)
        if k == 3: return az(p[:, 0], p[:, 2] - neckax), np.clip((np.hypot(p[:, 0], p[:, 2] - neckax) - 0.03) / 0.16, 0, 1)
        s = '_l' if k == 1 else '_r'; at_, ax = B.arms(p, s); d = p - ax; e = B.j['lowerarm' + s] - B.j['upperarm' + s]; e /= np.linalg.norm(e); up = np.array([0, 1, 0]) - e * e[1]; up /= np.linalg.norm(up); fw = np.cross(e, up) * (1 if k == 1 else -1); return az(d @ fw, -(d @ up)), 1 - (at_ + 0.09) / (sl + 0.11)
    uvc = charts(v, t, ch, cen, {0: (0, 0.36, 1, 1), 1: (0, 0.0, 1, 0.285), 2: (0, 0.0, 1, 0.285), 3: (0, 0.295, 1, 0.35)} if sl > 0.05 else {0: (0, 0.08, 1, 1), 3: (0, 0, 1, 0.07)}); i, c, _ = on_body(B, v); side = np.maximum((B.arm['_l'][i] * c).sum(1), (B.arm['_r'][i] * c).sum(1)); tc = np.zeros(len(v)); tc[np.unique(t[isc])] = 1 if col else 0
    ctx = dict(sl=sl, hem=hh, nl=nl, rib=rib, cuff=cuff, col=col); return dict(v=v, t=t, uvc=uvc, w=w, tris=tris, paintf={n: (lambda X, f_=f_: f_(X, ctx)) for n, f_ in (looks or {name: plain}).items()}, extra=dict(fd=fd, side=side, arm=a2, collar=tc, low=np.clip((B.crotch + 0.06 - v[:, 1]) / 0.05, 0, 1) if hem < low_hem else 0 * tc), hem=0.012 if hem >= low_hem else 0.035, deep=0.010, thick=0.0026, lay=lay, reach=0.16 if hem >= low_hem else 0.40)
def plain(X, c, k=1.0):
    """cloth with its seams and hems"""
    B = X['B']; d, y = X['fd'], X['y']; up = y > c['nl']; s = fabric(X, k); h = 0 * s; armh = np.abs(X['side'] - 0.5) * (X['arm'] < 0.12); s *= 1 - 0.10 * line(armh, 0.05); h -= 0.0008 * line(armh, 0.05); low_ = np.minimum(np.where(X['arm'] > 0.03, 9, np.abs(y - c['hem'])), np.where(X['arm'] > 0.05, np.abs(c['sl'] - X['arm']), 9)); s *= 1 - 0.11 * line(low_ - 0.02, 0.0012); h -= 0.0006 * line(low_ - 0.02, 0.0014); hin = 0 * s
    if not c['col']: r = sm(0.019, 0.017, d) * up; s *= (1 - 0.10 * line(d - 0.019, 0.0012) * up) * (1 + 0.02 * np.sin(az(X['x'], X['z'] - B.j['neck_01'][2]) * 900) * r); h += 0.0007 * r; hin = r
    if c['rib']: r = sm(0.046, 0.044, low_); a_ = np.where(X['arm'] > 0.05, X['y'] * 900 + X['z'] * 700, np.arctan2(X['x'], X['z'] - B.cz) * 150); s *= 1 + 0.05 * np.sin(a_) * r - 0.10 * line(low_ - 0.045, 0.002); h += 0.0006 * np.sin(a_) * r
    if c['cuff']: s *= 1 - 0.13 * line(np.where(X['arm'] > 0.05, c['sl'] - X['arm'], 9) - 0.055, 0.0013); h += 0.0006 * (np.where(X['arm'] > 0.05, c['sl'] - X['arm'], 9) < 0.055)
    X['trim'] = hin; return s, 0 * s, h
def stripes(X, c): s, m, h = plain(X, c); return s, sm(-0.15, 0.15, np.sin(X['y'] * 2 * np.pi / 0.055) - 0.25) * (X['side'] < 0.99) if True else m, h
def badge(X, c): s, m, h = plain(X, c); g = text(X, [(star(0.5, 0.5, 0.48, 8, 0.62), 1), (star(0.5, 0.5, 0.34, 8, 0.62), 0), ([(0.3, 0.46), (0.7, 0.46), (0.7, 0.54), (0.3, 0.54)], 1)], 0, X['B'].neck - 0.22, 0.19); return s, np.maximum(g, X['trim']), h
def ringer(X, c): s, m, h = plain(X, c); return s, np.maximum(X['trim'], sm(0.024, 0.022, np.where(X['arm'] > 0.05, c['sl'] - X['arm'], 9))), h
def number(n): return lambda X, c: (lambda s, m, h: (s, np.maximum.reduce([text(X, n, 0, X['B'].neck - 0.25, 0.20), text(X, n, 0, X['B'].neck - 0.27, 0.26, True), X['trim']]), h))(*plain(X, c))
def buttons(X, c, n=6, mask=0.0, half=0.0, pocket=True):
    """the front of a shirt: placket, buttons and a pocket"""
    s, m, h = plain(X, c); B = X['B']; fr = (X['z'] > B.cz) & (X['side'] < 0.5) & (X['collar'] < 0.5); x, y = X['x'], X['y']; lo = max(c['hem'], half); pl = fr & (y > lo); s *= 1 - pl * (0.13 * line(x - 0.015, 0.0012) + 0.10 * line(x + 0.013, 0.0010)); h += 0.0008 * (pl & (np.abs(x) < 0.014)); hi = B.neck - 0.075
    for i in range(n): yy = hi - 0.02 - i * (hi - lo - 0.05) / n; r = np.hypot(x, y - yy); s = np.where(pl & (r < 0.0055), 1.25 - 0.5 * line(r - 0.0045, 0.0009), s) ; h += 0.0012 * (pl & (r < 0.0052)); m = np.where(pl & (r < 0.0055), mask, m)
    if pocket: bx, by = x - 0.078, y - (B.neck - 0.225); q = np.minimum(0.045 - np.abs(bx), np.minimum(0.05 - by, by + 0.055 - np.abs(bx) * 0.2)); s *= 1 - fr * (0.13 * line(q - 0.003, 0.0012) + 0.10 * line(by - 0.036, 0.0011) * (q > 0)); h += 0.0005 * (fr & (q > 0))
    cs = X['collar'] > 0.5; s = np.where(cs, s * 1.0, s); return s, m, h
def checks(X, c): s, m, h = buttons(X, c, mask=0); a = sm(-0.2, 0.2, np.sin(X['y'] * 2 * np.pi / 0.046)); b_ = sm(-0.2, 0.2, np.sin(np.where(X['side'] > 0.5, X['z'], np.arctan2(X['x'], X['z'] - X['B'].cz) * 0.15) * 2 * np.pi / 0.046)); return s, np.clip((a + b_) * 0.42 + 0.0, 0, 1), h
def uniform(front=None, back=None, patch=True, stripe=False):
    """a work shirt with an invented badge, shoulder straps and words on the back"""
    def f(X, c):
        s, m, h = buttons(X, c, mask=0.8); B = X['B']; x, y = X['x'], X['y']; fr = (X['z'] > B.cz) & (X['side'] < 0.5); bx, by = -x - 0.078, y - (B.neck - 0.225); q = np.minimum(0.045 - np.abs(bx), np.minimum(0.05 - by, by + 0.055 - np.abs(bx) * 0.2)); s *= 1 - fr * (0.13 * line(q - 0.003, 0.0012) + 0.10 * line(by - 0.036, 0.0011) * (q > 0))
        if front: m = np.maximum(m, text(X, front, 0.078, B.neck - 0.150, 0.058))
        if back: m = np.maximum(m, text(X, back, 0, B.neck - 0.185, 0.26, True))
        if patch: a = X['arm']; m = np.maximum(m, 0.9 * (np.hypot(a - 0.095, X['z'] - B.sh[2] - 0.0) < 0.030) * (np.hypot(a - 0.095, X['z'] - B.sh[2]) > 0.018) * (np.abs(X['x']) > B.sh[0]))
        ep = (np.abs(X['z'] - B.sh[2] + 0.002) < 0.021) & (X['y'] > B.sh[1] + 0.015) & (np.abs(x) > 0.085); s *= 1 - 0.13 * line(np.abs(X['z'] - B.sh[2] + 0.002) - 0.021, 0.0014) * (X['y'] > B.sh[1] + 0.015) * (np.abs(x) > 0.085); h += 0.0010 * ep
        if stripe: r = sum(line(y - yy, 0.012) > 0.5 for yy in (B.waist + 0.06, B.waist + 0.15)) + 1.0 * (np.abs(X['arm'] - c['sl'] + 0.10) < 0.014) * (X['arm'] > 0.05); m = np.maximum(m, np.clip(r, 0, 1) * (X['collar'] < 0.5))
        return s, m, h
    return f
def camo(base):
    def f(X, c=None): s, m, h = base(X, c) if c is not None else base(X); n1, n2 = noise(X['S'], 11, 61, 3), noise(X['S'], 14, 62, 3); return s * np.where(n2 > 0.75, 0.62, 1), np.maximum(m * 0, sm(0.1, 0.25, n1)), h
    return f
def zipped(back=None, front=None, pockets=True, quilt=False, words=0.26):
    """jackets: a zip down the front, slanted pockets"""
    def f(X, c):
        s, m, h = plain(X, c); B = X['B']; x, y = X['x'], X['y']; fr = (X['z'] > B.cz) & (X['side'] < 0.5); z_ = fr & (np.abs(x) < 0.006); s *= 1 - fr * (0.25 * line(np.abs(x) - 0.007, 0.0013)); tooth = np.sin(y * 2 * np.pi / 0.006); s = np.where(z_ & (np.abs(x) < 0.003), 1.15 + 0.35 * np.sign(tooth), s); h += 0.0012 * (fr & (np.abs(x) < 0.013)); m = np.where(z_ & (np.abs(x) < 0.0035), 1, m)
        if pockets: d = (np.abs(x) - 0.105) + (y - B.waist - 0.01) * 0.35; q = fr & (np.abs(y - B.waist - 0.01) < 0.065); s *= 1 - q * 0.35 * line(d, 0.0022); h -= 0.001 * q * line(d, 0.004)
        if quilt: h += 0.0022 * np.abs(np.sin((y + 0.0) * np.pi / 0.065)) ** 0.6; s *= 1 - 0.12 * line(np.abs(np.sin(y * np.pi / 0.065)), 0.08)
        if back: m = np.maximum(m, text(X, back, 0, B.neck - 0.20, words, True))
        if front: m = np.maximum(m, text(X, front, 0.085, B.neck - 0.175, 0.065))
        return s, m, h
    return f
def knit(X, c): s, m, h = plain(X, c); a = np.where(X['arm'] > 0.05, X['arm'], X['y']); w_ = np.sin(a * 2 * np.pi / 0.0075); return s * (1 + 0.04 * w_), m, h + 0.0004 * w_
def hoodie(X, c): s, m, h = plain(X, c); B = X['B']; fr = (X['z'] > B.cz) & (X['side'] < 0.5); x, y = np.abs(X['x']), X['y'] - B.waist + 0.0; q = np.minimum(0.055 - np.abs(y), 0.125 - x - np.clip(y, 0, 1) * 0.9); s *= 1 - fr * 0.15 * line(q - 0.003, 0.0014); h += 0.0009 * (fr & (q > 0)); st = fr & (np.abs(x - 0.035 - 0.0) < 0.0028) & (X['y'] > B.neck - 0.21) & (X['y'] < B.neck - 0.07); m = np.maximum(m, st * 1.0); h += 0.0015 * st; return s, m, h
def kurta_(em=True):
    def f(X, c): s, m, h = buttons(X, c, 4, 1.0, X['B'].neck - 0.27, False); B = X['B']; fr = (X['z'] > B.cz) & (X['side'] < 0.5); x, y = X['x'], X['y']; e = fr & (np.abs(x) < 0.026) & (y > B.neck - 0.29); pat = 0.5 + 0.5 * np.sin(y * 2 * np.pi / 0.016) * np.cos(x * 2 * np.pi / 0.017); hemb = sm(0.030, 0.026, y - c['hem']) * sm(0.004, 0.007, y - c['hem']); cf = sm(0.030, 0.026, np.where(X['arm'] > 0.05, c['sl'] - X['arm'], 9)); g = np.sin(np.arctan2(x, X['z'] - B.cz) * 150) * 0.5 + 0.5; m = np.maximum.reduce([m, (e & (np.abs(x) > 0.016)) * pat, hemb * (0.35 + 0.65 * (g > 0.4)), cf * 0.9, (X['collar'] > 0.5) * 0.9]) if em else m; return s, m, h
    return f
def blazer_(X, c): s, m, h = plain(X, c); B = X['B']; fr = (X['z'] > B.cz) & (X['side'] < 0.5); x, y = X['x'], X['y']; v0 = B.waist + 0.10; op = fr & (y < v0); s *= 1 - op * 0.30 * line(x - 0.02, 0.0016); lp = np.where(y > v0, X['fd'], 9); s *= 1 - fr * 0.28 * line(lp - 0.052 + 0.02 * np.abs(np.sin((y - v0) * 9)), 0.0018) * (X['collar'] < 0.5); h += 0.0014 * (fr & (lp < 0.052) & (y > v0)); q = fr & (np.abs(y - B.waist + 0.035) < 0.008) & (np.abs(np.abs(x) - 0.10) < 0.055); s *= 1 - 0.2 * q; [None for _ in ()]; r = np.hypot(x - 0.012, y - v0 + 0.02); r2 = np.hypot(x - 0.012, y - v0 + 0.11); b_ = fr & ((r < 0.008) | (r2 < 0.008)); s = np.where(b_, 0.6, s); h += 0.0016 * b_; pk = fr & (np.abs(y - B.neck + 0.20) < 0.006) & (np.abs(x - 0.085) < 0.04); return s * (1 - 0.18 * pk), m, h
def tee(B): return top(B, 'tee', 0.62 * B.la, B.hip + 0.005, looks={'tee': plain, 'tee_stripe': stripes, 'tee_badge': badge, 'tee_ringer': ringer, 'tee_sport': number('7')})
LONG = lambda B: B.la + B.lf - 0.012
def trousers(B, end=0.02, ease0=0.006, ease1=0.012, flare=0.0, high=0.045, kind='jeans', shr=1.0):
    V = B.raw; y = V[:, 1]; f = np.minimum(y - (B.ank + end if end < 0.3 else end), B.waist + high - 0.06 - y); f = np.where((B.arm['_l'] + B.arm['_r'] > 0.3) | (np.abs(V[:, 0]) > 0.30), -1, f); at = np.clip((B.hip - V[:, 1]) / (B.hip - B.ank), 0, 1); ease = ease0 + ease1 * np.clip(at * 2.2, 0, 1) + flare * np.clip((at - 0.35) / 0.6, 0, 1) + 0.004 * line(V[:, 1] - B.crotch, 0.05); v, t, (fd, a2) = sheet(B, f, ease, (f, at)); sh = 1 + 0.012 * np.clip(a2 * 2, 0, 1) - 0.02 * sm(B.hip + 0.05, B.waist, v[:, 1]); pin = np.where(v[:, 1] > B.waist + high - 0.075)[0]; v = even(drape(v, t, B, np.full(len(v), 0.006), 150, sh * shr, pin), t); v = settle(ironed(v, t, 4), t, B); t = trim(v, t); w = weights_for(B, v, t, 5); c = v[t].mean(1); ch = np.where(c[:, 1] > B.crotch - 0.005, 0, np.where(c[:, 0] > 0, 1, 2)); top = B.waist + high - 0.055
    def cen(k, p):
        if k == 0: return az(p[:, 0], (p[:, 2] - B.cz) * 1.2), (p[:, 1] - B.crotch + 0.045) / (top + 0.050 - B.crotch)
        q = '_l' if k == 1 else '_r'; s, ax = B.legs(p, q); d = p - ax; return az(d[:, 0] * (1 if k == 1 else -1), d[:, 2]), (p[:, 1] - B.ank + 0.03) / (B.crotch + 0.045 - B.ank + 0.03)
    uvc = charts(v, t, ch, cen, {0: (0, 0.66, 1, 1), 1: (0, 0, 1, 0.65), 2: (0, 0, 1, 0.65)})
    def paint_(X):
        x, y, z, d = X['x'], X['y'], X['z'], X['fd']; X['hb'] = X['h'] * (1 - np.exp(-(((y - B.crotch) / 0.022) ** 2))); ax = np.abs(x); front = z > B.cz; s = fabric(X, 1.6 if kind == 'jeans' else 1.0); belt = sm(top - 0.040, top - 0.038, y); h = 0.0012 * belt; legax = np.interp(y, [B.ank, B.knee, B.hip], [abs(B.j['foot_l'][0]), abs(B.j['calf_l'][0]), abs(B.j['thigh_l'][0])]); out_ = np.where(y > B.crotch, 9, np.abs(np.arctan2(ax - legax, z - B.cz + 0.02) - 1.45)); seam_ = line(out_, 0.02) + np.where(y > B.crotch, line(np.arctan2(ax, z - B.cz) - 1.5, 0.012), 0); fly = np.where(front & (y > B.crotch + 0.03) & (y < top - 0.038), 1, 0); s *= 1 - 0.14 * line(y - top + 0.039, 0.0014) - 0.10 * seam_ - 0.14 * line(d - 0.017, 0.0012) * (y < B.knee); s *= 1 - 0.13 * fly * (line(x, 0.0014) + line(np.abs(x - 0.028) , 0.0011) * (y > B.crotch + 0.06)); h -= 0.0008 * (seam_ + fly * line(x, 0.002))
        pk = np.where(front & (y < top - 0.038) & (y > top - 0.16), line((ax - 0.075) - (top - 0.038 - y) * 0.62, 0.0014), 0) * (ax < 0.15); s *= 1 - 0.16 * pk; h -= 0.0008 * pk; b = (~front) & (y < top - 0.075) & (y > top - 0.21) & (ax > 0.035) & (ax < 0.125); bd = np.minimum.reduce([ax - 0.035, 0.125 - ax, top - 0.075 - y, y - (top - 0.21) - np.abs(ax - 0.08) * 0.35]); s *= 1 - 0.13 * b * line(bd - 0.004, 0.0013); h += 0.0006 * (b & (bd > 0)); m = 0 * s
        loop_ = belt * sum(line(np.arctan2(ax, z - B.cz) - q, 0.035) for q in (0.55, 1.7, 2.7)); h += 0.0012 * loop_; s *= 1 + 0.05 * loop_
        if kind == 'jeans': worn = 0.34 * line(y - (B.knee + 0.17), 0.13) * line(ax - legax - 0.005, 0.045) * front + 0.20 * line(y - (B.knee + 0.01), 0.05) * line(ax - legax, 0.05) * front + 0.12 * (~front) * line(y - B.hip - 0.0, 0.07) * line(ax - 0.085, 0.05); tw = np.sin((np.where(y > B.crotch, x, ax) * 0.8 + y) * 3400) * 0.018; s = s * (1 + tw); m = np.clip(worn * (1 + 0.25 * noise(X['S'], 60, 44, 3)) + 1.6 * np.clip(X['h'], 0, 0.004) / 0.004 * 0.05, 0, 0.8)
        if kind == 'track': m = np.where((y < B.crotch) | True, sm(0.22, 0.20, np.abs(np.where(y > B.crotch, np.arctan2(ax, z - B.cz) - 1.5, np.arctan2(ax - legax, z - B.cz + 0.02) - 1.45))), 0)
        if kind == 'chino': cr = front * line(ax - legax, 0.0022) * (y < B.crotch + 0.03); h += 0.0014 * cr; s *= 1 + 0.03 * cr
        return s, m, h
    return dict(v=v, t=t, uvc=uvc, w=w, tris=(1700, 480, 160), paintf=paint_, extra=dict(fd=fd), hem=0.012, lay=5)
def shoe(B, kind='sneaker'):
    """built in slices from heel to toe around the bare foot, on a flat sole"""
    vs, ts, us, ws, m = [], [], [], [], 0; hi = dict(sneaker=0.075, boot=0.20, formal=0.062, sandal=0.02)[kind]; sole = dict(sneaker=0.024, boot=0.028, formal=0.016, sandal=0.018)[kind]; drop = 0.0; L_ = low(B.g)
    for side, q in ((1, '_l'), (-1, '_r')):
        ft = (sum(W[:NB, BI[b + q]] for b in ('foot', 'ball')) > 0.5); P = B.V[ft]; c = P.mean(0); d = B.j['ball' + q] - B.j['foot' + q]; d[1] = 0; d /= np.linalg.norm(d); r = np.array([d[2], 0, -d[0]]); a, b, h = (P - c) @ d, (P - c) @ r, P[:, 1]; a0, a1 = a.min() - 0.008, a.max() + (0.016 if kind != 'sandal' else 0.006); n = 22; K = 24; rings = []; an = (B.j['foot' + q] - c) @ d
        for i in range(n):
            f = i / (n - 1); f = 0.5 - 0.5 * np.cos(np.pi * f); s = a0 + (a1 - a0) * f; near = np.abs(a - s) < 0.014; near = near if near.sum() > 6 else np.abs(a - s) < 0.03; bl, br = b[near].min(), b[near].max(); mid = (bl + br) / 2; half = (br - bl) / 2 + (0.006 if kind != 'formal' else 0.004); top = h[near].max(); round_ = np.sqrt(max(0, 1 - max(0, 0.97 * (f - 0.78) / 0.22) ** 2.7)) if f > 0.78 else np.sqrt(max(0, 1 - max(0, 0.975 * (0.13 - f) / 0.13) ** 2.2)) if f < 0.13 else 1; half = np.interp(f, [0, 0.2, 0.45, 0.68, 0.85, 1], [0.031, 0.034, 0.038, 0.047, 0.043, 0.038] if kind != 'formal' else [0.029, 0.031, 0.035, 0.043, 0.037, 0.030]) * (1.06 if B.g == 'm' else 0.96) * (1.08 if kind == 'boot' else 1) * 0.75 + 0.25 * half; half *= round_; rings.append((s, mid, half, min(top, 0.30), f, round_))
        fs = np.array([x[4] for x in rings]); ms = np.array([x[1] for x in rings]); ok_ = (fs > 0.08) & (fs < 0.86); pm = np.polyfit(fs[ok_], ms[ok_], 2); rings = [(x[0], np.polyval(pm, x[4]), *x[2:]) for x in rings]; g = []
        for s, mid, half, top, f, rd in rings:
            ck = sole; hgt = max(np.interp(f, [0, 0.12, 0.40, 0.55, 0.75, 0.92, 1], [hi, hi, hi, 0.070, 0.052, 0.044, 0.040]) if kind != 'boot' else np.interp(f, [0, 0.12, 0.40, 0.55, 0.75, 0.92, 1], [0.10, 0.10, 0.10, 0.084, 0.062, 0.052, 0.046]), 0.02) * np.sqrt(max(0, 1 - max(0, 0.985 * (f - 0.84) / 0.16) ** 2.4)) + ck; ring = []
            for k in range(K):
                th = 2 * np.pi * k / K - np.pi / 2; x, y = np.cos(th), np.sin(th); e = 0.62; X = np.sign(x) * abs(x) ** e * half; Y = (np.sign(y) * abs(y) ** e * 0.5 + 0.5); X *= 1 - 0.28 * max(0, Y - 0.35) ** 1.3 * (1.35 if f > 0.45 else 0.7); ring.append(c + d * s + r * (mid + X) + np.array([0, -c[1] + ck * 0.55 + Y * (hgt - ck * 0.55), 0]))
            g.append(ring)
        g = np.array(g); uvr = np.stack(np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, K + 1), indexing='ij'), 2)
        idx = lambda i, k: m + i * K + k % K; F, U = [], []
        opn = lambda i, k: kind != 'sandal' and rings[i][4] < 0.40 and rings[i + 1][4] < 0.44 and rings[i][4] > 0.09 and abs(((k + 0.5) / K) - 0.5) < 0.13
        for i in range(n - 1):
            for k in range(K):
                if opn(i, k) or (kind == 'sandal' and not (6 <= 0)): 
                    if opn(i, k): continue
                a_, b_, c_, d_ = idx(i, k), idx(i + 1, k), idx(i + 1, k + 1), idx(i, k + 1); uu = [uvr[i, k], uvr[i + 1, k], uvr[i + 1, k + 1], uvr[i, k + 1]]; o = [(a_, b_, c_), (a_, c_, d_)]; w_ = [(uu[0], uu[1], uu[2]), (uu[0], uu[2], uu[3])]
                o = [x[::-1] for x in o]; w_ = [x[::-1] for x in w_]
                F += o; U += w_
        vv = g.reshape(-1, 3); n0 = len(vv) + 2; vv = np.concatenate([vv, [g[0].mean(0), g[-1].mean(0)]])
        for i, tip_ in ((0, n * K), (n - 1, n * K + 1)):
            for k in range(K):
                o = (idx(i, k), idx(i, k + 1), m + tip_); w_ = (uvr[i, k], uvr[i, k + 1], [uvr[i, k][0], (k + 0.5) / K]); flip = i != 0; F.append(o[::-1] if not flip else o); U.append(w_[::-1] if not flip else w_)
        vs.append(vv); ts.append(np.array(F)); us.append(np.array(U)); m += n0
        # the collar round the ankle
        if kind != 'sandal':
            R = [r_ for r_ in loops(np.array(F) - (m - n0)) if len(r_) > 10]
            R = max(R, key=len) if R else None
            if R is not None:
                p = vv[R]; ctr = p.mean(0); up = np.array([0, 1.0, 0]); shaft = [(0.006, 0.0)] if kind != 'boot' else [(0.035, 0.0), (0.075, 0.004), (0.115, 0.008), (0.12, 0.002)]; prev = R + (m - n0); ring0 = p
                for z_, o_ in shaft + [(shaft[-1][0] - 0.002, -0.006), (shaft[-1][0] - 0.02, -0.008)]:
                    dirn = p - ctr; dirn[:, 1] = 0; ln = np.linalg.norm(dirn, axis=1, keepdims=True); dirn /= ln + 1e-9
                    if kind == 'boot': lv = c[1] * 0 + 0.10 + z_ + sole; ax_ = B.along(np.array([[0, lv, 0]]), [B.j['foot' + q], B.j['calf' + q]])[1][0]; tt_ = np.clip((lv - B.j['foot' + q][1]) / (B.j['calf' + q][1] - B.j['foot' + q][1]), 0, 1); cc = B.j['foot' + q] + (B.j['calf' + q] - B.j['foot' + q]) * tt_; ang = np.arctan2(dirn[:, 0], dirn[:, 2]); base = np.stack([cc[0] + np.sin(ang) * (0.053 + o_), np.full(len(p), lv), cc[2] - 0.004 + np.cos(ang) * (0.063 + o_)], 1); mixk = np.clip(z_ / 0.05, 0.35, 1); nr = base * mixk + (p + dirn * o_ + up * z_) * (1 - mixk)
                    else: nr = p + dirn * o_ + up * z_
                    k_ = len(R); i_ = np.arange(k_); j_ = (i_ + 1) % k_; new = m + i_; vs.append(nr); f1 = np.stack([prev[j_], prev[i_], new[i_]], 1); f2 = np.stack([prev[j_], new[i_], new[j_]], 1); uh = 0.02 + 0.30 * i_ / k_; uv1 = lambda q_, hh_: np.stack([uh[q_] if True else 0, np.full(k_, hh_)], 1); H0, H1 = 0.40 + 0.0 * z_, 0.40
                    ts.append(np.concatenate([f1, f2])); pp = np.stack([np.linspace(0, 0.42, k_ + 1)[i_], np.linspace(0, 0.42, k_ + 1)[i_ + 1]], 1); ha, hb = 0.5 - 0.02, 0.5 + 0.02; us.append(np.concatenate([np.stack([np.stack([pp[:, 1], np.full(k_, ha)], 1), np.stack([pp[:, 0], np.full(k_, ha)], 1), np.stack([pp[:, 0], np.full(k_, hb)], 1)], 1), np.stack([np.stack([pp[:, 1], np.full(k_, ha)], 1), np.stack([pp[:, 0], np.full(k_, hb)], 1), np.stack([pp[:, 1], np.full(k_, hb)], 1)], 1)])); prev = new; m += k_
    v, t, uvc = np.concatenate(vs), np.concatenate(ts), np.concatenate(us); n = geo.normals(v, t); w = weights_for(B, v, t, 3); foot_ = lambda q: [BI['foot' + q], BI['ball' + q], BI['calf' + q]]
    for q, s in (('_l', 1), ('_r', -1)): on = v[:, 0] * s > 0; keep = np.zeros(len(NAMES)); keep[foot_(q)] = 1; w[on] *= keep; bad = on & (w.sum(1) < 1e-4); w[bad, BI['foot' + q]] = 1
    w /= w.sum(1, keepdims=True); uvc = uvc * [0.98, 0.98] + 0.01
    def paint_(X):
        S = X['S']; g_ = (np.arange(S) + 0.5) / S; U, V_ = np.meshgrid(g_, g_); f = (U - 0.01) / 0.98; k = (V_ - 0.01) / 0.98; up_ = np.minimum(k, 1 - k) * 2; y = X['y']; so = sm(sole + 0.006, sole + 0.004, y); s = 1 + 0.02 * noise(S, 300, 51, 2); h = 0 * s; m_ = so * 1.0; s *= 1 - 0.35 * line(y - sole - 0.0055, 0.0012); h -= 0.0012 * line(y - sole - 0.0055, 0.002)
        if kind == 'sneaker':
            lace = (f > 0.44) & (f < 0.70) & (up_ > 0.86); r_ = np.sin(f * 2 * np.pi * 26); s *= 1 - 0.25 * (lace & (r_ < -0.2)); m_ = np.maximum(m_, 1.0 * (lace & (r_ > 0.1))); h += 0.0016 * (lace & (r_ > 0.0)); toe = sm(0.80, 0.805, f); s *= 1 - 0.15 * line(f - 0.80, 0.003) - 0.15 * line(up_ - 0.80, 0.008) * (f > 0.42) * (f < 0.72) - 0.12 * line(f - 0.20, 0.003); st = (np.abs((f - 0.36) - (up_ - 0.45) * 0.22) < 0.014) | (np.abs((f - 0.41) - (up_ - 0.45) * 0.22) < 0.014); m_ = np.maximum(m_, 0.9 * (st & (up_ > 0.30) & (up_ < 0.78))); s *= 1 - 0.05 * toe
        if kind in ('formal', 'boot'):
            cap = line(f - 0.80, 0.003) + line(up_ - 0.82, 0.007) * (f > 0.42) * (f < 0.70); lace = (f > 0.45) & (f < 0.66) & (up_ > 0.88); r_ = np.sin(f * 2 * np.pi * 26); s *= 1 - 0.25 * cap; h -= 0.0007 * cap; s *= 1 - 0.4 * (lace & (r_ > 0.2)); h += 0.0012 * (lace & (r_ > 0.2)); m_ = so
        return s, m_, h
    hf = lambda hide, p, L: hide | (((L['v'][:, 1] < B.ank + (0.0 if kind != 'boot' else 0.16)) & (L['v'][:, 1] < 0.232)) if kind != 'sandal' else False)
    return dict(v=v, t=t, uvc=uvc, w=w, tris=(1500, 420, 120), paintf=paint_, deep=0, hem=0.0, hidef=hf, lay=3 if kind != 'boot' else 7, fold=0, normals=n)
def skirt(B, hem, flare=0.25, high=0.055, look=None, name='skirt', gather=0.0):
    V = B.raw; y = V[:, 1]; f = np.minimum(y - (B.crotch + 0.045), B.waist + high - y); f = np.where(B.arm['_l'] + B.arm['_r'] > 0.3, -1, f); v, t, (fd,) = sheet(B, f, np.full(NB, 0.006), (f,)); v, t, (fd,) = skirt_rows(B, v, t, (fd,), hem, flare); t = one_way(v, t, B); topy = B.waist + high; a = np.arctan2(v[:, 0], v[:, 2] - B.cz); dn = np.clip((topy - 0.10 - v[:, 1]) / 0.3, 0, 1)
    if gather: r = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); v = v + r * (gather * dn * (0.5 + 0.5 * np.sin(a * 22)))[:, None]
    pin = np.where(v[:, 1] > topy - 0.05)[0]; v = even(drape(v, t, B, np.full(len(v), 0.008), 170, 0.97 - 0.0 * dn, pin, grav=9.0), t); w = weights_for(B, v, t, 14); uvc = charts(v, t, np.zeros(len(t), int), lambda k, p: (az(p[:, 0], (p[:, 2] - B.cz)), (p[:, 1] - hem + 0.03) / (topy + 0.02 - hem + 0.03)), {0: (0, 0, 1, 1)}); ctx = dict(hem=hem, top=topy); return dict(v=v, t=t, uvc=uvc, w=w, tris=(1700, 480, 150), paintf={n: (lambda X, f_=f_: f_(X, ctx)) for n, f_ in (look or {name: skirt_plain}).items()}, extra=dict(fd=fd), hem=0.05, reach=0.45, lay=5)
def skirt_plain(X, c): s = fabric(X); y = X['y']; b_ = y > c['top'] - 0.035; s *= 1 - 0.14 * line(y - c['top'] + 0.035, 0.0015) - 0.11 * line(y - c['hem'] - 0.02, 0.0013); return s, 0 * s, 0.001 * b_
def border(X, c): s, m, h = skirt_plain(X, c); d = X['y'] - c['hem']; a = np.arctan2(X['x'], X['z'] - X['B'].cz); p = 0.5 + 0.5 * np.sin(a * 90); m = sm(0.062, 0.058, d) * sm(0.004, 0.007, d) * np.where(np.abs(d - 0.033) < 0.016, (p > 0.45) * 0.9 + 0.1, 1); spot = (np.hypot(((a * 14) % 1) - 0.5, ((X['y'] * 16) % 1) - 0.5) < 0.11) & (d > 0.07); return s, np.maximum(m, spot * 0.85), h
def pajama(B): return trousers(B, 0.0, 0.010, 0.030, 0.0, 0.045, 'plain')
def hivis(X, c): s, m, h = plain(X, c); B = X['B']; y, x = X['y'], X['x']; r = (np.abs(y - B.waist - 0.03) < 0.022) | (np.abs(y - B.waist - 0.13) < 0.022) & (np.abs(x) < 9) | ((np.abs(np.abs(x) - 0.085) < 0.018) & (y > B.waist + 0.13)); fr = (X['z'] > B.cz) & (np.abs(x) < 0.005); return s * (1 - 0.2 * fr), 1.0 * r, h
def army_trousers(B): o = trousers(B, 0.016, 0.010, 0.022, kind='plain'); f = o['paintf']; o['paintf'] = {'army_trousers': camo(lambda X: f(X)), 'cargo': f}; return o
WEAR = {
    'tee': tee, 'tank': lambda B: top(B, 'tank', 0.0, B.hip + 0.01, 0.10, wide=0.80, back=0.06), 'polo': lambda B: top(B, 'polo', 0.62 * B.la, B.hip, 0.055, col='shirt', looks={'polo': lambda X, c: buttons(X, c, 2, 0.0, X['B'].neck - 0.21, False)}),
    'shirt': lambda B: top(B, 'shirt', LONG(B), B.hip - 0.02, 0.05, 0.006, 0.006, 'shirt', {'shirt': buttons, 'shirt_check': checks}, cuff=1, tris=(2100, 560, 170)), 'shortshirt': lambda B: top(B, 'shortshirt', 0.72 * B.la, B.hip - 0.01, 0.05, 0.006, 0.01, 'shirt', {'shortshirt': buttons, 'shortshirt_check': checks, 'police_shirt': uniform(SHIELD, 'POLICE'), 'medic_shirt': uniform(HEART, 'MEDIC', stripe=False), 'guard_shirt': uniform(SHIELD, None), 'army_shirt': camo(uniform(None, None, False))}),
    'sweater': lambda B: top(B, 'sweater', LONG(B), B.hip - 0.01, 0.055, 0.010, 0.010, None, {'sweater': knit}, rib=True, base=0.009), 'hoodie': lambda B: top(B, 'hoodie', LONG(B), B.hip - 0.02, 0.06, 0.012, 0.008, 'hood', {'hoodie': hoodie}, rib=True, base=0.010, tris=(2200, 560, 170)),
    'kurta': lambda B: top(B, 'kurta', LONG(B), B.knee + 0.02, 0.05, 0.008, 0.010, 'band', {'kurta': kurta_()}, flare=0.12, tris=(2300, 600, 180)), 'kurti': lambda B: top(B, 'kurti', B.la + 0.45 * B.lf, B.knee + 0.10, 0.085, 0.004, 0.006, None, {'kurti': kurta_()}, flare=0.16, tris=(2200, 600, 180)), 'blouse': lambda B: top(B, 'blouse', 0.55 * B.la, B.waist + 0.035, 0.09, 0.0, 0.0),
    'jacket': lambda B: top(B, 'jacket', LONG(B) + 0.01, B.hip - 0.015, 0.05, 0.018, 0.010, 'high', {'jacket': zipped(), 'jacket_crew': zipped([(star(0.5, 0.5, 0.48, 4, 0.40), 1), (star(0.5, 0.5, 0.26, 4, 0.40), 0)], words=0.24), 'fbi_jacket': zipped('FBI', SHIELD), 'puffer': zipped(quilt=True)}, rib=True, base=0.015, lay=8, tris=(2300, 600, 180)),
    'blazer': lambda B: top(B, 'blazer', LONG(B), B.hip - 0.05, 0.03, 0.008, 0.004, 'lapel', {'blazer': blazer_}, base=0.015, lay=8, wide=0.62, vee=B.waist + 0.085, tris=(2300, 600, 180)), 'coat': lambda B: top(B, 'coat', LONG(B) + 0.01, B.knee + 0.16, 0.05, 0.016, 0.010, 'high', {'fire_coat': uniform(SHIELD, 'FIRE', stripe=True), 'coat': zipped()}, base=0.015, lay=8, flare=0.10, tris=(2400, 640, 190)), 'vest': lambda B: top(B, 'vest', 0.0, B.hip, 0.17, 0.014, 0.0, None, {'hi_vis': hivis}, base=0.022, lay=8, wide=0.70),
    'jeans': lambda B: trousers(B, 0.016), 'chinos': lambda B: trousers(B, 0.016, 0.007, 0.014, kind='chino'), 'track': lambda B: trousers(B, 0.014, 0.009, 0.020, kind='track'), 'shorts': lambda B: trousers(B, B.knee + 0.03, 0.009, 0.022, kind='chino'), 'pajama': pajama, 'army_trousers': army_trousers, 'skirt': lambda B: skirt(B, B.knee + 0.05, 0.20), 'longskirt': lambda B: skirt(B, B.ank - 0.01, 0.20, look={'longskirt': border, 'longskirt_plain': skirt_plain}, gather=0.02),
    'sneakers': lambda B: shoe(B), 'boots': lambda B: shoe(B, 'boot'), 'formals': lambda B: shoe(B, 'formal')}
if __name__ == '__main__':
    names = sys.argv[1:] or list(WEAR); bodies = {g: Body(g) for g in 'mf'}
    for n in names: write(n, {g: finish(n, bodies[g], **WEAR[n](bodies[g])) for g in 'mf'})
