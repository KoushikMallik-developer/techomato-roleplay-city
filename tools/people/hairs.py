"""Real hair: the hair of the first people of the game (Microsoft Rocketbox, MIT), taken off their heads so that anybody can wear it, in any colour."""
import sys, numpy as np, geo
from photo import *
from raw import Raw
from faces import Head, skin_of, K
from paint import save, blur
STYLE = {  # name: whose hair, and how much of the shell and of the loose strands is kept at each level of detail
    'crop': 'citizen_m5', 'sidepart': 'gov_m', 'quiff': 'citizen_m6', 'messy': 'citizen_m7', 'fringe': 'medic_m', 'afro': 'citizen_m1', 'slick': 'citizen_m2',
    'bob': 'citizen_f1', 'bun': 'citizen_f2', 'long': 'citizen_f3', 'topknot': 'citizen_f4', 'ponytail': 'citizen_f5', 'wavy': 'citizen_f10', 'curly': 'citizen_f8', 'bangs': 'citizen_f9', 'short': 'citizen_f6', 'pulled': 'medic_f'}
HATS = {'Police_Male_01', 'Male_Adult_17', 'Male_Adult_15', 'Delivery_Male_01', 'Female_Adult_06', 'Male_Adult_18', 'Sports_Male_03'}  # what these wear on their heads is not hair
def where_hair(h, p, S=512):
    """how surely every pixel of a head's picture is hair: by its colour, and by where on the head it lies"""
    col = lin(h.pic['col'][..., :3]); S = col.shape[0]; uv = p['uv']; t = p['t']; who, bc = geo.raster(np.stack([uv[t][..., 0], uv[t][..., 1]], -1).reshape(-1, 2), np.arange(len(t) * 3).reshape(-1, 3), S); P = (p['v'][t[np.maximum(who, 0)]] * bc.reshape(S, S, 3, 1)).sum(2); e = np.mean([q.mean(0) for q in h.eyes], 0); Q_ = P - e
    lg = lambda c: (lambda s: np.concatenate([0.55 * np.log(s + 0.004), 2.2 * np.log((c[..., :2] + 0.002) / (c[..., 2:] + 0.002))], -1))(c.sum(-1, keepdims=True)); sk = skin_of(h); g = (np.arange(S) + 0.5) / S; U, V_ = np.meshgrid(g, g); seed = (V_ > 0.05) & (V_ < 0.15) & (np.abs(np.abs(U - 0.5) - 0.27) < 0.08) & (who >= 0); hc = np.median(col[seed], 0); ds = np.linalg.norm(lg(col) - lg(sk[None]), axis=-1); dh = np.linalg.norm(lg(col) - lg(hc[None]), axis=-1); pr = ds / (ds + dh + 1e-6)
    x, y, z = np.abs(Q_[..., 0]), Q_[..., 1], Q_[..., 2]; back = np.clip((-0.045 - z) / 0.02, 0, 1); ok = np.clip((y - 0.018 + 0.9 * np.clip(x - 0.045, 0, 1)) / 0.012, 0, 1); ok = np.maximum(ok, back * np.clip((y + 0.13) / 0.02, 0, 1)); sure = np.clip((y - 0.075) / 0.02, 0, 1) * np.clip((-z + 0.02) / 0.03, 0, 1); q = np.maximum(np.clip((blur(pr, 1.1) - 0.44) / 0.24, 0, 1) * ok, sure); q = geo.grow(q[..., None], np.where(who >= 0, 0, -1))[..., 0]; return q, pr
