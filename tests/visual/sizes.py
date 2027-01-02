# [FULL=1] [PART=1/4] python sizes.py [prefix] [screen] : without FULL six sizes, with it all of them. PART splits a long run.
# It needs three runs of screens.js, for the three ways to play: SIZE=1600x900 node ui.js screens.js s, SIZE=800x600 ... sn (a narrow window), TOUCH=1 SIZE=844x390 ... st (thumbs), all with FLAT=1. Lays every page out at every screen size, and says what is cut off, hidden, on top of something else or too small for a finger.
# A print layout engine does the arithmetic (see paint.py). It is strict about boxes, but it is not a browser: real phones still have the last word.
import re, sys, os, pathlib, time
from concurrent.futures import ProcessPoolExecutor
import paint
SIZES = [(320, 568, 't'), (568, 320, 't'), (360, 740, 't'), (390, 844, 't'), (844, 390, 't'), (932, 430, 't'), (768, 1024, 't'), (1024, 768, 't'), (1180, 820, 't'), (800, 600, 'k'), (1024, 768, 'k'), (1366, 768, 'k'), (1600, 900, 'k'), (1920, 1080, 'k'), (2560, 1080, 'k'), (3440, 1440, 'k'), (3840, 2160, 'k')]
QUICK = [(320, 568, 't'), (800, 600, 'k'), (844, 390, 't'), (390, 844, 't'), (768, 1024, 't'), (1366, 768, 'k'), (3440, 1440, 'k')]
BIG = [(390, 844, 't', 1.3), (844, 390, 't', 1.3), (1366, 768, 'k', 1.3)] # the largest text size
NOTCH = [(844, 390, 't', 1, {'t': 0, 'r': 47, 'b': 21, 'l': 47}), (390, 844, 't', 1, {'t': 47, 'r': 0, 'b': 34, 'l': 0})]
def cls(b): e = getattr(b, 'element', None); return (e.get('class') or '').split() if e is not None else []
def tag(b): e = getattr(b, 'element', None); return str(e.tag).split('}')[-1] if e is not None else ''
def name(b, chain):
    c = cls(b); t = ''.join(b.element.itertext()).strip()[:34] if getattr(b, 'element', None) is not None else ''
    up = next(('.'.join(['', *cls(q)]) for q in reversed(chain) if cls(q)), ''); return f"{up} {tag(b)}{'.' + '.'.join(c) if c else ''}{f' “{t}”' if t else ''}".strip()
def rect(b): return (b.position_x + (b.margin_left if isinstance(b.margin_left, (int, float)) else 0), b.position_y + (b.margin_top if isinstance(b.margin_top, (int, float)) else 0), b.border_width(), b.border_height())
def walk(b, chain, view, clip, out, depth=0):
    import weasyprint.formatting_structure.boxes as B
    # view: the part that can be seen or scrolled to. clip: (box, free x, free y) of the nearest box that hides what sticks out
    try: st = b.style
    except AttributeError: return
    if {'marks'} & set(cls(b)): return # signs on the map: tests/map.test.js looks after them
    if {'mkinds'} & set(cls(b)) and out.get('row'): return # a row that moves sideways under a thumb
    if st['visibility'] == 'hidden' or (st['opacity'] == 0): return
    if isinstance(b, B.TextBox):
        if b.text.strip(): out['text'].append((b.position_x, b.position_y, b.width, b.height, b.text.strip(), tuple(id(q) for q in chain), chain, clip))
        return
    if hasattr(b, 'children') or isinstance(b, B.ReplacedBox):
        el = getattr(b, 'element', None)
        if el is not None and tag(b) not in ('html', 'body') and 'x-b' == tag(b) or 'faux' in cls(b) or 'tick' in cls(b):
            if not isinstance(b, B.TextBox) and isinstance(b.width, (int, float)) and not any(getattr(q, 'element', None) is el for q in chain): # the engine wraps words in a second box of the same element
                out['press'].append((*rect(b), b, tuple(id(q) for q in chain), chain, clip))
        if st['overflow'] != 'visible':
            x, y, w, h = rect(b); scroll = st['overflow'] in ('auto', 'scroll') and True; clip = clip + [(x, y, w, h, scroll, b)]
        for c in getattr(b, 'children', ()): walk(c, chain + [b], view, clip, out, depth + 1)
