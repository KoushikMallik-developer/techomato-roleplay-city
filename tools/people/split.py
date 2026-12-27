"""Once: a file for men and one for women out of every old one that held both."""
import glob, json, os, struct, sys, numpy as np
from export import Bin
K = {'f4': np.float32, 'i2': np.int16, 'u2': np.uint16, 'i1': np.int8, 'u1': np.uint8, 'u4': np.uint32}
d = os.path.normpath(os.path.dirname(os.path.abspath(__file__)) + '/../../public/assets/people/wear')
for f in glob.glob(d + '/*.bin'):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + n]); gs = [g for g in 'mf' if g in h]
    if len(gs) == 1 and f[:-4].endswith('_' + gs[0]): continue
    for g in gs:
        o = Bin()
        for k, (t, at, c) in h['at'].items():
            if k.endswith('_' + g): o.add(k, np.frombuffer(b, K[t], c, 4 + n + at), t)
        o.write(f'{f[:-4]}_{g}.bin', **{g: h[g]})
    os.remove(f)
print(len(glob.glob(d + '/*.bin')))
