# Draws the page's HTML with the game's own style sheets (WeasyPrint, a print layout engine, not a browser) and tells where every box ended up.
# paint(html, w, h) gives a picture; boxes(html, w, h) gives [(element, x, y, w, h, ...)] for the size test.
import re, io, sys, logging, pathlib, functools
logging.disable(50)
import weasyprint, fitz, tinycss2, cssselect2
import weasyprint.html as wh
from PIL import Image, ImageChops, ImageFilter
R = pathlib.Path(__file__).resolve().parents[2]
def sheets():
    m = (R / 'client/src/main.jsx').read_text()
    return '\n'.join((R / 'client/src' / f).read_text() for f in re.findall(r"import '\./([\w/]+\.css)'", m))
def fits(q, w, h, touch):
    def one(c):
        c = c.strip(); m = re.match(r'\((max|min)-(width|height): ([\d.]+)(px|rem)\)', c)
        if m:
            v = w if m.group(2) == 'width' else h; k = float(m.group(3)) * (16 if m.group(4) == 'rem' else 1); return v <= k if m.group(1) == 'max' else v >= k
        if 'orientation' in c: return ('portrait' in c) == (h > w)
        if 'aspect-ratio' in c: a, b = re.search(r'(\d+) ?/ ?(\d+)', c).groups(); r = int(a) / int(b); return w / h <= r if 'max-' in c else w / h >= r
        if 'pointer: coarse' in c: return touch
        if 'hover: hover' in c: return not touch
        return False
    return any(all(one(c) for c in part.split(' and ')) for part in q.split(','))
def media(css, w, h, touch):
    out, i = '', 0
    while True:
        j = css.find('@media', i)
        if j < 0: return out + css[i:]
        out += css[i:j]; o = css.index('{', j); d, k = 1, o + 1
        while d: d += {'{': 1, '}': -1}.get(css[k], 0); k += 1
        if fits(css[j + 6:o], w, h, touch): out += media(css[o + 1:k - 1], w, h, touch)
        i = k
