"""Phase 1 addendum 6: a, f, s, g, y in more detail. Raster only; numbers only, scaled so the x-height is 520.
Level runs every tenth of the letter's height and upright runs every tenth of its width (x from the ink's left edge),
plus the largest inscribed disc in the middle third (the spine of s). Usage: m10_afs.py [path|-] [letters]"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from refs import REFS
from raster import *
path = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != '-' else REFS['Kyoto Regular']
letters = sys.argv[2] if len(sys.argv) > 2 else 'afs'
F = Face(path); xh = F.glyph('x').ymax if F.has('x') else 520.0; k = 520.0 / xh
for ch in letters:
    g = F.glyph(ch); h = g.ymax - g.ymin
    print(f'{ch}: adv {g.adv*k:.0f} lsb {g.lsb*k:.0f} ink {g.inkw*k:.0f} y {g.ymin*k:.0f}..{g.ymax*k:.0f}')
    for f in np.arange(0.05, 1.0, 0.1):
        y = g.ymin + f * h; print(f'   y {y*k:5.0f}: ' + '  '.join(f'{(a-g.xmin)*k:.0f}-{(b-g.xmin)*k:.0f} ({(b-a)*k:.0f})' for a, b in g.hruns(y)))
    for f in np.arange(0.05, 1.0, 0.1):
        x = g.xmin + f * g.inkw; print(f'   x {(x-g.xmin)*k:5.0f}: ' + '  '.join(f'{a*k:.0f}..{b*k:.0f} ({(b-a)*k:.0f})' for a, b in g.vruns(x)))
    b = max_disc(g, (.33, .67), (.33, .67)); print(f'   mid disc d {b["d"]*k:.0f} at x {(b["x"]-g.xmin)*k:.0f} y {b["y"]*k:.0f}')
