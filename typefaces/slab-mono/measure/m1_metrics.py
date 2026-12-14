"""Phase 1, part 1: vertical metrics, stroke ladder, stress. All by raster scan through the text renderer."""
import sys, json, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from refs import REFS
from raster import *

def measure(path):
    F = Face(path); g = F.glyph; R = {}
    x, o, n, H, O, l, p, d, v, e, i_ = (g(c) for c in "xonHOlpdve" ) + (g('i'),) if False else [g(c) for c in "xonHOlpdve"] + [g('i')]
    xh, cap = x.ymax, H.ymax
    R['xh'] = xh; R['cap'] = cap; R['asc'] = l.ymax; R['asc_d'] = d.ymax; R['desc'] = p.ymin
    R['os_o_top'] = o.ymax - xh; R['os_o_bot'] = -o.ymin; R['os_O_top'] = O.ymax - cap; R['os_O_bot'] = -O.ymin
    R['os_v_bot'] = -v.ymin; R['os_n_top'] = n.ymax - xh
    A = g('A'); R['os_A_top'] = A.ymax - cap; V = g('V'); R['os_V_bot'] = -V.ymin
    for c in "0123456789":
        if F.has(c): R.setdefault('fig_h', []).append(g(c).ymax)
    R['fig_h'] = med(R['fig_h']); R['fig_one_h'] = g('1').ymax; R['fig_zero_os'] = g('0').ymax - g('1').ymax if F.has('0') else None
    # stems: horizontal runs through the middle of the straight part
    R['stem_n'] = stem_h(n, .25 * xh, .55 * xh, 0)
    R['stem_n_r'] = stem_h(n, .25 * xh, .45 * xh, -1)
    R['stem_l'] = stem_h(l, .3 * xh, 1.1 * xh, 0)
    R['stem_i'] = stem_h(i_, .3 * xh, .7 * xh, 0)
    R['stem_H'] = stem_h(H, .15 * cap + 20, .35 * cap, 0)
    R['stem_H_r'] = stem_h(H, .15 * cap + 20, .35 * cap, -1)
    R['stem_1'] = stem_h(g('1'), .25 * cap, .6 * cap, 0)
    hx = (H.xmin + H.xmax) / 2
    R['bar_H'] = bar_v(H, hx - 15, hx + 15, 0)
    rr = H.vruns(hx); R['bar_H_center'] = (rr[0][0] + rr[0][1]) / 2 / cap if rr else None
    ex = (e.xmin + e.xmax) / 2
    er = e.vruns(ex)
    if len(er) == 3:
        R['e_bot'], R['e_bar'], R['e_top'] = [bar_v(e, ex - 8, ex + 8, k) for k in range(3)]
        R['e_bar_center'] = (er[1][0] + er[1][1]) / 2 / xh
    for nm, G_ in (('o', o), ('O', O), ('0', g('0'))):
        st = stress(G_)
        if st:
            R[f'{nm}_thin'] = min(st['thin_top'], st['thin_bot']); R[f'{nm}_thin_top'] = st['thin_top']; R[f'{nm}_thin_bot'] = st['thin_bot']
            R[f'{nm}_thick'] = st['thick']; R[f'{nm}_axis'] = st['axis']
        # second method: straight scans at the extremes
        cx = (G_.xmin + G_.xmax) / 2; cy = (G_.ymin + G_.ymax) / 2
        R[f'{nm}_thin_scan'] = bar_v(G_, cx - 6, cx + 6, -1); R[f'{nm}_thick_scan'] = stem_h(G_, cy - 6, cy + 6, 0, 5)
    for c in "bdpqe":
        st = stress(g(c))
        if st: R[f'{c}_axis'] = st['axis']; R[f'{c}_thick'] = st['thick']; R[f'{c}_thin'] = min(st['thin_top'], st['thin_bot'])
    # diagonals: v and V. horizontal run * cos(slope) = normal thickness
    for nm, G_, hh in (('v', v, xh), ('V', V, cap), ('A', A, cap)):
        ys = np.linspace(.35 * hh, .6 * hh, 9) if nm != 'A' else np.linspace(.62 * hh, .8 * hh, 7)
        L = []; Rr = []
        for y in ys:
            r = G_.hruns(y)
            if len(r) == 2: L.append((y, *r[0])); Rr.append((y, *r[1]))
        for side, arr in (('l', L), ('r', Rr)):
            if len(arr) < 3: continue
            arr = np.array(arr); slope = np.polyfit(arr[:, 0], (arr[:, 1] + arr[:, 2]) / 2, 1)[0]
            R[f'{nm}_diag_{side}'] = float(np.median(arr[:, 2] - arr[:, 1]) * np.cos(np.arctan(slope)))
            R[f'{nm}_ang_{side}'] = float(90 - abs(np.degrees(np.arctan(slope))))
    # slab thickness: vertical run through the foot serif, a little way in from its tip
    for nm, G_ in (('l', l), ('n', n), ('H', H), ('i', i_)):
        R[f'slab_{nm}'] = bar_v(G_, G_.xmin + 6, G_.xmin + 14, 0, 5)
    R['slab_H_top'] = bar_v(H, H.xmin + 6, H.xmin + 14, -1, 5)
    return R

if __name__ == '__main__':
    out = {k: measure(p) for k, p in REFS.items()}
    json.dump(out, open(os.path.dirname(__file__) + '/out_metrics.json', 'w'), indent=1)
    keys = list(next(iter(out.values())).keys())
    names = list(out)
    print('measure | ' + ' | '.join(n.replace('Kyoto', 'Ky').replace('Stringer', 'St').replace('Even Mono Regular', 'Even') for n in names))
    for k in keys:
        print(k.ljust(14) + ' | ' + ' | '.join(('%6.1f' % out[n][k]) if out[n].get(k) is not None else '   -  ' for n in names))
