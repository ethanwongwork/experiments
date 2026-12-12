"""Letters as assemblies of parts. Each returns (contours, advance, notes)."""
import numpy as np
from .geom import P, quad, bez, curvature, split, split_t, cross
from . import spec as S, parts as Pt

F = lambda c: ('C', c[1], c[2], c[3])          # a curve (p0,c1,c2,p3) travelled forwards
R = lambda c: ('C', c[2], c[1], c[0])          # ... travelled backwards, ending at p0
def tf(c, f): return tuple(f(p) for p in c)    # transform a curve tuple

def mirror(contours, adv):
    """Mirror left-right inside the advance; contour direction is reversed so outer stays counter-clockwise."""
    out = []
    for c in contours:
        m = [(s[0], *[P(adv - q[0], q[1]) for q in s[1:]]) for s in c]; out.append(Pt.reverse(m))
    return out

def split_at_y(c, y):
    """Split the curve (p0,c1,c2,p3) where it crosses height y (de Casteljau). -> (first part, second part)"""
    lo, hi = 0.0, 1.0; f = lambda t: bez(*c, t)[1] - y
    for _ in range(60):
        mid = (lo + hi) / 2
        if f(lo) * f(mid) <= 0: hi = mid
        else: lo = mid
    t = (lo + hi) / 2; p0, p1, p2, p3 = c
    a = p0 + t * (p1 - p0); b = p1 + t * (p2 - p1); d = p2 + t * (p3 - p2); e = a + t * (b - a); g = b + t * (d - b); m = e + t * (g - e)
    return (p0, a, e, m), (m, g, d, p3)

def _n_stems(counter=S.N_COUNTER):
    body = 2 * S.STEM + counter; x0 = S.LEFT + S.N_SERIF_OUT      # the left serif tip sits LEFT from the origin
    return x0, x0 + S.STEM, x0 + S.STEM + counter, x0 + body

def n(asc=False):
    xl, xr, x2l, x2r = _n_stems(); ar = Pt.arch(xr, x2l, x2r)
    f1, s1 = Pt.foot(xl, xr, S.N_SERIF_OUT, S.N_SERIF_IN); f2, s2 = Pt.foot(x2l, x2r, S.N_SERIF_IN, S.N_SERIF_OUT)
    h1, sh = Pt.head(xl, xr, S.N_SERIF_OUT, 0, S.ASC if asc else S.XH)
    c = [('M', f1), *s1, ('L', ar['Ti']), F(ar['in_l']), F(ar['in_r']), ('L', f2), *s2,
         ('L', ar['Eo']), F(ar['out_r']), F(ar['out_l']), ('L', h1), *sh]
    return [c], S.W_BASE, dict(d=ar['d'], join=float(ar['A'][1]), crotch=float(ar['cy']))

def h(): return n(asc=True)

def m():
    adv = S.W_WIDE; side = _n_stems()[0]; counter = S.M_COUNTER
    x = [side, side + S.STEM, side + S.STEM + counter, side + 2 * S.STEM + counter, side + 2 * S.STEM + 2 * counter, side + 3 * S.STEM + 2 * counter]
    a1 = Pt.arch(x[1], x[2], x[3]); a2 = Pt.arch(x[3], x[4], x[5])
    # middle stem: the second arch's outer ellipse runs on until it meets the first arch's outer ellipse
    t1, t2 = cross(a1['out_r'], a2['out_l_full']); _, o1 = split_t(a1['out_r'], t1); o2, _ = split_t(a2['out_l_full'], t2)
    f1, s1 = Pt.foot(x[0], x[1], S.N_SERIF_OUT, S.M_SERIF_IN); f2, s2 = Pt.foot(x[2], x[3], S.M_SERIF_IN, S.M_SERIF_IN)
    f3, s3 = Pt.foot(x[4], x[5], S.M_SERIF_IN, S.N_SERIF_OUT); h1, sh = Pt.head(x[0], x[1], S.N_SERIF_OUT, 0, S.XH)
    c = [('M', f1), *s1, ('L', a1['Ti']), F(a1['in_l']), F(a1['in_r']), ('L', f2), *s2, ('L', a2['Ti']), F(a2['in_l']), F(a2['in_r']),
         ('L', f3), *s3, ('L', a2['Eo']), F(a2['out_r']), F(o2), F(o1), F(a1['out_l']), ('L', h1), *sh]
    return [c], adv, dict(d=a1['d'], join=float(a1['A'][1]), crotch=float(a1['cy']), mid_join=float(o2[3][1]))

