"""Movements made by hand for work in the city that no public library has: arrests, first aid, sweeping, car doors, counters"""
import numpy as np
from stand import *
def T(n, k=1, ph=0.0): return np.sin(np.linspace(0, 1, n) * 2 * np.pi * k + ph)
def keys(n, *kv, wrap=False):
    """a smooth line through (time, value) pairs; values may be points"""
    t = np.linspace(0, 1, n); k = np.array([a for a, _ in kv], float); v = np.array([np.atleast_1d(b) for _, b in kv], float); i = np.clip(np.searchsorted(k, t, 'right') - 1, 0, len(k) - 2); u = np.clip((t - k[i]) / (k[i + 1] - k[i]), 0, 1); u = u * u * (3 - 2 * u); r = v[i] * (1 - u[:, None]) + v[i + 1] * u[:, None]; return r if r.shape[1] > 1 else r[:, 0]
def body(n, drop=0.0, ahead=0.0, side=0.0, bend=0.0, turn=0.0, tilt=0.0, feet=((0.11, 0.0), (-0.11, 0.02)), yaw=(9, 12), heel=(0, 0), look=0.55, legs=True):
    """a person on both feet. drop: how far the hips go down; bend: degrees the back leans ahead; look: how much of that the head takes back"""
    s = Pose.rest(n); f = lambda v: np.broadcast_to(np.asarray(v, float), (n,)); drop, ahead, side, bend, turn, tilt = map(f, (drop, ahead, side, bend, turn, tilt)); r = R.from_quat(world(s.p, s.q)[1][0, 0]); s.p[:, 1] = r.inv().apply(np.stack([side, RP[I['pelvis']][1] - 0.012 - drop, ahead], 1))
    s.deg('pelvis', X_, bend * 0.38).deg('pelvis', Y_, turn * 0.3)
    for b, k in (('spine_01', 0.22), ('spine_02', 0.22), ('spine_03', 0.18)): s.deg(b, X_, bend * k + 0.6).deg(b, Y_, turn * 0.25).deg(b, Z_, tilt * 0.33)
    s.deg('neck_01', X_, -bend * look * 0.5 + 1).deg('head', X_, -bend * look * 0.5).deg('head', Y_, -turn * 0.4)
    for sd, g in (('_l', 1), ('_r', -1)): s.deg('clavicle' + sd, Z_, g * -3)
    if legs:
        for sd, ft, y, h in zip(('_l', '_r'), feet, yaw, heel): s.leg(sd, ft, y, h)
    return s
def relaxed(s, side, curl=(16, 26, 14)): s.arm(side, [0.16, -0.98, -0.08], [0.05, -0.96, 0.24], [-0.02, -0.96, 0.27], [-0.32, 0.1, 0.94]); return s.fingers(side, curl)
FIST = (62, 78, 45); FLAT = (6, 8, 5); SOFT = (24, 34, 18)
def grip(s, side, p, pole=None, hand=(0, 0, 1), across=None, curl=FIST):
    g = 1 if side == '_l' else -1; return held(s, side, np.broadcast_to(np.asarray(p, float), (s.n, 3)), pole if pole is not None else [g * 0.7, -0.6, -0.5], hand, across if across is not None else [0, 1, 0], curl)
