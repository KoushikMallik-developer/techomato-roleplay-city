# Lays the page's HTML over the 3D picture, using the game's own style sheet (WeasyPrint, a print layout engine, not a browser).
import sys, re, logging, pathlib, io
logging.disable(50)
import weasyprint, fitz
from PIL import Image
name, w, h, png = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
R = pathlib.Path(__file__).resolve().parents[2]; css = (R / 'client/src/styles.css').read_text(); html = pathlib.Path(f'/tmp/shots/{name}.html').read_text(); kind = (re.match(r'<!--(\w*)-->', html) or [0, ''])[1]
def length(m):
    f, a = m.group(1), [x.strip() for x in m.group(2).split(',')]
    def px(x):
        for u, k in (('vw', w / 100), ('vh', h / 100), ('px', 1)):
            if x.endswith(u): return float(x[:-2]) * k
        return None
    v = [px(x) for x in a]
    if f == 'clamp': return f'{max(v[0], min(v[1], v[2]))}px'
    k = [x for x in v if x is not None]
    return f'{min(k)}px' if k else a[0]
css = re.sub(r'@keyframes [\w-]+ \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}', '', css); css = re.sub(r'\b(min|clamp)\(([^()]*)\)', length, css); css = css.replace('inset: 0', 'top: 0; left: 0; right: 0; bottom: 0').replace('place-items: center', 'align-items: center; justify-items: center').replace('place-content: center', 'align-content: center; justify-content: center')
def fits(q):
    def one(c):
        m = re.match(r'\((max|min)-(width|height): (\d+)px\)', c)
        if m: v = w if m.group(2) == 'width' else h; return v <= int(m.group(3)) if m.group(1) == 'max' else v >= int(m.group(3))
        return ('portrait' in c) == (h > w) if 'orientation' in c else False
    return any(all(one(c.strip()) for c in part.split(' and ')) for part in q.split(','))
