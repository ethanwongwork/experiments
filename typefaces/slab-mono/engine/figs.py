"""Figures and basic punctuation (r08). Figures stand at cap height; round ones overshoot. Laid out in each glyph's ink box
(spec.FIGS, x from the ink's left edge) and centred in its cell. Open arcs end the way the tails of t and a do: the stroke
runs upright into a level cut, HAIR wide. Balls are the hook's (f, j, J)."""
import numpy as np
from .geom import P, split, split_t, split_dir, cross, quad_fit
from . import spec as S, parts as Pt
from .glyphs import _ln, _shift, _x, _hw
from .caps import _sh, _splice, _out, flipy

T, SL, H = S.CAP, S.SLAB, S.HAIR; TOP, BOT = T + S.OS, -S.OS; Q = Pt.Q

def _fin(name, outer, holes=(), info=None):
    D = S.FIGS[name]; dx = (D['adv'] - D['ink']) / 2
    return [Pt.build(_sh(outer, dx))] + [Pt.build(_sh(h, dx)) for h in holes], D['adv'], (info or {})

def _cw(qs): return [tuple(c[::-1]) for c in qs[::-1]]             # a counter: the same quarters, clockwise

def _jhook(xE, th, R, ball_l, drop, ry_in):
    """Bottom of 3 and 5 (J's hook): from the bowl's right extreme xE round the baseline to a ball whose left edge is ball_l."""
    hk, info = Pt.hook(-th, 0.0, S.OS, R - th, R - th - S.FIG_PEAK_IN, (xE - th) - ball_l, drop, ry_in, thick=H)
    return Pt.rot180(hk, xE - th), info

def _top_hook(xE, th, R, hook):
    """Top of 2 and 3: the bowl's right side (th thick, extreme xE) turns over to the left into a ball (f's hook, mirrored).
    -> items from (xE, TOP - R) over the top and back down the inner side, notes"""
    ball_l, drop, ry_in, back = hook
    hk, info = Pt.hook(xE - th, xE, TOP, R - th, R - th - back, xE - th - ball_l, drop, ry_in, thick=H)
    return Pt.flipx(hk, xE - th / 2), info

def zero():
    w = S.FIGS['0']['ink']; cy, ry = T / 2, (TOP - BOT) / 2; Pt.LOG.append(('zero', (w,), ()))
    return _fin('0', Pt.ellipse(w / 2, cy, w / 2, ry), [_cw(Pt.ellipse(w / 2, cy, w / 2 - S.BOWL, ry - H))])

def one():
    D = S.FIGS['1']; w = D['ink']; xl, xr = D['stem']; drop, th = D['flag']; up = _ln((0, T - drop), (xl, T)); tv = th * np.hypot(xl, drop) / xl      # flag: th thick across, tv upright
    return _fin('1', _out([(0, 0), (w, 0), (w, SL), (xr, SL, 'b'), (xr, T), (xl, T), (0, T - drop), (0, T - drop - tv), (xl, T - tv), (xl, SL, 'b'), (0, SL)]))

def two():
    D = S.FIGS['2']; xE, th, r = D['right'], S.BOWL, D['R']; cx, cyE = xE - r, TOP - r; E, Ei = P(xE, cyE), P(xE - th, cyE)
    d = P(D['lean'], 1.0); lo_o = Q(P(cx, cyE - r), E, P(xE, cyE - r)); a_o, b_o = split_dir(lo_o, d); po = a_o[3]      # outer lower right: circle, cut at the diagonal's lean
    ol = _ln(tuple(po), tuple(po + d)); il = _shift(ol, -_hw(ol, S.STEM)); lo_, hi_ = 40.0, 400.0
    for _ in range(50):                                   # inner lower right: its height is solved so its cut lies on the diagonal's other edge
        ry = (lo_ + hi_) / 2; qi = Q(Ei, P(cx, cyE - ry), P(xE - th, cyE - ry)); pi = split_dir(qi, d)[0][3]
        if pi[0] - _x(il, pi[1]) > 0: hi_ = ry
        else: lo_ = ry
    a_i = split_dir(qi, d)[0]; xb = D['base']; xdl = _x(il, SL); xdr = _x(ol, SL); top, info = _top_hook(xE, th, r, D['hook'])
    items = [P(xdl, 0), P(xb, 0), P(xb, D['beak']), P(xb - H, D['beak']), *Pt.poly([(xb - H, D['beak']), (xb - H, SL, 'b'), (xdr, SL)])[1:], b_o, *top, a_i, P(xdl, SL)]
    Pt.LOG.append(('two', (D['ink'],), ())); return _fin('2', items, info=info)

