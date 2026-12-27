"""Writes shared/cloth.js: the colours each piece of clothing was photographed in, for its men's and its women's cut."""
import glob, json, os, mh
from photo import MADE
C = {n: json.load(open(f'{mh.W}cols/{n}.json')) for n in MADE}; out = os.path.normpath(os.path.dirname(os.path.abspath(__file__)) + '/../../shared/cloth.js')
open(out, 'w').write("// Made by tools/people/catalog.py: the colours of each piece as it was photographed, [cloth, second colour], for him and for her.\nexport const CLOTH = {\n" + ''.join(f"  {n}: {{ m: ['{c['m'][0]}', '{c['m'][1]}'], f: ['{c['f'][0]}', '{c['f'][1]}'] }},\n" for n, c in C.items()) + '};\n'); print(len(C))