css = re.sub(r'env\([^()]*\)', '0px', css); css = re.sub(r'calc\((\d+)px \+ 0px\)', r'\1px', css); css = css.replace('overflow-x: auto', 'overflow: hidden')
css = re.sub(r'@media ([^{]+?) \{((?:[^{}]*\{[^{}]*\})*)\s*\}', lambda m: m.group(2) if fits(m.group(1)) else '', css); css = css.replace('url(/assets', f'url(file://{R}/public/assets'); css = re.sub(r'(\d+)vh', lambda m: f'{int(m.group(1)) * h / 100}px', css)
faces = ''.join(f"@font-face{{font-family:'{n}';font-weight:{q};src:url(file://{R}/node_modules/@fontsource/{d}/files/{d}-latin-{q}-normal.woff2)}}" for n, d, l in [('Bricolage Grotesque', 'bricolage-grotesque', (700, 800)), ('Instrument Sans', 'instrument-sans', (400, 600, 700)), ('JetBrains Mono', 'jetbrains-mono', (500,))] for q in l)
extra = f'@page{{size:{w}px {h}px;margin:0}} body{{background:none!important}} html,body,#root{{height:{h}px;width:{w}px}} .faux{{display:flex;align-items:center;}} label .faux,.pay .faux{{min-height:42px;border:1.5px solid #8884;border-radius:12px;padding:0 14px;font-weight:400}} .switch .faux{{width:22px;min-height:22px;padding:0;justify-content:center}} .door .faux{{min-height:48px;background:#fff}} .veil,.loading,.down{{height:{h}px}} .purse em{{display:none}} .veil{{display:flex;align-items:center;justify-content:center}} x-b{{display:block}} x-b[disabled]{{opacity:.45}} .btn{{height:42px}} .btn.small{{height:34px}} .btn.big{{height:54px}} .tabs x-b,.tabs{{display:flex}} .tabs x-b{{align-items:center;justify-content:center;height:38px}} .looks{{display:flex}} .looks x-b{{width:50px;height:66px;flex:none}} .looks img{{width:46px;height:62px}} .items>x-b{{display:block;height:134px}} .items img{{width:128px;height:88px}} .items .homecard{{height:144px}} .items .homecard img{{width:176px;height:99px}} .items x-b>span{{display:block}} .say{{display:inline-flex}} .cars img{{height:220px;object-fit:cover}} kbd{{display:inline-block;text-align:center;line-height:22px;padding:0 5px}} .places li>b{{line-height:26px;text-align:center;display:block}} .places span{{width:110px}} .places .btn{{flex:none}} .cat .tabs>x-b{{display:block;line-height:38px}} .services article{{display:block}} .goods{{display:flex;flex-wrap:wrap}} .goods>*{{display:block;width:142px}} .goods.small>*{{width:104px}} .goods>*>span,.goods>*>small{{display:block}} .goods>*>svg{{height:104px}} .goods.small>*>svg{{height:78px}} .keep .faux{{min-height:30px;width:54px;padding:0 6px}} .panel .body{{overflow:hidden}}'
PHONE = '.gate,.door,.door>div,.door form{display:block} .door form>*,.door>div>*{margin-bottom:14px} .looks{flex-wrap:wrap} .stickzone{display:block} .items>x-b{height:112px} .items img{width:92px;height:66px} .items .homecard{width:128px;height:112px} .items .homecard img{width:128px;height:72px} .menu{display:flex;flex-wrap:wrap} .menu>x-b{width:110px;display:block;text-align:center;height:76px} .menu span{display:block}' if min(w, h) < 600 else ''
# WeasyPrint makes a flex box that should fit its text too narrow, so the ones that hold one line of text are drawn as plain lines. A browser needs none of this.
extra += '.score{width:158px} .task .row span{white-space:nowrap} .where{display:block} .where>*{display:inline;margin-right:14px} .where>:last-child{margin-right:0} .btn{display:inline-block;line-height:39px;text-align:center;vertical-align:middle} .btn.small{line-height:31px} .btn.big{line-height:51px} .btn>*{display:inline-block;vertical-align:middle;line-height:20px} .btn svg{vertical-align:middle;margin-right:7px} .btn kbd{margin-left:6px} .money{display:inline-block} .money svg{vertical-align:-3px;margin-right:4px} .prompt span,.announce,.mic{display:block;line-height:28px} .prompt kbd{line-height:28px;margin-right:10px} .bar x-b{display:inline-block;line-height:38px;vertical-align:middle} .bar svg{vertical-align:middle;margin-right:7px} .tag{white-space:nowrap} .items>x-b{height:140px} .panel>footer{display:block;text-align:right} .panel>footer .btn{margin-left:10px}'
css = re.sub(r'(?<![\w-])button(?![\w-])', 'x-b', css); html = html.replace('<button', '<x-b').replace('</button', '</x-b')
def ink(m):
    before = html[max(0, m.start() - 260):m.start()]; tail = before[-90:]; c = '#17181c' if 'class="gate"' in html and 'class="hero"' not in before and 'btn' not in tail else '#e7e8ec'
    if 'class="money"' in tail[-40:]: c = '#ffd35a'
    if 'class="on"' in tail[-60:]: c = '#17181c'
    return f'stroke="{c}"'
html = re.sub(r'stroke="currentColor"', ink, html)
html = html.replace('src="/assets', f'src="file://{R}/public/assets').replace('url(/assets', f'url(file://{R}/public/assets').replace('url(&quot;/assets', f'url(&quot;file://{R}/public/assets')
pdf = weasyprint.HTML(string=f'<html><body class="{kind}"><div id="root">{html}</div></body></html>', base_url=str(R)).write_pdf(stylesheets=[weasyprint.CSS(string=faces + css + extra + PHONE)])
pg = fitz.open(stream=pdf)[0]; m = pg.get_pixmap(matrix=fitz.Matrix(w / pg.rect.width, h / pg.rect.height), alpha=True); ui = Image.open(io.BytesIO(m.tobytes('png'))).convert('RGBA').resize((w, h))
bg = Image.open(png).convert('RGBA') if png else Image.new('RGBA', (w, h), '#17181c'); bg = bg.convert('L').point(lambda v: int(v * .52)).convert('RGBA') if kind == 'knocked' else bg; bg.alpha_composite(ui); bg.convert('RGB').save(f'/tmp/shots/{name}.png')