def strip(name, src, B):
    h = Head(src); part = h.P.part('head'); e = np.mean([q.mean(0) for q in h.eyes], 0); eye = K[B.g]['eye']; to = lambda v: (v - e) * 1.02 + [0, eye[1], eye[2] + 0.0085]; q, pr = where_hair(h, part); S_ = q.shape[0]; at = lambda uv: q[np.clip((uv[..., 1] * S_).astype(int), 0, S_ - 1), np.clip((uv[..., 0] * S_).astype(int), 0, S_ - 1)]
    c = islands(part); t = part['t']; main = np.isin(c, np.unique(c[np.isin(t, h.t).all(1)])) & np.isin(t, np.unique(h.t)).all(1); mids = part['uv'][t].mean(1); near = np.max([at(part['uv'][t][:, i]) for i in range(3)] + [at(mids)], 0); keep = main & (near > 0.3)
    noth = (part['eye'][t].max((1, 2)) > 0.5) | ((part['uv'][t].mean(1)[:, 0] < 0.2) & (part['uv'][t].mean(1)[:, 1] > 0.62) & (np.abs((part['v'][t].mean(1) - e)[:, 0]) < 0.05) & ((part['v'][t].mean(1) - e)[:, 2] > -0.09)); keep &= ~(noth & ~main)
    # tails and knots: other pieces of the same picture that hang behind the head
    raw = lambda uv: pr[np.clip((uv[..., 1] * S_).astype(int), 0, S_ - 1), np.clip((uv[..., 0] * S_).astype(int), 0, S_ - 1)]
    for i in np.unique(c[~main]): m = c == i; vv = part['v'][t[m]].reshape(-1, 3) - e; keep |= m & (m.sum() > 20) & (raw(part['uv'][t[m]].mean(1)).mean() > 0.5) & ~((np.abs(vv[:, 0]).max() < 0.048) & (vv[:, 2].min() > -0.055))
    if h.P.avatar not in HATS: keep |= ~main & ~noth & (np.abs((part['v'][t].mean(1) - e)[:, 2] + 0.09) < 0.2)
    keep &= ~(noth & ~main); pcs = [(part, keep, 0)]; op = [p for p in h.P.parts if p['mat'].endswith('opacity')]
    if op: p = op[0]; co = islands(p); cen = p['v'][p['t']].mean(1) - e; k2 = np.ones(len(p['t']), bool); [k2.__setitem__(co == i, False) for i in np.unique(co) if (lambda z: np.abs(z[:, 1]).max() < 0.03 and z[:, 2].min() > -0.035 and np.ptp(z[:, 0]) < 0.05)(cen[co == i])]; pcs.append((p, k2, 1000))
    V, T_, U, I, W_, N_, m = [], [], [], [], [], [], 0
    for p, k, o in pcs:
        tt = p['t'][k]; used = np.unique(tt); re = np.full(len(p['v']), -1); re[used] = np.arange(len(used)); V.append(to(p['v'][used])); N_.append(p['n'][used]); W_.append(p['w'][used]); T_.append(re[tt] + m); U.append(p['uv'][tt]); I.append(islands(p)[k] + o); m += len(used)
    # beads, buttons and a dark line across the forehead are not hair
    V, T_, U, I = np.concatenate(V), np.concatenate(T_), np.concatenate(U), np.concatenate(I); mid = V[T_].mean(1); ok = ~((name == 'Female_Party_01') & (I < 1000) & (np.abs(mid[:, 0]) < 0.05) & (mid[:, 1] < eye[1] + 0.052) & (mid[:, 2] > eye[2] - 0.012))
    for i in np.unique(I[I < 1000]): pp = V[np.unique(T_[I == i])]; ok[I == i] &= not (np.ptp(pp, 0).max() < 0.03 and pp[:, 1].mean() < eye[1] - 0.12)
    T_, U, I = T_[ok], U[ok], I[ok]
    return h, dict(v=V, n=np.concatenate(N_), t=T_, w=np.concatenate(W_), uv=U, isl=I, face=int(np.bincount(c[main]).argmax())), q, op[0]['mat'] if op else None
def pts_bare(q, G, v, t, S0):
    """places on the shell where no hair is drawn, and its open edge"""
    from tailor import rim
    k = G['isl'] < 1000; q3 = np.random.default_rng(4).dirichlet([1, 1, 1], 14); p = np.einsum('kc,tcd->tkd', q3, v[t[k]]).reshape(-1, 3); u = np.einsum('kc,tcd->tkd', q3, G['uv'][k]).reshape(-1, 2); h = q[np.clip((u[:, 1] * S0).astype(int), 0, S0 - 1), np.clip((u[:, 0] * S0).astype(int), 0, S0 - 1)]; w = np.unique(np.round(v * 2e4).astype(int), axis=0, return_inverse=True)[1].ravel(); f = np.zeros(w.max() + 1, int); f[w] = np.arange(len(v)); return np.concatenate([p[h < 0.4], v[f[np.unique(rim(w[t[k]]))]]])
