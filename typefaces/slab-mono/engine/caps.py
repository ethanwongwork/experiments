"""Capitals (r08). Every letter is laid out in its own ink box (x from the ink's left edge, numbers in spec.CAPS) and then
centred in its cell. Straight letters are closed outlines of points; a point marked 'b' is a slab-to-stroke corner and is
rounded by parts.poly with the serif bracket's radius. Round letters reuse the lowercase parts."""
import numpy as np
from .geom import P, split, split_t, cross
from . import spec as S, parts as Pt
from .glyphs import _ln, _shift, _x, _meet, _hw

T, SL, H, ST = S.CAP, S.SLAB, S.HAIR, S.CAP_STEM
YT, YB = T - SL, SL                      # underside of a head slab, top of a foot slab
AT, AB = T - H, H                        # underside of a top arm, top of a bottom arm
SO = S.CAP_SERIF; XL, XR = SO, SO + ST   # the left stem of every stemmed capital
Q = Pt.Q

def _sh(items, dx):
    return [tuple(q + P(dx, 0) for q in it) if Pt._is_curve(it) else P(it[0] + dx, it[1]) for it in items]

def _splice(items, a, b, curves):
    """Replace the two consecutive plain points a, b by curves running from a to b."""
    for i in range(len(items) - 1):
        if not Pt._is_curve(items[i]) and not Pt._is_curve(items[i + 1]) and np.hypot(*(P(*items[i]) - P(*a))) < 1e-6 and np.hypot(*(P(*items[i + 1]) - P(*b))) < 1e-6:
            return items[:i] + list(curves) + items[i + 2:]
    raise ValueError('splice: points not found %s %s' % (a, b))

def _out(pts, splices=()):
    items = Pt.poly(pts)
    for a, b, cv in splices: items = _splice(items, a, b, cv)
    return items

def _fin(name, adv, outer, holes=(), info=None):
    dx = (adv - S.CAPS[name]['ink']) / 2
    return [Pt.build(_sh(outer, dx))] + [Pt.build(_sh(h, dx)) for h in holes], adv, (info or {})

def flipy(items, ay):
    """Mirror a run of items about the level line y = ay; the order is reversed so the travel stays counter-clockwise."""
    m = lambda q: P(q[0], 2 * ay - q[1])
    return [tuple(m(q) for q in it[::-1]) if Pt._is_curve(it) else m(it) for it in items[::-1]]

# --- straight letters ---
def I():
    w = S.CAPS['I']['ink']
    return _fin('I', S.W_CAP_I, _out([(0, 0), (w, 0), (w, YB), (XR, YB, 'b'), (XR, YT, 'b'), (w, YT), (w, T), (0, T), (0, YT), (XL, YT, 'b'), (XL, YB, 'b'), (0, YB)]))

def H_():
    w = S.CAPS['H']['ink']; a = XR + SO; b = w - a; x2l, x2r = w - XR, w - XL; yb = S.CAP_BAR * T - H / 2; yt = yb + H
    pts = [(0, 0), (a, 0), (a, YB), (XR, YB, 'b'), (XR, yb), (x2l, yb), (x2l, YB, 'b'), (b, YB), (b, 0), (w, 0), (w, YB), (x2r, YB, 'b'), (x2r, YT, 'b'), (w, YT), (w, T),
           (b, T), (b, YT), (x2l, YT, 'b'), (x2l, yt), (XR, yt), (XR, YT, 'b'), (a, YT), (a, T), (0, T), (0, YT), (XL, YT, 'b'), (XL, YB, 'b'), (0, YB)]
    return _fin('H', S.W_CAP_W, _out(pts))

def _mid_serif(xe, yc, span):
    """The bar of E and F: runs from the stem to an upright serif HAIR wide whose outer edge is xe."""
    yb, yt = yc - H / 2, yc + H / 2; xi = xe - H
    return [(XR, yb), (xi, yb, 'b'), (xi, span[0]), (xe, span[0]), (xe, span[1]), (xi, span[1]), (xi, yt, 'b'), (XR, yt)]

def E():
    D = S.CAPS['E']; t, b = D['top'], D['bot']
    pts = [(0, 0), (b, 0), (b, S.CAP_BEAK_B), (b - H, S.CAP_BEAK_B), (b - H, AB, 'b'), (XR, AB, 'b'), *_mid_serif(D['mid'], D['mid_y'], D['mid_h']),
           (XR, AT, 'b'), (t - H, AT, 'b'), (t - H, T - S.CAP_BEAK_T), (t, T - S.CAP_BEAK_T), (t, T), (0, T), (0, AT), (XL, AT, 'b'), (XL, AB, 'b'), (0, AB)]
    return _fin('E', S.W_CAP, _out(pts))

