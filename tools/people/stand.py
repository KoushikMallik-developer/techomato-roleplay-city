"""Standing at ease, made by hand on top of the breathing of nobody: weight on one leg, loose arms, curled fingers. Also the small tools every pose here is made with."""
import numpy as np
from scipy.spatial.transform import Rotation as R
from moves import B, NAMES, PAR, REST, world, read, mul
I = {n: i for i, n in enumerate(NAMES)}; X_, Y_, Z_ = np.eye(3); unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
RQ = np.array([[REST[n]['q'] for n in NAMES]], float); RP = np.array([REST[n]['p'] for n in NAMES], float)
FING = ('index', 'middle', 'ring', 'pinky')
def rel(a, b): return mul(np.asarray(a) * [-1, -1, -1, 1], b)
class Pose:
    """n moments of one person; turns are given in the world: x to the person's left, y up, z ahead"""
    def __init__(s, p, q): s.p, s.q = np.array(p, float), np.array(q, float); s.n = len(s.q)
    @classmethod
    def rest(c, n):
        p, q = read('rest-pose'); W = np.repeat(RQ, n, 0); loc = W.copy()
        for j in range(B):
            if PAR[j] >= 0: loc[:, j] = rel(W[:, PAR[j]], W[:, j])
        return c(np.repeat(p[:1], n, 0), loc)
    def at(s, b): return world(s.p, s.q)[0][:, I[b]]
    def dir(s, a, b): P = world(s.p, s.q)[0]; return unit(P[:, I[b]] - P[:, I[a]])
    def set(s, b, w): j = I[b]; W = world(s.p, s.q)[1]; s.q[:, j] = rel(W[:, PAR[j]], w); return s
    def spin(s, b, r):
        """turns a bone and all that hangs on it"""
        W = world(s.p, s.q)[1]; return s.set(b, (r * R.from_quat(W[:, I[b]])).as_quat())
    def deg(s, b, axis, d): return s.spin(b, R.from_rotvec(np.radians(np.broadcast_to(np.asarray(d, float), (s.n,)))[:, None] * np.asarray(axis, float)))
    def aim(s, a, b, d):
        u = s.dir(a, b); d = unit(np.broadcast_to(np.asarray(d, float), u.shape)); ax = np.cross(u, d); sn = np.linalg.norm(ax, axis=1); return s.spin(a, R.from_rotvec(unit(ax) * np.arctan2(sn, (u * d).sum(1))[:, None]))
    def roll(s, a, b, u, v, want):
        """turns bone a about its line to b until the line u to v looks towards want"""
        ax = s.dir(a, b); flat = lambda w: unit(w - ax * (w * ax).sum(1, keepdims=True)); n_, w_ = flat(s.dir(u, v)), flat(np.broadcast_to(np.asarray(want, float), ax.shape)); return s.spin(a, R.from_rotvec(ax * np.arctan2((np.cross(n_, w_) * ax).sum(1), (n_ * w_).sum(1))[:, None]))
    def reach(s, a, b, c, T, pole):
        """two bones reach for a point; pole: where the knee or elbow looks"""
        P = world(s.p, s.q)[0]; H, K, F = P[:, I[a]], P[:, I[b]], P[:, I[c]]; T = np.broadcast_to(np.asarray(T, float), H.shape); la, lb = np.linalg.norm(K - H, axis=1), np.linalg.norm(F - K, axis=1); L = np.clip(np.linalg.norm(T - H, axis=1), abs(la - lb) + 0.01, (la + lb) * 0.9992); d = unit(T - H); o = np.broadcast_to(np.asarray(pole, float), H.shape); o = unit(o - d * (o * d).sum(1, keepdims=True)); x = (la * la - lb * lb + L * L) / (2 * L); K2 = H + d * x[:, None] + o * np.sqrt(np.maximum(0, la * la - x * x))[:, None]
        s.aim(a, b, K2 - H); return s.aim(b, c, H + d * L[:, None] - K2)
    def leg(s, side, foot, yaw, pitch=0.0):
        """a foot flat on the ground at foot (x, z), toes turned out by yaw degrees, heel lifted by pitch"""
        g = 1 if side == '_l' else -1; y = np.radians(yaw) * g; toe = np.array([np.sin(y), 0, np.cos(y)]); ank = RP[I['foot' + side]][1]; h = np.radians(pitch); r = R.from_euler('y', y) * R.from_euler('x', h); w = np.broadcast_to((r * R.from_quat(RQ[0, I['foot' + side]])).as_quat(), (s.n, 4)); b0 = RP[I['ball' + side]] - RP[I['foot' + side]]; lift = b0[1] - r.apply(b0)[1]
        s.reach('thigh' + side, 'calf' + side, 'foot' + side, [foot[0], ank + lift, foot[1]], toe + [0.0, 0, 0]); s.roll('thigh' + side, 'calf' + side, 'calf' + side, 'foot' + side, [0, -1, -0.02]) if False else None
        # the knee cap looks where the toes look
        s.kneecap(side, toe); s.set('foot' + side, w); 
        if pitch: s.set('ball' + side, np.broadcast_to((R.from_euler('y', y) * R.from_quat(RQ[0, I['ball' + side]])).as_quat(), (s.n, 4)))
        return s
    def kneecap(s, side, toe):
        for a, b in (('thigh', 'calf'), ('calf', 'foot')):
            j = I[a + side]; W = world(s.p, s.q)[1][:, j]; ax = s.dir(a + side, b + side); front = (R.from_quat(W) * R.from_quat(RQ[0, j]).inv()).apply([0, 0, 1]); flat = lambda w: unit(w - ax * (w * ax).sum(1, keepdims=True)); u, v = flat(front), flat(np.broadcast_to(np.asarray(toe, float), ax.shape)); keep = None
            if a == 'thigh': cq = world(s.p, s.q)[1][:, I['calf' + side]].copy(); keep = cq
            s.spin(a + side, R.from_rotvec(ax * np.arctan2((np.cross(u, v) * ax).sum(1), (u * v).sum(1))[:, None]))
            if keep is not None: s.set('calf' + side, keep)
    def arm(s, side, up, low, hand, across):
        """directions for a man's left side; the right one is the mirror picture"""
        m = np.array([1, 1, 1]) if side == '_l' else np.array([-1, 1, 1]); f = lambda v: np.asarray(v, float) * m; el = f([0, 0, 1.0])
        s.aim('upperarm' + side, 'lowerarm' + side, f(up)); s.aim('lowerarm' + side, 'hand' + side, f(low)); s.turnarm(side, f(across)); s.aim('hand' + side, 'middle_01' + side, f(hand)); return s.roll('hand' + side, 'middle_01' + side, 'pinky_01' + side, 'index_01' + side, f(across))
    def turnarm(s, side, across):
        """spreads the turn of the hand along the arm, as skin wants it: a third in the upper arm, most in the lower"""
        for a, b, k in (('upperarm', 'lowerarm', 0.35), ('lowerarm', 'hand', 0.8)):
            keep = world(s.p, s.q)[1][:, I[b + side]].copy(); j = I[a + side]; ax = s.dir(a + side, b + side); W = world(s.p, s.q)[1][:, j]; g = 1 if side == '_l' else -1; front = (R.from_quat(W) * R.from_quat(RQ[0, j]).inv()).apply([0, 0, 1]); flat = lambda w: unit(w - ax * (w * ax).sum(1, keepdims=True)); u, v = flat(front), flat(np.broadcast_to(np.asarray(across, float), ax.shape)); t = np.arctan2((np.cross(u, v) * ax).sum(1), (u * v).sum(1)); s.spin(a + side, R.from_rotvec(ax * (t * k)[:, None]))
            if a == 'upperarm': s.aim('lowerarm' + side, 'hand' + side, R.from_quat(keep).apply(np.broadcast_to(R.from_quat(RQ[0, I['lowerarm' + side]]).inv().apply(unit(RP[I['hand' + side]] - RP[I['lowerarm' + side]])), (s.n, 3))))
    def fingers(s, side, curl=(16, 26, 14), grow=5, close=0.7, thumb=(0, 12, 10), thumb_in=0.8):
        """loose fingers, each a little more bent than the one before"""
        g = -1 if side == '_l' else 1; W0 = {n: R.from_quat(RQ[0, I[n]]) for n in NAMES}; mid = RP[I['middle_02' + side]] - RP[I['middle_01' + side]]; am = np.arctan2(mid[2], abs(mid[0]))
        for i, f in enumerate(FING):
            d = RP[I[f + '_02' + side]] - RP[I[f + '_01' + side]]; a = np.arctan2(d[2], abs(d[0])); yaw = R.from_euler('y', (am - a) * close * g); last = W0['hand' + side]; tot = 0
            for k in (1, 2, 3):
                n = f'{f}_0{k}{side}'; tot += np.radians(curl[k - 1] + (grow * (i - 0.5) if k < 3 else grow * 0.5 * i)); w = yaw * R.from_euler('z', tot * g) * W0[n]; s.q[:, I[n]] = (last.inv() * w).as_quat(); last = w
        last = W0['hand' + side]; tot = 0
        base = RP[I['thumb_02' + side]] - RP[I['thumb_01' + side]]; goal = unit(np.array([0.90 * -g, -0.40, 0.34])); ax = np.cross(unit(base), goal); r0 = R.from_rotvec(unit(ax) * np.arcsin(np.clip(np.linalg.norm(ax), 0, 1)) * thumb_in)
        for k in (1, 2, 3): n = f'thumb_0{k}{side}'; tot += np.radians(thumb[k - 1]) if k > 1 else 0; w = R.from_rotvec(unit(np.cross(goal, [0.0, -0.5, -0.6])) * tot) * r0 * W0[n]; s.q[:, I[n]] = (last.inv() * w).as_quat(); last = w
        return s