SIDE = {'tabs', 'items', 'bar', 'catbar'} # these are meant to be pushed sideways
def shown(x, y, w, h, clip):
    # the part of a box that shows without scrolling, and whether scrolling down brings the rest
    for cx, cy, cw, ch, scroll, b in clip:
        X, Y = max(x, cx), max(y, cy); w, h = min(x + w, cx + cw) - X, min(y + h, cy + ch) - Y; x, y = X, Y
        if w <= 0 or h <= 0: return None
    return x, y, w, h
def check(html, w, h, mode, size=1, safe=None):
    k = 'knocked ' if 'knocked' in html[:60] else ''; slim = mode == 't' or w < 940 or h < 540; rem = min(40, max(14, min(h * .0148, w * .00834))) * size; tight = slim and (w - sum((safe or {}).get(q, 0) for q in 'lr')) / rem < (24 if h > w else 55) # as input.js does it
    page = re.sub(r'^<!--.*?-->', f"<!--{k}{'slim ' if slim else ''}{'tight ' if tight else ''}{'touch' if mode == 't' else ''}-->", html); doc = paint.layout(page, w, h, size=size, **({'safe': safe} if safe else {}))
    out = {'text': [], 'press': [], 'row': slim}; root = doc.pages[0]._page_box; walk(root, [], None, [], out); bad = []
    if len(doc.pages) > 1: pass # a page that scrolls (the door) is longer than the screen
    long_page = 'class="gate"' in html
    def side_ok(chain): return any(SIDE & set(cls(q)) for q in chain)
    top = 'veil' if 'class="veil' in html else 'knock' if 'class="knock' in html else None
    def front(chain): return top is None or any(top in cls(q) for q in chain)
    for x, y, tw, th, t, ids, chain, clip in out['text']:
        if not front(chain): continue
        dots = next((q for q in chain[-4:] if q.style['text_overflow'] == 'ellipsis'), None)
        if dots is not None and any(rect(dots)[0] + rect(dots)[2] > c[0] + c[2] + 1.5 for c in clip if c[5] is not dots) and not side_ok(chain): bad.append(f'the box for “{t[:40]}” is wider than its window')
        if 'hint' in cls(chain[-1]) or dots is not None: continue # ends in three dots, on purpose
        y, th = y + th * .14, th * .72 # the letters themselves, without the air above and below
        if (x < -1 or x + tw > w + 1) and not side_ok(chain): bad.append(f'off the side: “{t[:40]}” in {name(chain[-1], chain[:-1])[:80]}')
        elif not clip and not long_page and (y < -1 or y + th > h + 1): bad.append(f'off the screen: “{t[:40]}”')
        for cx, cy, cw, ch, scroll, b in clip:
            if side_ok([b]) or side_ok(chain): continue
            if any(q.style['text_overflow'] == 'ellipsis' for q in chain[-4:]): continue
            if any('illsign' in cls(q) for q in chain): continue # the engine measures it before it is moved up onto the map
            if x + tw > cx + cw + 1.5 or x < cx - 1.5: bad.append(f'cut at the side: “{t[:40]}” in {name(b, [])[:60]}'); break
            if not scroll and (y + th * .8 > cy + ch + 1 or y + th * .2 < cy - 1) and 'chat' not in str([cls(q) for q in chain]) and not any(s for *_, s, _b in clip[clip.index((cx, cy, cw, ch, scroll, b)):]): bad.append(f'cut below: “{t[:40]}” in {name(b, [])[:60]}'); break
        # words that leave the box they are written in
        own = next((q for q in reversed(chain) if tag(q) == 'x-b' or {'pill', 'tab', 'tag', 'tile'} & set(cls(q))), None)
        if own is not None and isinstance(own.width, (int, float)):
            ox, oy, ow, oh = rect(own)
            if (x + tw > ox + ow + 1.5 or x < ox - 1.5 or y + th * .8 > oy + oh + 1) and not any(q.style['text_overflow'] == 'ellipsis' for q in chain[-4:]): bad.append(f'words outside their box: “{t[:40]}” in {name(own, [])[:60]}')
    p = [q for q in out['press'] if front(q[6])]
    for x, y, pw, ph, b, ids, chain, clip in p:
        if (x < -1 or x + pw > w + 1) and not side_ok(chain): bad.append(f'button off the side: {name(b, chain)[:90]}')
        if not clip and not long_page and (y < -1 or y + ph > h + 1): bad.append(f'button off the screen: {name(b, chain)[:90]}')
        if mode == 't' and not {'tick'} & set(cls(b)) and tag(b) == 'x-b' and 'link' not in cls(b) and (min(pw, ph) < 32 or max(pw, ph) < 40): bad.append(f'too small for a finger ({pw:.0f} x {ph:.0f}): {name(b, chain)[:90]}')
    # two things you can press, or two lines of words, on top of each other
    seen = [(q, shown(*q[:4], q[7])) for q in p]; seen = [(q, r) for q, r in seen if r]
    for i, (a, r) in enumerate(seen):
        for b, s in seen[i + 1:]:
            if id(a[4]) in b[5] or id(b[4]) in a[5]: continue
            ox, oy = min(r[0] + r[2], s[0] + s[2]) - max(r[0], s[0]), min(r[1] + r[3], s[1] + s[3]) - max(r[1], s[1])
            if ox > 2 and oy > 2 and not over(a, b): bad.append(f'on top of each other: {name(a[4], a[6])[:70]} and {name(b[4], b[6])[:70]}')
    words = [(q, shown(q[0], q[1] + q[3] * .14, q[2], q[3] * .72, q[7])) for q in out['text'] if front(q[6])]; words = sorted([(q, r) for q, r in words if r], key=lambda k: k[1][1])
    for i, (a, r) in enumerate(words):
        for b, s in words[i + 1:]:
            if s[1] > r[1] + r[3]: break
            ox, oy = min(r[0] + r[2], s[0] + s[2]) - max(r[0], s[0]), min(r[1] + r[3], s[1] + s[3]) - max(r[1], s[1])
            if ox > 3 and oy > min(r[3], s[3]) * .38 and not over(a, b): bad.append(f'words on words: “{a[4][:30]}” and “{b[4][:30]}”')
    return list(dict.fromkeys(bad))