def F():
    D = S.CAPS['F']; t = D['top']
    pts = [(0, 0), (D['foot'], 0), (D['foot'], YB), (XR, YB, 'b'), *_mid_serif(D['mid'], D['mid_y'], D['mid_h']),
           (XR, AT, 'b'), (t - H, AT, 'b'), (t - H, T - S.CAP_BEAK_T), (t, T - S.CAP_BEAK_T), (t, T), (0, T), (0, AT), (XL, AT, 'b'), (XL, YB, 'b'), (0, YB)]
    return _fin('F', S.W_CAP_M, _out(pts))

def L():
    D = S.CAPS['L']; b = D['bot']; a = XR + SO
    pts = [(0, 0), (b, 0), (b, D['beak']), (b - H, D['beak']), (b - H, AB, 'b'), (XR, AB, 'b'), (XR, YT, 'b'), (a, YT), (a, T), (0, T), (0, YT), (XL, YT, 'b'), (XL, AB, 'b'), (0, AB)]
    return _fin('L', S.W_CAP_M, _out(pts))

def T_():
    D = S.CAPS['T']; w = D['ink']; xl = (w - ST) / 2; xr = xl + ST; f = D['foot']; cut = T - S.CAP_BEAK_T
    pts = [(xl - f, 0), (xr + f, 0), (xr + f, YB), (xr, YB, 'b'), (xr, AT, 'b'), (w - H, AT, 'b'), (w - H, cut), (w, cut), (w, T), (0, T), (0, cut), (H, cut), (H, AT, 'b'),
           (xl, AT, 'b'), (xl, YB, 'b'), (xl - f, YB)]
    return _fin('T', S.W_CAP_M, _out(pts))

# --- diagonals ---
def Z():
    D = S.CAPS['Z']; (t0, t1), (b0, b1) = D['top'], D['bot']; h_ = 100.0
    for _ in range(20): dl = _ln((b0, 0), (t1 - h_, T)); h_ = _hw(dl, ST)
    dr = _shift(dl, h_)
    pts = [(b0, 0), (b1, 0), (b1, S.CAP_BEAK_B), (b1 - H, S.CAP_BEAK_B), (b1 - H, AB, 'b'), (_x(dr, AB), AB), (t1, T),
           (t0, T), (t0, T - S.CAP_BEAK_T), (t0 + H, T - S.CAP_BEAK_T), (t0 + H, AT, 'b'), (_x(dl, AT), AT)]
    return _fin('Z', S.W_CAP_S, _out(pts))

def A():
    D = S.CAPS['A']; top = T + S.OS; f = S.CAP_APEX / 2; (fa, fb), (b0, b1) = D['feet'], D['bar']; w = D['ink']
    ol = _ln((D['out_l'], 0), (D['apex'] - f, top)); orr = _ln((D['out_r'], 0), (D['apex'] + f, top)); il = _shift(ol, _hw(ol, H)); ir = _shift(orr, -_hw(orr, ST))
    pts = [(0, 0), (fa, 0), (fa, YB), (_x(il, YB), YB, 'b'), (_x(il, b0), b0), (_x(ir, b0), b0), (_x(ir, YB), YB, 'b'), (fb, YB), (fb, 0), (w, 0), (w, YB),
           (_x(orr, YB), YB, 'b'), (D['apex'] + f, top), (D['apex'] - f, top), (_x(ol, YB), YB, 'b'), (0, YB)]
    hole = [(_x(il, b1), b1), tuple(_meet(il, ir)), (_x(ir, b1), b1)]
    return _fin('A', S.W_CAP, _out(pts), [[P(*q) for q in hole]])

def V():
    D = S.CAPS['V']; bot = -S.OS; f = S.CAP_APEX / 2; (a, b), (c, d) = D['serif_l'], D['serif_r']
    ol = _ln((D['out_l'], T), (D['apex'] - f, bot)); orr = _ln((D['out_r'], T), (D['apex'] + f, bot)); il = _shift(ol, _hw(ol, ST)); ir = _shift(orr, -_hw(orr, H))
    pts = [(a, T), (a, YT), (_x(ol, YT), YT, 'b'), (D['apex'] - f, bot), (D['apex'] + f, bot), (_x(orr, YT), YT, 'b'), (d, YT), (d, T),
           (c, T), (c, YT), (_x(ir, YT), YT, 'b'), tuple(_meet(il, ir)), (_x(il, YT), YT, 'b'), (b, YT), (b, T)]
    return _fin('V', S.W_CAP, _out(pts))