def kneeling(n, bend=0.0, drop=0.0, ahead=0.0, up=0.0, wide=0.13):
    """on both knees; up: 1 is upright, 0 sits on the heels"""
    s = body(n, 0, ahead, bend=bend, legs=False); f = lambda v: np.broadcast_to(np.asarray(v, float), (n,)); W = world(s.p, s.q)[0]; r = R.from_quat(world(s.p, s.q)[1][0, 0]); y = 0.31 + 0.17 * f(up) - f(drop); s.p[:, 1] += r.inv().apply(np.stack([np.zeros(n), y - W[:, I['pelvis'], 1], np.zeros(n)], 1))
    for sd, g in (('_l', 1), ('_r', -1)):
        H = world(s.p, s.q)[0][:, I['thigh' + sd]]; th = np.linalg.norm(RP[I['calf' + sd]] - RP[I['thigh' + sd]]); dy = H[:, 1] - 0.055; dz = np.sqrt(np.maximum(0, th * th - dy * dy - (g * wide - H[:, 0]) ** 2)); K = np.stack([np.full(n, g * wide), np.full(n, 0.055), H[:, 2] + dz], 1); s.aim('thigh' + sd, 'calf' + sd, K - H); s.kneecap(sd, [g * 0.12, 0.25, 1.0]); s.aim('calf' + sd, 'foot' + sd, [g * -0.06, 0.035, -1.0]); s.kneecap(sd, [g * 0.1, -1.0, 0.05]); s.aim('foot' + sd, 'ball' + sd, [0, -0.75, -0.65]); s.aim('ball' + sd, 'ball' + sd, [0, 0, 1]) if False else None
    return s
def handsup(n=97):
    s = stance(n, shift=0.0, hip=0, turn=0, feet=((0.1, 0), (-0.1, 0.02)), yaw=(10, 12)); w = 0.006 * T(n)[:, None]
    for sd, g in (('_l', 1), ('_r', -1)): grip(s, sd, np.array([g * 0.30, 1.66, 0.10]) + w * [1, 1, 0], [g, -0.4, -0.1], [g * -0.08, 0.99, -0.05], [g * -1, 0.0, 0.25], FLAT)
    return s
def cuffed(n=97):
    s = stance(n, shift=0.0, hip=0, turn=0, feet=((0.09, 0), (-0.09, 0.0)), yaw=(9, 10)); s.deg('spine_02', X_, 4).deg('neck_01', X_, 7)
    for sd, g in (('_l', 1), ('_r', -1)): grip(s, sd, [g * 0.055, 0.955, -0.165 - 0.02 * (g > 0)], [g, 0.1, -0.35], [g * -0.45, -0.85, -0.05], [g * -0.4, 0.4, 0.8], SOFT)
    return s
def press(n=61):
    """chest presses, two in a second, shoulders over the hands"""
    b = T(n, 4); s = kneeling(n, bend=38 + 2 * b, up=0.72, drop=0.012 * b, ahead=0.02)
    for sd, g in (('_l', 1), ('_r', -1)): grip(s, sd, np.stack([np.full(n, g * 0.018), 0.265 - 0.028 * b + (0.02 if g > 0 else 0), np.full(n, 0.62 + 0.01 * g)], 1), [g, 0.0, -0.1], [g * -0.55, -0.1, 0.83], [g * -0.8, 0.0, -0.6], (8, 12, 8))
    return s
def treat(n=121):
    """on the knees next to somebody, hands at work"""
    s = kneeling(n, bend=26 + 1.5 * T(n), up=0.35)
    for sd, g, ph in (('_l', 1, 0), ('_r', -1, 1.9)): grip(s, sd, np.stack([g * 0.10 + 0.05 * T(n, 2, ph), 0.36 + 0.03 * T(n, 3, ph), 0.52 + 0.04 * T(n, 2, ph + 1)], 1), None, [g * -0.3, -0.5, 0.8], [g * -0.8, 0.6, 0.1], SOFT)
    return s
def search(n=151):
    """pats somebody down from the shoulders to the ankles and up again"""
    k = keys(n, (0, 0), (0.45, 1), (0.55, 1), (1, 0)); pat = 0.012 * T(n, 9); s = body(n, drop=0.02 + 0.40 * k, ahead=-0.05 * k, bend=10 + 38 * k, feet=((0.17, 0.05), (-0.17, -0.12)), yaw=(12, 24), heel=(0, 0), look=0.35)
    for sd, g in (('_l', 1), ('_r', -1)): grip(s, sd, np.stack([g * (0.20 - 0.07 * k + pat), 1.36 - 0.98 * k, 0.48 + 0.04 * k], 1), [g, -0.5, -0.4], [0, 0.0, 1], [0, 1, 0.1], (10, 14, 8))
    return s