def u():
    """The arch turned half a circle: the branch springs from the right stem, the bowl overshoots the baseline."""
    xl, xr, x2l, x2r = _n_stems(); ar = Pt.arch(xr, x2l, x2r); rot = lambda p: P(xl + x2r - p[0], S.XH - p[1])
    A = {k: tf(ar[k], rot) for k in ('out_l', 'out_r', 'in_l', 'in_r')}
    f2, s2 = Pt.foot(x2l, x2r, 0, S.N_SERIF_OUT); h2, t2 = Pt.head(x2l, x2r, S.SERIF_LONG, 0, S.XH); h1, t1 = Pt.head(xl, xr, S.N_SERIF_OUT, 0, S.XH)
    c = [('M', f2), *s2, ('L', h2), *t2, ('L', A['in_l'][0]), F(A['in_l']), F(A['in_r']), ('L', h1), *t1,
         ('L', A['out_r'][0]), F(A['out_r']), F(A['out_l'])]
    return [c], S.W_BASE, {}

def _narrow_stem(adv=S.W_NARROW): return (adv - S.STEM) / 2, (adv + S.STEM) / 2

def l(asc=True):
    xl, xr = _narrow_stem(); f1, s1 = Pt.foot(xl, xr, S.I_SERIF, S.I_SERIF); h1, t1 = Pt.head(xl, xr, S.I_FLAG, 0, S.ASC if asc else S.XH)
    return [[('M', f1), *s1, ('L', h1), *t1]], S.W_NARROW, {}

def i():
    cs, adv, _ = l(asc=False); xl, xr = _narrow_stem()
    return cs + [Pt.dot((xl + xr) / 2, S.DOT_Y)], adv, {}

def r():
    adv = S.W_MID; xl = _n_stems()[0]; xr = xl + S.STEM; top = S.XH + S.OS; cy = top - S.ARCH - S.ARCH_RY     # crotch where n's is
    Bi = P(xr + S.R_INNER, top - S.SLAB); B = P(Bi[0] + S.R_TOP_DX, top)     # arm thickness = the slab value (M: Kyoto 0.59-0.66 x stem)
    for _ in range(4):      # the inner peak sits left of the outer peak: its height is solved so the arm is SLAB thick there
        in_l, out_l, full, d = Pt.root(xr, cy, Bi, lambda d: B, S.BRANCH, 'arm root'); Bi = Pt.under(Bi[0], full, S.SLAB, top)
    Pt.LOG[:] = [e_ for e_ in Pt.LOG if e_[0] != 'arm root']; in_l, out_l, _, d = Pt.root(xr, cy, Bi, lambda d: B, S.BRANCH, 'arm root')
    neck, q1, q2, out, info = Pt.ball_end(Bi, B, xr + S.R_REACH, top - S.R_BALL_DROP * S.XH, Pt.kap(in_l, 1), Pt.kap(out_l, 0))
    f1, s1 = Pt.foot(xl, xr, S.N_SERIF_OUT, S.SERIF_LONG); h1, t1 = Pt.head(xl, xr, S.N_SERIF_OUT, 0, S.XH)
    c = [('M', f1), *s1, ('L', in_l[0]), F(in_l), F(neck), F(q1), F(q2), F(out), F(out_l), ('L', h1), *t1]
    return [c], adv, dict(d=d, join=float(out_l[3][1]), **info)

def _stem_bowl(adv, top_end, bottom_end):
    """b-orientation: stem on the left where n's stem is, bowl springing from its right edge and reaching BOWL_REACH from it."""
    xl = _n_stems()[0]; xr = xl + S.STEM; xE = xr + S.BOWL_REACH
    pieces, counter, info = Pt.bowl_on_stem(xr, xE); fb, sb = bottom_end(xl, xr); ht, st = top_end(xl, xr)
    outer = [('M', fb), *sb, ('L', pieces[0][0]), *[F(q_) for q_ in pieces], ('L', ht), *st]
    return [outer, counter], adv, info

