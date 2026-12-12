"""Phase 1 addendum 3: letter dimensions. Raster only; numbers only, all scaled so the x-height is 520.
For each letter: advance, bearings, ink box, and the ink runs along a few level lines (x relative to the ink's left edge).
Usage: m7_dims.py [path-to-otf] [letters]"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from refs import REFS
from raster import *
path = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != '-' else REFS['Kyoto Regular']
letters = sys.argv[2] if len(sys.argv) > 2 else 'nhmuilrbdpqoce'
F = Face(path); xh = F.glyph('x').ymax if F.has('x') else 520.0; k = 520.0 / xh
print(f'x-height {xh:.0f}, scale {k:.3f}')
for ch in letters:
    g = F.glyph(ch)
    print(f'{ch}: adv {g.adv*k:.0f}  lsb {g.lsb*k:.0f}  ink {g.inkw*k:.0f}  rsb {g.rsb*k:.0f}  y {g.ymin*k:.0f}..{g.ymax*k:.0f}')
    ys = [0.05, 0.3, 0.5, 0.7, 0.95] + ([1.2, g.ymax / xh - 0.05] if g.ymax > 1.2 * xh else []) + ([-0.2, g.ymin / xh + 0.05] if g.ymin < -0.2 * xh else [])
    for f in ys:
        r = g.hruns(f * xh); print(f'   y {f*520:5.0f}: ' + '  '.join(f'{(a-g.xmin)*k:.0f}-{(b-g.xmin)*k:.0f} ({(b-a)*k:.0f})' for a, b in r))
    cx = (g.xmin + g.xmax) / 2
    for nm, x in (('centre', cx),):
        r = g.vruns(x); print(f'   x {nm}: ' + '  '.join(f'{a*k:.0f}..{b*k:.0f} ({(b-a)*k:.0f})' for a, b in r))
