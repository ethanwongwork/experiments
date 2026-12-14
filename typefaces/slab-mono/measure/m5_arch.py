"""Phase 1 addendum: how the references build the n arch and the serif bracket. Raster only; numbers only.
Can also be run on our own build: m5_arch.py <path-to-otf>"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from refs import REFS
from raster import *
from scipy import ndimage as ndi

def arch(path):
    F = Face(path); n = F.glyph('n'); xh = F.glyph('x').ymax if F.has('x') else 520.0; R_ = {}
    L = []; Rr = []
    for y in np.linspace(.25 * xh, .5 * xh, 9):
        r = n.hruns(y); L.append(r[0]); Rr.append(r[-1])
    xl, xr = np.median([a for a, b in L]), np.median([b for a, b in L]); x2l, x2r = np.median([a for a, b in Rr]), np.median([b for a, b in Rr])
    stem = xr - xl; counter = x2l - xr; R_['stem'] = stem; R_['counter/stem'] = counter / stem
    v = n.vruns(xr + 1); R_['crotch/xh'] = v[-1][0] / xh; R_['outer join/xh'] = v[-1][1] / xh; R_['gap on stem line/stem'] = (v[-1][1] - v[-1][0]) / stem
    # true normal thickness around the arch: close the counter along the baseline
    a = n.a.copy(); a[n.row(1), n.col(xr):n.col(x2l)] = True
    filled = ndi.binary_fill_holes(a); cnt = filled & ~a; d = ndi.distance_transform_edt(np.pad(filled, 4))[4:-4, 4:-4]
    edge = cnt & ~ndi.binary_erosion(cnt); ys, xs = np.where(edge); ux = n.x0 + xs / S; uy = n.ytop - ys / S; th = d[ys, xs] / S
    up = uy > v[-1][0] + 2
    # position along the arch as the share of the counter width
    for f0, f1, nm in ((0.02, 0.5, 'branch thinnest'),):
        sel = up & (ux > xr + f0 * counter) & (ux < xr + f1 * counter); i = th[sel].argmin()
        R_['branch thinnest/stem'] = th[sel].min() / stem; R_['branch thinnest at (share of counter)'] = (ux[sel][i] - xr) / counter
    for f in (0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9):
        sel = up & (np.abs(ux - (xr + f * counter)) < 3)
        R_[f'thickness at {f:.1f} of counter /stem'] = np.median(th[sel]) / stem if sel.any() else np.nan
    # top of the arch: outer and inner
    top_row = n.hruns(n.ymax - 0.5); cand = [r for r in top_row if r[0] > xr]; R_['outer top at (share of counter)'] = ((cand[0][0] + cand[0][1]) / 2 - xr) / counter if cand else np.nan
    sel = up; iy = uy[sel].max(); R_['inner top at (share of counter)'] = (np.mean(ux[sel][uy[sel] >= iy - 0.5]) - xr) / counter
    R_['arch top thickness/stem'] = (n.ymax - iy) / stem; R_['arch overshoot/xh'] = (n.ymax - xh) / xh
    # where the shoulder becomes the straight stem: highest y at which the edge is within 0.5 of the stem line
    def straight_until(edge_x, pick):
        ysx = np.arange(.3 * xh, n.ymax, 1.0); last = None
        for y in ysx:
            r = n.hruns(y)
            if not r: break
            e = pick(r)
            if abs(e - edge_x) <= 0.5: last = y
            else: break
        return last
    R_['outer shoulder ends/xh'] = straight_until(x2r, lambda r: r[-1][1]) / xh; R_['inner shoulder ends/xh'] = straight_until(x2l, lambda r: r[-1][0]) / xh
    # direction in which the outer and inner contours leave the stem (deg from horizontal), over the first 12 units
    def ang(which):
        p = []
        for x_ in (xr + 2, xr + 14):
            vv = n.vruns(x_)[-1]; p.append(vv[which])
        return np.degrees(np.arctan2(p[1] - p[0], 12))
    R_['outer leaves at deg'] = ang(1); R_['inner leaves at deg'] = ang(0)
    # squareness of the shoulder (outer) seen as a quadrant from its top to where it becomes straight
    ty = n.ymax; tx = xr + R_['outer top at (share of counter)'] * counter; ey = R_['outer shoulder ends/xh'] * xh
    ts = np.linspace(.5, 1, 1001); m = ndi.binary_fill_holes(a)
    px = tx + ts * (x2r - tx); py = ey + ts * (ty - ey); ins = m[[n.row(y) for y in py], [n.col(x) for x in px]]
    R_['outer shoulder squareness k'] = (8 * ts[np.where(ins)[0][-1]] - 4) / 3
    R_['shoulder height/its width'] = (ty - ey) / (x2r - tx)
    # bracket profile on the l foot, left side: thickness above the slab at distances from the stem, as share of reach
    return R_

def bracket(path):
    F = Face(path); l = F.glyph('l') if F.has('l') else F.glyph('n'); xh = 500
    Ls = [l.hruns(y)[0] for y in np.linspace(150, 400, 9)]; xl = np.median([a for a, b in Ls])
    t = bar_v(l, l.xmin + 6, l.xmin + 14, 0, 5); prof = []
    for dx in (2, 5, 10, 15, 20, 30, 40, 50, 60):
        vr = l.vruns(xl - dx); prof.append((vr[0][1] - vr[0][0]) - t if vr else np.nan)
    return t, prof

if __name__ == '__main__':
    targets = {k: REFS[k] for k in ('Kyoto Light', 'Kyoto Regular', 'Kyoto Medium', 'Stringer Regular', 'Even Mono Regular')}
    for p in sys.argv[1:]: targets['ours ' + p.split('/')[-2]] = p
    res = {k: arch(p) for k, p in targets.items()}
    print('measure'.ljust(40) + ''.join(k[:13].rjust(14) for k in res))
    for key in next(iter(res.values())): print(key.ljust(40) + ''.join(('%14.3f' % res[k][key]) for k in res))
    print('\nbracket: height of the bracket above the slab at distance dx left of the stem (units)')
    print('dx'.ljust(22) + ''.join('%6d' % d for d in (2, 5, 10, 15, 20, 30, 40, 50, 60)))
    for k, p in targets.items():
        t, prof = bracket(p); print(k[:20].ljust(22) + ''.join('%6.1f' % v for v in prof))