def b(): return _stem_bowl(S.W_BASE, lambda a, c: Pt.head(a, c, S.N_SERIF_OUT, 0, S.ASC), lambda a, c: Pt.foot(a, c, 0, 0))
def p(): return _stem_bowl(S.W_BASE, lambda a, c: Pt.head(a, c, S.N_SERIF_OUT, 0, S.XH), lambda a, c: Pt.foot(a, c, S.N_SERIF_OUT, S.N_SERIF_OUT, S.DESC))
def d():
    cs, adv, info = _stem_bowl(S.W_BASE, lambda a, c: Pt.head(a, c, 0, S.N_SERIF_OUT, S.ASC), lambda a, c: Pt.foot(a, c, S.N_SERIF_OUT, 0))
    return mirror(cs, adv), adv, info
def q():
    cs, adv, info = _stem_bowl(S.W_BASE, lambda a, c: Pt.head(a, c, 0, 0, S.XH), lambda a, c: Pt.foot(a, c, S.N_SERIF_OUT, S.SERIF_LONG, S.DESC))
    return mirror(cs, adv), adv, info

def o():
    adv = S.W_O; x0 = (adv - S.O_INK) / 2
    return Pt.ring(x0, x0 + S.O_INK, -S.OS, S.XH + S.OS, S.BOWL, S.HAIR), adv, {}

CE_X0 = float(S.CE_X0)

def c():
    ob = Pt.open_bowl(CE_X0 - 2, CE_X0 - 2 + S.CE_INK, back=S.C_NECK_BACK); top = S.XH + S.OS
    neck, q1, q2, out, info = Pt.ball_end(ob['Ni'], ob['N'], ob['x1'] - S.C_BALL_INSET, top - S.C_BALL_DROP * S.XH, Pt.kap(ob['wn'], 1), Pt.kap(ob['nw'], 0))
    c_ = [('M', ob['N']), F(ob['nw']), F(ob['ws']), F(ob['tip_o']), ('L', ob['tip_i'][0]), F(ob['tip_i']), F(ob['sw']), F(ob['wn']),
          F(neck), F(q1), F(q2), F(out)]
    return [c_], S.W_MID, info

def e():
    yb = S.E_BAR * S.XH - S.HAIR / 2; yt = yb + S.HAIR; ob = Pt.open_bowl(CE_X0 - 2, CE_X0 - 2 + S.CE_INK, wy=yb, inset=S.E_INSET)
    k_n = ob['en']      # the right side rises straight from the underside of the bar, then a quarter circle to the top
    outer = [('M', P(ob['ex'], yb)), ('L', k_n[0]), F(k_n), F(ob['nw']), F(ob['ws']), F(ob['tip_o']), ('L', ob['tip_i'][0]), F(ob['tip_i']), F(ob['sw'])]
    Ni = ob['Ni']; Ei = P(ob['ex'] - S.STEM, ob['ey']); right = Pt.Q(Ni, Ei, P(Ei[0], Ni[1]))
    ru, _ = split(right, lambda p_: p_[1] - yt); _, lu = split(ob['wn'], lambda p_: p_[1] - yt)
    return [outer, [('M', Ni), F(ru), ('L', lu[0]), F(lu)]], S.W_MID, {}

# --- r06: f t j a s ---
def f():
    adv = S.W_S; xl = _n_stems()[0] + S.F_SHIFT; xr = xl + S.STEM; y0, y1 = S.XH - S.SLAB, S.XH
    hk, info = Pt.hook(xl, xr, S.F_TOP, S.F_PEAK, S.F_PEAK_IN, S.F_REACH, S.F_DROP, ry_in=S.F_RY_IN)
    f1, s1 = Pt.foot(xl, xr, S.N_SERIF_OUT, S.SERIF_LONG)
    c_ = [('M', f1), *s1] + Pt.build([P(xr, y0), P(xr + S.F_BAR_R, y0), P(xr + S.F_BAR_R, y1), P(xr, y1), *hk, P(xl, y1), P(xl - S.N_SERIF_OUT, y1), P(xl - S.N_SERIF_OUT, y0), P(xl, y0)])
    c_ = [c_[0], *s1, ('L', c_[len(s1) + 1][1]), *c_[len(s1) + 2:]]
    return [c_], adv, info

