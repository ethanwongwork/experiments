"""Phase 1, part 2: proportions, counters, apertures, serifs, terminals, joins, squareness, spacing. Raster only."""
import sys, json, os, string, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from refs import REFS
from raster import *

def stem_edges(g, y0, y1, which=0):
    L = []; Rr = []
    for y in np.linspace(y0, y1, 9):
        r = g.hruns(y)
        try: L.append(r[which][0]); Rr.append(r[which][1])
        except IndexError: pass
    return med(L), med(Rr)

def serif(g, xl, xr, top=False, ybase=0.0, limit=260):
    """foot (or head) serif around the stem [xl,xr]. Lengths each side, thickness at tip / mid / at stem line,
    bracket reach along the serif and up the stem, bracket squareness k, cup depth."""
    sgn = -1 if top else 1
    yrow = ybase + sgn * 4
    runs = [r for r in g.hruns(yrow) if r[0] <= xl + 2 and r[1] >= xr - 2]
    if not runs: return None
    a, b = runs[0]
    R = dict(len_l=xl - a, len_r=b - xr)
    def thick(x):
        vr = g.vruns(x)
        if not vr: return None
        r = vr[-1] if top else vr[0]
        return r[1] - r[0]
    for side, tip, edge, d in (('l', a, xl, 1), ('r', b, xr, -1)):
        ln = abs(edge - tip)
        if ln < 8: continue
        R[f'tip_{side}'] = thick(tip + d * 3); R[f'tip1_{side}'] = thick(tip + d * 1)
        R[f'mid_{side}'] = thick(tip + d * ln / 2)
        t0 = R[f'tip_{side}']
        # bracket reach along the serif: first x (from tip) where thickness exceeds tip thickness + 2
        xs = np.arange(3, ln, 0.5); th = np.array([thick(tip + d * x) or 0 for x in xs])
        over = np.where(th > t0 + 2)[0]
        reach_x = ln - xs[over[0]] if len(over) else 0.0
        # reach up the stem: lowest height at which the stem edge is back within 1 unit of the stem line
        reach_y = 0.0
        for dy in np.arange(t0, limit, 0.5):
            y = ybase + sgn * dy
            rr = [r for r in g.hruns(y) if r[0] <= xr and r[1] >= xl]
            if not rr: break
            e = rr[0][0] if side == 'l' else rr[0][1]
            if abs(e - edge) <= 1.0: reach_y = dy - t0; break
        R[f'brx_{side}'] = reach_x; R[f'bry_{side}'] = reach_y
        if reach_x > 4 and reach_y > 4:
            # squareness of the concave bracket: walk from the fillet centre toward the inside corner
            cx = edge - d * reach_x; cy = ybase + sgn * (t0 + reach_y); kx = edge; ky = ybase + sgn * t0
            ts = np.linspace(0, 1, 801); hit = None
            for t in ts:
                x = cx + t * (kx - cx); y = cy + t * (ky - cy)
                if g.a[g.row(y), g.col(x)]: hit = t; break
            if hit: R[f'brk_{side}'] = (8 * hit - 4) / 3
    # cup: how far the outer edge of the serif lifts off the line between its tips
    cups = []
    for x in np.linspace(a + 2, b - 2, 25):
        vr = g.vruns(x)
        if vr: cups.append(sgn * ((vr[-1][1] if top else vr[0][0]) - ybase))
    R['cup'] = max(cups) if cups else None
    return R

def escape_angle(g, cx, cy, lo=-100, hi=100, step=0.25):
    """angular span (deg) of rays from (cx,cy) that leave the glyph box without meeting ink, within [lo,hi]"""
    n = 0; angs = []
    for a in np.arange(lo, hi, step):
        hit = False
        for r in np.arange(0, 1500, 0.5):
            x = cx + r * np.cos(np.radians(a)); y = cy + r * np.sin(np.radians(a))
            if x > g.xmax or x < g.xmin or y > g.ymax or y < g.ymin: break
            if g.a[g.row(y), g.col(x)]: hit = True; break
        if not hit: n += 1; angs.append(a)
    return n * step, (min(angs), max(angs)) if angs else None

