"""Phase 1 addendum 2: the open letters c, e and the r ball. Raster only; numbers only (all as shares of x-height or stem).
Can also be run on our own build: m6_ce.py <path-to-otf>"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from refs import REFS
from raster import *
from scipy import ndimage as ndi

def one(path):
    F = Face(path); xh = F.glyph('x').ymax if F.has('x') else 520.0; n = F.glyph('n'); stem = np.median([b - a for a, b in [n.hruns(y)[0] for y in np.linspace(.25 * xh, .5 * xh, 7)]])
    R_ = {}
    for ch in 'ce':
        g = F.glyph(ch); w = g.xmax - g.xmin; h = g.ymax - g.ymin; cx = (g.xmin + g.xmax) / 2
        R_[f'{ch} ink width/xh'] = w / xh
        # lower terminal: the highest ink in the lower right (right of 0.75 of the width, below 0.45 x-height)
        best = None
        for x in np.arange(g.xmin + 0.6 * w, g.xmax, 0.5):
            runs = [r for r in g.vruns(x) if r[0] < 0.45 * xh]
            if runs:
                r = runs[0]
                if r[1] < 0.5 * xh and (best is None or r[1] > best[1]): best = (x, r[1], r[0])
        R_[f'{ch} lower tip height/xh'] = best[1] / xh; R_[f'{ch} lower tip at (share of width)'] = (best[0] - g.xmin) / w
        # rightmost ink of the lower arc
        xr_low = max(b for y in np.arange(0.02 * xh, 0.40 * xh, 1.0) for a, b in g.hruns(y)[-1:])
        R_[f'{ch} lower arc reaches (share of width)'] = (xr_low - g.xmin) / w
        # thickness of the lower arc, vertical runs, at shares of the width
        for f in (0.5, 0.65, 0.8):
            v = g.vruns(g.xmin + f * w); R_[f'{ch} lower arc vertical thickness at {f:.2f} /stem'] = (v[0][1] - v[0][0]) / stem
        v = g.vruns(cx); R_[f'{ch} top arc thickness at centre /stem'] = (v[-1][1] - v[-1][0]) / stem
        R_[f'{ch} left thickness /stem'] = stem_h(g, h * .45, h * .55, 0, 5) / stem
    c = F.glyph('c'); w = c.xmax - c.xmin
    b = max_disc(c, (.55, 1), (.5, 1)); R_['c ball diameter/stem'] = b['d'] / stem; R_['c ball centre below top /xh'] = (c.ymax - b['y']) / xh
    R_['c ball centre at (share of width)'] = (b['x'] - c.xmin) / w
    # lowest ink of the upper right (ball + neck) = bottom of the ball
    low = min(r[0] for x in np.arange(c.xmin + .6 * w, c.xmax, 1.0) for r in c.vruns(x)[-1:] if r[0] > 0.4 * xh)
    R_['c ball bottom height/xh'] = low / xh; R_['c aperture (ball bottom - lower tip)/xh'] = low / xh - R_['c lower tip height/xh']
    R_['c upper right reaches (share of width)'] = (max(b_ for y in np.arange(.55 * xh, xh, 1.0) for a, b_ in c.hruns(y)[-1:]) - c.xmin) / w
    e = F.glyph('e'); w = e.xmax - e.xmin; v = e.vruns((e.xmin + e.xmax) / 2)
    R_['e bar centre/xh'] = (v[1][0] + v[1][1]) / 2 / xh; R_['e bar thickness/stem'] = (v[1][1] - v[1][0]) / stem
    R_['e aperture (bar bottom - lower tip)/xh'] = v[1][0] / xh - R_['e lower tip height/xh']
    r = F.glyph('r'); w = r.xmax - r.xmin
    b = max_disc(r, (.55, 1), (.55, 1)); R_['r ball diameter/stem'] = b['d'] / stem; R_['r ball centre below top /xh'] = (r.ymax - b['y']) / xh
    low = min(q[0] for x in np.arange(b['x'] - 5, r.xmax, 1.0) for q in r.vruns(x)[-1:] if q[0] > 0.4 * xh); R_['r ball bottom height/xh'] = low / xh
    st = r.hruns(.3 * xh)[0]; R_['r reach right of stem /stem'] = (r.xmax - st[1]) / stem
    return R_

if __name__ == '__main__':
    cols = {k: REFS[k] for k in ('Kyoto Regular', 'Stringer Regular', 'Even Mono Regular')}
    if len(sys.argv) > 1: cols['ours'] = sys.argv[1]
    res = {k: one(p) for k, p in cols.items()}
    print('%-52s' % 'measure' + ''.join('%14s' % k[:13] for k in res))
    for key in next(iter(res.values())): print('%-52s' % key + ''.join('%14.3f' % res[k][key] for k in res))