def W():
    """Four strokes at one pair of leans; the middle vertex stops at 'mid' of the height so the strokes keep close to V's
    angles inside the cell (Kyoto's middle strokes cross instead). The leans are solved so the ink is exactly 'ink' wide."""
    D = S.CAPS['W']; bot = -S.OS; Hh = T - bot; f = S.CAP_APEX; ym = bot + D['mid'] * Hh; (a, b) = D['serif_l']; w = D['ink']
    def lay(lk):
        ln_ = lk * D['ratio']
        k1l = _ln((D['out_l'], T), (D['out_l'] + lk * Hh, bot)); kw = _hw(k1l, ST); k1r = _shift(k1l, kw)
        n1r = _ln((_x(k1l, bot) + f, bot), (_x(k1l, bot) + f + ln_ * Hh, T)); nw = _hw(n1r, H); n1l = _shift(n1r, -nw)
        m_ = _x(n1l, ym); k2r = _ln((m_ + f, ym), (m_ + f + lk * (ym - bot), bot)); k2l = _shift(k2r, -kw)
        a2 = _x(k2l, bot); n2r = _ln((a2 + f, bot), (a2 + f + ln_ * Hh, T)); n2l = _shift(n2r, -nw)
        return k1l, k1r, n1l, n1r, k2l, k2r, n2l, n2r, m_, a2
    lo, hi = 0.1, 0.6
    for _ in range(50):
        mid = (lo + hi) / 2
        if _x(lay(mid)[7], T) < w - D['out_r']: lo = mid
        else: hi = mid
    lk = (lo + hi) / 2; k1l, k1r, n1l, n1r, k2l, k2r, n2l, n2r, m_, a2 = lay(lk); c = w - D['serif_r']
    pts = [(a, T), (a, YT), (_x(k1l, YT), YT, 'b'), (_x(k1l, bot), bot), (_x(n1r, bot), bot), tuple(_meet(n1r, k2l)), (a2, bot), (a2 + f, bot),
           (_x(n2r, YT), YT, 'b'), (w, YT), (w, T), (c, T), (c, YT), (_x(n2l, YT), YT, 'b'), tuple(_meet(k2r, n2l)),
           (m_ + f, ym), (m_, ym), tuple(_meet(k1r, n1l)), (_x(k1r, YT), YT, 'b'), (b, YT), (b, T)]
    return _fin('W', S.W_CAP_X, _out(pts), info=dict(lean_k=float(lk), lean_n=float(lk * D['ratio'])))

def X():
    D = S.CAPS['X']; cx = D['centre']; cy = T / 2
    kc = _ln((cx, cy), (cx - D['lean_k'], cy + 1)); nc = _ln((cx, cy), (cx + D['lean_n'], cy + 1)); kw, nw = _hw(kc, ST), _hw(nc, H)
    tl, tr, nl, nr = _shift(kc, -kw / 2), _shift(kc, kw / 2), _shift(nc, -nw / 2), _shift(nc, nw / 2)
    (a1, a2), (b1, b2), (c1, c2), (d1, d2) = D['bl'], D['br'], D['tr'], D['tl']
    pts = [(a1, 0), (a2, 0), (a2, YB), (_x(nr, YB), YB, 'b'), tuple(_meet(tl, nr)), (_x(tl, YB), YB, 'b'), (b1, YB), (b1, 0), (b2, 0), (b2, YB), (_x(tr, YB), YB, 'b'),
           tuple(_meet(tr, nr)), (_x(nr, YT), YT, 'b'), (c2, YT), (c2, T), (c1, T), (c1, YT), (_x(nl, YT), YT, 'b'), tuple(_meet(tr, nl)),
           (_x(tr, YT), YT, 'b'), (d2, YT), (d2, T), (d1, T), (d1, YT), (_x(tl, YT), YT, 'b'), tuple(_meet(tl, nl)), (_x(nl, YB), YB, 'b'), (a1, YB)]
    return _fin('X', S.W_CAP_W, _out(pts))