def shoulder(n=97):
    s = stance(n, shift=0.02, hip=2, feet=((0.08, 0), (-0.1, 0.03)), yaw=(8, 14)); s.deg('spine_02', Z_, -2.5); grip(s, '_r', [-0.125, 1.335, 0.155], [-0.5, -1, 0.1], [0.45, 0.75, -0.3], [0.8, 0.0, 0.6], FIST); return s
def board(n=97):
    s = stance(n, shift=0.0, hip=0, turn=0, feet=((0.08, 0), (-0.08, 0.0)), yaw=(9, 9))
    for sd, g in (('_l', 1), ('_r', -1)): grip(s, sd, [g * 0.185, 1.17, 0.27], [g, -0.8, -0.3], [g * -0.35, 0.35, 0.86], [g * -0.75, 0.66, -0.1], (48, 60, 30))
    return s
def floating(n=61):
    """treading water: the hands scull, the legs pedal"""
    s = body(n, bend=8 + 2 * T(n), legs=False, look=1.0)
    for sd, g, ph in (('_l', 1, 0), ('_r', -1, np.pi)): a = T(n, 1, ph); b = T(n, 1, ph + 1.4); H = world(s.p, s.q)[0][:, I['thigh' + sd]]; s.reach('thigh' + sd, 'calf' + sd, 'foot' + sd, H + np.stack([np.full(n, g * 0.09), -0.63 + 0.13 * a, 0.03 + 0.20 * b], 1), [g * 0.3, 0.2, 1]); s.kneecap(sd, [g * 0.3, 0.2, 1]); s.aim('foot' + sd, 'ball' + sd, [g * 0.2, -0.8, 0.55]); c = T(n, 1, 0); grip(s, sd, np.stack([g * (0.47 + 0.11 * c), 1.15 + 0.03 * T(n, 2), 0.26 + 0.07 * T(n, 1, 1.5)], 1), [g, -0.5, -0.6], [g * 0.35, 0.05, 0.93], [g * -0.9, 0.25, 0.3], FLAT)
    return s
def sweep(n=61):
    """pushes a broom from the right to the left and lifts it back"""
    k = T(n); up = np.maximum(0, T(n, 1, np.pi / 2)) * 0.05; s = body(n, drop=0.035, bend=15 + 2 * k, turn=11 * k, side=0.015 * k, feet=((0.15, 0.13), (-0.14, -0.08)), yaw=(6, 26)); low = np.stack([-0.05 + 0.10 * k, 0.87 + up, 0.36 + 0.02 * k], 1); hi = np.stack([0.02 - 0.06 * k, 1.22 + up, 0.22 + 0 * k], 1); u = unit(hi - low)
    grip(s, '_r', low, [-1, -0.2, -0.3], unit(np.stack([0.75 - 0 * k, 0 * k, 0.66 + 0 * k], 1)), u, FIST); return grip(s, '_l', hi, [1, 0.0, -0.2], [-0.8, 0.05, 0.6], u, FIST)
def bench(n=121):
    """stands at a table and works, folds or sorts"""
    k = T(n); s = body(n, drop=0.012, bend=14 + 1.2 * k, turn=5 * k, feet=((0.12, 0.03), (-0.12, -0.02)), look=0.1)
    for sd, g, ph in (('_l', 1, 0), ('_r', -1, 2.4)): grip(s, sd, np.stack([g * 0.17 + 0.10 * T(n, 1, ph), 1.015 + 0.045 * np.maximum(0, T(n, 2, ph)), 0.40 + 0.07 * T(n, 2, ph + 1.3)], 1), [g, -0.4, -0.5], [g * -0.32, -0.25, 0.9], [g * -0.62, 0.78, 0.05], SOFT)
    return s