def t():
    adv = S.W_T; x0 = (adv - (S.T_BAR_L + S.STEM + S.T_REACH)) / 2; xl = x0 + S.T_BAR_L; xr = xl + S.STEM; y0, y1 = S.XH - S.SLAB, S.XH
    tl = Pt.tail(xl, xr, xr + S.T_REACH, S.T_TURN, tip=S.T_TIP)
    A_, B_ = P(xl - S.T_SPUR, y1), P(xr - S.T_TOP_W, S.T_TOP); spur = (B_, B_ + S.K * (P(B_[0], y1) - B_), A_ + S.K * (P(B_[0], y1) - A_), A_)
    c_ = Pt.build([P(x0, y0), P(xl, y0), *tl, P(xr, y0), P(xr + S.T_BAR_R, y0), P(xr + S.T_BAR_R, y1), P(xr, y1), P(xr, S.T_TOP), spur, P(x0, y1)])
    return [c_], adv, {}

def j():
    adv = S.W_NARROW; xr = adv - S.J_RSB; xl = xr - S.STEM
    hk, info = Pt.hook(xl, xr, -S.J_BOTTOM, S.J_PEAK, S.J_PEAK_IN, S.J_REACH, S.J_DROP, ry_in=S.J_RY_IN)
    hk = Pt.rot180(hk, xl + xr); h1, t1 = Pt.head(xl, xr, S.J_FLAG, 0, S.XH)
    c_ = Pt.build(hk) + [('L', h1), *t1]
    return [c_, Pt.dot((xl + xr) / 2, S.DOT_Y)], adv, info

def a():
    adv = S.W_O; xl = S.A_X0 + S.A_BOWL_REACH; xr = xl + S.STEM; ax = (xl + xr) / 2; Q = Pt.Q
    hk, info = Pt.hook(xl, xr, S.XH + S.OS, S.A_PEAK, S.A_PEAK_IN, S.A_REACH, S.A_DROP, ry_in=S.A_RY_IN)
    # bowl: six quarter ellipses. Outer: top (arrives level at the stem), lower left, lower right (runs on into the stem).
    # Counter: top (meets the stem square), lower left, lower right (leaves the stem upright); its right side is the stem.
    x0 = xl - S.A_BOWL_REACH; ym = S.A_BOWL_MID; bot = -S.OS
    N, W, So = P(xl, S.A_BOWL_TOP), P(x0, ym), P(x0 + S.A_BOWL_LOW, bot)
    Nc, Wc, Sc, Ec = P(xl, S.A_BOWL_TOP - S.HAIR), P(x0 + S.C_BOWL, ym), P(x0 + S.A_BOWL_LOW_IN, bot + S.A_BOWL_BOTTOM), P(xl, ym)
    in_lr = Q(Ec, Sc, P(xl, Sc[1])); full = lambda d: Q(So, P(xl + d, ym), P(xl + d, bot))
    tl = Pt.tail(xl, xr, xr + S.A_TAIL_REACH, S.A_TAIL_L, S.A_TAIL_R)
    def cut(d):                  # the outer lower right, ending in the crotch where it meets the tail's left quarter
        t1, t2 = cross(full(d), tl[0]); return split_t(full(d), t1)[0], split_t(tl[0], t2)[1]
    lo, hi = 2.0, 200.0
    for _ in range(50):          # how far the outer runs on into the stem is solved: the lower join, crotch included, is HAIR at its thinnest
        mid = (lo + hi) / 2
        if Pt.thickness_along(in_lr, [cut(mid)[0]], 41).min() < S.HAIR: lo = mid
        else: hi = mid
    d_ = (lo + hi) / 2; out_lr, tl[0] = cut(d_)
    Pt.LOG.append(('a bowl', (S.A_BOWL_REACH, S.A_BOWL_TOP, S.A_BOWL_MID), (round(d_, 3),)))
    Np, Ncp = P(So[0], N[1]), P(Sc[0], Nc[1])                 # top peaks above the lowest points; level from there to the stem
    c_ = Pt.build([*tl, *Pt.flipx(hk, ax), N, Q(Np, W, P(x0, N[1])), Q(W, So, P(x0, bot)), out_lr])
    counter = Pt.build([Nc, Ec, in_lr, Q(Sc, Wc, P(Wc[0], Sc[1])), Q(Wc, Ncp, P(Wc[0], Nc[1]))])
    return [c_, counter], adv, dict(low_join=float(out_lr[3][1]), d=d_, **info)