def Y():
    D = S.CAPS['Y']; xl, xr = D['stem']; (a, b), (c, d) = D['serif_l'], D['serif_r']
    ol = _ln((D['out_l'], T), (D['out_l'] + D['lean_k'], T - 1)); orr = _ln((D['out_r'], T), (D['out_r'] - D['lean_n'], T - 1))
    il = _shift(ol, _hw(ol, ST)); ir = _shift(orr, -_hw(orr, H)); yl = ol[0][1] - (xl - ol[0][0]) / D['lean_k']; yr = orr[0][1] - (orr[0][0] - xr) / D['lean_n']
    pts = [(xl - SO, 0), (xr + SO, 0), (xr + SO, YB), (xr, YB, 'b'), (xr, yr), (_x(orr, YT), YT, 'b'), (d, YT), (d, T), (c, T), (c, YT), (_x(ir, YT), YT, 'b'),
           tuple(_meet(il, ir)), (_x(il, YT), YT, 'b'), (b, YT), (b, T), (a, T), (a, YT), (_x(ol, YT), YT, 'b'), (xl, yl), (xl, YB, 'b'), (xl - SO, YB)]
    return _fin('Y', S.W_CAP, _out(pts))

def K():
    D = S.CAPS['K']; cy = T / 2; a2 = XR + SO
    ac = _ln((XR + D['arm'][0], cy), (XR + D['arm'][0] + D['arm'][1], cy + 1)); lc = _ln((XR + D['leg'][0], cy), (XR + D['leg'][0] - D['leg'][1], cy + 1))
    aw, lw = _hw(ac, H), _hw(lc, ST); al, ar, ll, lr = _shift(ac, -aw / 2), _shift(ac, aw / 2), _shift(lc, -lw / 2), _shift(lc, lw / 2)
    yat = al[0][1] + (XR - al[0][0]) / al[1][0]; yab = ar[0][1] + (XR - ar[0][0]) / ar[1][0]; (t0, t1), (b0, b1) = D['top'], D['bot']
    pts = [(0, 0), (a2, 0), (a2, YB), (XR, YB, 'b'), (XR, yab), tuple(_meet(ar, ll)), (_x(ll, YB), YB, 'b'), (XR + b0, YB), (XR + b0, 0), (XR + b1, 0), (XR + b1, YB),
           (_x(lr, YB), YB, 'b'), tuple(_meet(ar, lr)), (_x(ar, YT), YT, 'b'), (XR + t1, YT), (XR + t1, T), (XR + t0, T), (XR + t0, YT), (_x(al, YT), YT, 'b'), (XR, yat),
           (XR, YT, 'b'), (a2, YT), (a2, T), (0, T), (0, YT), (XL, YT, 'b'), (XL, YB, 'b'), (0, YB)]
    return _fin('K', S.W_CAP_W, _out(pts))

def N():
    """Thin stems, thick diagonal. The diagonal's lower edge ends at the right stem's foot, which overshoots as a flat vertex."""
    D = S.CAPS['N']; x2l, x2r = D['right']; bot = -S.OS; xr = XL + H; lean = D['lean']; (c, d) = D['top_r']
    lo_ = _ln((x2l, bot), (x2l - lean, bot + 1)); up = _shift(lo_, _hw(lo_, ST)); ya = bot + (x2l - xr) / lean; yb = up[0][1] + (up[0][0] - x2l) / lean
    pts = [(0, 0), (D['foot'], 0), (D['foot'], YB), (xr, YB, 'b'), (xr, ya), (x2l, bot), (x2r, bot), (x2r, YT, 'b'), (d, YT), (d, T), (c, T), (c, YT), (x2l, YT, 'b'), (x2l, yb),
           (_x(up, T), T), (0, T), (0, YT), (XL, YT, 'b'), (XL, YB, 'b'), (0, YB)]
    return _fin('N', S.W_CAP_W, _out(pts))