def measure(path):
    F = Face(path); g = F.glyph; R = {}
    n, o, H, O, x = g('n'), g('o'), g('H'), g('O'), g('x')
    xh, cap = x.ymax, H.ymax
    P = {}
    for c in string.ascii_letters + string.digits + ".,;:!?-()[]{}/'\"@#$%&*+=<>_|\\~^`":
        if F.has(c):
            G_ = g(c); P[c] = dict(adv=G_.adv, ink=G_.inkw, lsb=G_.lsb, rsb=G_.rsb, area=G_.area(), pts=None)
    P[' '] = dict(adv=g(' ').adv)
    R['glyphs'] = P
    # counters and stem-to-stem spacing
    nl = stem_edges(n, .25 * xh, .5 * xh, 0); nr = stem_edges(n, .25 * xh, .5 * xh, -1)
    stem = nl[1] - nl[0]; R['stem'] = stem
    R['n_counter'] = nr[0] - nl[1]; R['n_gap_stems'] = nl[0] + (n.adv - nr[1])  # white between the stems of nn
    R['n_lsb_stem'] = nl[0]; R['n_rsb_stem'] = n.adv - nr[1]
    orr = o.hruns(xh / 2); R['o_counter'] = orr[1][0] - orr[0][1]; R['o_counter_h'] = (lambda v: v[1][0] - v[0][1])(o.vruns((o.xmin + o.xmax) / 2))
    Hl = stem_edges(H, .2 * cap, .35 * cap, 0); Hr = stem_edges(H, .2 * cap, .35 * cap, -1)
    R['H_counter'] = Hr[0] - Hl[1]; R['H_lsb_stem'] = Hl[0]; R['H_rsb_stem'] = H.adv - Hr[1]
    Or = O.hruns(cap / 2); R['O_counter'] = Or[1][0] - Or[0][1]
    # serifs
    l = g('l'); ll = stem_edges(l, .3 * xh, xh, 0)
    R['serif_l_foot'] = serif(l, *ll)
    R['serif_n_foot'] = serif(n, *nl)
    R['serif_n_foot_r'] = serif(n, *nr)
    R['serif_H_foot'] = serif(H, *Hl); R['serif_H_head'] = serif(H, *Hl, top=True, ybase=cap)
    I = g('I'); Il = stem_edges(I, .3 * cap, .7 * cap, 0); R['serif_I_foot'] = serif(I, *Il)
    # head serif (flag) of n / l: length to the left of the stem at the top
    for nm, G_, ed, yt in (('n', n, nl, xh), ('l', l, ll, l.ymax)):
        r = G_.hruns(yt - 4)
        if r: R[f'flag_{nm}'] = ed[0] - r[0][0]; R[f'flag_{nm}_th'] = bar_v(G_, r[0][0] + 4, r[0][0] + 10, -1, 4)
    # E/T/L arm serifs: vertical serif height at the arm end
    E = g('E'); r = E.vruns(E.xmax - 5); R['E_arm_serif_top'] = r[-1][1] - r[-1][0]; R['E_arm_serif_bot'] = r[0][1] - r[0][0]
    T = g('T'); r = T.vruns(T.xmin + 5); R['T_arm_serif'] = r[-1][1] - r[-1][0]
    # ball terminals
    balls = dict(a=((0, .45), (.55, 1)), c=((.55, 1), (.5, 1)), r=((.55, 1), (.5, 1)), f=((.55, 1), (.75, 1)), j=((0, .45), (0, .3)), y=((0, .45), (0, .35)), s=((.6, 1), (.5, 1)))
    B = {}
    for c, (xf, yf) in balls.items():
        if F.has(c):
            m = max_disc(g(c), xf, yf); B[c] = m['d']
    for c in "2369":
        m = max_disc(g(c), (0, .45) if c in "239" else (.55, 1), (.6, 1) if c in "236" else (0, .4)); B[c] = m['d']
    R['ball'] = B
    c = g('c'); m = max_disc(c, (.55, 1), (.5, 1)); cxm = (c.xmin + c.xmax) / 2
    R['c_neck'] = min(filter(None, [bar_v(c, x_, x_, -1, 1) for x_ in np.arange(cxm, m['x'] - m['d'] / 2 + 1, 2)]), default=None)
    R['c_ball_x_from_right'] = c.xmax - m['x']; R['c_ball_y'] = m['y'] / xh
    # joins: where the n arch leaves the stem
    vr = n.vruns(nl[1] + 3)
    R['n_crotch'] = vr[-1][0] / xh
    arch = []
    xs = np.arange(nl[1] + 3, nl[1] + R['n_counter'] * .45, 2)
    mids = []
    for x_ in xs:
        v = n.vruns(x_)[-1]; mids.append((v[0] + v[1]) / 2); arch.append(v[1] - v[0])
    sl = np.gradient(np.array(mids), xs)
    nt = np.array(arch) * np.cos(np.arctan(sl))
    R['n_branch_thin'] = float(nt.min()); R['n_branch_thin_at'] = float((xs[nt.argmin()] - nl[1]) / R['n_counter'])
    # the same for the bowl join of b (bottom) and d: thinnest part of the bowl near the stem
    # apertures
    ccen = ((c.xmin + c.xmax) / 2 + stem / 2, xh / 2)
    R['c_ap_deg'], R['c_ap_rng'] = escape_angle(c, *ccen)
    v = c.vruns(c.xmax - 12); R['c_ap_gap'] = (v[-1][0] - v[0][1]) / xh if len(v) >= 2 else None
    e = g('e'); ev = e.vruns((e.xmin + e.xmax) / 2)
    if len(ev) == 3:
        ecen = ((e.xmin + e.xmax) / 2, (ev[0][1] + ev[1][0]) / 2)
        R['e_ap_deg'], R['e_ap_rng'] = escape_angle(e, *ecen)
        lower = [r for r in e.hruns(ev[0][1] + 6)]
        R['e_ap_gap'] = None
        # gap at the column just inside the lower terminal's tip
        tipx = max(r_[1] for y_ in np.arange(ev[0][1], ev[1][0] - 5, 4) for r_ in e.hruns(y_)[:-1] or e.hruns(y_))
    a_ = g('a'); m = max_disc(a_, (0, .45), (.55, 1)); v = a_.vruns(m['x'])
    if len(v) >= 3: R['a_ap_gap'] = (v[-2][1] and (v[-1][0] - v[-2][1])) / xh
    R['a_bowl_top'] = None
    s_ = g('s'); v = s_.vruns(s_.xmax - 14); R['s_ap_top'] = (v[-1][0] - v[-2][1]) / xh if len(v) >= 2 else None
    v = s_.vruns(s_.xmin + 14); R['s_ap_bot'] = (v[1][0] - v[0][1]) / xh if len(v) >= 2 else None
    # squareness
    for nm, G_ in (('o', o), ('O', O), ('zero', g('0'))):
        for inner in (False, True):
            q = squareness(G_, inner)
            R[f'k_{nm}_{"in" if inner else "out"}'] = q
    # text colour: ink area / (advance * x-height or cap)
    return R

