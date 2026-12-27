"""The fine pictures of the heads as small files: four grey pictures side by side, row 0 is the bottom. in three sizes"""
import glob, os, sys, mh
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
OUT = os.path.normpath(os.path.dirname(os.path.abspath(__file__)) + '/../../public/assets/people/fine/')
def one(f):
    k = os.path.basename(f)[:-4]; im = Image.open(f); n = 0
    for s, ql in ((1024, 70), (512, 78), (256, 82)):
        o = f'{OUT}/{s}/{k}.webp'; os.makedirs(os.path.dirname(o), exist_ok=True)
        if os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(f): continue
        q = im if im.size[0] == s else Image.merge(im.mode, [c.resize((s, s), Image.LANCZOS) for c in im.split()]); big = Image.new('L', (2 * s, 2 * s)); [big.paste(c, ((i & 1) * s, (i >> 1) * s)) for i, c in enumerate(q.split())]; big.save(o, quality=ql, method=6)
    return k, os.path.getsize(f'{OUT}/1024/{k}.webp') // 1024, os.path.getsize(f'{OUT}/512/{k}.webp') // 1024, os.path.getsize(f'{OUT}/256/{k}.webp') // 1024
if __name__ == '__main__':
    fs = [f for f in sorted(glob.glob(mh.W + 'heads/*.png') + glob.glob(mh.W + 'fine/*.png')) if len(sys.argv) < 2 or os.path.basename(f)[:-4] in sys.argv[1:]]
    with ThreadPoolExecutor(8) as p: r = list(p.map(one, fs)); print(len(r), 'pictures', sum(x[1] for x in r), 'KB fine', sum(x[2] for x in r), 'KB middle', sum(x[3] for x in r), 'KB small')
