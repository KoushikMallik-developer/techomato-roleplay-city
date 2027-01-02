"""Whole heads, as they were photographed: their own shape, eyes, lids and lips, cut off at the neck and at the hair, and set on our bodies.
They hang on MakeHuman's head, which has taken on their shape, so every slider, every hat and every hair style still fits."""
import json, os, pickle, sys, numpy as np, geo, mh, parts, body
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image
from tailor import low, rim, loops
from faces import Head, shapes, skin_of, K
from photo import islands, pick, lin, pack_islands
from hairs import where_hair
from body import NB, W, BI, NAMES
from export import Bin, PUB
VH = 0.70; S = 1024;  # the face gets most of the picture, the back of the head the narrow sides
UX, UY = [0, 0.2, 0.8, 1], [0, 0.125, 0.875, 1]
LAY = mh.W + 'heads/'; os.makedirs(LAY, exist_ok=True); os.makedirs(PUB + '/heads', exist_ok=True)
MOUTH = ((0.0, 0.62, 0.2, 0.38), (0.0, 0.855, 0.075, 0.143)); LASH = (0.86, 0.86, 0.14)  # where the inside of the mouth and the lashes go in the new picture
ramp = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
_x0 = {}
def plain(g):
    if g not in _x0: V0 = body.body('male' if g == 'm' else 'female'); _x0[g] = body.clothe(V0, body.zones(V0))
    return _x0[g]
BROWS = {'Business_Female_03': 'Female_Adult_11', 'Female_Adult_03': 'Female_Adult_08', 'Female_Adult_12': 'Female_Adult_07'}  # whose brows lay under hair in the photograph gets those of somebody else
PHOTOHAIR = ('medical_male_03', 'male_adult_13', 'male_adult_14', 'business_male_04', 'business_male_07')  # men whose own short hair is the photographed one
OWNHAIR = ()  # keeps the hair of the photograph
EARS = 180  # so many triangles has an ear that is seen whole in the photograph
def ears(X, own, sides, g):
    """an ear that nobody could see keeps the shape of ours: it only moves along with the skull it grows on. Where the photographed ear is there, ours lies flat inside the head. -> shape, and how much of an ear each point is"""
    e = K[g]['eye']; P = X[:NB]; out = own.copy(); flat = np.zeros(NB); hd = W[:NB, BI['head']] > 0.5; zone = hd & (np.abs(P[:, 1] - e[1] + 0.02) < 0.05) & (P[:, 2] < e[2] - 0.045) & (P[:, 2] > e[2] - 0.15)
    for z in (1, -1):
        x = P[:, 0] * z; root = zone & (x > 0.055) & (x < 0.069); D = np.median(own[:NB][root], 0); w = (ramp(0.064, 0.072, x) * zone * ramp(0.05, 0.043, np.abs(P[:, 1] - e[1] + 0.02)))[:, None]
        if z in sides: out[:NB] = out[:NB] * (1 - w) + D * w
        else: skull = np.median((P + own[:NB])[root, 0]) - z * 0.003; out[:NB, 0] += (skull - P[:, 0] - out[:NB, 0]) * w[:, 0]; flat = np.maximum(flat, w[:, 0])
    return out, flat
name_of = lambda h: h.P.avatar
def neck(X, own, Vn, tn, g):
    """our neck takes on the thickness of the photographed one, and goes back to its own shape at the shoulders"""
    import scipy.sparse as sp; from scipy.sparse.linalg import splu; from body import T; from tailor import adj
    Y = X[:NB] + own[:NB]; j = body.joints(X)[0]; y0 = K[g]['mb']; a, b = j['neck_01'], j['head']; wn = W[:NB, BI['neck_01']] + W[:NB, BI['head']]; k = (wn > 0.25) & (Y[:, 1] < y0 - 0.02) & (Y[:, 1] > y0 - 0.20); ax = lambda y: np.stack([0 * y, y, np.interp(y, [a[1], b[1]], [a[2], b[2] + 0.004])], 1); i = np.where(k)[0]; o = ax(Y[i, 1]); d = Y[i] - o; r = np.linalg.norm(d, axis=1); d /= r[:, None]; m = geo.Mesh(Vn, tn); hit, w = m.rays(o, d, 0.01, 0.14); hit = np.where((hit > 0) & (np.abs(hit - r) < 0.03), hit, -1); on = hit > 0; D = np.zeros((NB, 3)); known = np.zeros(NB); D[i[on]] = d[on] * (hit[on] - r[on] - 0.0005)[:, None]; known[i[on]] = 1
    # near the lower edge of what was photographed, the wish grows weak
    lowest = np.array([Vn[:, 1][np.abs(np.arctan2(Vn[:, 0], Vn[:, 2] - a[2]) - q) < 0.35].min(initial=9) for q in np.arctan2(d[:, 0], d[:, 2])]); known[i] *= ramp(0.0, 0.02, Y[i, 1] - lowest); still = (~k) * 1.0; L = sp.eye(NB) - adj(NB, T); L = L.T @ L; s = splu((L * 2 + sp.diags(known * 2 + still * 50 + 1e-5)).tocsc()); print('neck', on.sum(), 'of', len(i), 'mean mm', (1000 * np.abs(hit - r)[on]).mean().round(1)); out = own.copy(); out[:NB] += s.solve((known * 2)[:, None] * D); return out
