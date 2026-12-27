# python pages.py prefix width height columns names... [> /tmp/shots/pages.png] : lays screens that screens.js saved side by side, over their own 3D picture if there is one. SIZE=1.3 for the largest text
import sys, os, re, pathlib
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
import paint
def one(a):
    f, w, h = a; html = pathlib.Path(f'/tmp/shots/{f}.html').read_text(); png = f'/tmp/shots/{f}_3d.png'
    return paint.paint(html, w, h, png if os.path.exists(png) else None, size=float(os.environ.get('SIZE', 1))).convert('RGB')
if __name__ == '__main__':
    pre, w, h, k, names = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5:]
    with ProcessPoolExecutor(4) as ex: pics = list(ex.map(one, [(f'{pre}_{n}', w, h) for n in names]))
    W = min(w, 2400 // k); H = W * h // w; out = Image.new('RGB', (k * (W + 6), ((len(pics) + k - 1) // k) * (H + 6)), '#ff00ff')
    for i, p in enumerate(pics): out.paste(p.resize((W, H)), ((i % k) * (W + 6), (i // k) * (H + 6)))
    out.save('/tmp/shots/pages.png'); print('/tmp/shots/pages.png', out.size)
