"""Step 6. Packs the movements of Mesh2Motion (CC0) into small files. moves.bin: what everybody needs; moves2.bin: work, sport and fighting, loaded after."""
import json, os, numpy as np, mh
from export import Bin, PUB, NAMES, REST
CL = json.load(open(mh.W + 'clips.json')); B = len(NAMES); PAR = [NAMES.index(REST[n]['parent']) if REST[n]['parent'] in NAMES else -1 for n in NAMES]
def read(n): a = np.fromfile(f'{mh.W}anim/{n}.f32', np.float32).reshape(-1, B, 7); return a[:, :, :3].astype(float), a[:, :, 3:].astype(float)
def mul(a, b): x, y, z, w = np.moveaxis(a, -1, 0); X, Y, Z, U = np.moveaxis(b, -1, 0); return np.stack([w * X + x * U + y * Z - z * Y, w * Y - x * Z + y * U + z * X, w * Z + x * Y - y * X + z * U, w * U - x * X - y * Y - z * Z], -1)
def turn(q, v): t = 2 * np.cross(q[..., :3], v); return v + q[..., 3:] * t + np.cross(q[..., :3], t)
def world(p, q):
    W, P = np.zeros_like(q), np.zeros_like(p)
    for j in range(B):
        if PAR[j] < 0: W[:, j], P[:, j] = q[:, j], p[:, j] * 0
        else: W[:, j] = mul(W[:, PAR[j]], q[:, j]); P[:, j] = P[:, PAR[j]] + turn(W[:, PAR[j]], p[:, j])
    return P, W
def pace(p, q):
    """how fast the ground goes by under the standing foot, metres a second"""
    P, _ = world(p, q); v = []
    for b in ('ball_l', 'ball_r'):
        f = P[:, NAMES.index(b)]; low = np.minimum(f[1:, 1], f[:-1, 1]) < f[:, 1].min() + 0.012; v += list(-np.diff(f[:, 2])[low] * 30)
    return float(np.median(v))
def closer(p, q, k, straight=0.988, yaw=9):
    """standing at ease: feet nearer to each other and turned out a little, legs nearly straight, loose fingers. k: how much of the distance stays"""
    from scipy.spatial.transform import Rotation as R, Slerp
    P, Wq = world(p, q); i = {n: NAMES.index(n) for n in NAMES}; pel = i['pelvis']; want, turned, need_ = {}, {}, []
    for s, sg in (('_l', 1), ('_r', -1)):
        F = P[:, i['foot' + s]]; H = P[:, i['thigh' + s]]; T = F.copy(); T[:, 0] = H[:, 0].mean() * 0.95 + (F[:, 0] - H[:, 0].mean()) * k; T[:, 2] = P[:, pel, 2].mean() + (F[:, 2] - P[:, pel, 2].mean()) * (0.35 + 0.65 * k) ; want[s] = T; la = np.linalg.norm(P[:, i['calf' + s]] - H, axis=1); lb = np.linalg.norm(F - P[:, i['calf' + s]], axis=1); L = (la + lb) * straight; flat = np.linalg.norm((T - H)[:, [0, 2]], axis=1); need_.append(T[:, 1] + np.sqrt(np.maximum(L ** 2 - flat ** 2, 0)) - H[:, 1])
        b = P[:, i['ball' + s]] - F; now = np.arctan2(b[:, 0], b[:, 2]).mean(); turned[s] = R.from_euler('y', np.radians(yaw) * sg - now)
    dy = np.minimum(*need_); p, q = p.copy(), q.copy(); p[:, pel, 1] += dy
    for s in ('_l', '_r'):
        a, b, c = i['thigh' + s], i['calf' + s], i['foot' + s]
        for f in range(len(p)):
            H = P[f, a] + [0, dy[f], 0]; K, F, T = P[f, b] + [0, dy[f], 0], P[f, c] + [0, dy[f], 0], want[s][f]; la, lb = np.linalg.norm(K - H), np.linalg.norm(F - K); d = T - H; L = min(np.linalg.norm(d), (la + lb) * 0.9995); d = d / np.linalg.norm(d); toe = turned[s].apply(R.from_quat(Wq[f, c]).apply([0, 0, 0]) + (P[f, i['ball' + s]] - P[f, c])); pole = toe * [1, 0, 1]; pole = pole - d * (pole @ d); pole /= np.linalg.norm(pole) + 1e-9; x = (la * la - lb * lb + L * L) / (2 * L); K2 = H + d * x + pole * np.sqrt(max(0, la * la - x * x)); F2 = H + d * L; old = K - H; op = old - (F - H) * (old @ (F - H)) / ((F - H) @ (F - H)); op = op / (np.linalg.norm(op) + 1e-9)
            fr = lambda u, v: (lambda e1, e3: np.stack([e1, np.cross(e3, e1), e3], 1))(u / np.linalg.norm(u), (lambda w: w / np.linalg.norm(w))(np.cross(u, v))); r1 = R.from_matrix(fr(K2 - H, pole) @ fr(K - H, op).T); r2 = R.from_matrix(fr(F2 - K2, pole) @ fr(F - K, op).T); wa, wb, wc = r1 * R.from_quat(Wq[f, a]), r2 * R.from_quat(Wq[f, b]), turned[s] * R.from_quat(Wq[f, c]); q[f, a] = (R.from_quat(Wq[f, pel]).inv() * wa).as_quat(); q[f, b] = (wa.inv() * wb).as_quat(); q[f, c] = (wb.inv() * wc).as_quat()
    return p, q