def _low(D):
    """Lower bowl of 3 and 5. -> (hook items, notes, its inner start, its outer end)"""
    hk, info = _jhook(D['ink'], S.BOWL, D['R'], 0.0, D['drop'], D['ry_in']); return hk, info, hk[0][0], hk[-1][3]

def three():
    D = S.FIGS['3']; hk, info, pi, po = _low(D); xc = D['xc']; yb, yt = D['bar'] - H / 2, D['bar'] + H / 2; xE2, th2, r2 = D['up_r'], S.C_BOWL, D['up_R']; cy2 = TOP - r2
    lo_o = Q(po, P(xc, yt), P(po[0], yt)); up_o = Q(P(xc, yb), P(xE2, cy2), P(xE2, yb))
    t1, t2 = cross(lo_o, up_o); l1, _ = split_t(lo_o, t1); _, u2 = split_t(up_o, t2)                       # the waist
    top, info2 = _top_hook(xE2, th2, r2, D['hook'])
    items = [P(D['nib'], yb), P(xc, yb), Q(P(xc, yb), pi, P(pi[0], yb)), *hk, l1, u2, *top, Q(P(xE2 - th2, cy2), P(xc, yt), P(xE2 - th2, yt)), P(D['nib'], yt)]
    Pt.LOG.append(('three', (D['ink'],), ())); return _fin('3', items, info=info)

def five():
    D = S.FIGS['5']; hk, info, pi, po = _low(D); xl, xr = D['stem']; yo = D['out_top']; yb = T - S.ARCH; Bi, B = P(D['in_peak'], yo - H), P(D['out_peak'], yo)
    in_l, out_l, _, d = Pt.root(xr, D['crotch'], Bi, lambda d: B, S.BRANCH, 'five root')
    items = [P(xl, T), P(xl, D['crotch']), in_l, Q(Bi, pi, P(pi[0], Bi[1])), *hk, Q(po, B, P(po[0], yo)), out_l,
             *Pt.poly([tuple(out_l[3]), (xr, yb, 'b'), (D['bar_r'], yb)])[1:], P(D['bar_r'], T)]
    Pt.LOG.append(('five', (D['ink'],), ())); return _fin('5', items, info=info)

def four():
    D = S.FIGS['4']; xl, xr = D['stem']; (f0, f1), (b0, b1) = D['foot'], D['bar']; w = D['ink']; ax = D['apex']
    ol = _ln((0, b1), (ax, T)); il = _shift(ol, _hw(ol, H))
    pts = [(f0, 0), (f1, 0), (f1, SL), (xr, SL, 'b'), (xr, b0), (w, b0), (w, b1), (xr, b1), (xr, T), (ax, T), (0, b1), (0, b0), (xl, b0), (xl, SL, 'b'), (f0, SL)]
    hole = [P(_x(il, b1), b1), P(xl, il[0][1] + (xl - il[0][0]) / il[1][0] * il[1][1]), P(xl, b1)]
    return _fin('4', _out(pts), [hole])

def _six():
    D = S.FIGS['6']; w = D['ink']; th = S.BOWL; cx = D['low_peak']; yb = D['bowl_top']; cyb = (BOT + yb) / 2
    hk, info = Pt.hook(0.0, th, TOP, D['peak'] - th, D['peak'] - th - S.FIG_PEAK_IN, D['ball_r'] - th, D['drop'], D['ry_in'], thick=H); pi, po = hk[0][0], hk[-1][3]
    So, E, Nb = P(cx, BOT), P(w, cyb), P(cx, yb); bowl_top = split(Q(Nb, P(0, cyb), P(0, yb)), lambda p_: p_[0] - th)[0]
    outer = [Q(P(0, D['left_low']), So, P(0, BOT)), Q(So, E, P(w, BOT)), Q(E, Nb, P(w, yb)), bowl_top, *hk]
    hole = _cw(Pt.ellipse((th + w - th) / 2, (BOT + H + yb - H) / 2, (w - 2 * th) / 2, (yb - BOT) / 2 - H))
    Pt.LOG.append(('six', (w,), ())); return outer, hole, info

def six():
    o, h, info = _six(); return _fin('6', o, [h], info)