def mirror(p, q):
    """left becomes right"""
    W = world(p, q)[1]; W2 = np.empty_like(W); S = np.array([-1, 1, 1])
    for n, j in I.items():
        o = I[n[:-1] + ('r' if n.endswith('_l') else 'l')] if n[-2:] in ('_l', '_r') else j; D = (R.from_quat(W[:, o]) * R.from_quat(RQ[0, o]).inv()).as_quat() * [1, -1, -1, 1]; W2[:, j] = (R.from_quat(D) * R.from_quat(RQ[0, j])).as_quat()
    q2 = W2.copy()
    for j in range(B):
        if PAR[j] >= 0: q2[:, j] = rel(W2[:, PAR[j]], W2[:, j])
    p2 = p.copy(); r = R.from_quat(W[:, I['root']]); r2 = R.from_quat(W2[:, I['root']]); p2[:, 1] = r2.inv().apply(r.apply(p[:, 1]) * S); return p2, q2
def stance(n=97, secs=8, shift=0.040, hip=-2.6, feet=((0.070, -0.030), (-0.125, 0.030)), yaw=(6, 19), turn=2.0, arms=None, curl=(16, 26, 14), narrow=1.0):
    """weight on the left leg: that leg is straight and its hip higher (hip < 0), the other knee is loose, the shoulders tip the other way. Breathes every four seconds, sways every eight"""
    s = Pose.rest(n); t = np.linspace(0, 1, n) * 2 * np.pi; br = np.sin(t * round(secs / 4)); sw = np.sin(t); r = R.from_quat(world(s.p, s.q)[1][0, 0]); want = np.stack([shift * narrow + 0.005 * sw, np.full(n, RP[I['pelvis']][1]) + 0.0008 * br, -0.012 + 0.003 * np.cos(t)], 1); s.p[:, 1] = r.inv().apply(want)
    s.deg('pelvis', Y_, -turn).deg('pelvis', Z_, -hip + 0.3 * sw).deg('pelvis', X_, 1.5)
    s.deg('spine_01', Z_, hip * 0.8 - 0.3 * sw).deg('spine_01', Y_, turn * 0.6).deg('spine_01', X_, -2.0).deg('spine_02', Z_, hip * 0.55).deg('spine_02', X_, -0.6 - 0.45 * br).deg('spine_03', Z_, -0.4 * hip * 0.4).deg('spine_03', X_, -2.2 - 0.5 * br).deg('neck_01', X_, 0.8 + 0.5 * br).deg('head', X_, 0.6 + 0.3 * br).deg('head', Z_, -hip * 0.25)
    for sd, g in (('_l', 1), ('_r', -1)): s.deg('clavicle' + sd, Z_, g * (-8.0 + 0.9 * br)).deg('clavicle' + sd, Y_, g * -3)
    # as high as the straighter leg lets the hips be
    P = world(s.p, s.q)[0]; up = []
    for sd, f in (('_l', feet[0]), ('_r', feet[1])): H, K, F = (P[:, I[b + sd]] for b in ('thigh', 'calf', 'foot')); L = (np.linalg.norm(K - H, axis=1) + np.linalg.norm(F - K, axis=1)) * (0.9993 if sd == '_l' else 0.9975); up.append(RP[I['foot' + sd]][1] + np.sqrt(L ** 2 - (H[:, 0] - f[0] * (narrow * 0.6 + 0.4)) ** 2 - (H[:, 2] - f[1]) ** 2) - H[:, 1])
    s.p[:, 1] += r.inv().apply([0, 1.0, 0]) * np.min(up)
    for sd, f, y in (('_l', feet[0], yaw[0]), ('_r', feet[1], yaw[1])): s.leg(sd, (f[0] * (narrow * 0.6 + 0.4), f[1]), y)
    A = arms or dict(_l=([0.125, -0.98, -0.10], [0.01, -0.97, 0.20], [-0.03, -0.965, 0.22], [-0.32, 0.1, 0.94]), _r=([0.135, -0.98, -0.06], [0.0, -0.96, 0.25], [-0.04, -0.95, 0.27], [-0.38, 0.1, 0.92]))
    if narrow < 1 and arms is None: A = {q: ([a[0][0] + 0.045, *a[0][1:]], [a[1][0] + 0.030, *a[1][1:]], *a[2:]) for q, a in A.items()}  # her hips are wider than her arms hang
    for sd, a in A.items(): k = 0.012 * sw[:, None]; s.arm(sd, np.asarray(a[0]) + k * Z_, np.asarray(a[1]) + k * 1.5 * Z_, a[2], a[3]); s.fingers(sd, curl)
    s.arms = A; return s