def _s_half(Jin, in_side, in_top, xT, cut, flat, N, out_side, Jout):
    """Upper half of s in travel order: counter from the spine (Jin) round to the beak, the beak (outer edge xT, cut level
    at 'cut', flat end at 'flat'), the notch, then the outer arc over the top (N) and round the side to the spine (Jout)."""
    Q = Pt.Q; xb = xT - S.HAIR
    cyl = cut - S.S_IN_DROP; lo, hi = xb - 1.0, xb + 20.0
    for _ in range(40):          # the last quarter's own extreme is solved so the stroke is HAIR wide where the beak cuts it
        xe = (lo + hi) / 2; last = split(Q(in_top, P(xe, cyl), P(xe, in_top[1])), lambda p_: p_[1] - cut)[0]
        if last[3][0] < xb: lo = xe
        else: hi = xe
    cnt = [Q(Jin, in_side, P(in_side[0], Jin[1])), Q(in_side, in_top, P(in_side[0], in_top[1])), last]
    rest = split(Q(P(xT - S.S_ARC_IN, out_side[1]), N, P(xT - S.S_ARC_IN, N[1])), lambda p_: p_[0] - xb)[1]      # the arc is cut by the beak's inner edge: a plain corner
    return [*cnt, P(xT, cut), P(xT, flat), P(xb, flat), rest, Q(N, out_side, P(out_side[0], N[1])), Q(out_side, Jout, P(out_side[0], Jout[1]))]

def _s(D, adv, flat, side, spine):
    """s and S from one construction. D: ink, mid, peak_up, peak_low, up_l, up_r, up_mid, low_mid, in_up, in_low, beak_up, beak_low."""
    x0 = (adv - D['ink']) / 2; x1 = x0 + D['ink']; top, bot = flat + S.OS, -S.OS
    ya, yb = D['mid'] - spine / 2, D['mid'] + spine / 2; jx = x0 + D['ink'] / 2; Jup, Jlo = P(jx, yb), P(jx, ya)     # spine: upper and lower edge, level at the centre
    pu, pl = x0 + D['peak_up'], x0 + D['peak_low']
    up = _s_half(Jup, P(x0 + D['up_l'] + side, D['in_up']), P(pu, top - S.HAIR), x0 + D['up_r'], flat - D['beak_up'], flat, P(pu, top), P(x0 + D['up_l'], D['up_mid']), Jlo)
    r_ = lambda q: P(x0 + x1 - q[0], flat - q[1])       # the lower half is drawn as an upper half, turned half a circle about the middle of the height
    lo = _s_half(r_(Jlo), r_(P(x1 - side, D['in_low'])), r_(P(pl, bot + S.HAIR)), x1, flat - D['beak_low'], flat, r_(P(pl, bot)), r_(P(x1, D['low_mid'])), r_(Jup))
    Pt.LOG.append(('s', (D['ink'], D['mid']), ()))
    return [Pt.build([*up, *Pt.rot180(lo, x0 + x1, flat)])], adv, {}

def s():
    D = dict(ink=S.S_INK, mid=S.S_MID, peak_up=S.S_PEAK_UP, peak_low=S.S_PEAK_LOW, up_l=S.S_UP_L, up_r=S.S_UP_R, up_mid=S.S_UP_MID, low_mid=S.S_LOW_MID,
             in_up=S.S_IN_UP, in_low=S.S_IN_LOW, beak_up=S.S_BEAK_UP, beak_low=S.S_BEAK_LOW)
    return _s(D, S.W_S, S.XH, S.STEM, S.STEM)

# --- r06: diagonals ---
def _ln(p, q): return (P(*p), P(*q) - P(*p))
def _shift(l, dx): return (l[0] + P(dx, 0), l[1])
def _x(l, y): return float(l[0][0] + l[1][0] * (y - l[0][1]) / l[1][1])
def _meet(l1, l2):
    A = np.array([l1[1], -l2[1]]).T; t = np.linalg.solve(A, l2[0] - l1[0]); return l1[0] + t[0] * l1[1]
def _hw(l, normal): return normal * float(np.hypot(*l[1]) / abs(l[1][1]))     # level width of a stroke of that normal thickness
TOPS, BOTS = S.XH - S.SLAB, S.SLAB