def nine():
    o, h, info = _six(); w = S.FIGS['6']['ink']; return _fin('9', Pt.rot180(o, w, T), [Pt.rot180(h, w, T)], info)

def seven():
    D = S.FIGS['7']; w = D['ink']; yb = T - S.ARCH; (f0, f1) = D['foot']; rr = _ln((f1, 0), (w, yb)); hw = _hw(rr, S.STEM); xl = D['left']
    pts = [(f1 - hw, 0), (f1, 0), (w, yb), (w, T), (xl, T), (xl, D['beak']), (xl + H, D['beak']), (xl + H, yb, 'b'), (w - hw, yb)]
    return _fin('7', _out(pts))

def eight():
    D = S.FIGS['8']; w = D['ink']; ym = D['waist']; (u0, u1) = D['up']; lo_ = Pt.ellipse(w / 2, (BOT + ym + H / 2) / 2, w / 2, (ym + H / 2 - BOT) / 2)
    up = Pt.ellipse((u0 + u1) / 2, (ym - H / 2 + TOP) / 2, (u1 - u0) / 2, (TOP - ym + H / 2) / 2)
    t1, t2 = cross(lo_[0], up[3]); a1, _ = split_t(lo_[0], t1); _, a2 = split_t(up[3], t2); t3, t4 = cross(up[2], lo_[1]); b1, _ = split_t(up[2], t3); _, b2 = split_t(lo_[1], t4)
    outer = [lo_[2], lo_[3], a1, a2, up[0], up[1], b1, b2]
    h_lo = _cw(Pt.ellipse(w / 2, (BOT + ym + H / 2) / 2, w / 2 - S.C_BOWL, (ym + H / 2 - BOT) / 2 - H))
    h_up = _cw(Pt.ellipse((u0 + u1) / 2, (ym - H / 2 + TOP) / 2, (u1 - u0) / 2 - S.STEM, (TOP - ym + H / 2) / 2 - H))
    Pt.LOG.append(('eight', (w,), ())); return _fin('8', outer, [h_up, h_lo])

# --- punctuation ---
def _dot(cx, y0): r = S.DOT / 2; return Pt.ellipse(cx, y0 + r, r, r)

def _comma_items(x0, y0):
    D = S.COMMA; r = S.DOT / 2; en, nw, ws, se = _dot(x0 + r, y0); E = en[0]
    out = quad_fit(P(x0 + D['tip_x'], D['bottom']), E, P(E[0], D['bottom']), D['tip_k'], 1 / r)[0]; inn = Q(P(x0 + D['tip_x'], D['bottom'] + D['tip']), P(E[0] - D['wide'], y0 + D['in_y']), P(E[0] - D['wide'], D['bottom'] + D['tip']))
    t1, t2 = cross(se, inn); s1, _ = split_t(se, t1); i1, _ = split_t(inn, t2)
    return [out, en, nw, ws, s1, tuple(i1[::-1])]

def _punct(name, contours):
    D = S.FIGS[name]; dx = (D['adv'] - D['ink']) / 2; return [Pt.build(_sh(c, dx)) for c in contours], D['adv'], {}

def period(): return _punct('.', [_dot(S.DOT / 2, -S.DOT_OS)])
def colon(): return _punct(':', [_dot(S.DOT / 2, -S.DOT_OS), _dot(S.DOT / 2, S.XH + S.DOT_OS - S.DOT)])
def comma(): return _punct(',', [_comma_items(0.0, -S.DOT_OS)])
def semicolon(): return _punct(';', [_comma_items(0.0, -S.DOT_OS), _dot(S.DOT / 2, S.XH + S.DOT_OS - S.DOT)])
def hyphen():
    D = S.FIGS['-']; y0 = D['y'] - SL / 2; return _punct('-', [[P(0, y0), P(D['ink'], y0), P(D['ink'], y0 + SL), P(0, y0 + SL)]])
def exclam():
    D = S.FIGS['!']; c = S.DOT / 2; a, b = D['low'] / 2, D['high'] / 2
    return _punct('!', [_dot(c, -S.DOT_OS), [P(c - a, D['from']), P(c + a, D['from']), P(c + b, T), P(c - b, T)]])

GLYPHS = {'0': zero, '1': one, '2': two, '3': three, '4': four, '5': five, '6': six, '7': seven, '8': eight, '9': nine,
          '.': period, ',': comma, ':': colon, ';': semicolon, '-': hyphen, '!': exclam}