# the engine draws an inline SVG on its own, without our style sheet: give it the colour of its box and the rules that name its parts
SVG = ('fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'stroke-linecap')
def svg_rules(css):
    m = cssselect2.Matcher(); n = 0
    for r in tinycss2.parse_stylesheet(css, True, True):
        if r.type != 'qualified-rule': continue
        d = [(x.name, tinycss2.serialize(x.value).strip()) for x in tinycss2.parse_declaration_list(r.content, True, True) if x.type == 'declaration' and x.name in SVG]
        if not d: continue
        try:
            for q in cssselect2.compile_selector_list(r.prelude): m.add_selector(q, (n, d))
        except cssselect2.SelectorError: pass
        n += 1
    return m
def var(css):
    known = dict(re.findall(r'(--[\w-]+): ?([^;}]+)', css)); return lambda v: re.sub(r'var\((--[\w-]+)\)', lambda m: known.get(m.group(1), 'none'), v)
def dress(root, m, v):
    for e in cssselect2.ElementWrapper.from_html_root(root).iter_subtree():
        if not str(e.etree_element.tag).startswith('{http://www.w3.org/2000/svg}'): continue
        for *_, (n, d) in sorted(m.match(e), key=lambda k: (k[0], k[1])):
            for name, val in d: e.etree_element.set(name, v(val))
def rgba(c): return f'rgba({round(c.coordinates[0] * 255)},{round(c.coordinates[1] * 255)},{round(c.coordinates[2] * 255)},{c.alpha})' if hasattr(c, 'coordinates') else 'black'
_svg = wh.HTML_HANDLERS['{http://www.w3.org/2000/svg}svg']
# the engine forgets the gaps when it asks how wide a flexible row would like to be, and rounds a hair too narrow. A browser does neither
import weasyprint.layout.preferred as pf
def _gaps(box, items): g = box.style['column_gap']; g = getattr(g, 'value', g); return (len(items) - 1) * g if isinstance(g, (int, float)) and items else 0
def _wish(inner):
    def f(context, box, outer=True):
        wide = box.style['width']; wide = wide.value if getattr(wide, 'unit', '') == 'px' else None # a row with a width of its own is that wide
        if wide is not None:
            side = lambda n: getattr(box.style[n], 'value', box.style[n]) if getattr(box.style[n], 'unit', 'px') == 'px' and box.style[n] != 'auto' else 0
            pad = sum(side(n) for n in ('padding_left', 'padding_right', 'border_left_width', 'border_right_width')); full = wide if box.style['box_sizing'] == 'border-box' else wide + pad
            return full + side('margin_left') + side('margin_right') if outer else full - pad
        kids = [c for c in box.children if c.is_flex_item]
        if not kids: return pf.adjust(box, outer, 0)
        w = [inner(context, c) for c in kids]; row = box.style['flex_direction'].startswith('row')
        return pf.adjust(box, outer, sum(w) + _gaps(box, kids) + .2 if row and (inner is pf.max_content_width or box.style['flex_wrap'] == 'nowrap') else max(w))
    return f
pf.flex_min_content_width, pf.flex_max_content_width = _wish(pf.min_content_width), _wish(pf.max_content_width)
_line = pf.inline_max_content_width
pf.inline_max_content_width = lambda *a, **k: _line(*a, **k) + .15
# as many columns as fit: the engine makes one of them, a browser counts
import weasyprint.layout.grid as gr, weasyprint.layout.block as bl
_grid, _tracks, _now = gr.grid_layout, gr._get_template_tracks, []
def _px(v): v = getattr(v, 'value', v); return v if isinstance(v, (int, float)) else None
def _count(tracks):
    if not isinstance(tracks, tuple) or not _now: return tracks
    box, width = _now[-1]; gap = _px(box.style['column_gap']) or 0; out = []
    for t in tracks:
        if isinstance(t, tuple) and t and t[0] == 'repeat()' and not isinstance(t[1], int):
            size = next(x for i, x in enumerate(t[2]) if i % 2); low = _px(size[1]) if isinstance(size, tuple) and size[0] == 'minmax()' else _px(size); n = max(1, int((width + gap + .5) // (min(low or width, width) + gap)))
            if t[1] == 'auto-fit': n = min(n, max(1, len([c for c in box.children if c.is_in_normal_flow()])))
            t = (t[0], n, tuple((x if i % 2 == 0 or not (isinstance(x, tuple) and x[0] == 'minmax()') else ('minmax()', gr.Dimension(0, 'px') if hasattr(gr, 'Dimension') else x[1], x[2])) for i, x in enumerate(t[2])))
        out.append(t)
    return tuple(out)
gr._get_template_tracks = lambda tracks: _tracks(_count(tracks))
def _counted(context, box, bottom, skip, cb, *a, **k):
    w = box.width if isinstance(box.width, (int, float)) else cb.width if hasattr(cb, 'width') else cb[0]; _now.append((box, w))
    try: return _grid(context, box, bottom, skip, cb, *a, **k)
    finally: _now.pop()
gr.grid_layout = _counted
if hasattr(bl, 'grid_layout'): bl.grid_layout = _counted
def handle(element, box, get, base):
    c = rgba(box.style['color'])
    for e in element.iter():
        for k in ('fill', 'stroke'):
            if e.get(k) == 'currentColor': e.set(k, c)
    return _svg(element, box, get, base)
wh.HTML_HANDLERS['{http://www.w3.org/2000/svg}svg'] = handle
from weasyprint.text.fonts import FontConfiguration
FONTS = FontConfiguration()
TALL = 14000 # one long page, or the engine would cut a long list in pieces at the end of the screen
SAFE = {'t': 0, 'r': 0, 'b': 0, 'l': 0}
@functools.lru_cache(64)
def ready(w, h, touch, size, safe): css = css_for(w, h, touch, size, dict(safe) if safe else SAFE); return css, weasyprint.CSS(string=css, font_config=FONTS), svg_rules(css), var(css)
def css_for(w, h, touch=False, size=1, safe=SAFE):
    css = re.sub(r'/\*.*?\*/', '', sheets(), flags=re.S)
    css = re.sub(r'@keyframes [\w-]+ \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}', '', css); css = media(css, w, h, touch)
    root = min(max(14, min(h * .0148, w * .00834)), 40) * size
    css = re.sub(r'html \{ font-size: [^}]*\}', f'html {{ font-size: {root:.3f}px; }}', css)
    css = re.sub(r'env\(safe-area-inset-(\w)\w*(?:, ?0px)?\)', lambda m: f"{safe[m.group(1)]}px", css)
    css = re.sub(r'minmax\(min\(([\d.]+rem), ?100%\)', r'minmax(\1', css)
    css = re.sub(r'([\d.]+)dvh', r'\1vh', css); css = re.sub(r'(?<![\w-])([\d.]+)vh\b', lambda m: f'{float(m.group(1)) * h / 100:.2f}px', css); css = re.sub(r'(?<![\w-])([\d.]+)vw\b', lambda m: f'{float(m.group(1)) * w / 100:.2f}px', css)
    css = re.sub(r'inset: ([^;}]+)', lambda m: (lambda v: f'top: {v[0]}; right: {v[1 % len(v)]}; bottom: {v[0 if len(v) < 3 else 2]}; left: {v[1 % len(v) if len(v) < 4 else 3]}')(m.group(1).split()), css)
    css = re.sub(r'place-(items|content): (\w+)', r'align-\1: \2; justify-\1: \2', css); css = css.replace('url(/assets', f'url(file://{R}/public/assets')
    css = css.replace('position: fixed', 'position: absolute'); css = re.sub(r'unicode-range:[^;}]*;?', '', css); css = re.sub(r'(?<![\w-])button(?![\w-])', 'x-b', css); css = css.replace(':disabled', '[disabled]'); css = re.sub(r'([^{}]+)(\{)', lambda m: re.sub(r'(?<![\w.-])(input|textarea|select)(?![\w\[-])(:not\([^)]*\))*', lambda k: '.pick' if k.group(1) == 'select' else '.faux', m.group(1)) + m.group(2), css)
    sign = ''.join(f"@font-face{{font-family:'Bricolage Grotesque';font-weight:{q};src:url(file://{R}/node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-{q}-normal.woff2)}}" for q in (700, 800))
    return sign + css + f'@page{{size:{w}px {TALL}px;margin:0}} body{{background:none!important;overflow:visible}} html,body,#root{{height:{h}px;width:{w}px}} #root{{position:relative}} x-b{{display:inline-block}} .faux{{display:block;overflow:hidden;white-space:nowrap}} .faux.area{{white-space:normal}} .hint{{color:#9299a8!important}} ' + '.purse em{display:none} .slide{height:.4375rem!important;min-height:0!important;border-radius:.25rem;background:#0b0d11!important} .slide i{display:block;height:100%;background:#ef5236}'
def tidy(html):
    html = html.replace('<button', '<x-b').replace('</button', '</x-b')
    for a in ('src="', 'url(', 'url(&quot;'): html = html.replace(a + '/assets', f'{a}file://{R}/public/assets')
    return html
def layout(html, w, h, **o):
    kind = (re.match(r'<!--(.*?)-->', html) or [0, ''])[1]; touch = 'touch' in kind.split()
    doc = weasyprint.HTML(string=f'<html><body class="{kind}"><div id="root">{tidy(html)}</div></body></html>', base_url=str(R)); _, sheet, m, v = ready(w, h, touch, o.get('size', 1), tuple(sorted(o['safe'].items())) if o.get('safe') else None); dress(doc.etree_element, m, v); return doc.render(stylesheets=[sheet], font_config=FONTS)
def paint(html, w, h, png=None, scale=1, **o):
    pg = fitz.open(stream=layout(html, w, h, **o).write_pdf())[0]; k = scale * w / pg.rect.width; m = pg.get_pixmap(matrix=fitz.Matrix(k, k), clip=fitz.Rect(0, 0, pg.rect.width, pg.rect.width * h / w), alpha=True); ui = Image.open(io.BytesIO(m.tobytes('png'))).convert('RGBA').resize((w * scale, h * scale))
    bg = Image.open(png).convert('RGBA').resize(ui.size) if png else Image.new('RGBA', ui.size, '#17181c')
    if html.startswith('<!--') and 'knocked' in html[:60]: bg = bg.convert('L').point(lambda v: int(v * .52)).convert('RGBA')
    if 'class="hud' in html: # the engine knows no text-shadow: the same soft shadow, made from the shape of the words
        a = ui.getchannel('A').point(lambda v: 255 if v > 250 else 0)
        for r, k, dy in ((1.1, .8, 1), (5, .42, 0)): sh = Image.new('RGBA', ui.size, (0, 0, 0, 0)); sh.putalpha(ImageChops.offset(a.filter(ImageFilter.GaussianBlur(r * scale)), 0, dy).point(lambda v: int(v * k))); bg.alpha_composite(sh)
    bg.alpha_composite(ui); return bg.convert('RGB')
if __name__ == '__main__':
    name, w, h, png = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4] if len(sys.argv) > 4 else ''
    paint(pathlib.Path(f'/tmp/shots/{name}.html').read_text(), w, h, png or None).save(f'/tmp/shots/{name}.png')