def v():
    adv = S.W_O; D = S.V; x0 = (adv - D['ink']) / 2; top, bot, ys = S.XH, -S.OS, TOPS
    ol = _ln((x0 + D['out_l'], top), (x0 + D['apex'] - S.APEX / 2, bot)); orr = _ln((x0 + D['out_r'], top), (x0 + D['apex'] + S.APEX / 2, bot))
    il = _shift(ol, _hw(ol, S.DIAG)); ir = _shift(orr, -_hw(orr, S.HAIR)); (a, b), (c, d) = D['serif_l'], D['serif_r']
    pts = [(x0 + a, top), (x0 + a, ys), (_x(ol, ys), ys, 'b'), tuple(ol[0] + ol[1]), tuple(orr[0] + orr[1]), (_x(orr, ys), ys, 'b'), (x0 + d, ys), (x0 + d, top),
           (x0 + c, top), (x0 + c, ys), (_x(ir, ys), ys, 'b'), tuple(_meet(il, ir)), (_x(il, ys), ys, 'b'), (x0 + b, ys), (x0 + b, top)]
    return [Pt.build(Pt.poly(pts))], adv, {}

def w():
    adv = S.W_W; D = S.W; x0 = (adv - D['ink']) / 2; top, bot, ys = S.XH, -S.OS, TOPS; H_ = top - bot; f_ = S.APEX
    k1l = _ln((x0 + D['out_l'], top), (x0 + D['out_l'] + D['lean_k'], bot)); kw = _hw(k1l, S.DIAG); k1r = _shift(k1l, kw)
    n1r = _ln((k1l[0][0] + D['lean_k'] + f_, bot), (k1l[0][0] + D['lean_k'] + f_ + D['lean_n'], top)); nw = _hw(n1r, S.HAIR); n1l = _shift(n1r, -nw)
    m_ = _x(n1l, top); k2r = _ln((m_ + f_, top), (m_ + f_ + D['lean_k'], bot)); k2l = _shift(k2r, -kw)
    a2 = _x(k2l, bot); n2r = _ln((a2 + f_, bot), (a2 + f_ + D['lean_n'], top)); n2l = _shift(n2r, -nw); (a, b), (c, d) = D['serif_l'], D['serif_r']
    pts = [(x0 + a, top), (x0 + a, ys), (_x(k1l, ys), ys, 'b'), (_x(k1l, bot), bot), (_x(n1r, bot), bot), tuple(_meet(n1r, k2l)), (a2, bot), (a2 + f_, bot),
           (_x(n2r, ys), ys, 'b'), (x0 + d, ys), (x0 + d, top), (x0 + c, top), (x0 + c, ys), (_x(n2l, ys), ys, 'b'), tuple(_meet(k2r, n2l)),
           (m_ + f_, top), (m_, top), tuple(_meet(k1r, n1l)), (_x(k1r, ys), ys, 'b'), (x0 + b, ys), (x0 + b, top)]
    return [Pt.build(Pt.poly(pts))], adv, dict(right=float(_x(n2r, top) - x0))

def x():
    adv = S.W_O; D = S.X; x0 = (adv - D['ink']) / 2; cx = x0 + D['centre']; cy = S.XH / 2; top, ys, yb = S.XH, TOPS, BOTS
    kc = _ln((cx, cy), (cx - D['lean_k'], cy + 1)); nc = _ln((cx, cy), (cx + D['lean_n'], cy + 1)); kw, nw = _hw(kc, S.DIAG), _hw(nc, S.HAIR)
    tl, tr, nl, nr = _shift(kc, -kw / 2), _shift(kc, kw / 2), _shift(nc, -nw / 2), _shift(nc, nw / 2); s_ = lambda k: (x0 + D[k][0], x0 + D[k][1])
    (a1, a2), (b1, b2), (c1, c2), (d1, d2) = s_('bl'), s_('br'), s_('tr'), s_('tl')
    pts = [(a1, 0), (a2, 0), (a2, yb), (_x(nr, yb), yb, 'b'), tuple(_meet(tl, nr)), (_x(tl, yb), yb, 'b'), (b1, yb), (b1, 0), (b2, 0), (b2, yb), (_x(tr, yb), yb, 'b'),
           tuple(_meet(tr, nr)), (_x(nr, ys), ys, 'b'), (c2, ys), (c2, top), (c1, top), (c1, ys), (_x(nl, ys), ys, 'b'), tuple(_meet(tr, nl)),
           (_x(tr, ys), ys, 'b'), (d2, ys), (d2, top), (d1, top), (d1, ys), (_x(tl, ys), ys, 'b'), tuple(_meet(tl, nl)), (_x(nl, yb), yb, 'b'), (a1, yb)]
    return [Pt.build(Pt.poly(pts))], adv, {}