def held(s, side, T, pole, hand, across, curl=None):
    """a hand goes to a point in the world"""
    s.reach('upperarm' + side, 'lowerarm' + side, 'hand' + side, T, pole); m = 1; s.turnarm(side, np.asarray(across, float)); s.aim('hand' + side, 'middle_01' + side, hand); s.roll('hand' + side, 'middle_01' + side, 'pinky_01' + side, 'index_01' + side, across)
    if curl: s.fingers(side, curl)
    return s
def clasped(narrow=1.0):
    """hands laid into each other in front, as people behind a counter stand"""
    s = stance(narrow=narrow, shift=0.02, hip=-2.2, feet=((0.085, 0.0), (-0.11, 0.03)), yaw=(9, 14)); br = 0.002 * np.sin(np.linspace(0, 1, s.n) * 4 * np.pi)[:, None]
    held(s, '_r', np.array([-0.075, 0.925, 0.185]) + br, [-0.8, -0.3, -0.6], [0.86, -0.42, 0.28], [0.25, 0.75, 0.6], (20, 30, 16)); return held(s, '_l', np.array([0.085, 0.93, 0.215]) + br, [0.8, -0.3, -0.6], [-0.86, -0.42, 0.22], [-0.25, 0.75, 0.6], (20, 30, 16))
def behind(narrow=1.0):
    """hands behind the back, as guards stand"""
    s = stance(narrow=narrow, shift=0.0, hip=0.0, turn=0, feet=((0.13, 0.0), (-0.13, 0.0)), yaw=(12, 12)); held(s, '_r', [-0.06, 0.96, -0.175], [-0.9, 0.0, -0.35], [0.85, -0.5, 0.05], [0.4, 0.8, -0.3], (25, 35, 18)); return held(s, '_l', [0.08, 0.965, -0.205], [0.9, 0.0, -0.35], [-0.85, -0.5, 0.05], [-0.4, 0.8, -0.3], (25, 35, 18))
def hip_hand(narrow=1.0):
    """one hand on the hip"""
    s = stance(narrow=narrow); return held(s, '_l', [0.205, 1.03, 0.02], [0.75, 0.0, -0.65], [-0.35, -0.35, 0.85], [-0.5, 0.85, 0.1], (30, 35, 18))