if __name__ == '__main__':
    out = {k: measure(p) for k, p in REFS.items()}
    json.dump(out, open(os.path.dirname(__file__) + '/out_shapes.json', 'w'), indent=1, default=float)
    f1 = lambda v: '-' if v is None else ('%.2f' % v if abs(v) < 3 else '%.0f' % v)
    for k, R in out.items():
        st = R['stem']
        print('\n##', k, 'stem', st)
        print(' counters: n %.0f (%.2f stem) o %.0f H %.0f O %.0f | n stem gaps l %.0f r %.0f  counter/gap %.2f | H gaps %.0f %.0f' % (R['n_counter'], R['n_counter'] / st, R['o_counter'], R['H_counter'], R['O_counter'], R['n_lsb_stem'], R['n_rsb_stem'], R['n_counter'] / R['n_gap_stems'], R['H_lsb_stem'], R['H_rsb_stem']))
        for s in ('serif_l_foot', 'serif_n_foot', 'serif_n_foot_r', 'serif_H_foot', 'serif_H_head', 'serif_I_foot'):
            print('  ', s.ljust(15), {a: round(b, 2) for a, b in (R[s] or {}).items() if b is not None})
        print('  flags n %s th %s | l %s th %s | E arm serif %s/%s T %s' % tuple(f1(R.get(q)) for q in ('flag_n', 'flag_n_th', 'flag_l', 'flag_l_th', 'E_arm_serif_top', 'E_arm_serif_bot', 'T_arm_serif')))
        print('  balls/stem', {a: round(b / st, 2) for a, b in R['ball'].items()}, 'c neck', f1(R['c_neck']))
        print('  n crotch %.3f xh, branch thin %.1f (%.2f stem) at %.2f | apertures c %.0f deg gap %s  e %s deg | a gap %s | s %s %s' % (R['n_crotch'], R['n_branch_thin'], R['n_branch_thin'] / st, R['n_branch_thin_at'], R['c_ap_deg'], f1(R['c_ap_gap']), f1(R.get('e_ap_deg')), f1(R.get('a_ap_gap')), f1(R['s_ap_top']), f1(R['s_ap_bot'])))
        for q in ('k_o_out', 'k_o_in', 'k_O_out', 'k_O_in', 'k_zero_out', 'k_zero_in'):
            print('  ', q, {a: round(b, 3) for a, b in R[q].items()} if R[q] else None)