def M():
    """Thin left stem, thick right stem; thick left diagonal, thin right diagonal, meeting in a flat vertex above the baseline."""
    D = S.CAPS['M']; x2l, x2r = D['right']; xr = XL + H; w = D['ink']; yv = D['vertex']; f = S.CAP_APEX
    kl = _ln((XL, T), (XL + D['lean_k'], T - 1)); ku = _shift(kl, _hw(kl, ST))                       # thick diagonal: lower-left edge from the stem's top corner, upper edge
    nr = _ln((_x(kl, yv) + f, yv), (_x(kl, yv) + f + D['lean_n'], yv + 1)); nu = _shift(nr, -_hw(nr, H))      # thin diagonal: lower-right edge from the vertex, upper edge
    ya = T - (xr - XL) / D['lean_k']; yb = yv + (x2l - nr[0][0]) / D['lean_n']
    pts = [(0, 0), (D['foot_l'], 0), (D['foot_l'], YB), (xr, YB, 'b'), (xr, ya), (_x(kl, yv), yv), (_x(kl, yv) + f, yv), (x2l, yb), (x2l, YB, 'b'), (D['foot_r'], YB), (D['foot_r'], 0),
           (w, 0), (w, YB), (x2r, YB, 'b'), (x2r, YT, 'b'), (w, YT), (w, T), (_x(nu, T), T), tuple(_meet(ku, nu)), (_x(ku, T), T), (0, T), (0, YT), (XL, YT, 'b'), (XL, YB, 'b'), (0, YB)]
    return _fin('M', S.W_WIDE, _out(pts))

# --- round letters ---
def U():
    D = S.CAPS['U']; x2l, x2r = D['right']; (ocx, ocy), (icx, icy) = D['out'], D['inn']; bot = -S.OS; ib = bot + S.ARCH; w = D['ink']
    pts = [(XL, ocy), (x2r, ocy), (x2r, YT, 'b'), (w, YT), (w, T), (D['serif_r'], T), (D['serif_r'], YT), (x2l, YT, 'b'), (x2l, icy), (XR, icy), (XR, YT, 'b'),
           (D['serif_l'], YT), (D['serif_l'], T), (0, T), (0, YT), (XL, YT, 'b')]
    o1, o2 = Q(P(XL, ocy), P(ocx, bot), P(XL, bot)), Q(P(ocx, bot), P(x2r, ocy), P(x2r, bot)); i1, i2 = Q(P(x2l, icy), P(icx, ib), P(x2l, ib)), Q(P(icx, ib), P(XR, icy), P(XR, ib))
    return _fin('U', S.W_CAP, _out(pts, [((XL, ocy), (x2r, ocy), [o1, o2]), ((x2l, icy), (XR, icy), [i1, i2])]))

def O():
    w = S.CAPS['O']['ink']; outer, inner = Pt.ring(0, w, -S.OS, T + S.OS, S.CAP_BOWL, H)
    dx = (S.W_CAP - w) / 2; mv = lambda c: [(s[0], *[q + P(dx, 0) for q in s[1:]]) for s in c]
    return [mv(outer), mv(inner)], S.W_CAP, {}

def _bowl(xc, xE, y0, y1, thick):
    """Capital bowl: level top and bottom running out from the stem to xc, then two quarter ellipses round the extreme xE.
    -> outer curves (bottom to top), counter items (clockwise from its upper left corner)"""
    cy = (y0 + y1) / 2; o = [Q(P(xc, y0), P(xE, cy), P(xE, y0)), Q(P(xE, cy), P(xc, y1), P(xE, y1))]; xi = xE - thick
    c = [P(XR, y1 - H), Q(P(xc, y1 - H), P(xi, cy), P(xi, y1 - H)), Q(P(xi, cy), P(xc, y0 + H), P(xi, y0 + H)), P(XR, y0 + H)]
    Pt.LOG.append(('cap bowl', (round(xE - xc, 3), round(y1 - y0, 3), thick), ())); return o, c

def D_():
    D = S.CAPS['D']; o, c = _bowl(D['xc'], D['ink'], 0, T, S.CAP_BOWL)
    return _fin('D', S.W_CAP, _out([(0, 0), (D['xc'], 0), (D['xc'], T), (0, T), (0, AT), (XL, AT, 'b'), (XL, AB, 'b'), (0, AB)], [((D['xc'], 0), (D['xc'], T), o)]), [c])

def B():
    D = S.CAPS['B']; xc = D['xc']; yb, yt = D['bar'] - H / 2, D['bar'] + H / 2
    lo_, cl = _bowl(xc, D['ink'], 0, yt, S.BOWL); up, cu = _bowl(xc, D['up'], yb, T, S.BOWL)
    t1, t2 = cross(lo_[1], up[0]); l2, _ = split_t(lo_[1], t1); _, u1 = split_t(up[0], t2)          # the waist: lower bowl meets upper bowl
    return _fin('B', S.W_CAP, _out([(0, 0), (xc, 0), (xc, T), (0, T), (0, AT), (XL, AT, 'b'), (XL, AB, 'b'), (0, AB)], [((xc, 0), (xc, T), [lo_[0], l2, u1, up[1]])]), [cu, cl])