def make(name, g):
    F = pickle.load(open(mh.W + 'cache/fit.pkl', 'rb')); X0 = plain(g); own = shapes(F, g, [name], X0)[name]; L = low(g); from tailor import read_bin; vi = read_bin(PUB + '/bodies.bin')['of'].astype(int)
    h = Head(name); e_ = np.mean([q.mean(0) for q in h.eyes], 0); own = neck(X0, own, (h.v - e_) * 1.02 + [0, K[g]['eye'][1], K[g]['eye'][2] + 0.0085], h.t, g); Dl = own[vi]; bv = L['v'] + Dl; ht = L['t'][(L['part'][L['t']] < 2).all(1) & (bv[L['t']][..., 1].min(1) > K[g]['mb'] - 0.22) & (np.abs(bv[L['t']][..., 0]).max(1) < 0.13)]; bm = geo.Mesh(bv, ht); bn = L['n']
    p = h.P.part('head'); e = np.mean([q.mean(0) for q in h.eyes], 0); eye = K[g]['eye']; to = lambda v: (v - e) * 1.02 + [0, eye[1], eye[2] + 0.0085]; V = to(p['v']); t, uv = p['t'], p['uv']; c = islands(p); main = np.isin(c, np.unique(c[np.isin(t, h.t).all(1)])) & np.isin(t, np.unique(h.t)).all(1); ey = p['eye'][t].mean(1); ball = (ey.max(1) > 0.9) & ~main; um = uv[t].mean(1); mouth = ~main & ~ball & (um[:, 0] < 0.2) & (um[:, 1] > 0.62) & (np.abs(V[t].mean(1)[:, 0]) < 0.045) & (V[t][..., 2].mean(1) > eye[2] - 0.1)
    q, pr = where_hair(h, p); H_ = q.shape[0]; at = lambda im, u: im[np.clip((u[..., 1] * H_).astype(int), 0, H_ - 1), np.clip((u[..., 0] * H_).astype(int), 0, H_ - 1)]; hv = np.stack([at(q, uv[t][:, i]) for i in range(3)] + [at(q, um)], 1); y0 = K[g]['mb']; hp = np.stack([at(pr, uv[t][:, i]) for i in range(3)] + [at(pr, um)], 1); ty = V[t][..., 1].mean(1); tx = np.abs(V[t][..., 0]).max(1); low_ = ty < eye[1] - 0.075; hv = np.where(low_[:, None], hp > 0.78, hv); earz = (tx > 0.071) & (np.abs(ty - eye[1] + 0.022) < 0.036) & (V[t][..., 2].mean(1) < eye[2] - 0.07) & (V[t][..., 2].mean(1) > eye[2] - 0.13); hv = np.where(earz[:, None], hp > 0.9, hv); face_ = (tx < 0.062) & (ty < eye[1] + 0.035) & (V[t][..., 2].mean(1) > eye[2] - 0.06); hv = np.where(face_[:, None], 0, hv); skin = main & (hv.min(1) < 0.5) & ((hv < 0.5).sum(1) >= 2); skin &= V[t][..., 1].min(1) > y0 - 0.135
    # behind the ears nothing stands away from the skull but hair. An ear that hides under hair in the photograph is ours
    mt = V[t].mean(1); bw_, bc_, bd_ = bm.nearest(mt); ear = (tx > 0.066) & (np.abs(ty - eye[1] + 0.02) < 0.042) & (mt[:, 2] < eye[2] - 0.062) & (mt[:, 2] > eye[2] - 0.132); seen = [(skin & ear & (mt[:, 0] * z > 0)).sum() for z in (1, -1)]; hid = [z for z, n_ in zip((1, -1), seen) if n_ < EARS]
    own, flat = ears(X0, own, hid, g); Dl = own[vi]; bv = L['v'] + Dl; bm = geo.Mesh(bv, ht); bw_, bc_, bd_ = bm.nearest(mt); flat = np.r_[flat, np.zeros(vi.max() + 1 - NB)][vi] > 0.4
    back_ = mt[:, 2] < eye[2] - 0.07; loose = back_ & (bd_ > np.where(ty < y0 + 0.02, 0.004, 0.006)) & ~(ear & np.where(mt[:, 0] > 0, seen[0] >= EARS, seen[1] >= EARS)) & (ty > y0 - 0.13); print(name, 'ears', seen, 'loose', (loose & skin).sum()); spur = ear & (mt[:, 2] < eye[2] - 0.108) & (bd_ > (0.005 if name in ('Medical_Male_01', 'Business_Male_01') else 0.010)); print(name, 'spur', (spur & skin).sum()); skin &= ~loose; fr_ = (((ty > eye[1] + 0.032) & (bd_ > 0.0045)) | ((ty > eye[1] + 0.012) & (hv.mean(1) > 0.3) & (bd_ > 0.002)) | ((ty > eye[1] + 0.012) & (hp.mean(1) > 0.4) & (bd_ > 0.002))) & (g == 'f') & (name not in OWNHAIR) & ~((tx < 0.034) & (ty < eye[1] + 0.050)); print(name, 'fringe', (fr_ & skin).sum()); skin &= ~fr_; skin &= ~(((tx > 0.06) & (np.abs(ty - eye[1] + 0.02) < 0.06) & (mt[:, 2] < eye[2] - 0.05) & (hp.mean(1) > 0.6)) if g == 'f' and name not in OWNHAIR else np.zeros(len(t), bool)); skin &= ~(ear & np.isin(np.sign(mt[:, 0]), hid) & (tx > 0.07))
    # single triangles left hanging are dropped
    from scipy.sparse.csgraph import connected_components; import scipy.sparse as sp
    ts = t[skin]; key = np.unique(np.round(V * 2e4).astype(int), axis=0, return_inverse=True)[1].ravel(); kt = key[ts]; m = sp.coo_matrix((np.ones(len(kt) * 2), (np.r_[kt[:, 0], kt[:, 1]], np.r_[kt[:, 1], kt[:, 2]])), (key.max() + 1,) * 2); cc = connected_components(m, False)[1][kt[:, 0]]; big = np.bincount(cc).argmax(); idx = np.where(skin)[0]; skin[idx[cc != big]] = False; ts = t[skin]; kt = key[ts]
    whole = main & (V[t][..., 1].min(1) > y0 - 0.135); tw = t[whole]; kw = key[tw]; rest_ = whole & ~skin
    # how much of the plain skin shows: all of it at the edges, so head and body run into each other. One amount for the neck, one for the hairline
    first_ = np.zeros(key.max() + 1, int); first_[key] = np.arange(len(V)); edge = lambda k_: (lambda rp: rp[~((np.abs(rp[:, 0]) < 0.055) & (rp[:, 1] < eye[1] + 0.022) & (rp[:, 1] > y0 - 0.02) & (rp[:, 2] > eye[2] - 0.05))])(V[first_[np.unique(rim(k_))]]); dist = lambda q: cKDTree(q).query(V)[0]; rw = edge(kw); fade = 1 - ramp(0.0, 1.0, (dist(rw[rw[:, 1] < y0 + 0.01]) - 0.001) / 0.022); ang = np.arctan2(V[:, 0], V[:, 2] - eye[2] + 0.09); wu = np.unique(tw); vb = wu[V[wu, 1] < y0 + 0.005]; bot = np.array([V[vb, 1][np.abs(np.angle(np.exp(1j * (ang[vb] - q)))) < 0.22].min(initial=y0) for q in np.linspace(-np.pi, np.pi, 73)]); bot = np.interp(ang, np.linspace(-np.pi, np.pi, 73), bot); fade = np.maximum(fade, np.where(V[:, 1] < y0, 1 - ramp(0.004, 0.04, V[:, 1] - bot), 0)); rs = edge(kt); up_ = rs[:, 1] > y0 - 0.01; far_ = cKDTree(rw).query(rs)[0]; bare = (far_[up_] < 1e-4).mean() > 0.6; rs = rs[up_ | (far_ > 1e-4)]; hfade = 1 - ramp(0.0, 1.0, (dist(rs) - 0.001) / (0.032 if bare else 0.014)) if len(rs) else 0 * fade
    w_, c_, _ = bm.nearest(V); on = (bv[ht[w_]] * c_[:, :, None]).sum(1); nn = (bn[ht[w_]] * c_[:, :, None]).sum(1); nn /= np.linalg.norm(nn, axis=1, keepdims=True); sd = ((V - on) * nn).sum(1); low2 = (V[:, 1] < y0 - 0.02) | (hfade > 0.02); V = V + nn * (np.where(low2 & (sd > -0.035), np.maximum(0, 0.0007 - sd), 0) * np.maximum(1 - ramp(y0 - 0.04, y0 - 0.02, V[:, 1]), ramp(0.02, 0.3, hfade)))[:, None]; f = fade[:, None]; Vs = V * (1 - f) + (on + nn * 0.0005) * f; Ns = p['n'] * (1 - f) + nn * f; Ns /= np.linalg.norm(Ns, axis=1, keepdims=True)
    # a point of the body goes out of sight only when everything around it is covered too: a cut at the edge of the head would show as a slit in the neck
    lt_ = vi[L['t']]; nb_ = sp.coo_matrix((np.ones(lt_.size * 3), (np.repeat(lt_, 3, 1).ravel(), np.tile(lt_, (1, 3)).ravel())), (vi.max() + 1,) * 2).tocsr()
    def within(m): bad = np.zeros(vi.max() + 1); np.maximum.at(bad, vi, (~m) * 1.0); return (nb_ @ bad)[vi] == 0
    kn, kc, kd = geo.Mesh(Vs, tw).nearest(bv); cov = np.maximum(0, 1 - 1.4 * (fade[tw[kn]] * kc).sum(1)) * (kd < 0.03) * (bv[:, 1] < y0 - 0.012) * (L['part'] < 2); Dl = Dl - bn * (np.where(within(cov > 0.02), 0.005, 0.0012) * cov)[:, None]; bv = L['v'] + Dl; bm = geo.Mesh(bv, ht)
    # wherever our body still looks through the photographed skin it steps back
    fd_ = np.maximum(fade, hfade); smp = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [1 / 3] * 3]); Sp = np.einsum('kc,tcd->tkd', smp, Vs[ts]).reshape(-1, 3); Sf = np.einsum('kc,tc->tk', smp, fd_[ts]).ravel(); Sn = np.einsum('kc,tcd->tkd', smp, Ns[ts]).reshape(-1, 3); ok_ = ~((np.abs(Sp[:, 0]) > 0.062) & (np.abs(Sp[:, 1] - eye[1] + 0.02) < 0.05) & (Sp[:, 2] < eye[2] - 0.05)) & (np.linalg.norm((np.c_[np.abs(Sp[:, 0]) - eye[0], Sp[:, 1:] - eye[1:]]) * [0.6, 1, 0.6], axis=1) > 0.016) & ~((np.abs(Sp[:, 0]) < 0.034) & (np.abs(Sp[:, 1] - eye[1] + 0.055) < 0.035)); Sp, Sf, Sn = Sp[ok_], Sf[ok_], Sn[ok_]
    gone_ = np.zeros(len(vi))
    for _ in range(8):
        bw_, bc_, bd_ = bm.nearest(Sp); at_ = (bv[ht[bw_]] * bc_[:, :, None]).sum(1); an_ = (bn[ht[bw_]] * bc_[:, :, None]).sum(1); an_ /= np.linalg.norm(an_, axis=1, keepdims=True); need = np.where((bd_ < 0.012) & (Sf < 0.98) & ((an_ * Sn).sum(1) > 0.6), 0.0016 * (1 - Sf) + 0.0002 - ((Sp - at_) * an_).sum(1), 0); bad = need > 0
        if bad.sum() < 3: break
        back = np.zeros(vi.max() + 1); np.maximum.at(back, vi[ht[bw_[bad]]].ravel(), np.repeat(need[bad], 3)); step_ = np.minimum(back[vi], 0.005 - gone_); gone_ += step_; Dl = Dl - bn * step_[:, None]; bv = L['v'] + Dl; bm = geo.Mesh(bv, ht)
    print(name, 'looks through', int(bad.sum()))
    # pieces: skin, eyes, the inside of the mouth, lashes
    out = dict(v=[], n=[], uv=[], prt=[], fade=[], hfade=[], blink=[], talk=[], smile=[], t=[]); n0 = 0
    def add(T_, v, n, u, prt, fd, mo):
        nonlocal n0; used = np.unique(T_); re = np.full(len(v), -1); re[used] = np.arange(len(used)) + n0; out['v'].append(v[used]); out['n'].append(n[used]); out['uv'].append(u[used]); out['prt'].append(np.full(len(used), prt)); out['fade'].append(fd[used]); out['hfade'].append((hfade if v is Vs else 0 * fd)[used]); k = (1 - fd[used])[:, None] * 1.02; out['blink'].append(mo['blink'][used] * k); out['talk'].append(mo['jaw'][used] * k); out['smile'].append(mo['smile'][used] * k); out['t'].append(re[T_]); n0 += len(used)
    new = np.stack([np.interp(uv[:, 0], UX, UY), uv[:, 1] / VH], 1).clip(0.001, 0.999); both = np.concatenate([ts, t[rest_]]); add(both, Vs, Ns, np.stack([new[:, 0], 1 - new[:, 1]], 1), 1, fade, p['mo'])
    for s_ in (0, 1):
        bt = t[ball & (ey[:, s_] > 0.9)]; b = np.unique(bt); lo, hi = V[b].min(0), V[b].max(0); mid = (lo + hi) / 2; rr = (hi - lo)[:2].max() / 2; dd = (V - mid)[:, :2] / rr; l = np.linalg.norm(dd, axis=1, keepdims=True); eu = 0.5 + 0.5 * dd / np.maximum(l, 1e-6) * np.arcsin(np.minimum(1, l)) / (np.pi / 2) * 1.5; cen = np.array([mid[0], mid[1], hi[2] - rr]); en = V - cen; en /= np.linalg.norm(en, axis=1, keepdims=True) + 1e-9; add(bt, V, en, eu, 2, 0 * fade, {k: 0 * v for k, v in p['mo'].items()})
    a, b_ = MOUTH; mu = (uv - a[:2]) / a[2:] * b_[2:] + b_[:2]; add(t[mouth], V, p['n'], np.stack([mu[:, 0], 1 - mu[:, 1]], 1), 1, 0 * fade, p['mo'])
    lash = None; op = [x for x in h.P.parts if x['mat'].endswith('opacity')]
    if op:
        o = op[0]; oc = islands(o); ov = to(o['v']); keep = np.zeros(len(oc), bool)
        for i in np.unique(oc): vv = ov[o['t'][oc == i]].reshape(-1, 3); keep[oc == i] = (np.abs(vv[:, 1] - eye[1]).max() < 0.03) & (vv[:, 2].min() > eye[2] - 0.03) & (np.ptp(vv[:, 0]) < 0.05) & ((oc == i).sum() < 60)
        if keep.any():
            ot = o['t'][keep]; ou = o['uv']; iso = oc[keep]; ck = np.round(np.array([np.r_[ou[ot[iso == i]].reshape(-1, 2).min(0), ou[ot[iso == i]].reshape(-1, 2).max(0)] for i in np.unique(iso)]) * 50).astype(int); _, same = np.unique(ck, axis=0, return_inverse=True); same = same.ravel(); lk = {i: s for i, s in zip(np.unique(iso), same)}; grp = np.array([lk[i] for i in iso]); kk, sh = pack_islands(ou[ot], grp, 144, 3); un = ou.copy(); 
            for gi in np.unique(grp): q_ = np.unique(ot[grp == gi]); un[q_] = (ou[q_] * kk + sh[gi]) * LASH[2] + LASH[:2]
            add(ot, ov, np.tile([[0, 0.3, 0.95]], (len(ov), 1)), np.stack([un[:, 0], 1 - un[:, 1]], 1), 3, np.zeros(len(ov)), o['mo']); lash = (o, ot, grp, kk, sh)
    G = {k: np.concatenate(x) for k, x in out.items()}; v, n, tt, prt = G['v'], G['n'], G['t'], G['prt']; own_ = tt[len(ts):len(both)]; lods = [np.concatenate([tt[:len(ts)], tt[len(both):]])]; full = []; sk1 = tt[:len(ts)]; fu1 = tt[:len(both)]; ex = tt[prt[tt[:, 0]] == 2]
    lk_ = np.zeros(len(v), np.uint8); lk_[np.unique(rim(sk1))] = 1
    for k, ek in ((760, 90), (230, 30)): sk1 = parts.simplify(v, [dict(t=sk1, n=k, err=1)], n * 0.02, [1.0, 1.0, 1.0])[0]; ex = parts.simplify(v, [dict(t=ex, n=ek, err=1)], n * 0.02, [1.0, 1.0, 1.0])[0]; lods.append(np.concatenate([sk1, ex])); fu1 = parts.simplify(v, [dict(t=fu1, n=k * 3 // 2, err=1)], n * 0.02, [1.0, 1.0, 1.0])[0]; full.append(np.concatenate([fu1, ex]))
    # what it hangs on, and which points of our own head it covers
    w_, c_, _ = bm.nearest(v); bi = ht[w_]; bw = np.round(c_ * 255).astype(int); bw[:, 0] += 255 - bw.sum(1); off = v - (bv[bi] * (bw / 255.0)[:, :, None]).sum(1); ww = (W[vi[bi]] * (bw / 255.0)[:, :, None]).sum(1); ww[prt > 1] = 0; ww[prt > 1, BI['head']] = 1; ww[(prt == 1) & (np.arange(len(v)) >= len(out['v'][0]))] = np.eye(len(NAMES))[BI['head']]; i4 = np.argsort(-ww, 1)[:, :4]; w4 = np.take_along_axis(ww, i4, 1); w4 /= w4.sum(1, keepdims=True); q8 = np.round(w4 * 255).astype(int); q8[:, 0] += 255 - q8.sum(1); i4[q8 <= 0] = 0
    bn_ = L['n']
    def cover(tq, fq):  # at the back a point of the body is only out of sight when the head really lies over it, not beside it: no holes in the neck
        w_, c_, d_ = geo.Mesh(Vs, tq).nearest(bv); at_ = (Vs[tq[w_]] * c_[..., None]).sum(1) - bv; side_ = np.linalg.norm(at_ - (at_ * bn_).sum(1, keepdims=True) * bn_, axis=1); return (L['part'] < 2) & (d_ < 0.03) & ((fq[tq[w_]] * c_).sum(1) < 0.5) & ((side_ < 0.004) | ((bv[:, 2] > eye[2] - 0.07) & (bv[:, 1] < eye[1] + 0.012)))
    hide = cover(ts, np.maximum(fade, hfade)); hide2 = cover(tw, fade); near_eye = np.linalg.norm((bv - [0, eye[1], eye[2]]) * [0.5, 1, 1], axis=1) < 0.045; inner = (L['part'] == 1) & (bv[:, 2] > eye[2] - 0.06) & (np.abs(bv[:, 0]) < 0.05) & (bv[:, 1] < eye[1] + 0.03) & (bv[:, 1] > y0 - 0.03); low3 = (bv[:, 1] < y0 + 0.01) | (bv[:, 1] > eye[1] + 0.02); hide &= ~low3 | within(hide); hide2 &= ~low3 | within(hide2); hide |= inner; hide |= L['part'] >= 2; hide2 |= hide; hide2 |= (L['part'] == 1) & (bv[:, 1] > y0 + 0.05) if name.lower() in PHOTOHAIR else False  # a whole photographed skull: ours is not needed under it, and showed through at the back
    B = Bin(); at_ = np.where(np.abs(Dl).max(1) > 6e-5)[0]; ks = float(np.abs(Dl).max() / 127); B.add('own_i', at_, 'u2'); B.add('own_d', np.round(Dl[at_] / ks), 'i1'); meta = dict(k=ks, tone=[round(float(x), 4) for x in skin_of(h)], g=g); ks2 = {}
    for k in ('blink', 'talk', 'smile'): ks2[k] = float(np.abs(G[k]).max() / 127); B.add(f'{k}_{g}', np.round(G[k] / ks2[k]), 'i1')
    meta['move'] = ks2; meta[g] = dict(n=len(v), lay=1)
    for k, a_, ty in (('bi', bi, 'u2'), ('bw', bw, 'u1'), ('off', np.round(off * 16000).clip(-32767, 32767), 'i2'), ('uv', np.round(G['uv'].clip(0, 1.999) * 32767), 'u2'), ('bone', i4, 'u1'), ('weight', q8, 'u1'), ('nor', np.round(n * 127), 'i1'), ('prt', prt, 'u1'), ('fade', np.round(G['fade'] * 255), 'u1'), ('hfade', np.round(G['hfade'] * 255), 'u1'), ('hide', np.packbits(hide, bitorder='little'), 'u1'), ('hide2', np.packbits(hide2, bitorder='little'), 'u1'), ('tuck', np.packbits(hide & False, bitorder='little'), 'u1')): B.add(f'{k}_{g}', a_, ty)
    for i, l in enumerate(lods): B.add(f'lod{i}_{g}', l, 'u2')
    B.add(f'own0_{g}', own_, 'u2'); [B.add(f'own{i + 1}_{g}', l, 'u2') for i, l in enumerate(full)]
    if os.environ.get('DBG'): sel = np.argsort(v[:, 1])[:12]; print(np.c_[v, G['fade'], prt][sel].round(3)); print('eye', eye, 'y0', y0)
    id_ = name.lower(); B.write(f'{PUB}/heads/{id_}.bin', **meta); print(name, 'points', len(v), 'triangles', [len(l) for l in lods], 'hides', hide.sum()); paint(id_, h, q, pr, lash)
def paint(id_, h, q, pr, lash):
    """two pictures: the colour of the skin against its plain tone and what is hair; the folds, how shiny, and the lashes"""
    gr = (np.arange(S) + 0.5) / S; U, V_ = np.meshgrid(gr, gr); src = np.stack([np.interp(U, UY, UX), V_ * VH], -1); a, b = MOUTH; m = (U < b[0] + b[2]) & (V_ > b[1]); src[m] = (np.stack([U[m], V_[m]], -1) - b[:2]) / b[2:] * a[2:] + a[:2]; pc = h.pic; col = lin(pick(pc['col'], src)[..., :3]); sk = skin_of(h); nm = pick(pc['nor'], src) * 2 - 1; sp_ = pick(pc['spec'][..., None], src)[..., 0]
    grow_ = lambda x: x; lum = col @ [0.2126, 0.7152, 0.0722]; ls = sk @ [0.2126, 0.7152, 0.0722]; ratio = col / sk; hair = pick(pr[..., None].astype(float), src)[..., 0]; hair = np.clip((hair - 0.42) / 0.3, 0, 1) * np.clip((0.75 - lum / ls) / 0.3, 0, 1); hair[m] = 0; q2 = pick(q[..., None], src)[..., 0]; hair = np.maximum(hair, q2 * (~m))
    # lids and lips are dark too, but no hair
    for ex, eyy in ((0.5 - 0.066, 0.283), (0.5 + 0.066, 0.283)): X, Y = src[..., 0], src[..., 1]; hair *= 1 - np.clip(1.6 - 1.6 * np.hypot((X - ex) / 0.042, (Y - eyy) / 0.022), 0, 1)
    hair *= 1 - np.clip(1.8 - 1.8 * np.hypot((src[..., 0] - 0.5) / 0.055, (src[..., 1] - 0.408) / 0.02), 0, 1); hair *= 1 - np.clip(1.8 - 1.8 * np.hypot((src[..., 0] - 0.5) / 0.045, (src[..., 1] - 0.352) / 0.02), 0, 1)
    if h.P.avatar in ('Female_Adult_06', 'Business_Male_04', 'Business_Male_07'): hair = np.clip((0.42 - lum / ls) / 0.2, 0, 1) * (src[..., 1] < 0.29) * (np.abs(src[..., 0] - 0.5) < 0.14) * (src[..., 1] > 0.2)  # only the brows
    if h.P.avatar == 'Male_Adult_17': hair = hair * ~((src[..., 1] > 0.37) & (np.abs(src[..., 0] - 0.5) < 0.16))  # his beard stays as it was photographed: only a part of it was taken for hair, and that part had another colour
    # a woman's hair is always made of locks: what the photograph shows of hair on her skin is painted over, only the brows stay
    if 'Female' in h.P.avatar and h.P.avatar not in OWNHAIR:
        from scipy.ndimage import gaussian_filter as blur, binary_dilation
        lend = BROWS.get(name_of(h))
        ex_ = np.abs(src[..., 0] - 0.5); brow = np.clip(1.5 - 1.5 * np.hypot((ex_ - 0.066) / 0.062, (src[..., 1] - 0.247) / 0.024), 0, 1); face__ = (ex_ < 0.11) & (src[..., 1] > 0.262) & (src[..., 1] < 0.45); k_ = binary_dilation((np.maximum(hair, np.clip((0.55 - lum / ls) / 0.2, 0, 1) * ~face__) > 0.22) & ((brow < 0.35) | bool(lend)) & ~m & ~face__, iterations=5); w0 = (~k_ & ~m).astype(float); fill = np.ones_like(ratio); 
        for s_ in (90, 30, 10): den = blur(w0, s_); q_ = np.stack([blur(ratio[..., i] * w0, s_) for i in range(3)], -1) / np.maximum(den, 1e-4)[..., None]; c_ = np.clip(den / 0.12, 0, 1)[..., None]; fill = fill * (1 - c_) + q_ * c_
        a_ = blur(k_.astype(float), 2.5)[..., None]; a_ = np.where(k_[..., None], np.maximum(a_, 0.9), a_); ratio = ratio * (1 - a_) + fill * a_; hair = hair * (1 - a_[..., 0]) * (brow > 0.02); nm = nm * (1 - a_) + np.array([0, 0, 1.0]) * a_; print(id_, 'painted over', round(float(k_.mean()), 3))
        if lend: d = Head(lend); c2 = lin(pick(d.pic['col'], src)[..., :3]); r2 = c2 / skin_of(d); b_ = np.clip(brow * 1.6, 0, 1)[..., None]; near_ = blur(np.where(brow[..., None] > 0.05, r2, 1.0), (12, 12, 0)); ratio = ratio * (1 - b_ + b_ * np.clip(r2 / np.maximum(near_, 0.1), 0.05, 1.15)); l2 = c2 @ [0.2126, 0.7152, 0.0722] / (skin_of(d) @ [0.2126, 0.7152, 0.0722]); hair = np.maximum(hair, np.clip((0.5 - l2) / 0.25, 0, 1) * (brow > 0.15))
    # a man's hair is made of locks too, so what hung down behind his ears in the photograph goes from the neck
    if 'Male' in h.P.avatar and 'Female' not in h.P.avatar and id_ not in PHOTOHAIR:
        from scipy.ndimage import gaussian_filter as blur, binary_dilation
        ex_ = np.abs(src[..., 0] - 0.5); side__ = id_ in ('medical_male_01', 'business_male_01', 'male_adult_06'); zone = (((ex_ > 0.25) & (src[..., 1] > 0.415)) | (side__ & (ex_ > 0.17) & (ex_ < 0.30) & (src[..., 1] > 0.375) & (src[..., 1] < 0.47))) & ~m; k_ = binary_dilation(zone & (np.maximum(hair, np.clip((0.62 - lum / ls) / 0.2, 0, 1)) > 0.2), iterations=6) & ~m & (((ex_ > 0.24) & (src[..., 1] > 0.405)) | (side__ & (ex_ > 0.16))); w0 = (~k_ & ~m & (hair < 0.2)).astype(float); fill = np.ones_like(ratio)
        for s_ in (90, 30, 10): den = blur(w0, s_); q_ = np.stack([blur(ratio[..., i] * w0, s_) for i in range(3)], -1) / np.maximum(den, 1e-4)[..., None]; c_ = np.clip(den / 0.12, 0, 1)[..., None]; fill = fill * (1 - c_) + q_ * c_
        a_ = blur(k_.astype(float), 3.0)[..., None]; a_ = np.where(k_[..., None], np.maximum(a_, 0.92), a_); ratio = ratio * (1 - a_) + np.maximum(fill, 0.6) * a_; hair = hair * (1 - a_[..., 0]); nm = nm * (1 - a_) + np.array([0, 0, 1.0]) * a_; print(id_, 'neck cleaned', round(float(k_.mean()), 3))
    # hair keeps only its light and dark, so it can take any colour
    hh = hair > 0.6
    if hh.sum() > 500: med = np.median(lum[hh & (q2 > 0.5)]) if (hh & (q2 > 0.5)).sum() > 500 else np.median(lum[hh]); hs = 0.11 * np.clip((np.maximum(lum, 1e-4) / med) ** 0.6, 0.25, 2.2); flat = hs[..., None] / ls * np.ones(3); w_ = np.clip(hair * 1.4, 0, 1)[..., None]; ratio = ratio * (1 - w_) + flat * w_
    nz = np.maximum(nm[..., 2], 0.3); nx, ny = nm[..., 0] / nz, nm[..., 1] / nz; A1 = np.concatenate([np.sqrt(np.clip(ratio / 2.5, 0, 1)), hair[..., None]], -1); sh = np.clip(sp_ * 3.0, 0, 1); A2 = np.stack([nx * 0.25 + 0.5, ny * 0.25 + 0.5, sh, np.ones_like(sh)], -1)
    if lash:
        o, ot, grp, kk, shf = lash; im = h.P.pic[o['mat']]['col']; x0, y0, z = LASH; inn = (U > x0) & (V_ > y0); P = (np.stack([U, V_], -1)[inn] - [x0, y0]) / z; best = np.zeros(len(P))
        for gi in np.unique(grp): u = o['uv'][ot[grp == gi]].reshape(-1, 2); lo, hi = u.min(0), u.max(0); w = (P - shf[gi]) / kk; k = ((w > lo - 0.002) & (w < hi + 0.002)).all(1); best[k] = pick(im, w[k][None])[0, :, 3]
        A2[..., 3][inn] = best
    for i, x in enumerate((A1, A2)): Image.fromarray((np.clip(x[::-1], 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{LAY}{id_}_{i + 1}.png')
if __name__ == '__main__':
    for n in sys.argv[1:]: make(n, 'f' if 'Female' in n or '_f' in n else 'm')