def build(name, both=True):
    """hair_<name>: the whole head of hair, for anybody; own_<name>: only the loose parts, for the head it grew on, which keeps the rest painted"""
    r = {}; mine = {}; S = 1024; sex = 'f' if 'female' in Raw(STYLE.get(name, name)).avatar.lower() else 'm'
    for g in 'mf':
        B = Body(g); h, G, q, om = strip(name, STYLE.get(name, name), B); v, t = G['v'], G['t']; shell = G['isl'] < 1000; sv = np.unique(t[shell]); i, c, _ = B.mesh.nearest(v); base = (B.V[T[i]] * c[:, :, None]).sum(1); bn = (B.N[T[i]] * c[:, :, None]).sum(1); bn /= np.linalg.norm(bn, axis=1, keepdims=True); d = ((v - base) * bn).sum(1); v = v + bn * np.maximum(0.0035 - d, 0)[:, None]; d = np.maximum(d, 0.0035)
        S0 = q.shape[0]; qs = np.zeros(len(v)); qc = np.zeros(len(v)); cu = G['uv'].reshape(-1, 2); val = q[np.clip((cu[:, 1] * S0).astype(int), 0, S0 - 1), np.clip((cu[:, 0] * S0).astype(int), 0, S0 - 1)]; np.add.at(qs, t.ravel(), val); np.add.at(qc, t.ravel(), 1); qs /= np.maximum(qc, 1); is_shell = np.zeros(len(v), bool); is_shell[sv] = True
        from scipy.spatial import cKDTree; bare = is_shell & (qs < 0.5); front = np.clip((v[:, 2] - (K[g]['eye'][2] - 0.11)) / 0.03, 0, 1) * np.clip((v[:, 1] - K[g]['eye'][1] + 0.02) / 0.02, 0, 1)
        if bare.sum() > 3: far = cKDTree(v[bare]).query(v)[0]; k_ = np.where(is_shell, np.clip(far / 0.022, 0, 1), 1); k_ = 1 - (1 - k_) * front; v = v - bn * (np.minimum(d, 0.03) * (1 - k_) - 0.0008 * (1 - k_))[:, None]
        cen = np.array([0, K[g]['eye'][1] + 0.03, K[g]['eye'][2] - 0.09]); rad = v - cen; rad[:, 1] = np.where(rad[:, 1] < 0, rad[:, 1] * 0.2, rad[:, 1]); rad /= np.linalg.norm(rad, axis=1, keepdims=True); n = G['n'] * 0.75 + rad * 0.45; n /= np.linalg.norm(n, axis=1, keepdims=True); k, sh = pack_islands(G['uv'], G['isl'], S, 6); uv = np.stack([G['uv'][j] * k + sh[G['isl'][j]] for j in range(len(t))]); uvc = np.stack([uv[..., 0], 1 - uv[..., 1]], -1); nt = len(t)
        w = np.zeros_like(G['w']); w[:, BI['head']] = 1; dn = np.clip((B.neck + 0.02 - v[:, 1]) / 0.10, 0, 1) * 0.6; w[:, BI['head']] -= dn; w[:, BI['spine_03']] += dn; r[g] = finish(name, B, v, t, uvc, w, tris=(min(nt, 3000), min(nt, 1100), 320), lay=4, hidef=lambda a, p, L: a & False, deep=0, paintf=None, normals=n)
        # where hair grows out of the head: how deep its colour lies on the skin, with a soft edge past the last hair
        main_id = G['face']; ex = G['isl'] != main_id
        if g == sex and ex.sum() > 20 and Raw(STYLE.get(name, name)).avatar not in HATS: mine[g] = finish('own', B, v, t[ex], uvc[ex], w, tris=(min(ex.sum(), 2600), min(ex.sum(), 700), 200), lay=4, hidef=lambda a, p, L: a & False, deep=0, paintf=None, normals=n)
        L = low(g); q3 = np.random.default_rng(3).dirichlet([1, 1, 1], 14); tt = t[G['isl'] < 1000]; uu = G['uv'][G['isl'] < 1000]; pts = np.einsum('kc,tcd->tkd', q3, v[tt]).reshape(-1, 3); pu = np.einsum('kc,tcd->tkd', q3, uu).reshape(-1, 2); mainid = G['face']; mn = np.repeat(G['isl'][G['isl'] < 1000] == mainid, 14); hv = q[np.clip((pu[:, 1] * S0).astype(int), 0, S0 - 1), np.clip((pu[:, 0] * S0).astype(int), 0, S0 - 1)]; pts = pts[(hv > 0.5) & mn]; ds = cKDTree(pts).query(L['v'])[0]; rr, _ = geo.Mesh(v, t).rays(L['v'] - L['n'] * 0.002, L['n'], 1e-4, 0.05); root = np.where(L['part'] == 1, np.clip(1.15 - np.maximum(ds - 0.004, 0) / 0.011, 0, 1), 0); J_ = Body(g).j; root = np.where((L['v'][:, 1] < J_['head'][1] + 0.03) & (L['v'][:, 2] > J_['neck_01'][2] + 0.005), 0, root); r[g]['root'] = np.round(root * 255); skin_ = pts_bare(q, G, v, t, S0); deep_ = (rr > 0) & (L['part'] == 1) & (cKDTree(skin_).query(L['v'])[0] > 0.016) & (ds < 0.03); r[g]['hide'] = np.packbits(deep_, bitorder='little'); print('covers', deep_.sum())
    gr = (np.arange(S) + 0.5) / S; U, V_ = np.meshgrid(gr, gr); who, _ = geo.raster(uvc.reshape(-1, 2), np.arange(nt * 3).reshape(-1, 3), S); full = geo.grow(np.where(who >= 0, G['isl'][np.maximum(who, 0)], -1)[..., None], who)[..., 0]; src = np.zeros((S, S, 2))
    for i in np.unique(G['isl']): m = full == i; src[m] = (np.stack([U[m], 1 - V_[m]], -1) - sh[i]) / k
    inner = np.clip((blur(1.0 * (q > 0.35), 9) - 0.62) / 0.2, 0, 1); a = np.concatenate([h.pic['col'][..., :3], np.maximum(q, inner)[..., None]], -1); c0 = pick(a, src); c1 = pick(h.P.pic[om]['col'], src) if om else c0; c = np.where((full >= 1000)[..., None], c1, c0); far = (full < 1000) & np.isin(full, [i for i in np.unique(G['isl']) if i < 1000 and not np.isin(i, np.unique(G['isl'][:1]))]); al = c[..., 3]; mainid = G['face']; al = np.where((full < 1000) & (full != mainid), 1.0, al)
    l = lin(c[..., :3]) @ [0.2126, 0.7152, 0.0722]; ok = (who >= 0) & (al > 0.6); med = np.quantile(l[ok], 0.5); s = (np.maximum(l, 1e-4) / med) ** 0.55; s = np.clip(1.4 * s / (1 + 0.4 * s), 0.1, 2.0); s = np.where(full < 1000, np.minimum(s, 0.55 + 1.6 * np.clip(blur(1.0 * (al > 0.97), 6) - 0.5, 0, 1) * 2), s); nm = pick(h.pic['nor'], src) * 2 - 1; nz = np.maximum(nm[..., 2], 0.3); hgt = np.log(l + 0.3 * med) * 0.10; dx = np.gradient(hgt, axis=1) * 5; dy = np.gradient(hgt, axis=0) * 5; card = full >= 1000; nx = np.where(card, np.clip(-dx, -0.8, 0.8), nm[..., 0] / nz); ny = np.where(card, np.clip(-dy, -0.8, 0.8), nm[..., 1] / nz)
    from PIL import Image; a4 = np.stack([s / 2, nx * 0.25 + 0.5, ny * 0.25 + 0.5, np.clip(al, 0, 1)], -1); a4 = geo.grow(a4, np.where(who >= 0, 0, -1)) if True else a4; Image.fromarray((np.clip(a4, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{mh.W}fine/hair_{name.lower()}.png'); write('hair_' + name.lower(), r); mine and write('own_' + name.lower(), mine)
if __name__ == '__main__':
    for n in sys.argv[1:] or STYLE: build(n)
