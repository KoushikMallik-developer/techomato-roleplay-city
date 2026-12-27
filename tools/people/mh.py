"""Reads the MakeHuman base mesh, shape targets, joints and weights (all CC0). Only adult shapes are ever read."""
import json, os, re, numpy as np
D = os.environ.get('MAKEHUMAN', '/home/claude/makehumancommunity/makehuman') + '/makehuman/data/'
W = os.environ.get('PEOPLE_WORK', '/root/work/people') + '/'
BAD = re.compile(r'child|baby|genital|breast|bulge|pregnant')
def base():
    v, vt, F, g = [], [], {}, None
    for l in open(D + '3dobjs/base.obj'):
        q = l.split()
        if not q: continue
        if q[0] == 'v': v.append([float(x) for x in q[1:4]])
        elif q[0] == 'vt': vt.append([float(x) for x in q[1:3]])
        elif q[0] == 'g': g = q[1]
        elif q[0] == 'f': F.setdefault(g, []).append([[int(a) - 1 for a in w.split('/')[:2]] for w in q[1:]])
    return np.array(v) * 0.1, np.array(vt), {k: np.array(x) for k, x in F.items()}
_c = {}
def target(name):
    if BAD.search(name): raise ValueError('not used here: ' + name)
    if name not in _c:
        a = np.zeros((19158, 3))
        for l in open(D + 'targets/' + name + '.target'):
            if l[0] != '#' and l.strip(): q = l.split(); a[int(q[0])] = [float(x) * 0.1 for x in q[1:4]]
        _c[name] = a
    return _c[name]
def both(name): return target(name.replace('*', 'l', 1)) + target(name.replace('*', 'r', 1)) if '*' in name else target(name)
RACES = ['african', 'asian', 'caucasian']
def shape(g, age='young', muscle='average', weight='average', race=None, form=True):
    r = [target(f'macrodetails/{q}-{g}-{age}') for q in ([race] if race else RACES)]
    return target(f'macrodetails/universal-{g}-{age}-{muscle}muscle-{weight}weight') + sum(r) / len(r) + sum(both(n) * k for n, k in (FORM[g].items() if form else ()))
# men: narrow hips, slim thighs, a broad back. women: a waist, slimmer thighs
FORM = {'male': {'hip/hip-scale-horiz-decr': 0.35, 'armslegs/*-upperleg-scale-horiz-decr': 0.35, 'armslegs/*-upperleg-fat-decr': 0.3, 'torso/torso-vshape-incr': 0.2, 'measure/measure-shoulder-dist-incr': 0.25, 'armslegs/*-lowerleg-muscle-incr': 0.25, 'armslegs/*-upperarm-muscle-incr': 0.2, 'measure/measure-neck-circ-incr': 0.15, 'buttocks/buttocks-volume-incr': 0.25},
        'female': {'armslegs/*-upperleg-fat-decr': 0.45, 'armslegs/*-upperleg-scale-horiz-decr': 0.35, 'measure/measure-waist-circ-decr': 0.25, 'torso/torso-scale-horiz-decr': 0.12, 'measure/measure-shoulder-dist-decr': 0.2, 'armslegs/*-lowerleg-muscle-incr': 0.1}}
def rig(): return json.load(open(D + 'rigs/default.mhskel'))
def weights(): return json.load(open(D + 'rigs/default_weights.mhw'))['weights']