def P_():
    D = S.CAPS['P']; xc = D['xc']; yb = D['bar'] - H / 2; o, c = _bowl(xc, D['ink'], yb, T, S.CAP_BOWL); f = D['foot']
    pts = [(0, 0), (f, 0), (f, YB), (XR, YB, 'b'), (XR, yb), (xc, yb), (xc, T), (0, T), (0, AT), (XL, AT, 'b'), (XL, YB, 'b'), (0, YB)]
    return _fin('P', S.W_CAP_M, _out(pts, [((xc, yb), (xc, T), o)]), [c])

def R():
    D = S.CAPS['R']; xc = D['xc']; yb = D['bar'] - H / 2; o, c = _bowl(xc, D['reach'], yb, T, S.BOWL); f = D['foot']; s0, s1 = D['slab']
    ll = _ln((D['leg_x'], yb), (D['leg_x'] + D['lean'], yb - 1)); lr = _shift(ll, _hw(ll, ST)); u = P(-D['lean'], 1.0)      # the leg: K's construction, leaving the bar's underside
    o1 = split(o[0], lambda p_: float((p_ - lr[0])[0] * u[1] - (p_ - lr[0])[1] * u[0]))[1]; hit = o1[0]
    pts = [(0, 0), (f, 0), (f, YB), (XR, YB, 'b'), (XR, yb), (D['leg_x'], yb), (_x(ll, YB), YB, 'b'), (s0, YB), (s0, 0), (s1, 0), (s1, YB), (_x(lr, YB), YB, 'b'), tuple(hit),
           (xc, T), (0, T), (0, AT), (XL, AT, 'b'), (XL, YB, 'b'), (0, YB)]
    return _fin('R', S.W_CAP_W, _out(pts, [(tuple(hit), (xc, T), [o1, o[1]])]), [c])

def _beak_end(N, Nc, xT, cut, flat, ry_side):
    """An arc that ends in an upright beak (C, G; the same construction as s). From the counter's top Nc round to the beak,
    the beak (outer edge xT, cut level at 'cut', flat end at 'flat'), then the outer arc back to its peak N.
    The outer arc's last quarter is as curved at the peak as the quarter on the other side (height ry_side, width wd_side)."""
    xb = xT - H; cyl = cut - S.S_IN_DROP; lo, hi = xb - 1.0, xb + 30.0
    for _ in range(40):
        xe = (lo + hi) / 2; last = split(Q(Nc, P(xe, cyl), P(xe, Nc[1])), lambda p_: p_[1] - cut)[0]
        if last[3][0] < xb: lo = xe
        else: hi = xe
    xo = xT - S.S_ARC_IN; rest = split(Q(P(xo, N[1] - ry_side), N, P(xo, N[1])), lambda p_: p_[0] - xb)[1]
    return [last, P(xT, cut), P(xT, flat), P(xb, flat), rest]

def _ry_match(rx_here, rx_other, ry_other): return ry_other * (rx_here / rx_other) ** 2      # same curvature either side of a peak

def C():
    D = S.CAPS['C']; pk = D['peak']; top, bot = T + S.OS, -S.OS; cy = T / 2; ry = top - cy; N, W_, So = P(pk, top), P(0, cy), P(pk, bot)
    Nc, Wc, Sc = P(pk, top - H), P(S.CAP_BOWL, cy), P(pk, bot + H)
    up = _beak_end(N, Nc, D['up_r'], T - S.CAP_BEAK_T, T, _ry_match(D['up_r'] - S.S_ARC_IN - pk, pk, ry))
    lo_ = flipy(_beak_end(P(pk, T - bot), P(pk, T - bot - H), D['low_r'], T - S.CAP_BEAK_B, T, _ry_match(D['low_r'] - S.S_ARC_IN - pk, pk, ry)), T / 2)
    Pt.LOG.append(('C', (D['ink'],), ()))
    return _fin('C', S.W_CAP, [*up, Q(N, W_, P(0, top)), Q(W_, So, P(0, bot)), *lo_, Q(Sc, Wc, P(Wc[0], Sc[1])), Q(Wc, Nc, P(Wc[0], Nc[1]))])

