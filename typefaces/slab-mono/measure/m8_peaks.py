"""Phase 1 addendum 4: where each arc peaks, and how full its shoulders are. Raster only; numbers only (x-height 520).
For each letter: x of the top and bottom extremes (centre of the ink run 0.5 unit inside the extreme), measured from the
ink's left edge; and the outline's reach along the four 45-degree rays from the box centre of the round part.
Usage: m8_peaks.py [path-to-otf]"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from refs import REFS
from raster import *
path = sys.argv[1] if len(sys.argv) > 1 else REFS['Kyoto Regular']
F = Face(path); xh = F.glyph('x').ymax if F.has('x') else 520.0; k = 520.0 / xh
def runs_mid(g, y, pick):
    r = g.hruns(y); r = pick(r); return ((r[0] + r[1]) / 2 - g.xmin) * k, (r[1] - r[0]) * k
for ch in 'nhmuocebdpqr':
    g = F.glyph(ch); out = [f'{ch}: ink {g.inkw*k:.0f}']
    ytop = (xh + 10 / k) - 0.75 if ch not in 'u' else None; ybot = -10 / k + 0.75 if ch in 'uocebdpq' else None
    if ytop:
        for r in g.hruns(ytop): out.append(f'top run centre {((r[0]+r[1])/2-g.xmin)*k:.0f} (w {(r[1]-r[0])*k:.0f})')
    if ybot:
        for r in g.hruns(ybot): out.append(f'bottom run centre {((r[0]+r[1])/2-g.xmin)*k:.0f} (w {(r[1]-r[0])*k:.0f})')
    # inner tops: highest white under the top arc -> centre of the white run just below the inner top
    cols = np.arange(g.xmin + 2, g.xmax - 2, 0.5); it = []
    for x in cols:
        v = g.vruns(x)
        if v and abs(v[-1][1] * k - 530) < 12 and ch != 'u': it.append((v[-1][0], x))
        if v and abs(v[0][0] * k + 10) < 12 and ch in 'uocebdpq': it.append((-v[0][1], x))
    out.append('extreme positions of the inner contour: ' + ' '.join(f'{(x-g.xmin)*k:.0f}' for y, x in sorted(it, reverse=True)[:1]))
    print('  '.join(out))
    # horizontal reach at heights (outer contour): rightmost and leftmost ink
    hs = [0.6, 0.7, 0.8, 0.9, 0.96] if ch != 'u' else [0.4, 0.3, 0.2, 0.1, 0.04]
    print('     outer left/right at y: ' + '  '.join(f'{f*520:.0f}: {(g.hruns(f*xh)[0][0]-g.xmin)*k:.0f}/{(g.hruns(f*xh)[-1][1]-g.xmin)*k:.0f}' for f in hs))