def loose(q, k=0.55):
    """opens the fingers towards how they lie at rest"""
    q = q.copy(); par = lambda n: REST[n]['parent']
    for j, n in enumerate(NAMES):
        if n[:4] in ('inde', 'midd', 'ring', 'pink', 'thum'):
            a, b = np.array(REST[par(n)]['q']), np.array(REST[n]['q']); r = mul(np.array([-a[0], -a[1], -a[2], a[3]]), b); m = q[:, j]; r = np.where((m * r).sum(1, keepdims=True) < 0, -1, 1) * r; v = m * (1 - k) + r * k; q[:, j] = v / np.linalg.norm(v, axis=1, keepdims=True)
    return q
def arms_in(p, q, deg):
    """arms hang closer to the body"""
    q = q.copy(); _, Wq = world(p, q)
    for s, sg in (('_l', -1), ('_r', 1)): a = NAMES.index('upperarm' + s); par = Wq[:, PAR[a]]; h = np.radians(deg) * sg / 2; r = np.broadcast_to(np.array([0, 0, np.sin(h), np.cos(h)]), par.shape); w = mul(r, Wq[:, a]); q[:, a] = mul(par * [-1, -1, -1, 1], w)
    return q
def cycles(p, q):
    """how many double steps a walk holds"""
    P, _ = world(p, q); z = P[:-1, NAMES.index('foot_l'), 2] - P[:-1, NAMES.index('foot_r'), 2]; f = np.abs(np.fft.rfft(z - z.mean())); return int(np.argmax(f[1:]) + 1)
def stretch(p, q, leg=1.3, arm=1.4, air=False):
    """longer steps out of the same walk: legs and arms swing further, the hips come down until a foot is on the ground again"""
    from scipy.spatial.transform import Rotation as R
    P0, _ = world(p, q); low0 = np.minimum(P0[:, NAMES.index('ball_l'), 1], P0[:, NAMES.index('ball_r'), 1]).min(); q = q.copy()
    for b, k in (('thigh', leg), ('calf', 1 + (leg - 1) * 0.55), ('foot', 1 + (leg - 1) * 0.6), ('upperarm', arm), ('lowerarm', 1 + (arm - 1) * 0.6), ('spine_02', leg), ('pelvis', 1 + (leg - 1) * 0.7)):
        for n in ([b] if b in NAMES else [b + '_l', b + '_r']):
            j = NAMES.index(n); r = R.from_quat(q[:, j]); m = r[:-1].mean(); q[:, j] = (m * R.from_rotvec((m.inv() * r).as_rotvec() * k)).as_quat()
    P, W = world(p, q); y = np.minimum.reduce([P[:, NAMES.index(b), 1] - h for b, h in (('ball_l', 0), ('ball_r', 0), ('foot_l', 0.075), ('foot_r', 0.075))]); y = np.r_[y[:-1], y[:-1], y[:-1]]; k = np.ones(5) / 5; y = np.convolve(y, k, 'same')[len(p) - 1:2 * len(p) - 2]; y = np.r_[y, y[0]]; p = p.copy(); r = R.from_quat(W[:, 0])
    if air: y = np.full(len(p), np.minimum(P[:, NAMES.index('ball_l'), 1], P[:, NAMES.index('ball_r'), 1]).min())  # running keeps its flight
    p[:, 1] += r.inv().apply(np.stack([0 * y, low0 - y, 0 * y], 1)); return p, q