FLOAT = {'item', 'ask', 'topline', 'open', 'notice', 'lowsign', 'veil', 'square', 'maptip', 'stickzone', 'touchpad'} # these lie over other things on purpose
def over(a, b): ca, cb = a[6] if len(a) > 7 else a[6], b[6]; return any(FLOAT & set(cls(q)) for q in ca) != any(FLOAT & set(cls(q)) for q in cb)
def job(a):
    n, args = a; html = pathlib.Path(f'/tmp/shots/{n}.html').read_text(); html = re.sub(r'data:image/png;base64,[A-Za-z0-9+/=]+', 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', html)
    html = re.sub(r'<!--under-->.*?<!--end-->', '', html, flags=re.S) # what lies under a window is looked at on its own page
    try: return n, args, check(html, *args)
    except Exception as e: return n, args, [f'could not be laid out: {type(e).__name__} {str(e)[:80]}']
if __name__ == '__main__':
    pre, only = (sys.argv[1] if len(sys.argv) > 1 else 's'), (sys.argv[2] if len(sys.argv) > 2 else ''); t0 = time.time()
    k, n_, t = [sorted(f[:-5] for f in os.listdir('/tmp/shots') if f.endswith('.html') and re.match(rf'{pre}{m}_', f) and any(q in f for q in only.split(','))) for m in ('', 'n', 't')]
    part, of = map(int, os.environ.get('PART', '1/1').split('/')); jobs = [(n, s) for s in (SIZES + BIG + NOTCH if os.environ.get('FULL') else QUICK) for n in (t if s[2] == 't' else n_ if s[0] < 940 or s[1] < 540 else k)][part - 1::of]; found, n = {}, 0
    with ProcessPoolExecutor(os.cpu_count()) as p:
        for name_, args, bad in p.map(job, jobs, chunksize=6):
            n += 1
            for b in bad: found.setdefault((name_.split('_', 1)[1], b), []).append(f'{args[0]}x{args[1]}' + (f' text {args[3]}' if len(args) > 3 and args[3] != 1 else '') + (' notch' if len(args) > 4 else ''))
    for (s, b), l in sorted(found.items()): print(f'{s}: {b}  [{", ".join(l[:6])}{f", and {len(l) - 6} more" if len(l) > 6 else ""}]')
    print(f'{n} pages laid out, {len(found)} faults, {time.time() - t0:.0f} s'); sys.exit(1 if found or not n else 0)
