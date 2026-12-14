"""Phase 1 addendum 5: hooks, balls and tails of a f j t y s (Kyoto unless a path is given). Raster only; numbers only, x-height 520.
x is measured from the ink's left edge."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from refs import REFS
from raster import *
path = sys.argv[1] if len(sys.argv) > 1 else REFS['Kyoto Regular']
F = Face(path); xh = F.glyph('x').ymax if F.has('x') else 520.0; k = 520.0 / xh
def ball(ch, xf, yf):
    g = F.glyph(ch); b = max_disc(g, xf, yf); print(f'{ch} ball: d {b["d"]*k:.0f}  centre x {(b["x"]-g.xmin)*k:.0f}  y {b["y"]*k:.0f}')
ball('f', (.6, 1), (.6, 1)); ball('j', (0, .45), (0, .3)); ball('a', (0, .4), (.5, .85)); ball('y', (0, .4), (0, .3)); ball('g', (.6, 1), (.75, 1))
for ch in 'at':
    g = F.glyph(ch); w = g.xmax - g.xmin; best = None
    for x in np.arange(g.xmin + .75 * w, g.xmax, .5):
        r = g.vruns(x)
        if r and r[0][1] < .5 * xh and (best is None or r[0][1] > best[1]): best = (x, r[0][1])
    print(f'{ch} tail: tip height {best[1]*k:.0f} at x {(best[0]-g.xmin)*k:.0f}; widths going up: ' + ' '.join(f'{y}:{(g.hruns(y/k)[-1][1]-g.hruns(y/k)[-1][0])*k:.0f}' for y in (60, 100, 140, 180) if g.hruns(y/k)))
    print('   bottom: ' + ' '.join(f'x{int(f*100)}: {g.vruns(g.xmin+f*w)[0][0]*k:.0f}..{g.vruns(g.xmin+f*w)[0][1]*k:.0f}' for f in (.6, .7, .8, .9)))
for ch in 'fj':
    g = F.glyph(ch); print(ch, 'peak runs:', [(round((a-g.xmin)*k), round((b-g.xmin)*k)) for a, b in g.hruns(g.ymax - .75 if ch == 'f' else g.ymin + .75)], 'y range', round(g.ymin*k), round(g.ymax*k))
g = F.glyph('s'); print('s: top-right terminal lowest ink right of 0.75 width:', round(min(r[-1][0] for x in np.arange(g.xmin + .8 * g.inkw, g.xmax - 1, 1) for r in [g.vruns(x)] if r) * k), ' bottom-left terminal highest:', round(max(r[0][1] for x in np.arange(g.xmin + 1, g.xmin + .12 * g.inkw, 1) for r in [g.vruns(x)] if r) * k))
