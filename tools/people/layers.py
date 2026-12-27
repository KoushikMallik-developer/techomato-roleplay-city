"""Step 7. The painted layers as small files for the browser (four grey pictures side by side; row 0 is the bottom)."""
import glob, os, sys, mh
from PIL import Image
OUT = os.path.normpath(os.path.dirname(os.path.abspath(__file__)) + '/../../public/assets/people/layers/'); os.makedirs(OUT, exist_ok=True); n = 0
for f in sorted(glob.glob(mh.W + 'layers/*.png')):
    k = os.path.basename(f)[:-4]
    if len(sys.argv) > 1 and k not in sys.argv[1:]: continue
    o = f'{OUT}/{k}.webp'
    if len(sys.argv) < 2 and os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(f): continue
    im = Image.open(f); im = Image.merge(im.mode, [c.resize((512, 512), Image.LANCZOS) for c in im.split()]) if im.size != (512, 512) else im; big = Image.new('L', (1024, 1024)); [big.paste(c, ((i & 1) * 512, (i >> 1) * 512)) for i, c in enumerate(im.split())]; big.save(f'{OUT}/{k}.webp', quality=80, method=6); n += os.path.getsize(f'{OUT}/{k}.webp')
print(n // 1024, 'KB')
