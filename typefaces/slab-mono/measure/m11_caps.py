"""Phase 1 addendum 7: capitals and figures: where beaks, bars, bowls and tails end. Raster only; numbers only, x-height 520.
Upright runs at chosen distances from the ink's left (+) or right (-) edge. Usage: m11_caps.py"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from refs import REFS
from raster import *
F = Face(REFS['Kyoto Regular']); k = 520.0 / F.glyph('x').ymax
def v(ch, *xs):
    g = F.glyph(ch)
    for x in xs:
        xx = g.xmin + x / k if x >= 0 else g.xmax + x / k
        print(f'{ch} x {x:5}: ' + '  '.join(f'{a*k:.0f}..{b*k:.0f} ({(b-a)*k:.0f})' for a, b in g.vruns(xx)))
def h(ch, *ys):
    g = F.glyph(ch)
    for y in ys: print(f'{ch} y {y:5}: ' + '  '.join(f'{(a-g.xmin)*k:.0f}-{(b-g.xmin)*k:.0f} ({(b-a)*k:.0f})' for a, b in g.hruns(y / k)))
if len(sys.argv) > 1:
    for spec in sys.argv[1:]:
        ch, kind, *vals = spec.split(','); (v if kind == 'v' else h)(ch, *[float(q) for q in vals])
else:
    v('E', -25, -45, 410, 300); v('F', -25, 420, 300); v('L', -25); v('T', 25, -25, 250); v('Z', 25, -25); v('C', -30, -50, 300); v('G', -30, -90, -120, 300, 420)
    v('S', 25, -40, -70, 150, 380); v('R', -25, -60, 520, 300); v('J', 30, 70, 150, 250); v('U', 150, 367, 500); v('Q', 200, 400, 600, 650); v('B', 300, 500, 600); v('A', 369); v('M', 425); v('N', 300); v('K', 300, 400)
    h('G', 300, 330, 200); h('R', 60, 100, 200, 300, 330); h('J', 60, 100, 200); h('Q', -60, -20, 60, 100); h('K', 330, 400); h('M', 60, 200); h('U', 60, 100)