def z():
    adv = S.W_S; D = S.Z; x0 = (adv - D['ink']) / 2; top, ys, yb = S.XH, TOPS, BOTS; (t0, t1), (b0, b1) = D['top'], D['bot']; h_ = 92.0
    for _ in range(20): dl = _ln((x0 + b0, 0), (x0 + t1 - h_, top)); h_ = _hw(dl, S.DIAG)
    dr = _shift(dl, h_)
    pts = [(x0 + b0, 0), (x0 + b1, 0), (x0 + b1, D['beak']), (x0 + b1 - S.HAIR, D['beak']), (x0 + b1 - S.HAIR, yb, 'b'), (_x(dr, yb), yb), (x0 + t1, top),
           (x0 + t0, top), (x0 + t0, top - D['beak']), (x0 + t0 + S.HAIR, top - D['beak']), (x0 + t0 + S.HAIR, ys, 'b'), (_x(dl, ys), ys)]
    return [Pt.build(Pt.poly(pts))], adv, {}

def k():
    adv = S.W_BASE; xl = _n_stems()[0]; xr = xl + S.STEM; top, ys, yb = S.XH, TOPS, BOTS
    ac = _ln((xr + S.K_ARM[0], 260), (xr + S.K_ARM[0] + S.K_ARM[1], 261)); lc = _ln((xr + S.K_LEG[0], 260), (xr + S.K_LEG[0] - S.K_LEG[1], 261))
    aw, lw = _hw(ac, S.HAIR), _hw(lc, S.DIAG); al, ar, ll, lr = _shift(ac, -aw / 2), _shift(ac, aw / 2), _shift(lc, -lw / 2), _shift(lc, lw / 2)
    yat = al[0][1] + (xr - al[0][0]) / al[1][0]; yab = ar[0][1] + (xr - ar[0][0]) / ar[1][0]      # where the arm's edges meet the stem
    (t0, t1), (b0, b1) = S.K_TOP, S.K_BOT
    pts = [(xr, yab), tuple(_meet(ar, ll)), (_x(ll, yb), yb, 'b'), (xr + b0, yb), (xr + b0, 0), (xr + b1, 0), (xr + b1, yb), (_x(lr, yb), yb, 'b'), tuple(_meet(ar, lr)),
           (_x(ar, ys), ys, 'b'), (xr + t1, ys), (xr + t1, top), (xr + t0, top), (xr + t0, ys), (_x(al, ys), ys, 'b'), (xr, yat)]
    body = Pt.build(Pt.poly(pts)); f1, s1 = Pt.foot(xl, xr, S.N_SERIF_OUT, S.N_SERIF_OUT); h1, t1_ = Pt.head(xl, xr, S.N_SERIF_OUT, 0, S.ASC)
    return [[('M', f1), *s1, ('L', body[0][1]), *body[1:], ('L', h1), *t1_]], adv, {}

def y():
    adv = S.W_O; D = S.Y; x0 = (adv - D['ink']) / 2; top, ys = S.XH, TOPS
    ol = _ln((x0 + D['out_l'], top), (x0 + D['out_l'] + D['lean_k'], top - 1)); orr = _ln((x0 + D['out_r'], top), (x0 + D['out_r'] - D['lean_n'], top - 1))
    il = _shift(ol, _hw(ol, S.DIAG)); ir = _shift(orr, -_hw(orr, S.HAIR)); (a, b), (c, d) = D['serif_l'], D['serif_r']
    # the hook is j's, built upright-side-up and turned half a circle; the thin stroke arrives leaning, so the hook's two
    # quarters are cut where they have its lean. Its place is solved: the outer cut lies on the thin stroke's outer edge.
    peak, reach = 150.0, 300.0
    for _ in range(6):
        hk, info = Pt.hook(-S.HAIR, 0.0, -S.J_BOTTOM, peak, peak - S.Y_PEAK_IN, reach, S.Y_DROP, S.Y_RY_IN, lean=D['lean_n'], width=S.HAIR)
        po = hk[-1][3]; cx2 = _x(orr, -po[1]) + po[0]; peak = cx2 - (x0 + D['low']); reach = cx2 - (x0 + D['ball_l'])
    hk = Pt.rot180(hk, cx2); pi, po = hk[0][0], hk[-1][3]
    m_ = _meet(ol, ir)                                   # the thick stroke's outer edge ends on the thin stroke's inner edge
    pts = [(x0 + a, top), (x0 + a, ys), (_x(ol, ys), ys, 'b'), tuple(m_), tuple(pi), tuple(po), (_x(orr, ys), ys, 'b'), (x0 + d, ys), (x0 + d, top),
           (x0 + c, top), (x0 + c, ys), (_x(ir, ys), ys, 'b'), tuple(_meet(il, ir)), (_x(il, ys), ys, 'b'), (x0 + b, ys), (x0 + b, top)]
    items = Pt.poly(pts); i = next(k for k, it in enumerate(items) if not Pt._is_curve(it) and np.hypot(*(P(*it) - pi)) < 1e-6)
    items[i:i + 2] = hk
    return [Pt.build(items)], adv, dict(peak=float(peak), reach=float(reach), **info)