def typing(n=121):
    """at a counter with a keyboard"""
    s = stance(n, shift=0.012, hip=1.5, feet=((0.09, 0), (-0.1, 0.02)), yaw=(9, 13)); s.deg('neck_01', X_, 7).deg('head', X_, 7)
    for sd, g, ph in (('_l', 1, 0), ('_r', -1, 1.2)): grip(s, sd, np.stack([g * 0.095 + 0.018 * T(n, 3, ph), 1.055 + 0.006 * T(n, 11, ph * 2), 0.36 + 0.008 * T(n, 5, ph)], 1), [g, -0.7, -0.4], [g * -0.22, -0.12, 0.96], [g * -0.45, 0.89, 0.05], (26, 32, 12))
    return s
def hose(n=61):
    k = T(n); s = body(n, drop=0.05, bend=9 + k, turn=5 * k, feet=((0.10, 0.22), (-0.15, -0.16)), yaw=(4, 40)); grip(s, '_r', np.stack([-0.17 - 0.004 * k, 1.05 + 0.005 * T(n, 5), 0.20 + 0 * k], 1), [-0.6, -0.3, -1], [0.05, 0.02, 1], [0.12, 0.99, 0], FIST); return grip(s, '_l', np.stack([-0.045 + 0.012 * k, 1.075 + 0.005 * T(n, 5), 0.44 + 0 * k], 1), [1, -0.7, 0], [-0.75, 0.25, 0.6], [-0.35, -0.55, -0.72], (48, 62, 36))
def namaste(n=97):
    k = keys(n, (0, 0), (0.22, 1), (0.72, 1), (1, 0)); bow = keys(n, (0, 0), (0.25, 0), (0.48, 1), (0.72, 0), (1, 0)); s = stance(n, shift=0.012, hip=1.5, turn=0, feet=((0.08, 0), (-0.09, 0.01)), yaw=(9, 12)); s.deg('spine_02', X_, 7 * bow).deg('neck_01', X_, 9 * bow).deg('head', X_, 7 * bow); rest = Pose(s.p, s.q)
    for sd, g in (('_l', 1), ('_r', -1)): grip(s, sd, [g * 0.012, 1.17, 0.235], [g, -0.35, 0.1], [g * 0.02, 0.93, 0.36], [g * -0.1, -0.35, 0.93], (3, 4, 3))
    from moves import NAMES as N; from scipy.spatial.transform import Slerp
    d = (s.q * rest.q).sum(2, keepdims=True); b = np.where(d < 0, -s.q, s.q); v = rest.q * (1 - k[:, None, None]) + b * k[:, None, None]; s.q = v / np.linalg.norm(v, axis=2, keepdims=True); return s
def opendoor(n=43):
    """a car door from outside: hand on the handle, pull, step back out of its way"""
    k = keys(n, (0, 0), (0.28, 0), (1, 1)); s = body(n, drop=0.02 + 0.02 * k, ahead=0.05 - 0.12 * k, bend=9 - 5 * k, turn=9 - 26 * k, feet=((0.11, 0.05), (-0.14, -0.10)), yaw=(8, 24)); relaxed(s, '_l'); return grip(s, '_r', keys(n, (0, [-0.18, 0.86, 0.12]), (0.26, [-0.12, 0.93, 0.52]), (0.4, [-0.13, 0.93, 0.48]), (1, [-0.40, 0.95, 0.20])), [-0.8, -0.8, -0.4], [0.25, 0.1, 0.95], [0.15, 0.95, 0.1], (55, 62, 30))
