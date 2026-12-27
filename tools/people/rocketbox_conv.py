import glob, os, sys
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
def one(f):
    n = f.split('/')[-3]; b = os.path.basename(f)[:-4]; o = f'/root/work/rb/raw/{n}__{"_".join(b.split("_")[1:])}.png'
    if not os.path.exists(o): Image.open(f).save(o, compress_level=1)
if __name__ == '__main__': 
    with ProcessPoolExecutor(8) as p: list(p.map(one, glob.glob('/root/work/rb/src/Assets/Avatars/*/*/Textures/*.tga')))
