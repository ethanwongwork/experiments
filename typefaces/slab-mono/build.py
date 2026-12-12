"""Build the font from the engine. Usage: build.py [tag]  -> build/<tag>/SlabSemiMono-Regular.otf + outlines.json"""
import sys, os, json, numpy as np
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.t2CharStringPen import T2CharStringPen
from engine import spec as S, glyphs as G, parts as Pt, caps as C, figs as Fg
from engine.geom import rounded
tag = sys.argv[1] if len(sys.argv) > 1 else 'dev'; out = f'build/{tag}'; os.makedirs(out, exist_ok=True)
FAMILY = 'Slab Semi Mono'   # working title
data = {}; notes = {}
for name, fn in {**G.GLYPHS, **C.GLYPHS, **Fg.GLYPHS}.items():
    cs, adv, info = fn(); data[name] = dict(contours=rounded(cs), adv=adv, raw=[[(s[0], *[tuple(map(float, q)) for q in s[1:]]) for s in c] for c in cs])
    notes[name] = {k: (v.tolist() if hasattr(v, 'tolist') else v) for k, v in info.items()}
order = ['.notdef', 'space'] + list(data)
fb = FontBuilder(S.UPM, isTTF=False); fb.setupGlyphOrder(order)
fb.setupCharacterMap({32: 'space', **{ord(c): c for c in data}})
cs = {}
def draw(contours, adv):
    pen = T2CharStringPen(adv, None)
    for c in contours:
        for s in c:
            if s[0] == 'M': pen.moveTo(s[1])
            elif s[0] == 'L': pen.lineTo(s[1])
            else: pen.curveTo(*s[1:])
        pen.closePath()
    return pen.getCharString()
cs['.notdef'] = draw([[('M', (60, 0)), ('L', (540, 0)), ('L', (540, 700)), ('L', (60, 700))]], 600); cs['space'] = draw([], S.W_SPACE)
for g, d in data.items(): cs[g] = draw(d['contours'], d['adv'])
fb.setupCFF(FAMILY.replace(' ', '') + '-Regular', {'FullName': FAMILY + ' Regular'}, cs, {})
adv = {'.notdef': 600, 'space': S.W_SPACE, **{g: d['adv'] for g, d in data.items()}}
lsb = {g: 0 for g in order}
fb.setupHorizontalMetrics({g: (adv[g], lsb[g]) for g in order})
fb.setupHorizontalHeader(ascent=960, descent=-240); fb.setupNameTable(dict(familyName=FAMILY, styleName='Regular'))
fb.setupOS2(sTypoAscender=960, sTypoDescender=-240, sTypoLineGap=0, usWinAscent=960, usWinDescent=240, sxHeight=S.XH, sCapHeight=S.CAP, usWeightClass=400)
fb.setupPost(); fb.save(f'{out}/SlabSemiMono-Regular.otf')
# recompute lsb from the outlines
from fontTools.ttLib import TTFont
f = TTFont(f'{out}/SlabSemiMono-Regular.otf'); gs = f.getGlyphSet()
from fontTools.pens.boundsPen import BoundsPen
for g in order:
    bp = BoundsPen(gs); gs[g].draw(bp); f['hmtx'][g] = (adv[g], int(bp.bounds[0]) if bp.bounds else 0)
f.save(f'{out}/SlabSemiMono-Regular.otf')
json.dump(dict(glyphs=data, notes=notes, parts=[(k, list(p), [list(q) if isinstance(q, tuple) else q for q in loc]) for k, p, loc in Pt.LOG]), open(f'{out}/outlines.json', 'w'))
print('built', out, {g: len([s for c in d['contours'] for s in c]) for g, d in data.items()})
for g, nfo in notes.items():
    if nfo: print(" ", g, {k: (round(v, 3) if isinstance(v, (int, float)) else [round(float(x), 3) for x in v]) for k, v in nfo.items() if not (isinstance(v, list) and len(v) > 4)})