def shutdoor(n=34):
    k = keys(n, (0, 0), (0.55, 1), (1, 0.6)); s = body(n, drop=0.02, ahead=0.03 * k, bend=5 + 5 * k, turn=-18 + 30 * k, feet=((0.12, 0.08), (-0.13, -0.08)), yaw=(8, 22)); relaxed(s, '_l'); return grip(s, '_r', keys(n, (0, [-0.42, 1.12, 0.18]), (0.55, [-0.06, 1.12, 0.56]), (1, [-0.16, 0.95, 0.30])), [-0.9, -0.6, -0.2], [0.1, 0.55, 0.83], [0.8, 0.45, -0.3], FLAT)
def pullin(n=30):
    """sitting: the near hand pulls the car door shut. Only the arm is used"""
    s = body(n, turn=keys(n, (0, 18), (1, 0)), bend=4); relaxed(s, '_r'); return grip(s, '_l', keys(n, (0, [0.30, 1.10, 0.20]), (0.3, [0.72, 1.14, 0.30]), (0.8, [0.36, 1.08, 0.24]), (1, [0.28, 1.04, 0.28])), [0.6, -0.9, -0.2], [0.35, 0.05, 0.9], [-0.1, 1, 0], (55, 66, 34))
def boot(n=91):
    """lays things into the back of a car, one after the other"""
    k = keys(n, (0, 0), (0.42, 1), (0.6, 1), (1, 0)); s = body(n, drop=0.02 + 0.05 * k, ahead=-0.06 * k, bend=8 + 40 * k, turn=9 * T(n), feet=((0.14, 0.05), (-0.14, -0.04)), look=0.2)
    for sd, g in (('_l', 1), ('_r', -1)): grip(s, sd, np.stack([g * (0.17 + 0.05 * keys(n, (0, 0), (0.42, 0), (0.6, 1), (1, 0))), 0.98 - 0.20 * k, 0.38 + 0.32 * k], 1), [g, -0.3, -0.6], [g * -0.35, -0.2, 0.9], [g * -0.35, 0.93, 0.05], (30, 40, 22))
    return s
def bonnet(n=121):
    """one hand on the edge, the other busy in the engine"""
    s = body(n, drop=0.03, ahead=-0.05, bend=44 + 1.5 * T(n), turn=5 * T(n, 1, 1), feet=((0.16, 0.02), (-0.14, -0.10)), look=0.15); grip(s, '_l', [0.32, 0.90, 0.52], [1, 0.2, -0.6], [-0.3, -0.2, 0.93], [-0.3, 0.95, 0], (20, 26, 12)); return grip(s, '_r', np.stack([-0.08 + 0.05 * T(n, 2), 0.80 + 0.025 * T(n, 6), 0.68 + 0.04 * T(n, 2, 1.2)], 1), [-1, 0.3, -0.4], [0.2, -0.55, 0.8], [0.4, 0.75, 0.4], (45, 55, 30))
def rowing(n=49):
    """sitting on the bench of a boat, both oars"""
    k = T(n, 1, np.pi / 2); s = body(n, drop=0.5, bend=9 + 20 * k, feet=((0.12, 0.62), (-0.12, 0.62)), yaw=(4, 4), look=0.9); lift = 0.05 * T(n)
    for sd, g in (('_l', 1), ('_r', -1)): grip(s, sd, np.stack([np.full(n, g * 0.17), 0.80 + lift, 0.38 + 0.20 * k], 1), [g, -0.6, -0.4], [0, -0.1, 1], [g * -0.9, 0.35, 0], FIST)
    return s
CLIPS = {k.__name__ if k.__name__ != 'floating' else 'float': (k, dict(fps=f, loop=l)) for k, f, l in ((handsup, 8, 1), (cuffed, 8, 1), (press, 24, 1), (treat, 12, 1), (search, 14, 1), (shoulder, 8, 1), (board, 8, 1), (floating, 14, 1), (sweep, 14, 1), (bench, 12, 1), (typing, 14, 1), (hose, 14, 1), (namaste, 20, 0), (opendoor, 24, 0), (shutdoor, 24, 0), (pullin, 24, 0), (boot, 14, 1), (bonnet, 14, 1), (rowing, 14, 1))}