def G():
    D = S.CAPS['G']; pk = D['peak']; top, bot = T + S.OS, -S.OS; cy = T / 2; ry = top - cy; N, W_, So = P(pk, top), P(0, cy), P(pk, bot); sl, sr = D['stem']; b0, b1, bt = D['bar']; bb = bt - H
    Nc, Wc, Sc = P(pk, top - H), P(S.CAP_BOWL, cy), P(pk, bot + H); ryc = Wc[1] - Sc[1]
    up = _beak_end(N, Nc, D['up_r'], T - S.CAP_BEAK_T, T, _ry_match(D['up_r'] - S.S_ARC_IN - pk, pk, ry))
    E = P(sr, bot + _ry_match(sr - pk, pk, ry)); Ec = P(sl, Sc[1] + _ry_match(sl - pk, pk - Wc[0], ryc))           # lower right: as curved at the lowest point as the left side
    low = Pt.poly([tuple(E), (sr, bb, 'b'), (b1, bb), (b1, bt), (b0, bt), (b0, bb), (sl, bb, 'b'), tuple(Ec)])
    Pt.LOG.append(('G', (D['ink'],), ()))
    return _fin('G', S.W_CAP, [*up, Q(N, W_, P(0, top)), Q(W_, So, P(0, bot)), Q(So, E, P(sr, bot)), *low[1:-1], Q(Ec, Sc, P(sl, Sc[1])), Q(Sc, Wc, P(Wc[0], Sc[1])), Q(Wc, Nc, P(Wc[0], Nc[1]))])

def S_():
    from .glyphs import _s
    return _s(S.CAPS['S'], S.W_CAP_S, T, S.BOWL, S.BOWL)

def J():
    D = S.CAPS['J']; xl, xr = D['stem']; (a, b) = D['serif']
    hk, info = Pt.hook(-ST, 0.0, S.OS, D['peak'], D['peak_in'], D['reach'], D['drop'], D['ry_in'])
    hk = Pt.rot180(hk, xl)                # the near edge (x = 0) lands on the stem's left edge
    pts = [tuple(hk[0][0]), tuple(hk[-1][3]), (xr, YT, 'b'), (b, YT), (b, T), (a, T), (a, YT), (xl, YT, 'b')]
    return _fin('J', S.W_O, _out(pts, [(tuple(hk[0][0]), tuple(hk[-1][3]), hk)]), info=info)

def Q_():
    """O with a tail: a stroke leaving the bowl's underside leaning right, turning along the bottom and rising into a ball
    (j's hook turned over; its quarters are cut where they have the stroke's lean)."""
    D = S.CAPS['Q']; w = S.CAPS['O']['ink']; top, bot = T + S.OS, -S.OS; cx, cy, rx, ry = w / 2, T / 2, w / 2, (top - bot) / 2
    en, nw, ws, se = Pt.ellipse(cx, cy, rx, ry); inner = Pt.reverse(Pt.closed(Pt.ellipse(cx, cy, rx - S.CAP_BOWL, ry - H)))
    xb = D['ball_r'] - D['reach']
    hk, info = Pt.hook(-S.ARCH, 0.0, -D['bottom'], D['peak'], D['peak'] - D['back'], D['reach'], D['drop'], D['ry_in'], lean=D['lean'], width=S.ARCH)
    hk = _sh(flipy(hk, 0.0), xb); pf, pn = hk[0][0], hk[-1][3]; u = P(-D['lean'], 1.0)
    side = lambda p0: (lambda p_: float((p_ - p0)[0] * u[1] - (p_ - p0)[1] * u[0]))
    s_a, rest = split(se, side(pf)); _, s_b = split(rest, side(pn))
    Pt.LOG.append(('Q', (D['peak'], D['ball_r']), ()))
    outer = [en, nw, ws, s_a, *hk, s_b]; dx = (S.W_CAP_W - D['ink']) / 2
    return [Pt.build(_sh(outer, dx)), [(s_[0], *[q + P(dx, 0) for q in s_[1:]]) for s_ in inner]], S.W_CAP_W, info

GLYPHS = dict(Q=Q_, A=A, B=B, C=C, D=D_, E=E, F=F, G=G, H=H_, I=I, J=J, K=K, L=L, M=M, N=N, O=O, P=P_, R=R, S=S_, T=T_, U=U, V=V, W=W, X=X, Y=Y, Z=Z)