def slerp_to(a, n):
    t = np.linspace(0, len(a) - 1, n); i = np.minimum(t.astype(int), len(a) - 2); k = (t - i)[:, None, None] if a.ndim == 3 else (t - i)[:, None]; x, y = a[i], a[i + 1].copy()
    if a.ndim == 3 and a.shape[2] == 4: y[(x * y).sum(2) < 0] *= -1
    r = x * (1 - k) + y * k; return r / np.linalg.norm(r, axis=2, keepdims=True) if a.ndim == 3 and a.shape[2] == 4 else r
def pack(name, clips):
    out, data, n0 = {}, [], 0
    for key, (src, o) in clips.items():
        if callable(src): f = src(); p, q = (f.p, f.q) if hasattr(f, 'q') else f
        else: p, q = read(src)
        a, b = o.get('from', 0), o.get('to', None); p, q = p[a:b], q[a:b]
        if o.get('narrow') is not None: p, q = closer(p, q, o['narrow'])
        if o.get('loose', o.get('narrow') is not None or o.get('go')): q = loose(q)
        if o.get('in', 7 if o.get('narrow') is not None and key.startswith('idle') else 5 if key in ('walk', 'walk_f') else 0): q = arms_in(p, q, o.get('in', 7 if key.startswith('idle') else 5))
        if o.get('go'):
            c = cycles(p, q); m = (len(p) - 1) // c; p, q = p[:m + 1].copy(), q[:m + 1].copy(); q = np.where((q * q[:1]).sum(2, keepdims=True) < 0, -q, q); t_ = np.linspace(0, 1, m + 1)[:, None, None]; q = q + (q[:1] - q[-1:]) * t_; q /= np.linalg.norm(q, axis=2, keepdims=True); p = p + (p[:1] - p[-1:]) * t_ * [1, 1, 1]
            if o.get('long'):
                y0 = [world(p, q)[0][:, NAMES.index(b), 1].min() for b in ('ball_l', 'ball_r')]; p, q = stretch(p, q, *o['long']); y1 = [world(p, q)[0][:, NAMES.index(b), 1].min() for b in ('ball_l', 'ball_r')]; r_ = __import__('scipy.spatial.transform', fromlist=['x']).Rotation.from_quat(world(p, q)[1][:, 0]); p[:, 1] += r_.inv().apply(np.tile([0, min(y0) - min(y1), 0], (len(p), 1)))  # nobody sinks in
            P_ = world(p, q)[0]; a0 = int(np.argmax((P_[:-1, NAMES.index('foot_l')] - P_[:-1, NAMES.index('foot_r')])[:, 2])); p, q = np.roll(p[:-1], -a0, 0), np.roll(q[:-1], -a0, 0); p, q = np.r_[p, p[:1]], np.r_[q, q[:1]]  # every walk begins with the left foot in front
        if o.get('up'):
            from stand import Pose, X_
            f = Pose(p, q); f.deg('spine_01', X_, -o['up'] * 0.6).deg('spine_02', X_, -o['up'] * 0.4).deg('neck_01', X_, -o.get('chin', 0)); q = f.q
        if o.get('go') and not o.get('back'):  # relaxed shoulders
            from stand import Pose, Z_
            f = Pose(p, q); [f.deg('clavicle' + sd, Z_, g_ * -4.5) for sd, g_ in (('_l', 1), ('_r', -1))]; q = f.q
        if o.get('even'):  # left and right swing alike: every moment is mixed with the mirror picture of the one half a double step later
            from stand import mirror
            p2, q2 = mirror(p, q); h = (len(q) - 1) / 2; t2 = (np.arange(len(q)) + h) % (len(q) - 1); i0 = np.floor(t2).astype(int); f0 = (t2 - i0)[:, None, None]; b1 = q2[i0 + 1]; b1 = np.where((b1 * q2[i0]).sum(2, keepdims=True) < 0, -b1, b1); q2 = q2[i0] * (1 - f0) + b1 * f0; p2 = p2[i0] * (1 - f0) + p2[i0 + 1] * f0; q2 = np.where((q2 * q).sum(2, keepdims=True) < 0, -q2, q2); q = q + q2; q /= np.linalg.norm(q, axis=2, keepdims=True); p = (p + p2) / 2
        if o.get('arms'):  # the lower arm hangs a little straighter
            from scipy.spatial.transform import Rotation as R_
            for n in ('lowerarm_l', 'lowerarm_r'): j = NAMES.index(n); rest = R_.from_quat(mul(np.array(REST[REST[n]['parent']]['q']) * [-1, -1, -1, 1], np.array(REST[n]['q']))); d_ = rest.inv() * R_.from_quat(q[:, j]); q[:, j] = (rest * R_.from_rotvec(d_.as_rotvec() * o['arms'])).as_quat()
        if o.get('back'): p, q = p[::-1], q[::-1]
        fps = o.get('fps', 20); dur = (len(q) - 1) / 30; n = max(2, int(round(dur * fps)) + 1); sp = pace(p, q) if o.get('go') else 0; loop = bool(o.get('loop', True))
        if loop: q[-1] = q[0]; p[-1] = p[0]
        q, pel = slerp_to(q, n), slerp_to(p[:, 1], n)
        if o.get('go') or o.get('stay'): pel[:, 0] -= 0; d = pel[-1] - pel[0]; pel -= np.linspace(0, 1, n)[:, None] * d
        q = np.where(q[..., 3:] < 0, -q, q); far = np.abs(q - q[:1]).max((0, 2)); still = [j for j in range(B) if far[j] < 0.004]; mv = [j for j in range(B) if j not in still]; e = []
        for j in still: e.append(q[0, j, :3])
        for j in mv: e.append(q[:, j, :3].ravel())
        d = np.concatenate([np.round(np.concatenate(e) * 32767), np.round(pel.ravel() * 16000)]).clip(-32767, 32767).astype('<i2'); out[key] = dict(n=n, dur=round(dur, 4), loop=loop, at=n0, moving=mv, still=still, **({'speed': round(sp, 3)} if sp else {}), **({'hit': o['hit']} if 'hit' in o else {})); data.append(d); n0 += len(d)
        if sp: print(key, 'pace', round(sp, 2), 'stride', round(sp * dur, 2), 'dur', round(dur, 2))
    import struct; j = json.dumps({'bones': NAMES, 'clips': out}, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); f = f'{PUB}/{name}.bin'; open(f, 'wb').write(struct.pack('<I', len(j)) + j + np.concatenate(data).tobytes()); print(f, os.path.getsize(f) // 1024, 'KB', len(out))
go = lambda s, **k: (s, dict(go=1, fps=24, **k)); lp = lambda s, fps=12, **k: (s, dict(fps=fps, **k)); one = lambda s, fps=24, **k: (s, dict(fps=fps, loop=False, **k))
def easy():
    import stand as S; two = lambda s: S.mirror(s.p, s.q); mk = lambda f: (f, dict(fps=8)); fem = 0.55
    return dict(idle=mk(lambda: S.stance()), idle2=mk(lambda: two(S.stance(feet=((0.08, -0.02), (-0.13, 0.03)), yaw=(9, 24), hip=-2.4))), idle3=mk(lambda: S.clasped()), idle4=mk(lambda: S.behind()), idle_f=mk(lambda: S.stance(narrow=fem, hip=-3.4)), idle2_f=mk(lambda: two(S.stance(narrow=fem, hip=-3.4, yaw=(6, 22), feet=((0.08, -0.03), (-0.12, 0.05))))), idle3_f=mk(lambda: S.clasped(fem)), idle4_f=mk(lambda: S.hip_hand(fem)))
CORE = dict( walk=go('walk', long=(1.32, 0.92), up=5, chin=2, even=1, arms=0.75, **{'in': 9}), walk_f=go('walk-female', long=(1.3, 1.0), up=0, chin=-1, even=1, **{'in': 9}), stroll=go('walk-relaxed'), jog=go('sprint', up=30, chin=14, even=1, long=(0.66, 0.72, True)), run=go('sprint', up=24, chin=10, even=1, long=(0.86, 0.95, True)), back=go('walk-backwards'), left=go('strafe-left'), right=go('strafe-right'), turn_l=one('turn-left-90'), turn_r=one('turn-right-90'), jump=one('jump-start'), air=lp('jump-air'), land=one('jump-land'), jump_run=one('jump-running'), sit=lp('sitting-idle'), sit_in=one('sitting-enter'), sit_out=one('sitting-exit'), sit_talk=lp('sitting-talking'), drive=lp('driving'), ride=lp('mount-idle'), down=lp('sleeping'), fall=one('death-b'), up=one('laytoidle'), hurt=lp('idle-hurt'), phone=lp('idle-talkingphone', narrow=0.25), text=go('texting-walk'), talk=lp('idle-talking', narrow=0.25), listen=lp('idle-listening', narrow=0.25), arms=lp('idle-foldarms', narrow=0.25), wave=one('greeting', narrow=0.25), door=one('open-door'), use=one('interact', narrow=0.25))
WORK = dict(carry=go('walk-carry'), crouch=lp('crouch-idle'), sneak=go('crouch-walk'), kneel=lp('kneel'), fix=lp('fixing-kneeling'), hammer=lp('hammering', 24), pick=one('pick-up'), put=one('pickup-table'), push=go('push'), cast=one('fishing-cast'), reel=lp('fishing-reel', 20), catch=one('fishing-catch'), mine=lp('mining', 24), chop=lp('chop-tree', 24), water=lp('farm-watering', 16), plant=lp('farm-plantseed', 20), harvest=lp('farm-harvest', 20), dig=lp('shovel-dig', 20), eat=lp('consume', 20), write=lp('sitting-writing'), clap=lp('clapping', 20), cheer=lp('cheer-two-arms', 20), dance=lp('dance-charleston', 20), dance2=lp('dance-arm-pump', 20), dance3=lp('dance-simple', 20), sing=lp('singing', 16), guitar=lp('guitar-playing', 16), salute=one('salute'), yes=one('yes'), no=one('reject'), pray=lp('pray'), ground=lp('sit-ground-idle'), pushup=lp('pushup', 20), jacks=lp('jumping-jacks', 24), tired=lp('tired-hunched'), kick=one('kick-front', 30), throw=one('throw-ball'), climb=lp('climb-ladder', 20), limp=go('walk-injured'), drunk=go('drunk-walk'), swim=lp('swim-fwd', 20),
    fight=lp('fighting-idle', 16), jab=one('punch-jab', 30), cross=one('punch-cross', 30), hook=one('melee-hook', 30), hit=one('hit-chest', 30), hit2=one('hit-head', 30), knock=one('hit-knockback', 30), block=lp('defend', 20), bat=one('two-handed-horizontal-swing', 30), slash=one('sword-regular-a', 30), pistol=lp('pistol-idle-aim'), pistol_low=lp('pistol-idle'), pistol_fire=one('pistol-shoot', 30), pistol_load=one('pistol-reload'), pistol_walk=go('pistol-walk'), rifle=lp('rifle-idle'), rifle_fire=one('rifle-fire', 30), rifle_load=one('rifle-reload'), rifle_walk=go('rifle-walk'), rifle_run=go('rifle-run'), torch=lp('idle-torch'))
if __name__ == '__main__': pack('moves', {**easy(), **CORE}); import jobs; pack('moves2', {**WORK, **jobs.CLIPS})