def g():
    adv = S.W_O; D = S.G; x0 = (adv - D['ink']) / 2; Q = Pt.Q; X = lambda v: x0 + v
    bx0, bx1, by0 = D['bowl']; by1 = S.XH + S.OS; bcx, bcy, brx, bry = X((bx0 + bx1) / 2), (by0 + by1) / 2, (bx1 - bx0) / 2, (by1 - by0) / 2
    b_en, b_nw, b_ws, b_se = Pt.ellipse(bcx, bcy, brx, bry); bowl_in = Pt.reverse(Pt.closed(Pt.ellipse(bcx, bcy, brx - S.C_BOWL, bry - S.HAIR)))
    lx0, lx1, ly0, ly1 = D['loop']; lcx, lcy, lrx, lry = X((lx0 + lx1) / 2), (ly0 + ly1) / 2, (lx1 - lx0) / 2, (ly1 - ly0) / 2
    l_en, l_nw, l_ws, l_se = Pt.ellipse(lcx, lcy, lrx, lry); iy0, iy1 = ly0 + S.HAIR, ly1 - S.STEM
    loop_in = Pt.reverse(Pt.closed(Pt.ellipse(lcx, (iy0 + iy1) / 2, lrx - S.STEM, (iy1 - iy0) / 2)))
    # link: half a ring. Inner: lower quarter down to the bar's top edge, upper quarter up into the bowl. Outer: STEM outside it.
    r_, yk = D['link_r'], D['link_y']; xw = X(D['link_l']); xk = xw + S.STEM + r_; Wi, WL = P(xw + S.STEM, yk), P(xw, yk); Kb = P(xk, ly1)
    k_il = Q(Kb, Wi, P(Wi[0], ly1)); k_iu = Q(Wi, P(xk, yk + D['link_up_in']), P(Wi[0], yk + D['link_up_in']))
    k_ou = Q(P(xk, yk + D['link_up_out']), WL, P(xw, yk + D['link_up_out'])); k_ol = Q(WL, P(xk, iy1), P(xw, iy1))
    t1, t2 = cross(k_iu, b_ws); k_iu, _ = split_t(k_iu, t1); _, b_low = split_t(b_ws, t2)             # crotch: link's inner edge meets the bowl
    t1, t2 = cross(b_ws, k_ou); b_up, _ = split_t(b_ws, t1); _, k_ou = split_t(k_ou, t2)              # notch: bowl meets the link's outer edge
    t1, t2 = cross(k_ol, l_nw); k_ol, _ = split_t(k_ol, t1); _, l_up = split_t(l_nw, t2)              # notch: link's outer edge meets the loop
    # ear: a hairline hook standing on the bowl's upper right
    xa = X(D['ear'][0]); xb = xa + S.HAIR
    hk, info = Pt.hook(xa, xb, D['ear'][1], D['ear_peak'], S.G_EAR_PEAK_IN, D['ear_reach'], D['ear_drop'], S.G_EAR_RY_IN)
    b_a, rest = split(b_en, lambda p_: p_[0] - xb); _, b_b = split(rest, lambda p_: p_[0] - xa)
    Pt.LOG.append(('g', (D['ink'],), ()))
    c_ = Pt.build([l_se, l_en, Kb, k_il, k_iu, b_low, b_se, b_a, *hk, b_b, b_nw, b_up, k_ou, k_ol, l_up, l_ws])
    return [c_, bowl_in, loop_in], adv, info

GLYPHS = dict(n=n, o=o, h=h, m=m, u=u, r=r, i=i, l=l, b=b, d=d, p=p, q=q, c=c, e=e, f=f, t=t, j=j, a=a, s=s, v=v, w=w, x=x, z=z, k=k, y=y, g=g)
